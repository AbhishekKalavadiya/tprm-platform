/**
 * =============================================================================
 * Dashboard Routes (TypeScript)
 * =============================================================================
 */

import { Router, Request, Response } from 'express';
import User from '../models/User';
import Vendor from '../models/Vendor';
import Assessment from '../models/Assessment';
import Questionnaire from '../models/Questionnaire';
import AuditLog from '../models/AuditLog';
import { protect } from '../middleware/auth';

const router = Router();

router.use(protect);

// GET /api/dashboard
router.get('/', async (req: Request, res: Response): Promise<void> => {
    try {
        const tenantId = req.tenantId;
        const userRole = req.user!.role;

        let dashboardData: any = {
            role: userRole,
            user: { name: req.user!.name, email: req.user!.email }
        };

        if (userRole === 'Administrator') {
            const totalUsers = await User.countDocuments({ tenantId, isActive: true });
            const usersByRole = await User.aggregate([
                { $match: { tenantId: req.user!.tenantId, isActive: true } },
                { $group: { _id: '$role', count: { $sum: 1 } } }
            ]);

            const totalVendors = await Vendor.countDocuments({ tenantId, isActive: true });
            const vendorsByStatus = await Vendor.aggregate([
                { $match: { tenantId: req.user!.tenantId, isActive: true } },
                { $group: { _id: '$status', count: { $sum: 1 } } }
            ]);
            const vendorsByRisk = await Vendor.aggregate([
                { $match: { tenantId: req.user!.tenantId, isActive: true } },
                { $group: { _id: '$riskTier', count: { $sum: 1 } } }
            ]);

            const totalAssessments = await Assessment.countDocuments({ tenantId });
            const assessmentsByStatus = await Assessment.aggregate([
                { $match: { tenantId: req.user!.tenantId } },
                { $group: { _id: '$status', count: { $sum: 1 } } }
            ]);
            const pendingReviews = await Assessment.countDocuments({ tenantId, status: 'Submitted' });
            const overdueAssessments = await Assessment.countDocuments({
                tenantId,
                dueDate: { $lt: new Date() },
                status: { $nin: ['Approved', 'Rejected', 'Closed'] }
            });

            const totalQuestionnaires = await Questionnaire.countDocuments({ tenantId, isActive: true });

            const recentActivity = await AuditLog.find({ tenantId })
                .populate('userId', 'name')
                .sort({ createdAt: -1 })
                .limit(10);

            const assessorsWorkload = await Assessment.aggregate([
                { $match: { tenantId: req.user!.tenantId, status: { $in: ['Sent', 'In Progress', 'Submitted', 'Under Review'] } } },
                { $group: { _id: '$assignedTo', count: { $sum: 1 } } },
                { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'assessor' } },
                { $unwind: { path: '$assessor', preserveNullAndEmptyArrays: true } },
                { $project: { name: { $ifNull: ['$assessor.name', 'Unassigned'] }, count: 1 } }
            ]);

            const vendorsByIndustry = await Vendor.aggregate([
                { $match: { tenantId: req.user!.tenantId, isActive: true } },
                { $group: { _id: '$industry', count: { $sum: 1 } } }
            ]);

            const vendorsByOwner = await Vendor.aggregate([
                { $match: { tenantId: req.user!.tenantId, isActive: true } },
                { $group: { _id: '$internalOwner', count: { $sum: 1 } } },
                { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'owner' } },
                { $unwind: { path: '$owner', preserveNullAndEmptyArrays: true } },
                { $project: { name: { $ifNull: ['$owner.name', 'Unassigned'] }, count: 1 } },
                { $sort: { count: -1 } },
                { $limit: 10 }
            ]);

            const twelveWeeksAgo = new Date();
            twelveWeeksAgo.setDate(twelveWeeksAgo.getDate() - 84);

            const riskTrend = await Assessment.aggregate([
                {
                    $match: {
                        tenantId: req.user!.tenantId,
                        completedDate: { $gte: twelveWeeksAgo },
                        riskLevel: { $in: ['High', 'Critical'] }
                    }
                },
                {
                    $group: {
                        _id: { $week: '$completedDate' },
                        date: { $min: '$completedDate' },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { date: 1 } }
            ]);

            dashboardData = {
                ...dashboardData,
                users: { total: totalUsers, byRole: usersByRole },
                vendors: { total: totalVendors, byStatus: vendorsByStatus, byRisk: vendorsByRisk, byIndustry: vendorsByIndustry, byOwner: vendorsByOwner },
                assessments: { total: totalAssessments, byStatus: assessmentsByStatus, pendingReviews, overdue: overdueAssessments, workload: assessorsWorkload, riskTrend },
                questionnaires: { total: totalQuestionnaires },
                recentActivity
            };

        } else if (userRole === 'Risk Manager') {
            const totalVendors = await Vendor.countDocuments({ tenantId, isActive: true });
            const vendorsByRisk = await Vendor.aggregate([
                { $match: { tenantId: req.user!.tenantId, isActive: true } },
                { $group: { _id: '$riskTier', count: { $sum: 1 } } }
            ]);

            const totalAssessments = await Assessment.countDocuments({ tenantId });
            const assessmentsByStatus = await Assessment.aggregate([
                { $match: { tenantId: req.user!.tenantId } },
                { $group: { _id: '$status', count: { $sum: 1 } } }
            ]);
            const pendingReviews = await Assessment.countDocuments({ tenantId, status: 'Submitted' });

            const myAssessments = await Assessment.countDocuments({
                tenantId,
                initiatedBy: req.user!._id
            });

            const assessorsWorkload = await Assessment.aggregate([
                { $match: { tenantId: req.user!.tenantId, status: { $in: ['Sent', 'In Progress', 'Submitted', 'Under Review'] } } },
                { $group: { _id: '$assignedTo', count: { $sum: 1 } } },
                { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'assessor' } },
                { $unwind: { path: '$assessor', preserveNullAndEmptyArrays: true } },
                { $project: { name: { $ifNull: ['$assessor.name', 'Unassigned'] }, count: 1 } }
            ]);

            const vendorsByIndustry = await Vendor.aggregate([
                { $match: { tenantId: req.user!.tenantId, isActive: true } },
                { $group: { _id: '$industry', count: { $sum: 1 } } }
            ]);

            const vendorsByOwner = await Vendor.aggregate([
                { $match: { tenantId: req.user!.tenantId, isActive: true } },
                { $group: { _id: '$internalOwner', count: { $sum: 1 } } },
                { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'owner' } },
                { $unwind: { path: '$owner', preserveNullAndEmptyArrays: true } },
                { $project: { name: { $ifNull: ['$owner.name', 'Unassigned'] }, count: 1 } },
                { $sort: { count: -1 } },
                { $limit: 10 }
            ]);

            const twelveWeeksAgo = new Date();
            twelveWeeksAgo.setDate(twelveWeeksAgo.getDate() - 84);

            const riskTrend = await Assessment.aggregate([
                {
                    $match: {
                        tenantId: req.user!.tenantId,
                        completedDate: { $gte: twelveWeeksAgo },
                        riskLevel: { $in: ['High', 'Critical'] }
                    }
                },
                {
                    $group: {
                        _id: { $week: '$completedDate' },
                        date: { $min: '$completedDate' },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { date: 1 } }
            ]);

            dashboardData = {
                ...dashboardData,
                vendors: { total: totalVendors, byRisk: vendorsByRisk, byIndustry: vendorsByIndustry, byOwner: vendorsByOwner },
                assessments: { total: totalAssessments, byStatus: assessmentsByStatus, pendingReviews, myAssessments, workload: assessorsWorkload, riskTrend }
            };

        } else if (userRole === 'Assessor') {
            const assignedVendors = await Vendor.find({
                tenantId,
                assessorId: req.user!._id,
                isActive: true
            }).select('_id');

            const vendorIds = assignedVendors.map(v => v._id);

            const pendingReviews = await Assessment.find({
                tenantId,
                status: 'Submitted',
                assessmentType: 'Vendor'
            })
                .populate('vendorId', 'name')
                .populate('questionnaireId', 'title')
                .sort({ submittedDate: -1 });

            const myAssignedAssessments = vendorIds.length > 0 ? await Assessment.find({
                tenantId,
                vendorId: { $in: vendorIds }
            })
                .populate('vendorId', 'name')
                .populate('questionnaireId', 'title')
                .sort({ createdAt: -1 })
                .limit(10) : [];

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
            const pendingReviews = await Assessment.find({
                tenantId,
                $or: [{ assignedTo: req.user!._id }, { status: 'Submitted' }]
            })
                .populate('vendorId', 'name riskTier')
                .populate('questionnaireId', 'title')
                .sort({ submittedDate: 1 })
                .limit(10);

            const reviewedByMe = await Assessment.countDocuments({
                tenantId,
                approvedBy: req.user!._id
            });

            dashboardData = {
                ...dashboardData,
                myPendingTasks: pendingReviews,
                reviewedByMe
            };

        } else if (userRole === 'Vendor') {
            const vendors = await Vendor.find({
                tenantId,
                $or: [
                    { contactEmail: req.user!.email },
                    req.user!.vendorId ? { _id: req.user!.vendorId } : {}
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

                const primaryVendor = vendors.find(v => v._id.toString() === req.user!.vendorId?.toString()) || vendors[0];

                dashboardData = {
                    ...dashboardData,
                    vendor: { name: primaryVendor.name, status: primaryVendor.status },
                    assessments: { total: myAssessments.length, pending: pending.length, completed: completed.length, list: myAssessments }
                };
            } else {
                dashboardData = {
                    ...dashboardData,
                    assessments: { total: 0, pending: 0, completed: 0, list: [] }
                };
            }

        } else if (userRole === 'Auditor') {
            const recentLogs = await AuditLog.find({ tenantId })
                .populate('userId', 'name email')
                .sort({ createdAt: -1 })
                .limit(20);

            const logsByAction = await AuditLog.aggregate([
                { $match: { tenantId: req.user!.tenantId } },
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
            const myPendingTasks = await Assessment.find({
                tenantId,
                assignedTo: req.user!._id,
                status: { $in: ['Sent', 'In Progress'] }
            })
                .populate('vendorId', 'name riskTier')
                .populate('questionnaireId', 'title')
                .sort({ dueDate: 1 });

            const myCompletedTasks = await Assessment.find({
                tenantId,
                assignedTo: req.user!._id,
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
            const myAssignedAssessments = await Assessment.find({
                tenantId,
                collaborators: req.user!._id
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
    } catch (error: any) {
        console.error('Dashboard error:', error);
        res.status(500).json({ success: false, message: 'Error loading dashboard', error: error.message });
    }
});

// GET /api/dashboard/summary
router.get('/summary', async (req: Request, res: Response): Promise<void> => {
    try {
        const tenantId = req.tenantId;

        const summary = {
            vendors: await Vendor.countDocuments({ tenantId, isActive: true }),
            assessments: await Assessment.countDocuments({ tenantId }),
            pending: await Assessment.countDocuments({ tenantId, status: { $in: ['Sent', 'In Progress', 'Submitted'] } }),
            completed: await Assessment.countDocuments({ tenantId, status: { $in: ['Approved', 'Rejected'] } })
        };

        res.status(200).json({ success: true, data: summary });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error loading summary', error: error.message });
    }
});

export default router;
