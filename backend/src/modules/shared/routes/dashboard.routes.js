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
        const RiskFactory = require('../../risks/models/Risk');

        const models = {
            Vendor: VendorFactory(db),
            Assessment: AssessmentFactory(db),
            User: UserFactory(db),
            AuditLog: AuditLogFactory(db),
            Questionnaire: QuestionnaireFactory(db),
            Risk: RiskFactory(db)
        };
        const { Vendor, Assessment, User, AuditLog, Questionnaire, Risk } = models;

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

            // 9. Risk Analytics
            let riskAnalytics = {
                totalRisks: 0,
                openRisks: 0,
                byStage: [],
                byType: [],
                byPriority: [],
                recentCritical: [],
                avgRiskScore: 0,
                overdueCount: 0
            };

            try {
                // Total and Open Risks
                const totalRisks = await Risk.countDocuments({ isActive: true });
                const openRisks = await Risk.countDocuments({
                    isActive: true,
                    stageKey: { $nin: ['resolved', 'closed', 'accepted'] }
                });

                // Risks by Stage
                const risksByStage = await Risk.aggregate([
                    { $match: { isActive: true } },
                    { $group: { _id: '$stageKey', count: { $sum: 1 } } },
                    { $sort: { count: -1 } }
                ]);

                // Risks by Type
                const risksByType = await Risk.aggregate([
                    { $match: { isActive: true } },
                    { $group: { _id: '$riskType', count: { $sum: 1 } } },
                    { $sort: { count: -1 } },
                    { $limit: 10 }
                ]);

                // Risks by Priority
                const risksByPriority = await Risk.aggregate([
                    { $match: { isActive: true } },
                    { $group: { _id: '$priority', count: { $sum: 1 } } }
                ]);

                // Average Risk Score
                const avgRiskScoreResult = await Risk.aggregate([
                    { $match: { isActive: true, riskScore: { $ne: null } } },
                    { $group: { _id: null, avg: { $avg: '$riskScore' } } }
                ]);

                // Overdue Risks
                const overdueCount = await Risk.countDocuments({
                    isActive: true,
                    stageKey: { $nin: ['resolved', 'closed', 'accepted'] },
                    targetResolutionDate: { $lt: new Date() }
                });

                // Recent Critical/High Risks
                const recentCritical = await Risk.find({
                    isActive: true,
                    priority: { $in: ['Critical', 'High'] }
                })
                    .populate('vendorId', 'name')
                    .sort({ createdAt: -1 })
                    .limit(5)
                    .select('title priority riskScore vendorId stageKey createdAt');

                riskAnalytics = {
                    totalRisks,
                    openRisks,
                    byStage: risksByStage,
                    byType: risksByType,
                    byPriority: risksByPriority,
                    recentCritical: recentCritical.map(r => ({
                        _id: r._id,
                        title: r.title,
                        priority: r.priority,
                        riskScore: r.riskScore,
                        vendor: r.vendorId?.name || 'N/A',
                        stage: r.stageKey,
                        createdAt: r.createdAt
                    })),
                    avgRiskScore: Math.round(avgRiskScoreResult[0]?.avg || 0),
                    overdueCount
                };
            } catch (riskError) {
                console.log('Risk analytics collection may not exist yet:', riskError.message);
            }

            // 10. Vendor Status Distribution (lifecycle chart)
            const vendorsByStatus = await Vendor.aggregate([
                { $match: { isActive: true } },
                { $group: { _id: '$vendor_status', count: { $sum: 1 } } },
                { $sort: { count: -1 } }
            ]);

            // 11. Assessment Approval Metrics
            let approvalMetrics = { avgApprovalTimeDays: 0, approvalRate: 0, rejectedCount: 0, conditionalCount: 0, totalDecided: 0 };
            try {
                const approvedAssessments = await Assessment.find({
                    approval_decision: { $in: ['Approved', 'Approved with Conditions'] },
                    approved_at: { $ne: null },
                    reviewStartedDate: { $ne: null }
                }).select('reviewStartedDate approved_at approval_decision');

                const rejectedCount = await Assessment.countDocuments({ approval_decision: 'Rejected' });
                const conditionalCount = await Assessment.countDocuments({ approval_decision: 'Approved with Conditions' });
                const totalDecided = approvedAssessments.length + rejectedCount;

                // Calculate average approval time in days
                let totalDays = 0;
                let validCount = 0;
                for (const a of approvedAssessments) {
                    if (a.reviewStartedDate && a.approved_at) {
                        const diffMs = new Date(a.approved_at).getTime() - new Date(a.reviewStartedDate).getTime();
                        totalDays += diffMs / (1000 * 60 * 60 * 24);
                        validCount++;
                    }
                }

                approvalMetrics = {
                    avgApprovalTimeDays: validCount > 0 ? Math.round((totalDays / validCount) * 10) / 10 : 0,
                    approvalRate: totalDecided > 0 ? Math.round((approvedAssessments.length / totalDecided) * 100) : 0,
                    rejectedCount,
                    conditionalCount,
                    totalDecided
                };
            } catch (approvalErr) {
                console.log('Approval metrics calculation error:', approvalErr.message);
            }

            // 12. Live Vendor Summary (active vendors dashboard widget)
            let liveVendorSummary = { activeVendorCount: 0, openRisksForActive: 0, pendingRemediationCount: 0 };
            try {
                const activeVendors = await Vendor.find({ vendor_status: 'Approved - Active', isActive: true }).select('_id');
                const activeVendorIds = activeVendors.map(v => v._id);

                const openRisksForActive = await Risk.countDocuments({
                    vendorId: { $in: activeVendorIds },
                    isActive: true,
                    stageKey: { $nin: ['resolved', 'closed', 'accepted'] }
                });

                const pendingRemediationCount = await Risk.countDocuments({
                    vendorId: { $in: activeVendorIds },
                    isActive: true,
                    stageKey: { $in: ['mitigation', 'remediation_in_progress', 'pending_vendor_response'] }
                });

                liveVendorSummary = {
                    activeVendorCount: activeVendors.length,
                    openRisksForActive,
                    pendingRemediationCount
                };
            } catch (lvErr) {
                console.log('Live vendor summary error:', lvErr.message);
            }

            dashboardData = {
                ...dashboardData,
                users: { total: totalUsers },
                vendors: {
                    total: totalVendors,
                    byRisk: vendorsByRisk,
                    byStatus: vendorsByStatus,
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
                    pendingReviews: await Assessment.countDocuments({ status: { $in: ['Submitted', 'Under Review', 'Pending Approval'] } }),
                    byStatus: assessmentsByStatus,
                    workload: assessorWorkload,
                    riskTrend: [] // Placeholder
                },
                risks: riskAnalytics,
                approvalMetrics,
                liveVendorSummary,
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
            // Only show assessments where BO still needs to act (Inherent Risk stage)
            const pendingAssessments = await Assessment.find({
                assignedTo: req.user._id,
                status: { $in: ['Sent', 'In Progress', 'Returned', 'Draft'] },
                current_stage: 'Inherent Risk'
            })
                .populate('vendorId', 'name')
                .populate('questionnaireId', 'title')
                .sort({ dueDate: 1 });

            // Count completed = inherent risk done OR overall assessment completed
            const myCompleted = await Assessment.countDocuments({
                assignedTo: req.user._id,
                $or: [
                    { status: { $in: ['Submitted', 'Approved', 'Completed', 'Rejected'] } },
                    { 'inherentRisk.status': 'Complete' }
                ]
            });

            // Assessments awaiting vendor response
            const awaitingVendorAssessments = await Assessment.find({
                assignedTo: req.user._id,
                current_stage: 'Vendor Questionnaire'
            })
                .populate('vendorId', 'name')
                .populate('questionnaireId', 'title')
                .sort({ dueDate: 1 });

            dashboardData = {
                ...dashboardData,
                myPendingTasks: pendingAssessments,
                myCompletedTasks: myCompleted,
                myAwaitingVendor: awaitingVendorAssessments
            };
        }
        else if (userRole === 'Risk Manager' || userRole === 'Assessor') {
            const totalVendors = await Vendor.countDocuments({ isActive: true });
            const totalAssessments = await Assessment.countDocuments({});
            const pendingReviews = await Assessment.countDocuments({ status: { $in: ['Submitted', 'Under Review', 'Pending Approval'] } });

            // Assessments waiting for assessor attention. Include both 'Submitted' and
            // 'Under Review' globally: the detail page auto-transitions Submitted → Under
            // Review on first open and stamps reviewedBy, so filtering Under Review by
            // reviewedBy would hide assessments first opened by another assessor/admin.
            const myPendingTasks = await Assessment.find({
                $or: [
                    { assignedTo: req.user._id, status: { $in: ['Sent', 'In Progress'] } },
                    { status: { $in: ['Submitted', 'Under Review'] } }
                ]
            })
                .populate('vendorId', 'name')
                .populate('questionnaireId', 'title')
                .sort({ dueDate: 1 })
                .limit(20);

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

            // PENDING COUNTS (For Stat Cards)
            const myPendingCount = await Assessment.countDocuments({
                $or: [
                    { assignedTo: req.user._id, status: { $in: ['Sent', 'In Progress'] } },
                    { status: { $in: ['Submitted', 'Under Review'] } }
                ]
            });

            // Completed Reviews by this Assessor
            const reviewedByMe = await Assessment.find({
                reviewedBy: req.user._id,
                status: { $in: ['Pending Approval', 'Approved', 'Rejected', 'Completed'] }
            })
                .populate('vendorId', 'name')
                .populate('questionnaireId', 'title')
                .sort({ updatedAt: -1 })
                .limit(10);

            const reviewedByMeCount = await Assessment.countDocuments({
                reviewedBy: req.user._id,
                status: { $in: ['Pending Approval', 'Approved', 'Rejected', 'Completed'] }
            });

            // Assigned Vendors (Vendors where this user is internal owner)
            const assignedVendors = await Vendor.countDocuments({ internalOwner: req.user._id, isActive: true });

            dashboardData = {
                ...dashboardData,
                vendors: { total: totalVendors, byRisk: vendorsByRisk },
                assessments: { total: totalAssessments, pendingReviews, byStatus: assessmentsByStatus, myAssessments: myAssessmentsCount },
                myPendingTasks,
                myPendingCount,
                reviewedByMe,
                reviewedByMeCount,
                assignedVendors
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

// GET /api/dashboard/activity — recent activity feed
router.get('/activity', async (req, res) => {
    try {
        const AuditLog = require('../models/AuditLog')(req.db);
        const limit = Math.min(parseInt(req.query.limit) || 15, 50);

        const logs = await AuditLog.find({
            action: {
                $in: [
                    'VENDOR_CREATE', 'VENDOR_STATUS_CHANGE', 'VENDOR_OFFBOARDED',
                    'ASSESSMENT_CREATE', 'ASSESSMENT_SUBMIT', 'ASSESSMENT_APPROVE', 'ASSESSMENT_REJECT',
                    'RISK_CREATE', 'RISK_APPROVE', 'RISK_REJECT', 'RISK_VALIDATION',
                    'USER_CREATE', 'USER_INVITE'
                ]
            }
        })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();

        res.json({
            success: true,
            data: logs.map(l => ({
                _id: l._id,
                action: l.action,
                description: l.description || '',
                userEmail: l.userEmail,
                userName: l.userName || l.userEmail,
                resourceType: l.resourceType,
                resourceId: l.resourceId,
                createdAt: l.createdAt
            }))
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
