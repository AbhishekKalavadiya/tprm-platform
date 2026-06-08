/**
 * =============================================================================
 * Vendor Service (Vendors Module)
 * =============================================================================
 */

const VendorModelFactory = require('../models/Vendor');
const automationService = require('../../workflow/services/automationService');
const VendorStateMachine = require('./vendorStateMachine');

class VendorService {
    constructor(db) {
        this.db = db;
        this.Vendor = VendorModelFactory(db);

        // Ensure User model is registered for population
        const UserModelFactory = require('../../access_control/models/User');
        UserModelFactory(db);

        this.vendorStateMachine = new VendorStateMachine(db);
    }

    async create(data, userId) {
        const vendor = await this.Vendor.create(data);

        // Fire automation rules for vendor_created
        try {
            await automationService.triggerRules('vendor_created', vendor.toObject(), this.db.name);
        } catch (err) {
            console.error('[VendorService] Automation trigger error:', err.message);
        }

        return vendor;
    }

    async update(id, data, userId) {
        const vendor = await this.Vendor.findById(id);
        if (!vendor) return null;

        // Check if status change is requested and use State Machine
        if (data.vendor_status && data.vendor_status !== vendor.vendor_status) {
            try {
                await this.vendorStateMachine.transition(id, data.vendor_status, data, userId);
                // State machine handles save and notifications
                // We reload vendor to return updated data
                return await this.Vendor.findById(id);
            } catch (error) {
                console.error('[VendorService] State transition error:', error.message);
                throw error; // Re-throw to inform controller/user
            }
        }

        // Apply other updates
        Object.assign(vendor, data);

        // Update activity
        vendor.lastActivityDate = new Date();

        await vendor.save();

        // Fire automation rules for vendor_updated
        try {
            await automationService.triggerRules('vendor_updated', vendor.toObject(), this.db.name);
        } catch (err) {
            console.error('[VendorService] Automation trigger error:', err.message);
        }

        return vendor;
    }

    /**
     * Read-through fallback: if the persisted inherentRiskScore / inherentRiskTier
     * on a vendor is missing (e.g. vendor was created/approved before those fields
     * existed and was never refreshed via updateVendorRisk), look up the latest
     * Inherent assessment for that vendor and populate the fields on the in-memory
     * object so the UI shows the correct value without requiring a backfill job.
     *
     * This only affects the response shape — the DB document is NOT modified here.
     * Persistent writes still happen through RiskService.updateVendorRisk on
     * assessment submit/approve.
     */
    async _enrichWithInherentRisk(vendorDocOrPojo) {
        if (!vendorDocOrPojo) return vendorDocOrPojo;

        // Convert Mongoose doc → plain object so we can freely assign fields the
        // (possibly cached) schema may not yet know about.
        // `flattenMaps: true` is REQUIRED — without it, Map fields like
        // `customAttributes` and `scoringResults` remain as Map instances on the
        // POJO, and Express's JSON.stringify serializes Maps as `{}` (Maps have
        // no own enumerable properties), making custom attribute values invisible
        // on the Vendor Detail page.
        const v = typeof vendorDocOrPojo.toObject === 'function'
            ? vendorDocOrPojo.toObject({ virtuals: true, flattenMaps: true })
            : vendorDocOrPojo;

        const hasTier = v.inherentRiskTier && v.inherentRiskTier !== 'Unassigned';
        const hasScore = typeof v.inherentRiskScore === 'number';
        if (hasTier && hasScore) return v;

        try {
            const Assessment = this.db.models.Assessment
                || require('../../assessments/models/Assessment')(this.db);

            // Ensure Questionnaire is registered on this tenant connection —
            // Assessment.calculateRiskScore() uses db.model('Questionnaire') which
            // throws MissingSchemaError otherwise.
            if (!this.db.models.Questionnaire) {
                try {
                    require('../../assessments/models/Questionnaire')(this.db);
                } catch (e) { /* ignore — compute path will skip */ }
            }

            // Load the full doc (not a projection) so that calculateRiskScore() can
            // run against `responses` + `questionnaireId` if we need to compute
            // on-the-fly for an in-progress assessment.
            const latestInherent = await Assessment.findOne({
                vendorId: v._id,
                assessmentType: 'Inherent'
            }).sort({ createdAt: -1 });

            if (latestInherent) {
                let score = typeof latestInherent.riskScore === 'number' ? latestInherent.riskScore : null;
                let level = latestInherent.riskLevel;

                // If the inherent is in draft / in-progress and has not yet been
                // submitted, the persisted riskScore is null. Compute it on the fly
                // from the saved responses so the vendor pages match the live
                // score the BO already sees inside the questionnaire UI.
                const needsCompute = (score === null || score === undefined) &&
                    Array.isArray(latestInherent.responses) &&
                    latestInherent.responses.length > 0;

                if (needsCompute && typeof latestInherent.calculateRiskScore === 'function') {
                    try {
                        await latestInherent.calculateRiskScore();
                        // calculateRiskScore mutates the doc. Read values, but do NOT
                        // save — we only want to enrich the response, not mutate state.
                        if (typeof latestInherent.riskScore === 'number') {
                            score = latestInherent.riskScore;
                        }
                        if (latestInherent.riskLevel) {
                            level = latestInherent.riskLevel;
                        }
                    } catch (computeErr) {
                        console.warn('[VendorService] On-the-fly inherent score computation failed:', computeErr.message);
                    }
                }

                if (!hasTier && level && level !== 'Unassigned') {
                    v.inherentRiskTier = level;
                }
                if (!hasScore && typeof score === 'number') {
                    v.inherentRiskScore = score;
                }
            }
        } catch (err) {
            console.warn('[VendorService] Inherent risk enrichment failed:', err.message);
        }

        return v;
    }

    async getById(id) {
        const vendor = await this.Vendor.findById(id)
            .populate('internalOwner businessOwnerId assessorId', 'name email')
            .populate('statusHistory.changedBy', 'name');
        return this._enrichWithInherentRisk(vendor);
    }

    async getAll(filters = {}, options = {}) {
        const query = {};

        // Handle status filter - if querying for Offboarded, include inactive vendors
        if (filters.status) {
            query.status = filters.status;
            if (filters.status === 'Offboarded') {
                // Explicitly include inactive vendors for Offboarded status
                query.isActive = false;
            } else {
                // For other statuses, only show active vendors
                query.isActive = true;
            }
        } else {
            // Default to active vendors only
            query.isActive = true;
        }

        if (filters.riskTier) query.riskTier = filters.riskTier;
        if (filters.industry) query.industry = filters.industry;

        if (filters.search) {
            if (!query.$and) query.$and = [];
            query.$and.push({
                $or: [
                    { name: { $regex: filters.search, $options: 'i' } },
                    { vendorCode: { $regex: filters.search, $options: 'i' } },
                    { contactName: { $regex: filters.search, $options: 'i' } },
                    { contactEmail: { $regex: filters.search, $options: 'i' } }
                ]
            });
        }

        // RBAC / Ownership filters from Controller
        if (filters._businessOwnerId) {
            if (!query.$and) query.$and = [];
            const rbacOr = [
                { internalOwner: filters._businessOwnerId },
                { businessOwnerId: filters._businessOwnerId }
            ];
            if (filters._allowedVendorIds && filters._allowedVendorIds.length > 0) {
                rbacOr.push({ _id: { $in: filters._allowedVendorIds } });
            }
            query.$and.push({ $or: rbacOr });
        }

        const page = options.page || 1;
        const limit = options.limit || 10;
        const skip = (page - 1) * limit;
        const sort = options.sort || { createdAt: -1 };

        const vendors = await this.Vendor.find(query)
            .populate('internalOwner businessOwnerId assessorId', 'name email')
            .sort(sort)
            .skip(skip)
            .limit(limit);

        // Enrich each vendor with inherent risk fields if missing (read-through
        // fallback from the latest Inherent assessment — see _enrichWithInherentRisk).
        const enrichedVendors = await Promise.all(
            vendors.map(v => this._enrichWithInherentRisk(v))
        );

        const total = await this.Vendor.countDocuments(query);

        return {
            vendors: enrichedVendors,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            }
        };
    }

    /**
     * Get all vendors in "Approved - Active" status (Live stage).
     * Supports Business Owner filtering and enriches with risk/assessment summary.
     */
    async getActiveVendors(filters = {}, userId = null, userRole = null) {
        const query = {
            vendor_status: 'Approved - Active',
            isActive: true
        };

        // RBAC: Business Owners only see their assigned vendors
        if (userRole === 'Business Owner' && userId) {
            // fetch assigned assessments
            const AssessmentModel = this.db.models.Assessment || require('../../assessments/models/Assessment')(this.db);
            const myAssignedAssessments = await AssessmentModel.distinct('vendorId', { assignedTo: userId });

            const rbacOr = [
                { businessOwnerId: userId },
                { internalOwner: userId }
            ];

            if (myAssignedAssessments && myAssignedAssessments.length > 0) {
                rbacOr.push({ _id: { $in: myAssignedAssessments } });
            }
            if (!query.$and) query.$and = [];
            query.$and.push({ $or: rbacOr });
        }

        // Optional explicit filter (only if not already filtered by Business Owner role)
        if (filters.business_owner_id && userRole !== 'Business Owner') {
            const explicitOr = [
                { businessOwnerId: filters.business_owner_id },
                { internalOwner: filters.business_owner_id }
            ];
            if (!query.$and) query.$and = [];
            query.$and.push({ $or: explicitOr });
        }

        const vendors = await this.Vendor.find(query)
            .populate('internalOwner businessOwnerId assessorId', 'name email')
            .sort({ name: 1 });

        // Enrich with risk summary and latest assessment
        const enrichedVendors = await Promise.all(vendors.map(async (vendor) => {
            const vendorObj = vendor.toObject({ virtuals: true });

            // Risk summary
            try {
                const Risk = this.db.model('Risk');
                const [totalRisks, openRisks, criticalRisks, highRisks] = await Promise.all([
                    Risk.countDocuments({ vendorId: vendor._id }),
                    Risk.countDocuments({ vendorId: vendor._id, currentStatus: { $nin: ['Resolved', 'Closed', 'Accepted'] } }),
                    Risk.countDocuments({ vendorId: vendor._id, riskLevel: 'Critical', currentStatus: { $nin: ['Resolved', 'Closed', 'Accepted'] } }),
                    Risk.countDocuments({ vendorId: vendor._id, riskLevel: 'High', currentStatus: { $nin: ['Resolved', 'Closed', 'Accepted'] } })
                ]);
                vendorObj.riskSummary = { totalRisks, openRisks, criticalRisks, highRisks };
            } catch (e) {
                vendorObj.riskSummary = { totalRisks: 0, openRisks: 0, criticalRisks: 0, highRisks: 0 };
            }

            // Latest assessment
            try {
                const Assessment = this.db.model('Assessment');
                const latest = await Assessment.findOne({ vendorId: vendor._id })
                    .sort({ completedDate: -1 })
                    .select('name status approval_decision completedDate riskLevel riskScore')
                    .lean();
                vendorObj.latestAssessment = latest || null;
            } catch (e) {
                vendorObj.latestAssessment = null;
            }

            return vendorObj;
        }));

        return {
            vendors: enrichedVendors,
            count: enrichedVendors.length
        };
    }

    async delete(id, userId) {
        // Soft Delete via State Machine (Offboarded)
        try {
            await this.vendorStateMachine.transition(id, 'Offboarded', { reason: 'Manual Delete/Offboard' }, userId);

            // Additional soft delete logic if needed (e.g. isActive=false)
            // State machine might handle it, but let's ensure here for legacy compatibility
            const vendor = await this.Vendor.findById(id);
            vendor.isActive = false;
            vendor.offboardedAt = new Date();
            vendor.offboardedBy = userId;
            await vendor.save();

            return true;
        } catch (error) {
            console.error('[VendorService] Delete error:', error);
            return false;
        }
    }

    async getUniqueContacts() {
        return this.Vendor.aggregate([
            { $match: { contactName: { $exists: true, $ne: "" } } },
            { $sort: { contactEmail: -1, lastActivityDate: -1 } }, // Prefer records with email and newer ones
            {
                $group: {
                    _id: "$contactName",
                    email: { $first: "$contactEmail" }
                }
            },
            {
                $project: {
                    _id: 0,
                    name: "$_id",
                    email: 1
                }
            },
            { $sort: { name: 1 } }
        ]);
    }
}

module.exports = VendorService;
