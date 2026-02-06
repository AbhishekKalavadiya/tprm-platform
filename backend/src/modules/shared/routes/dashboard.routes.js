/**
 * =============================================================================
 * Dashboard Routes (Shared Module)
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard } = require('../../../security/middleware/AuthGuard');

router.use(TenantResolver);
router.use(AuthGuard);

router.get('/', async (req, res) => {
    try {
        const db = req.db;

        // Load Factories from respective modules
        const UserFactory = require('../../access_control/models/User');
        const VendorFactory = require('../../vendors/models/Vendor');
        const AssessmentFactory = require('../../assessments/models/Assessment');
        const AuditLogFactory = require('../models/AuditLog');
        const QuestionnaireFactory = require('../../assessments/models/Questionnaire');

        const models = {
            Vendor: VendorFactory(db),
            Assessment: AssessmentFactory(db),
            User: UserFactory(db),
            AuditLog: AuditLogFactory(db),
            Questionnaire: QuestionnaireFactory(db)
        };
        const { Vendor, Assessment, User, AuditLog, Questionnaire } = models;

        const userRole = req.user.role;
        let dashboardData = { role: userRole, user: { name: req.user.name, email: req.user.email } };

        if (userRole === 'Administrator') {
            // 1. Basic Counts
            const totalUsers = await User.countDocuments({ isActive: true });
            const totalVendors = await Vendor.countDocuments({ isActive: true });
            const totalAssessments = await Assessment.countDocuments({});

            // 2. Vendors by Risk Tier
            const vendorsByRisk = await Vendor.aggregate([
                { $match: { isActive: true } },
                { $group: { _id: '$riskTier', count: { $sum: 1 } } }
            ]);

            // 3. Vendors by Industry
            const vendorsByIndustry = await Vendor.aggregate([
                { $match: { isActive: true } },
                { $group: { _id: '$industry', count: { $sum: 1 } } },
                { $sort: { count: -1 } }
            ]);

            // 4. Vendors by Internal Owner
            const vendorsByOwner = await Vendor.aggregate([
                { $match: { isActive: true, internalOwner: { $ne: null } } },
                { $group: { _id: '$internalOwner', count: { $sum: 1 } } },
                { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'owner' } },
                { $unwind: '$owner' },
                { $project: { name: '$owner.name', count: 1 } },
                { $sort: { count: -1 } },
                { $limit: 10 }
            ]);

            // 5. Assessments by Status
            const assessmentsByStatus = await Assessment.aggregate([
                { $group: { _id: '$status', count: { $sum: 1 } } }
            ]);

            // 6. Assessor Workload (Active Assessments)
            const assessorWorkload = await Assessment.aggregate([
                { $match: { status: { $in: ['In Progress', 'Under Review', 'Sent'] }, assignedTo: { $ne: null } } },
                { $group: { _id: '$assignedTo', count: { $sum: 1 } } },
                { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'assignee' } },
                { $unwind: '$assignee' },
                { $project: { name: '$assignee.name', count: 1 } },
                { $sort: { count: -1 } },
                { $limit: 10 }
            ]);

            // 7. Recent Activity
            const recentActivity = await AuditLog.find({}).populate('userId', 'name').sort({ createdAt: -1 }).limit(10);

            // 8. Executive Summary Calculations
            const vendorStats = await Vendor.aggregate([
                { $match: { isActive: true } },
                {
                    $group: {
                        _id: null,
                        totalSpend: { $sum: '$contract.value' },
                        avgRiskScore: { $avg: '$riskScore' },
                        criticalCount: {
                            $sum: { $cond: [{ $eq: ['$riskTier', 'Critical'] }, 1, 0] }
                        }
                    }
                }
            ]);

            const stats = vendorStats[0] || { totalSpend: 0, avgRiskScore: 0, criticalCount: 0 };

            dashboardData = {
                ...dashboardData,
                users: { total: totalUsers },
                vendors: {
                    total: totalVendors,
                    byRisk: vendorsByRisk,
                    byIndustry: vendorsByIndustry,
                    byOwner: vendorsByOwner,
                    executiveSummary: {
                        totalSpend: stats.totalSpend,
                        avgRiskScore: Math.round(stats.avgRiskScore || 0),
                        criticalVendorRate: totalVendors > 0 ? Math.round((stats.criticalCount / totalVendors) * 100) : 0,
                        activeCampaigns: 0 // Placeholder
                    },
                    heatMapData: [] // Placeholder for now
                },
                assessments: {
                    total: totalAssessments,
                    byStatus: assessmentsByStatus,
                    workload: assessorWorkload,
                    riskTrend: [] // Placeholder
                },
                recentActivity
            };
        }
        else if (userRole === 'Vendor') {
            // Vendor specific logic (simplified for migration)
            const vendors = await Vendor.find({
                $or: [{ contactEmail: req.user.email }, req.user.vendorId ? { _id: req.user.vendorId } : null].filter(Boolean)
            });
            const vendorIds = vendors.map(v => v._id);
            const myAssessments = await Assessment.find({ vendorId: { $in: vendorIds }, assessmentType: 'Vendor' }).sort({ createdAt: -1 });

            // Calculate pending and completed counts
            const pendingCount = myAssessments.filter(a => ['Sent', 'In Progress', 'Returned'].includes(a.status)).length;
            const completedCount = myAssessments.filter(a => ['Submitted', 'Approved', 'Completed'].includes(a.status)).length;

            dashboardData = { ...dashboardData, assessments: { list: myAssessments, total: myAssessments.length, pending: pendingCount, completed: completedCount } };
        }
        else if (userRole === 'Business Owner') {
            const pendingAssessments = await Assessment.find({
                assignedTo: req.user._id,
                status: { $in: ['Sent', 'In Progress', 'Returned', 'Draft'] }
            })
                .populate('vendorId', 'name')
                .populate('questionnaireId', 'title')
                .sort({ dueDate: 1 });

            const myCompleted = await Assessment.countDocuments({
                assignedTo: req.user._id,
                status: { $in: ['Submitted', 'Approved', 'Completed', 'Rejected'] }
            });

            dashboardData = {
                ...dashboardData,
                myPendingTasks: pendingAssessments,
                myCompletedTasks: myCompleted
            };
        }
        else if (userRole === 'Risk Manager' || userRole === 'Assessor') {
            const totalVendors = await Vendor.countDocuments({ isActive: true });
            const totalAssessments = await Assessment.countDocuments({});
            const pendingReviews = await Assessment.countDocuments({ status: { $in: ['Submitted', 'Under Review', 'Pending Approval'] } });

            const myPendingTasks = await Assessment.find({
                $or: [
                    { assignedTo: req.user._id, status: { $in: ['Sent', 'In Progress'] } },
                    { reviewedBy: req.user._id, status: 'Under Review' } // If explicitly assigned for review
                ]
            })
                .populate('vendorId', 'name')
                .populate('questionnaireId', 'title')
                .limit(10);

            // Vendors by Risk
            const vendorsByRisk = await Vendor.aggregate([
                { $match: { isActive: true } },
                { $group: { _id: '$riskTier', count: { $sum: 1 } } }
            ]);

            // Assessments by Status
            const assessmentsByStatus = await Assessment.aggregate([
                { $group: { _id: '$status', count: { $sum: 1 } } }
            ]);

            // My Assessments count
            const myAssessmentsCount = await Assessment.countDocuments({ assignedTo: req.user._id });

            dashboardData = {
                ...dashboardData,
                vendors: { total: totalVendors, byRisk: vendorsByRisk },
                assessments: { total: totalAssessments, pendingReviews, byStatus: assessmentsByStatus, myAssessments: myAssessmentsCount },
                myPendingTasks
            };
        }
        else {
            // Default View
            const totalVendors = await Vendor.countDocuments({ isActive: true });
            dashboardData = { ...dashboardData, vendors: { total: totalVendors } };
        }

        res.json({ success: true, data: dashboardData });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
