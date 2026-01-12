/**
 * =============================================================================
 * Vendor Management Routes (TypeScript)
 * =============================================================================
 */

import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import Vendor from '../models/Vendor';
import Assessment from '../models/Assessment';
import AuditLog from '../models/AuditLog';
import Notification from '../models/Notification';
import User from '../models/User';
import { protect } from '../middleware/auth';
import { authorizePermission } from '../middleware/authorizePermission';

const router = Router();

router.use(protect);

// GET /api/vendors
router.get('/', authorizePermission('vendors_view'), async (req: Request, res: Response): Promise<void> => {
    try {
        const query: any = { tenantId: req.tenantId };

        if (req.user!.role === 'Vendor' && req.user!.vendorId) {
            query._id = req.user!.vendorId;
        } else if (req.user!.role === 'Assessor') {
            query.assessorId = req.user!._id;
        } else if (req.user!.role === 'Business Owner') {
            query.$or = [{ internalOwner: req.user!._id }, { businessOwnerId: req.user!._id }];
        }

        if (req.query.status) {
            query.status = req.query.status;
        } else {
            query.isActive = true;
        }

        if (req.query.riskTier) query.riskTier = req.query.riskTier;
        if (req.query.industry) query.industry = req.query.industry;

        if (req.query.search) {
            query.$or = [
                { name: { $regex: req.query.search, $options: 'i' } },
                { contactName: { $regex: req.query.search, $options: 'i' } },
                { contactEmail: { $regex: req.query.search, $options: 'i' } }
            ];
        }

        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;

        const sortField = (req.query.sortBy as string) || 'createdAt';
        const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;

        const vendors = await Vendor.find(query)
            .populate('internalOwner businessOwnerId assessorId', 'name email')
            .sort({ [sortField]: sortOrder })
            .skip(skip)
            .limit(limit);

        const total = await Vendor.countDocuments(query);

        res.status(200).json({
            success: true,
            data: { vendors, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
        });

    } catch (error: any) {
        console.error('Get vendors error:', error);
        res.status(500).json({ success: false, message: 'Error retrieving vendors', error: error.message });
    }
});

// GET /api/vendors/:id
router.get('/:id', authorizePermission('vendors_view'), async (req: Request, res: Response): Promise<void> => {
    try {
        const query: any = { _id: req.params.id, tenantId: req.tenantId };

        // Role-based access control
        if (req.user!.role === 'Vendor' && req.user!.vendorId) {
            if (req.params.id !== req.user!.vendorId.toString()) {
                res.status(403).json({ success: false, message: 'Not authorized to view this vendor' });
                return;
            }
        } else if (req.user!.role === 'Assessor') {
            query.assessorId = req.user!._id;
        } else if (req.user!.role === 'Business Owner') {
            query.$or = [{ internalOwner: req.user!._id }, { businessOwnerId: req.user!._id }];
        }

        const vendor = await Vendor.findOne(query)
            .populate('internalOwner businessOwnerId assessorId', 'name email');

        if (!vendor) {
            res.status(404).json({ success: false, message: 'Vendor not found' });
            return;
        }

        res.status(200).json({
            success: true,
            data: { vendor }
        });

    } catch (error: any) {
        console.error('Get vendor details error:', error);
        res.status(500).json({ success: false, message: 'Error retrieving vendor details', error: error.message });
    }
});


// GET /api/vendors/resource/:type/:id
router.get('/resource/:type/:id', authorizePermission('reports_view'), async (req: Request, res: Response): Promise<void> => {
    try {
        const query: any = { _id: req.params.id, tenantId: req.tenantId };

        if (req.user!.role === 'Vendor' && req.user!.vendorId) {
            query._id = req.user!.vendorId;
        }

        const vendor = await Vendor.findOne(query)
            .populate('internalOwner businessOwnerId assessorId', 'name email');

        if (!vendor) {
            res.status(404).json({ success: false, message: 'Vendor not found' });
            return;
        }

        const assessments = await Assessment.find({ vendorId: vendor._id, tenantId: req.tenantId })
            .select('name status dueDate riskScore completedDate')
            .sort({ createdAt: -1 })
            .limit(10);

        res.status(200).json({ success: true, data: { vendor, assessments } });

    } catch (error: any) {
        console.error('Get vendor error:', error);
        res.status(500).json({ success: false, message: 'Error retrieving vendor', error: error.message });
    }
});

// POST /api/vendors
router.post('/',
    authorizePermission('assessments_manage'),
    [
        body('name').trim().notEmpty().withMessage('Vendor name is required'),
        body('contactName').trim().notEmpty().withMessage('Contact name is required'),
        body('contactEmail').isEmail().withMessage('Please provide a valid contact email'),
        body('department').optional().trim(),
        body('dataElements').optional().isArray(),
        body('riskTier').optional().isIn(['Critical', 'High', 'Medium', 'Low']).withMessage('Invalid risk tier')
    ],
    async (req: Request, res: Response): Promise<void> => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
                return;
            }

            const vendorData = { ...req.body, tenantId: req.tenantId };
            const vendor = await Vendor.create(vendorData);

            await AuditLog.log({
                tenantId: req.tenantId!,
                userId: req.user!._id,
                userEmail: req.user!.email,
                userRole: req.user!.role,
                action: 'VENDOR_CREATE',
                resourceType: 'Vendor',
                resourceId: vendor._id,
                description: `Created new vendor: ${vendor.name}`,
                newState: { name: vendor.name, riskTier: vendor.riskTier },
                isSuccess: true
            });

            res.status(201).json({ success: true, message: 'Vendor created successfully', data: { vendor } });

        } catch (error: any) {
            console.error('Create vendor error:', error);
            res.status(500).json({ success: false, message: 'Error creating vendor', error: error.message });
        }
    }
);

// PUT /api/vendors/:id/send
router.put('/:id',
    authorizePermission('assessments_manage'),
    [
        body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
        body('contactEmail').optional().isEmail().withMessage('Please provide a valid email')
    ],
    async (req: Request, res: Response): Promise<void> => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
                return;
            }

            const vendor = await Vendor.findOne({ _id: req.params.id, tenantId: req.tenantId });

            if (!vendor) {
                res.status(404).json({ success: false, message: 'Vendor not found' });
                return;
            }

            const previousState = { name: vendor.name, status: vendor.status, riskTier: vendor.riskTier };

            const updateFields = [
                'name', 'department', 'description', 'contactName', 'contactEmail', 'contactPhone',
                'website', 'address', 'industry', 'servicesProvided', 'dataElements', 'riskTier',
                'businessOwnerId', 'internalOwner', 'assessorId', 'contract', 'dataClassification', 'certifications',
                'internalNotes', 'nextAssessmentDate'
            ];

            updateFields.forEach(field => {
                if (req.body[field] !== undefined) {
                    (vendor as any)[field] = req.body[field];
                }
            });

            await vendor.save();

            await AuditLog.log({
                tenantId: req.tenantId!,
                userId: req.user!._id,
                userEmail: req.user!.email,
                userRole: req.user!.role,
                action: 'VENDOR_UPDATE',
                resourceType: 'Vendor',
                resourceId: vendor._id,
                description: `Updated vendor: ${vendor.name}`,
                previousState,
                newState: { name: vendor.name, status: vendor.status, riskTier: vendor.riskTier },
                isSuccess: true
            });

            res.status(200).json({ success: true, message: 'Vendor updated successfully', data: { vendor } });

        } catch (error: any) {
            console.error('Update vendor error:', error);
            res.status(500).json({ success: false, message: 'Error updating vendor', error: error.message });
        }
    }
);

// PUT /api/vendors/:id/assessor-submit
router.put('/:id/assessor-submit',
    authorizePermission('assessments_manage'),
    [
        body('status').isIn([
            'Pending Onboarding', 'Active', 'Under Review',
            'On Hold', 'Rejected', 'Offboarded'
        ]).withMessage('Invalid status')
    ],
    async (req: Request, res: Response): Promise<void> => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
                return;
            }

            const vendor = await Vendor.findOne({ _id: req.params.id, tenantId: req.tenantId });

            if (!vendor) {
                res.status(404).json({ success: false, message: 'Vendor not found' });
                return;
            }

            const previousStatus = vendor.status;
            vendor.status = req.body.status;
            await vendor.save();

            await AuditLog.log({
                tenantId: req.tenantId!,
                userId: req.user!._id,
                userEmail: req.user!.email,
                userRole: req.user!.role,
                action: 'VENDOR_STATUS_CHANGE',
                resourceType: 'Vendor',
                resourceId: vendor._id,
                description: `Changed vendor status from ${previousStatus} to ${vendor.status}`,
                previousState: { status: previousStatus },
                newState: { status: vendor.status },
                isSuccess: true
            });

            res.status(200).json({ success: true, message: 'Vendor status updated successfully', data: { vendor } });

        } catch (error: any) {
            console.error('Update vendor status error:', error);
            res.status(500).json({ success: false, message: 'Error updating vendor status', error: error.message });
        }
    }
);

// DELETE /api/vendors/:id
router.delete('/:id', authorizePermission('vendors_manage'), async (req: Request, res: Response): Promise<void> => {
    try {
        const vendor = await Vendor.findOne({ _id: req.params.id, tenantId: req.tenantId });

        if (!vendor) {
            res.status(404).json({ success: false, message: 'Vendor not found' });
            return;
        }

        await User.findOneAndUpdate(
            { $or: [{ vendorId: vendor._id }, { email: vendor.contactEmail, role: 'Vendor' }] },
            { isActive: false }
        );

        vendor.isActive = false;
        vendor.status = 'Offboarded';
        await vendor.save();

        await AuditLog.log({
            tenantId: req.tenantId!,
            userId: req.user!._id,
            userEmail: req.user!.email,
            userRole: req.user!.role,
            action: 'VENDOR_DELETE',
            resourceType: 'Vendor',
            resourceId: vendor._id,
            description: `Deleted vendor: ${vendor.name}`,
            isSuccess: true
        });

        res.status(200).json({ success: true, message: 'Vendor deleted successfully' });

    } catch (error: any) {
        console.error('Delete vendor error:', error);
        res.status(500).json({ success: false, message: 'Error deleting vendor', error: error.message });
    }
});

// POST /api/vendors/:id/onboarding - Start Onboarding
router.post('/:id/onboarding', authorizePermission('assessments_manage'), async (req: Request, res: Response): Promise<void> => {
    try {
        const vendor = await Vendor.findOne({ _id: req.params.id, tenantId: req.tenantId });

        if (!vendor) {
            res.status(404).json({ success: false, message: 'Vendor not found' });
            return;
        }

        if (!vendor.internalOwner) {
            res.status(400).json({ success: false, message: 'Vendor must have an Internal Owner assigned before onboarding' });
            return;
        }

        const ensureInherentRiskTemplate = require('../utils/onboardingHelper').default;
        const questionnaire = await ensureInherentRiskTemplate(req.tenantId, req.user!._id);

        const existingAssessment = await Assessment.findOne({
            vendorId: vendor._id,
            questionnaireId: questionnaire._id,
            status: { $nin: ['Approved', 'Rejected', 'Closed'] }
        });

        if (existingAssessment) {
            res.status(400).json({
                success: false,
                message: 'Onboarding already in progress',
                data: { assessmentId: existingAssessment._id }
            });
            return;
        }

        const assessment = await Assessment.create({
            tenantId: req.tenantId,
            vendorId: vendor._id,
            questionnaireId: questionnaire._id,
            name: `Inherent Risk Assessment - ${vendor.name}`,
            status: 'Sent',
            assessmentType: 'Inherent',
            dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            initiatedBy: req.user!._id,
            assignedTo: vendor.internalOwner,
            sentDate: new Date()
        });

        vendor.status = 'Inherent Assessment';
        await vendor.save();

        await AuditLog.log({
            tenantId: req.tenantId!,
            userId: req.user!._id,
            action: 'ASSESSMENT_CREATE',
            resourceType: 'Assessment',
            resourceId: assessment._id,
            description: `Started Inherent Risk Assessment for ${vendor.name}`,
            isSuccess: true
        });

        await Notification.create({
            tenantId: req.tenantId,
            recipient: vendor.internalOwner,
            type: 'ASSESSMENT_ASSIGNED',
            title: 'Inherent Risk Assessment Assigned',
            message: `Please complete the Inherent Risk Assessment for ${vendor.name} to proceed with onboarding.`,
            resourceId: assessment._id
        });

        res.status(201).json({
            success: true,
            message: 'Onboarding started. Inherent Risk Assessment assigned to owner.',
            data: { assessment }
        });

    } catch (error: any) {
        console.error('Onboarding start error:', error);
        res.status(500).json({ success: false, message: 'Failed to start onboarding', error: error.message });
    }
});

export default router;
