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

    async getById(id) {
        return this.Vendor.findById(id)
            .populate('internalOwner businessOwnerId assessorId', 'name email')
            .populate('statusHistory.changedBy', 'name');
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

        const total = await this.Vendor.countDocuments(query);

        return {
            vendors,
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
