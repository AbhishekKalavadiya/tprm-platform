/**
 * =============================================================================
 * Dashboard Routes - Statistics and overview data
 * =============================================================================
 * 
 * Provides role-based dashboard statistics:
 * - Admin: Full overview of all stats
 * - Risk Manager: Vendor and assessment stats
 * - Reviewer: Pending reviews
 * - Vendor: Own assessment status
 * - Others: General stats
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const { User, Vendor, Assessment, Questionnaire, AuditLog } = require('../models');
const { protect } = require('../middleware/auth');

router.use(protect);

// GET /api/dashboard - Get dashboard statistics based on role
router.get('/', async (req, res) => {
    try {
        const tenantId = req.tenantId;
        const userRole = req.user.role;

        // Base stats for all users
        let dashboardData = {
            role: userRole,
            user: { name: req.user.name, email: req.user.email }
        };

        // Admin gets full stats
        if (userRole === 'Administrator') {
            // User stats
            const totalUsers = await User.countDocuments({ tenantId, isActive: true });
            const usersByRole = await User.aggregate([
                { $match: { tenantId: req.user.tenantId, isActive: true } },
                { $group: { _id: '$role', count: { $sum: 1 } } }
            ]);

            // Vendor stats
            const totalVendors = await Vendor.countDocuments({ tenantId, isActive: true });
            const vendorsByStatus = await Vendor.aggregate([
                { $match: { tenantId: req.user.tenantId, isActive: true } },
                { $group: { _id: '$status', count: { $sum: 1 } } }
            ]);
            const vendorsByRisk = await Vendor.aggregate([
                { $match: { tenantId: req.user.tenantId, isActive: true } },
                { $group: { _id: '$riskTier', count: { $sum: 1 } } }
            ]);

            // Assessment stats
            const totalAssessments = await Assessment.countDocuments({ tenantId });
            const assessmentsByStatus = await Assessment.aggregate([
                { $match: { tenantId: req.user.tenantId } },
                { $group: { _id: '$status', count: { $sum: 1 } } }
            ]);
            const pendingReviews = await Assessment.countDocuments({ tenantId, status: 'Submitted' });
            const overdueAssessments = await Assessment.countDocuments({
                tenantId,
                dueDate: { $lt: new Date() },
                status: { $nin: ['Approved', 'Rejected', 'Closed'] }
            });

            // Questionnaire stats
            const totalQuestionnaires = await Questionnaire.countDocuments({ tenantId, isActive: true });

            // Recent activity
            const recentActivity = await AuditLog.find({ tenantId })
                .populate('userId', 'name')
                .sort({ createdAt: -1 })
                .limit(10);

            dashboardData = {
                ...dashboardData,
                users: { total: totalUsers, byRole: usersByRole },
                vendors: { total: totalVendors, byStatus: vendorsByStatus, byRisk: vendorsByRisk },
                assessments: {
                    total: totalAssessments,
                    byStatus: assessmentsByStatus,
                    pendingReviews,
                    overdue: overdueAssessments
                },
                questionnaires: { total: totalQuestionnaires },
                recentActivity
            };

        } else if (userRole === 'Risk Manager') {
            // Vendor and assessment focused stats
            const totalVendors = await Vendor.countDocuments({ tenantId, isActive: true });
            const vendorsByRisk = await Vendor.aggregate([
                { $match: { tenantId: req.user.tenantId, isActive: true } },
                { $group: { _id: '$riskTier', count: { $sum: 1 } } }
            ]);

            const totalAssessments = await Assessment.countDocuments({ tenantId });
            const assessmentsByStatus = await Assessment.aggregate([
                { $match: { tenantId: req.user.tenantId } },
                { $group: { _id: '$status', count: { $sum: 1 } } }
            ]);
            const pendingReviews = await Assessment.countDocuments({ tenantId, status: 'Submitted' });

            // My initiated assessments
            const myAssessments = await Assessment.countDocuments({
                tenantId,
                initiatedBy: req.user._id
            });

            dashboardData = {
                ...dashboardData,
                vendors: { total: totalVendors, byRisk: vendorsByRisk },
                assessments: { total: totalAssessments, byStatus: assessmentsByStatus, pendingReviews, myAssessments }
            };

        } else if (userRole === 'Assessor') {
            // Assessors can see all submitted vendor assessments
            // Plus track vendors specifically assigned to them
            const assignedVendors = await Vendor.find({
                tenantId,
                assessorId: req.user._id,
                isActive: true
            }).select('_id');

            const vendorIds = assignedVendors.map(v => v._id);

            // All pending reviews - Submitted vendor assessments (regardless of assignment)
            const pendingReviews = await Assessment.find({
                tenantId,
                status: 'Submitted',
                assessmentType: 'Vendor'
            })
                .populate('vendorId', 'name')
                .populate('questionnaireId', 'title')
                .sort({ submittedDate: -1 });

            // Assessments for assigned vendors only
            const myAssignedAssessments = vendorIds.length > 0 ? await Assessment.find({
                tenantId,
                vendorId: { $in: vendorIds }
            })
                .populate('vendorId', 'name')
                .populate('questionnaireId', 'title')
                .sort({ createdAt: -1 })
                .limit(10) : [];

            // Completed reviews (all approved/rejected vendor assessments)
            const completedReviews = await Assessment.find({
                tenantId,
                status: { $in: ['Approved', 'Rejected'] },
                assessmentType: 'Vendor'
            })
                .populate('vendorId', 'name')
                .sort({ completedDate: -1 })
                .limit(5);

            dashboardData = {
                ...dashboardData,
                myPendingTasks: pendingReviews,
                allAssessments: myAssignedAssessments,
                reviewedByMe: completedReviews,
                assignedVendors: assignedVendors.length
            };

        } else if (userRole === 'Reviewer') {
            // Reviewer - Pending approvals focused
            const pendingReviews = await Assessment.find({
                tenantId,
                $or: [{ assignedTo: req.user._id }, { status: 'Submitted' }]
            })
                .populate('vendorId', 'name riskTier')
                .populate('questionnaireId', 'title')
                .sort({ submittedDate: 1 })
                .limit(10);

            const reviewedByMe = await Assessment.countDocuments({
                tenantId,
                approvedBy: req.user._id
            });

            dashboardData = {
                ...dashboardData,
                myPendingTasks: pendingReviews,
                reviewedByMe
            };

        } else if (userRole === 'Vendor') {
            // Vendor - Own assessments
            const vendors = await Vendor.find({
                tenantId,
                $or: [
                    { contactEmail: req.user.email },
                    req.user.vendorId ? { _id: req.user.vendorId } : null
                ].filter(Boolean)
            });

            if (vendors.length > 0) {
                const vendorIds = vendors.map(v => v._id);
                const myAssessments = await Assessment.find({
                    tenantId,
                    vendorId: { $in: vendorIds },
                    assessmentType: 'Vendor'
                })
                    .populate('questionnaireId', 'title')
                    .sort({ createdAt: -1 });

                const pending = myAssessments.filter(a => ['Sent', 'In Progress'].includes(a.status));
                const completed = myAssessments.filter(a => ['Approved', 'Rejected', 'Closed', 'Submitted'].includes(a.status));

                // Use the most relevant vendor record for display name (e.g. the one linked to user or first one)
                const primaryVendor = vendors.find(v => v._id.toString() === req.user.vendorId?.toString()) || vendors[0];

                dashboardData = {
                    ...dashboardData,
                    vendor: { name: primaryVendor.name, status: primaryVendor.status },
                    assessments: {
                        total: myAssessments.length,
                        pending: pending.length,
                        completed: completed.length,
                        list: myAssessments
                    }
                };
            } else {
                dashboardData = {
                    ...dashboardData,
                    assessments: { total: 0, pending: 0, completed: 0, list: [] }
                };
            }

        } else if (userRole === 'Auditor') {
            // Audit-focused view
            const recentLogs = await AuditLog.find({ tenantId })
                .populate('userId', 'name email')
                .sort({ createdAt: -1 })
                .limit(20);

            const logsByAction = await AuditLog.aggregate([
                { $match: { tenantId: req.user.tenantId } },
                { $group: { _id: '$action', count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 10 }
            ]);

            dashboardData = {
                ...dashboardData,
                recentLogs,
                logsByAction
            };

        } else if (userRole === 'Business Owner') {
            // Business Owner - Focus on Inherent Assessments assigned to them
            const myPendingTasks = await Assessment.find({
                tenantId,
                assignedTo: req.user._id,
                status: { $in: ['Sent', 'In Progress'] }
            })
                .populate('vendorId', 'name riskTier')
                .populate('questionnaireId', 'title')
                .sort({ dueDate: 1 });

            // Completed assessments (submitted or approved)
            const myCompletedTasks = await Assessment.find({
                tenantId,
                assignedTo: req.user._id,
                status: { $in: ['Submitted', 'Approved', 'Rejected'] }
            })
                .populate('vendorId', 'name')
                .populate('questionnaireId', 'title')
                .sort({ submittedDate: -1 });

            dashboardData = {
                ...dashboardData,
                myPendingTasks,
                reviewedByMe: myCompletedTasks,
                completedCount: myCompletedTasks.length
            };

        } else {
            // Collaborator - general view
            const myAssignedAssessments = await Assessment.find({
                tenantId,
                collaborators: req.user._id
            })
                .populate('vendorId', 'name')
                .sort({ createdAt: -1 })
                .limit(10);

            dashboardData = {
                ...dashboardData,
                assignedAssessments: myAssignedAssessments.length,
                assessmentsList: myAssignedAssessments
            };
        }

        res.status(200).json({ success: true, data: dashboardData });
    } catch (error) {
        console.error('Dashboard error:', error);
        res.status(500).json({ success: false, message: 'Error loading dashboard', error: error.message });
    }
});

// GET /api/dashboard/summary - Quick summary stats
router.get('/summary', async (req, res) => {
    try {
        const tenantId = req.tenantId;

        const summary = {
            vendors: await Vendor.countDocuments({ tenantId, isActive: true }),
            assessments: await Assessment.countDocuments({ tenantId }),
            pending: await Assessment.countDocuments({ tenantId, status: { $in: ['Sent', 'In Progress', 'Submitted'] } }),
            completed: await Assessment.countDocuments({ tenantId, status: { $in: ['Approved', 'Rejected'] } })
        };

        res.status(200).json({ success: true, data: summary });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error loading summary', error: error.message });
    }
});

module.exports = router;
