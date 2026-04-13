/**
 * =============================================================================
 * Risk Service (Risk Management Module)
 * =============================================================================
 * 
 * Business logic for risk management including CRUD, approval workflow, 
 * vendor visibility rules, and workflow blocking logic.
 */

class RiskService {
    constructor(db) {
        this.db = db;
        // Load models via factory pattern
        this.Risk = db.models.Risk || require('../models/Risk')(db);
        this.RiskType = db.models.RiskType || require('../models/RiskType')(db);
        this.RiskCategory = db.models.RiskCategory || require('../models/RiskCategory')(db);
        this.RiskStage = db.models.RiskStage || require('../models/RiskStage')(db);
        this.RiskComment = db.models.RiskComment || require('../models/RiskComment')(db);
        this.RiskStatusHistory = db.models.RiskStatusHistory || require('../models/RiskStatusHistory')(db);
        this.Vendor = db.models.Vendor || require('../../vendors/models/Vendor')(db);
        this.Assessment = db.models.Assessment || require('../../assessments/models/Assessment')(db);
    }

    // =========================================================================
    // Risk CRUD Operations
    // =========================================================================

    /**
     * Create a new risk (Draft state by default)
     */
    async createRisk(data, userId) {
        // Generate sequential risk ID
        const riskId = await this.Risk.generateRiskId();

        const risk = new this.Risk({
            ...data,
            riskId,
            raisedBy: userId,
            adminApprovalStatus: 'Draft',
            visibleToVendor: false,
            currentStatus: 'Identified',
            identifiedDate: new Date()
        });

        await risk.save();

        // Create initial status history
        await this.createStatusHistory(risk._id, {
            fromStatus: 'Created',
            toStatus: 'Identified',
            fromApprovalStatus: null,
            toApprovalStatus: 'Draft',
            changedBy: userId,
            changeType: 'status_change',
            reason: 'Risk created'
        });

        // Update vendor risk counts
        await this.updateVendorRiskCounts(data.vendorId);

        return risk;
    }

    /**
     * Get risk by ID with populated references
     */
    async getById(riskId, user) {
        const query = { _id: riskId, isDeleted: { $ne: true } };

        // Vendor users can only see approved risks visible to them
        if (user.role === 'Vendor') {
            query.adminApprovalStatus = 'Approved';
            query.visibleToVendor = true;
        }

        const risk = await this.Risk.findOne(query)
            .populate('vendorId', 'name contactName contactEmail')
            .populate('riskTypeId', 'name colorCode icon')
            .populate('riskCategoryId', 'name')
            .populate('raisedBy', 'name email role')
            .populate('riskOwnerId', 'name email role')
            .populate('reviewerId', 'name email role')
            .populate('approvalDetails.approvedBy', 'name email')
            .populate('approvalDetails.rejectedBy', 'name email')
            .populate('vendorResponse.respondedBy', 'name email')
            .populate('validation.validatedBy', 'name email')
            .populate('acceptance.acceptedBy', 'name email');

        return risk;
    }

    /**
     * Get risks with filtering and role-based access control
     */
    async getRisks(filters, user, pagination = { page: 1, limit: 20 }) {
        const query = { isDeleted: { $ne: true } };

        // Role-based visibility
        if (user.role === 'Vendor') {
            // Vendors only see approved risks for their vendor
            query.adminApprovalStatus = 'Approved';
            query.visibleToVendor = true;
            // Find vendor associated with user
            const vendorUser = await this.db.model('User').findById(user._id).select('vendorId');
            if (vendorUser && vendorUser.vendorId) {
                query.vendorId = vendorUser.vendorId;
            } else {
                // No vendor associated - return empty
                return { risks: [], total: 0, page: pagination.page, limit: pagination.limit };
            }
        }

        // Business Owner: only see risks for vendors they own
        if (user.role === 'Business Owner') {
            const ownedVendors = await this.Vendor.find({
                $or: [
                    { businessOwnerId: user._id },
                    { internalOwner: user._id }
                ]
            }).select('_id');
            const ownedVendorIds = ownedVendors.map(v => v._id);

            if (ownedVendorIds.length === 0) {
                return { risks: [], total: 0, page: pagination.page, limit: pagination.limit, totalPages: 0 };
            }
            query.vendorId = { $in: ownedVendorIds };
        }

        // Apply filters
        if (filters.vendorId) query.vendorId = filters.vendorId;
        if (filters.riskLevel) query.riskLevel = filters.riskLevel;
        if (filters.currentStatus) query.currentStatus = filters.currentStatus;
        if (filters.adminApprovalStatus) query.adminApprovalStatus = filters.adminApprovalStatus;
        if (filters.priority) query.priority = filters.priority;
        if (filters.isOverdue === 'true') query.isOverdue = true;
        if (filters.riskTypeId) query.riskTypeId = filters.riskTypeId;
        if (filters.raisedBy) query.raisedBy = filters.raisedBy;
        if (filters.assessmentId) query.assessmentId = filters.assessmentId;

        // Filter by Assessment Type (Virtual/Populated filter)
        // Note: This matches the 'assessmentType' in Assessment model (Initial vs Periodic/Vendor)
        if (filters.assessmentType) {
            // We need to find assessments of this type first
            const Assessment = this.db.models.Assessment || require('../../assessments/models/Assessment')(this.db);
            const assessments = await Assessment.find({ assessmentType: filters.assessmentType }).select('_id');
            const assessmentIds = assessments.map(a => a._id);
            query.assessmentId = { $in: assessmentIds };
        }

        // Filter by Vendor Status
        if (filters.vendorStatus) {
            const vendors = await this.Vendor.find({ status: filters.vendorStatus }).select('_id');
            const vendorIds = vendors.map(v => v._id);
            if (query.vendorId) {
                // Intersect with existing vendorId filter if present
                query.vendorId = { $in: vendorIds.filter(id => id.toString() === query.vendorId.toString()) };
            } else {
                query.vendorId = { $in: vendorIds };
            }
        }

        // Search filter
        if (filters.search) {
            query.$or = [
                { riskId: { $regex: filters.search, $options: 'i' } },
                { title: { $regex: filters.search, $options: 'i' } },
                { description: { $regex: filters.search, $options: 'i' } }
            ];
        }

        // Date range filter
        if (filters.fromDate || filters.toDate) {
            query.identifiedDate = {};
            if (filters.fromDate) query.identifiedDate.$gte = new Date(filters.fromDate);
            if (filters.toDate) query.identifiedDate.$lte = new Date(filters.toDate);
        }

        const skip = (pagination.page - 1) * pagination.limit;

        const [risks, total] = await Promise.all([
            this.Risk.find(query)
                .populate('vendorId', 'name vendor_status status')
                .populate('riskTypeId', 'name colorCode')
                .populate('riskCategoryId', 'name')
                .populate('raisedBy', 'name')
                .populate('assessmentId', 'name assessmentType')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(pagination.limit),
            this.Risk.countDocuments(query)
        ]);

        return {
            risks,
            total,
            page: pagination.page,
            limit: pagination.limit,
            totalPages: Math.ceil(total / pagination.limit)
        };
    }

    /**
     * Update risk (only by authorized users)
     */
    async updateRisk(riskId, updateData, userId) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) throw new Error('Risk not found');

        // Remove fields that shouldn't be updated directly
        delete updateData.riskId;
        delete updateData.adminApprovalStatus;
        delete updateData.visibleToVendor;
        delete updateData.raisedBy;

        Object.assign(risk, updateData);
        await risk.save();

        return risk;
    }

    /**
     * Soft delete risk
     */
    async deleteRisk(riskId, userId) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) throw new Error('Risk not found');

        risk.isDeleted = true;
        risk.deletedAt = new Date();
        risk.deletedBy = userId;
        await risk.save();

        await this.updateVendorRiskCounts(risk.vendorId);

        return risk;
    }

    // =========================================================================
    // Two-Stage Approval Workflow
    // =========================================================================

    /**
     * Submit risk for admin approval
     */
    async submitForApproval(riskId, userId) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) throw new Error('Risk not found');
        if (risk.adminApprovalStatus !== 'Draft') {
            throw new Error('Risk is not in Draft status');
        }

        const previousStatus = risk.adminApprovalStatus;
        risk.adminApprovalStatus = 'Pending Admin Review';
        await risk.save();

        await this.createStatusHistory(riskId, {
            fromStatus: risk.currentStatus,
            toStatus: risk.currentStatus,
            fromApprovalStatus: previousStatus,
            toApprovalStatus: 'Pending Admin Review',
            changedBy: userId,
            changeType: 'approval_change',
            reason: 'Submitted for admin review'
        });

        return risk;
    }

    /**
     * Admin approves risk (makes it visible to vendor)
     */
    async approveRisk(riskId, userId, notes = null) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) throw new Error('Risk not found');
        if (risk.adminApprovalStatus === 'Approved') {
            throw new Error('Risk is already approved');
        }

        const previousStatus = risk.adminApprovalStatus;
        risk.adminApprovalStatus = 'Approved';
        risk.visibleToVendor = true;
        risk.currentStatus = 'Awaiting Vendor Response';
        risk.approvalDetails = {
            approvedAt: new Date(),
            approvedBy: userId
        };
        await risk.save();

        await this.createStatusHistory(riskId, {
            fromStatus: 'Identified',
            toStatus: 'Awaiting Vendor Response',
            fromApprovalStatus: previousStatus,
            toApprovalStatus: 'Approved',
            changedBy: userId,
            changeType: 'approval_change',
            reason: notes || 'Risk approved by admin'
        });

        await this.updateVendorRiskCounts(risk.vendorId);

        return risk;
    }

    /**
     * Admin rejects risk (remains invisible to vendor)
     */
    async rejectRisk(riskId, userId, reason) {
        if (!reason) throw new Error('Rejection reason is required');

        const risk = await this.Risk.findById(riskId);
        if (!risk) throw new Error('Risk not found');

        const previousStatus = risk.adminApprovalStatus;
        risk.adminApprovalStatus = 'Rejected';
        risk.visibleToVendor = false;
        risk.approvalDetails = {
            ...risk.approvalDetails,
            rejectedAt: new Date(),
            rejectedBy: userId,
            rejectionReason: reason
        };
        await risk.save();

        await this.createStatusHistory(riskId, {
            fromStatus: risk.currentStatus,
            toStatus: risk.currentStatus,
            fromApprovalStatus: previousStatus,
            toApprovalStatus: 'Rejected',
            changedBy: userId,
            changeType: 'rejection',
            reason
        });

        return risk;
    }

    /**
     * Admin accepts risk (formal risk acceptance without remediation)
     */
    async acceptRisk(riskId, userId, justification, conditions, reviewDate) {
        if (!justification || justification.length < 50) {
            throw new Error('Acceptance justification must be at least 50 characters');
        }

        const risk = await this.Risk.findById(riskId);
        if (!risk) throw new Error('Risk not found');

        const previousStatus = risk.currentStatus;
        risk.riskTreatment = 'Accept';
        risk.currentStatus = 'Accepted';
        risk.acceptance = {
            isAccepted: true,
            justification,
            conditions,
            reviewDate: reviewDate ? new Date(reviewDate) : null,
            acceptedAt: new Date(),
            acceptedBy: userId
        };
        await risk.save();

        await this.createStatusHistory(riskId, {
            fromStatus: previousStatus,
            toStatus: 'Accepted',
            changedBy: userId,
            changeType: 'acceptance',
            reason: justification
        });

        await this.updateVendorRiskCounts(risk.vendorId);

        return risk;
    }

    // =========================================================================
    // Vendor Response & Remediation
    // =========================================================================

    /**
     * Vendor responds to risk with remediation plan
     */
    async vendorRespond(riskId, userId, responseData) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) throw new Error('Risk not found');
        if (!risk.visibleToVendor) throw new Error('Risk not visible to vendor');

        const previousStatus = risk.currentStatus;
        risk.vendorResponse = {
            responseMessage: responseData.responseMessage,
            remediationPlan: responseData.remediationPlan,
            targetCompletionDate: responseData.targetCompletionDate,
            respondedAt: new Date(),
            respondedBy: userId
        };
        risk.currentStatus = 'In Remediation';
        await risk.save();

        await this.createStatusHistory(riskId, {
            fromStatus: previousStatus,
            toStatus: 'In Remediation',
            changedBy: userId,
            changeType: 'response',
            reason: 'Vendor submitted response and remediation plan'
        });

        return risk;
    }

    /**
     * Vendor marks risk as ready for validation
     */
    async markReadyForValidation(riskId, userId, notes) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) throw new Error('Risk not found');

        const previousStatus = risk.currentStatus;
        risk.currentStatus = 'Pending Validation';
        await risk.save();

        await this.createStatusHistory(riskId, {
            fromStatus: previousStatus,
            toStatus: 'Pending Validation',
            changedBy: userId,
            changeType: 'status_change',
            reason: notes || 'Vendor marked as ready for validation'
        });

        return risk;
    }

    /**
     * Assessor validates and resolves risk
     */
    async validateAndResolve(riskId, userId, validationNotes, residualRiskData = null) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) throw new Error('Risk not found');

        const previousStatus = risk.currentStatus;
        risk.currentStatus = 'Resolved';
        risk.closedDate = new Date();
        risk.validation = {
            isValidated: true,
            validationNotes,
            validatedAt: new Date(),
            validatedBy: userId
        };

        // Update residual risk if provided
        if (residualRiskData) {
            risk.residualImpact = residualRiskData.impact;
            risk.residualLikelihood = residualRiskData.likelihood;
        }

        await risk.save();

        await this.createStatusHistory(riskId, {
            fromStatus: previousStatus,
            toStatus: 'Resolved',
            changedBy: userId,
            changeType: 'validation',
            reason: validationNotes || 'Fix validated and risk resolved'
        });

        await this.updateVendorRiskCounts(risk.vendorId);

        return risk;
    }

    /**
     * Reopen a resolved/accepted risk
     */
    async reopenRisk(riskId, userId, reason) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) throw new Error('Risk not found');
        if (!['Resolved', 'Accepted', 'Closed'].includes(risk.currentStatus)) {
            throw new Error('Only resolved, accepted, or closed risks can be reopened');
        }

        const previousStatus = risk.currentStatus;
        risk.currentStatus = 'Reopened';
        risk.closedDate = null;
        await risk.save();

        await this.createStatusHistory(riskId, {
            fromStatus: previousStatus,
            toStatus: 'Reopened',
            changedBy: userId,
            changeType: 'status_change',
            reason: reason || 'Risk reopened'
        });

        await this.updateVendorRiskCounts(risk.vendorId);

        return risk;
    }

    // =========================================================================
    // Status History & Comments
    // =========================================================================

    async createStatusHistory(riskId, data) {
        const history = new this.RiskStatusHistory({
            riskId,
            ...data
        });
        return await history.save();
    }

    async getStatusHistory(riskId) {
        return await this.RiskStatusHistory.find({ riskId })
            .populate('changedBy', 'name email role')
            .sort({ createdAt: 1 });
    }

    async addComment(riskId, userId, commentData) {
        const comment = new this.RiskComment({
            riskId,
            comment: commentData.comment,
            isInternal: commentData.isInternal !== false, // Default to internal
            createdBy: userId,
            attachments: commentData.attachments || []
        });
        return await comment.save();
    }

    async getComments(riskId, user) {
        const query = { riskId, isDeleted: { $ne: true } };

        // Vendors can only see public comments
        if (user.role === 'Vendor') {
            query.isInternal = false;
        }

        return await this.RiskComment.find(query)
            .populate('createdBy', 'name email role')
            .sort({ createdAt: -1 });
    }

    // =========================================================================
    // Analytics & Stats
    // =========================================================================

    async getRiskStats(filters = {}) {
        const query = { isDeleted: { $ne: true } };
        if (filters.vendorId) query.vendorId = filters.vendorId;
        if (filters.assessmentId) query.assessmentId = filters.assessmentId;

        const [
            total,
            byLevel,
            byStatus,
            byApproval,
            overdueCount,
            pendingApproval,
            assessment
        ] = await Promise.all([
            this.Risk.countDocuments(query),
            this.Risk.aggregate([
                { $match: { ...query, adminApprovalStatus: 'Approved' } },
                { $group: { _id: '$riskLevel', count: { $sum: 1 } } }
            ]),
            this.Risk.aggregate([
                { $match: { ...query, adminApprovalStatus: 'Approved' } },
                { $group: { _id: '$currentStatus', count: { $sum: 1 } } }
            ]),
            this.Risk.aggregate([
                { $match: query },
                { $group: { _id: '$adminApprovalStatus', count: { $sum: 1 } } }
            ]),
            this.Risk.countDocuments({ ...query, isOverdue: true, currentStatus: { $nin: ['Resolved', 'Accepted', 'Closed'] } }),
            this.Risk.countDocuments({ ...query, adminApprovalStatus: { $in: ['Draft', 'Pending Admin Review'] } }),
            filters.assessmentId ? this.db.model('Assessment').findById(filters.assessmentId) : null
        ]);

        const stats = {
            total,
            byLevel: this.aggregateToObject(byLevel),
            byStatus: this.aggregateToObject(byStatus),
            byApproval: this.aggregateToObject(byApproval),
            overdue: overdueCount,
            pendingApproval,
            questionnaireFlags: 0
        };

        // If assessment provided, add flagged items to stats if not already covered by formal risks
        if (assessment && assessment.responses) {
            const flaggedResponses = assessment.responses.filter(r => r.status === 'Flagged');
            stats.questionnaireFlags = flaggedResponses.length;
            
            // Integrate severity levels into byLevel breakdown if they exist
            flaggedResponses.forEach(r => {
                if (r.severity) {
                    if (!stats.byLevel[r.severity]) stats.byLevel[r.severity] = 0;
                    stats.byLevel[r.severity]++;
                }
            });
        }

        return stats;
    }

    /**
     * Get pending approval queue for admins
     */
    async getPendingApproval(pagination = { page: 1, limit: 20 }) {
        const query = {
            isDeleted: { $ne: true },
            adminApprovalStatus: { $in: ['Draft', 'Pending Admin Review'] }
        };

        const skip = (pagination.page - 1) * pagination.limit;

        const [risks, total] = await Promise.all([
            this.Risk.find(query)
                .populate('vendorId', 'name')
                .populate('riskTypeId', 'name colorCode')
                .populate('raisedBy', 'name email')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(pagination.limit),
            this.Risk.countDocuments(query)
        ]);

        return { risks, total, page: pagination.page, limit: pagination.limit };
    }

    // =========================================================================
    // Vendor Workflow Integration
    // =========================================================================

    /**
     * Check if vendor can progress past Risk Management stage
     * Returns blocking risks if any Critical/High are unresolved and unaccepted
     */
    async checkVendorWorkflowBlocking(vendorId) {
        const blockingRisks = await this.Risk.find({
            vendorId,
            isDeleted: { $ne: true },
            adminApprovalStatus: 'Approved',
            riskLevel: { $in: ['Critical', 'High'] },
            currentStatus: { $nin: ['Resolved', 'Accepted', 'Closed'] }
        }).select('riskId title riskLevel currentStatus');

        // Also check for any unapproved draft risks
        const draftRisks = await this.Risk.find({
            vendorId,
            isDeleted: { $ne: true },
            adminApprovalStatus: { $in: ['Draft', 'Pending Admin Review'] }
        }).select('riskId title adminApprovalStatus');

        return {
            canProgress: blockingRisks.length === 0 && draftRisks.length === 0,
            blockingRisks,
            draftRisks,
            message: blockingRisks.length > 0
                ? `Cannot progress: ${blockingRisks.length} Critical/High risks are still open`
                : draftRisks.length > 0
                    ? `Cannot progress: ${draftRisks.length} risks pending approval`
                    : 'Vendor can progress'
        };
    }

    /**
     * Update vendor's risk count fields
     */
    async updateVendorRiskCounts(vendorId) {
        const counts = await this.Risk.aggregate([
            { $match: { vendorId: vendorId, isDeleted: { $ne: true }, adminApprovalStatus: 'Approved' } },
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    critical: { $sum: { $cond: [{ $eq: ['$riskLevel', 'Critical'] }, 1, 0] } },
                    high: { $sum: { $cond: [{ $eq: ['$riskLevel', 'High'] }, 1, 0] } },
                    open: { $sum: { $cond: [{ $nin: ['$currentStatus', ['Resolved', 'Accepted', 'Closed']] }, 1, 0] } }
                }
            }
        ]);

        const data = counts[0] || { total: 0, critical: 0, high: 0, open: 0 };

        await this.Vendor.findByIdAndUpdate(vendorId, {
            hasRisks: data.total > 0,
            totalRisks: data.total,
            criticalRisksCount: data.critical,
            highRisksCount: data.high,
            openRisksCount: data.open
        });
    }

    // =========================================================================
    // Helpers
    // =========================================================================

    aggregateToObject(arr) {
        const obj = {};
        arr.forEach(item => {
            obj[item._id || 'null'] = item.count;
        });
        return obj;
    }
}

module.exports = RiskService;
