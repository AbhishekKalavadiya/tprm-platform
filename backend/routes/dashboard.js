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
const { getTenantModels } = require('../utils/modelHelper');
const { protect } = require('../middleware/auth');

router.use(protect);

// GET /api/dashboard - Get dashboard statistics based on role
router.get('/', async (req, res) => {
    try {
        const { Vendor, Assessment, User, Questionnaire, AuditLog } = getTenantModels(req);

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
            // Note: tenantId is not needed in query as we are connected to tenant DB
            const totalUsers = await User.countDocuments({ isActive: true });
            const usersByRole = await User.aggregate([
                { $match: { isActive: true } },
                { $group: { _id: '$role', count: { $sum: 1 } } }
            ]);

            // Vendor stats
            const totalVendors = await Vendor.countDocuments({ isActive: true });
            const vendorsByStatus = await Vendor.aggregate([
                { $match: { isActive: true } },
                { $group: { _id: '$status', count: { $sum: 1 } } }
            ]);
            const vendorsByRisk = await Vendor.aggregate([
                { $match: { isActive: true } },
                { $group: { _id: '$riskTier', count: { $sum: 1 } } }
            ]);

            // Assessment stats
            const totalAssessments = await Assessment.countDocuments({});
            const assessmentsByStatus = await Assessment.aggregate([
                { $group: { _id: '$status', count: { $sum: 1 } } }
            ]);
            const pendingReviews = await Assessment.countDocuments({ status: { $in: ['Submitted', 'Under Review'] } });
            const overdueAssessments = await Assessment.countDocuments({
                dueDate: { $lt: new Date() },
                status: { $nin: ['Approved', 'Rejected', 'Closed'] }
            });

            // Questionnaire stats
            const totalQuestionnaires = await Questionnaire.countDocuments({ isActive: true });

            // Missing Aggregations for Admin Dashboard Charts

            // 1. Vendors by Industry
            const vendorsByIndustry = await Vendor.aggregate([
                { $match: { isActive: true } },
                { $group: { _id: '$industry', count: { $sum: 1 } } }
            ]);

            // 2. Vendors by Internal Owner
            // First group by owner ID, then we'd need to populate names. 
            // Simplified: Group by owner if we can, or just skip name population in aggregate for speed and do it in frontend? 
            // Better: Lookup users.
            const vendorsByOwner = await Vendor.aggregate([
                { $match: { isActive: true, internalOwnerId: { $exists: true } } },
                { $group: { _id: '$internalOwnerId', count: { $sum: 1 } } },
                { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'owner' } },
                { $unwind: { path: '$owner', preserveNullAndEmptyArrays: true } },
                { $project: { name: '$owner.name', count: 1 } }
            ]);

            // 3. Assessor Workload (Assessments by Assessor)
            const assessorWorkload = await Assessment.aggregate([
                { $match: { assignedTo: { $exists: true }, status: { $nin: ['Completed', 'Closed'] } } },
                { $group: { _id: '$assignedTo', count: { $sum: 1 } } },
                { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'assessor' } },
                { $unwind: { path: '$assessor', preserveNullAndEmptyArrays: true } },
                { $project: { name: '$assessor.name', count: 1 } }
            ]);

            // 4. Risk Trend (Weekly High/Critical Risks)
            // Simplified: Group by week of creation or submission? Let's use created date for now.
            const riskTrend = await Assessment.aggregate([
                {
                    $match: {
                        riskLevel: { $in: ['High', 'Critical'] },
                        createdAt: { $gte: new Date(new Date().setDate(new Date().getDate() - 90)) } // Last 90 days
                    }
                },
                {
                    $group: {
                        _id: { $week: '$createdAt' },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { _id: 1 } }
            ]);

            // Recent activity
            const recentActivity = await AuditLog.find({})
                .populate('userId', 'name')
                .sort({ createdAt: -1 })
                .limit(10);

            // Top Critical Vendors for Prioritization
            const topCriticalVendors = await Vendor.find({
                isActive: true,
                riskTier: { $in: ['Critical', 'High'] }
            })
                .sort({ riskTier: 1, name: 1 })
                .limit(10)
                .select('name riskTier status contactName lastAssessmentDate');

            // --- EXECUTIVE DASHBOARD DATA ---

            // 1. Executive Summary KPIs
            const totalVendorCount = await Vendor.countDocuments({ isActive: true });
            const criticalCount = await Vendor.countDocuments({ isActive: true, riskTier: 'Critical' });

            // Compliance Rate: % of Active Vendors with a "Completed/Approved" assessment in last 1 year
            // Simplify: Just count vendors with lastAssessmentDate within 365 days
            const oneYearAgo = new Date();
            oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
            const compliantVendors = await Vendor.countDocuments({
                isActive: true,
                lastAssessmentDate: { $gte: oneYearAgo }
            });
            const complianceRate = totalVendorCount > 0 ? Math.round((compliantVendors / totalVendorCount) * 100) : 0;

            // Avg Risk Score (of all completed assessments)
            const completedAssessmentsResult = await Assessment.aggregate([
                { $match: { status: { $in: ['Approved', 'Completed', 'Closed'] }, riskScore: { $ne: null } } },
                { $group: { _id: null, avgScore: { $avg: '$riskScore' } } }
            ]);
            const avgRiskScore = completedAssessmentsResult.length > 0 ? Math.round(completedAssessmentsResult[0].avgScore) : 0;

            const executiveSummary = {
                totalVendors: totalVendorCount,
                criticalVendors: criticalCount,
                complianceRate,
                avgRiskScore
            };

            // 2. Risk Heat Map Data (Scatter Plot)
            // X-Axis: Likelihood (Assessment Score 0-5)
            // Y-Axis: Impact (Vendor Criticality 1-4)
            // We need to link Assessments to Vendors to get the Tier
            const heatMapRaw = await Assessment.find({
                status: { $in: ['Approved', 'Completed', 'Closed', 'Submitted'] },
                riskScore: { $ne: null }
            })
                .populate('vendorId', 'name riskTier')
                .select('riskScore vendorId name');

            const heatMapData = heatMapRaw.map(a => {
                if (!a.vendorId) return null;

                // Map Tier to Y-Value (Impact)
                let impact = 1; // Low
                const tier = a.vendorId.riskTier;
                if (tier === 'Critical') impact = 4;
                else if (tier === 'High') impact = 3;
                else if (tier === 'Medium') impact = 2;

                // Map Score to X-Value (Likelihood - Normalized 0-5)
                // Assuming riskScore is 0-5. If 0-100, divide by 20.
                let likelihood = a.riskScore;
                if (likelihood > 5) likelihood = likelihood / 20; // Normalize 100 scale to 5

                return {
                    x: likelihood, // Likelihood
                    y: impact,     // Impact
                    vendorName: a.vendorId.name,
                    assessmentName: a.name,
                    r: 6 // Bubble radius
                };
            }).filter(Boolean);

            dashboardData = {
                ...dashboardData,
                users: { total: totalUsers, byRole: usersByRole },
                vendors: {
                    total: totalVendors,
                    byStatus: vendorsByStatus,
                    byRisk: vendorsByRisk,
                    byIndustry: vendorsByIndustry,
                    byOwner: vendorsByOwner,
                    byOwner: vendorsByOwner,
                    topCritical: topCriticalVendors,
                    executiveSummary, // New
                    heatMapData      // New
                },
                assessments: {
                    total: totalAssessments,
                    byStatus: assessmentsByStatus,
                    pendingReviews,
                    overdue: overdueAssessments,
                    workload: assessorWorkload,
                    riskTrend: riskTrend
                },
                questionnaires: { total: totalQuestionnaires },
                recentActivity
            };

        } else if (userRole === 'Risk Manager') {
            // Vendor and assessment focused stats
            const totalVendors = await Vendor.countDocuments({ isActive: true });
            const vendorsByRisk = await Vendor.aggregate([
                { $match: { isActive: true } },
                { $group: { _id: '$riskTier', count: { $sum: 1 } } }
            ]);

            const totalAssessments = await Assessment.countDocuments({});
            const assessmentsByStatus = await Assessment.aggregate([
                { $match: { tenantId: req.user.tenantId } },
                { $group: { _id: '$status', count: { $sum: 1 } } }
            ]);
            const pendingReviews = await Assessment.countDocuments({ tenantId, status: { $in: ['Submitted', 'Under Review'] } });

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
                assessorId: req.user._id,
                isActive: true
            }).select('_id');

            const vendorIds = assignedVendors.map(v => v._id);

            // All pending reviews - Submitted vendor assessments (regardless of assignment)
            const pendingReviews = await Assessment.find({
                status: { $in: ['Submitted', 'Under Review'] },
                assessmentType: 'Vendor'
            })
                .populate('vendorId', 'name')
                .populate('questionnaireId', 'title')
                .sort({ submittedDate: -1 });

            // Assessments for assigned vendors only
            const myAssignedAssessments = vendorIds.length > 0 ? await Assessment.find({
                vendorId: { $in: vendorIds }
            })
                .populate('vendorId', 'name')
                .populate('questionnaireId', 'title')
                .sort({ createdAt: -1 })
                .limit(10) : [];

            // Completed reviews (all approved/rejected vendor assessments)
            const completedReviews = await Assessment.find({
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
                $or: [{ assignedTo: req.user._id }, { status: 'Submitted' }]
            })
                .populate('vendorId', 'name riskTier')
                .populate('questionnaireId', 'title')
                .sort({ submittedDate: 1 })
                .limit(10);

            const reviewedByMe = await Assessment.countDocuments({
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
                $or: [
                    { contactEmail: req.user.email },
                    req.user.vendorId ? { _id: req.user.vendorId } : null
                ].filter(Boolean)
            });

            if (vendors.length > 0) {
                const vendorIds = vendors.map(v => v._id);
                const myAssessments = await Assessment.find({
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
            const recentLogs = await AuditLog.find({})
                .populate('userId', 'name email')
                .sort({ createdAt: -1 })
                .limit(20);

            const logsByAction = await AuditLog.aggregate([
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
                assignedTo: req.user._id,
                status: { $in: ['Sent', 'In Progress'] }
            })
                .populate('vendorId', 'name riskTier')
                .populate('questionnaireId', 'title')
                .sort({ dueDate: 1 });

            // Completed assessments (submitted or approved)
            const myCompletedTasks = await Assessment.find({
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
        const { Vendor, Assessment, User, Questionnaire, AuditLog } = getTenantModels(req);

        // tenantId const removed

        const summary = {
            vendors: await Vendor.countDocuments({ isActive: true }),
            assessments: await Assessment.countDocuments({}),
            pending: await Assessment.countDocuments({ status: { $in: ['Sent', 'In Progress', 'Submitted'] } }),
            completed: await Assessment.countDocuments({ status: { $in: ['Approved', 'Rejected'] } })
        };

        res.status(200).json({ success: true, data: summary });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error loading summary', error: error.message });
    }
});

module.exports = router;


