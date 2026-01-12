/**
 * =============================================================================
 * Vendor Management Routes
 * =============================================================================
 * 
 * CRUD operations for managing vendors within a tenant.
 * 
 * Routes:
 * GET    /api/vendors          - Get all vendors
 * GET    /api/vendors/:id      - Get single vendor
 * POST   /api/vendors          - Create new vendor
 * PUT    /api/vendors/:id      - Update vendor
 * DELETE /api/vendors/:id      - Delete vendor
 * PUT    /api/vendors/:id/status - Update vendor status
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { Vendor, Assessment, AuditLog, Notification, User } = require('../models');
const { protect } = require('../middleware/auth');
const { authorizePermission } = require('../middleware/authorizePermission');

// All routes require authentication
router.use(protect);

// =============================================================================
// GET /api/vendors - Get all vendors for the tenant
// =============================================================================
router.get('/', authorizePermission('reports_view', 'vendors_view'), async (req, res) => {
    try {
        // Build query
        const query = { tenantId: req.tenantId };

        // For vendor users, only show their own vendor
        if (req.user.role === 'Vendor' && req.user.vendorId) {
            query._id = req.user.vendorId;
        } else if (req.user.role === 'Assessor') {
            query.assessorId = req.user._id;
        } else if (req.user.role === 'Business Owner') {
            query.$or = [{ internalOwner: req.user._id }, { businessOwnerId: req.user._id }];
        }

        // Filter by status
        if (req.query.status) {
            query.status = req.query.status;
            // If explicit status is requested, we don't force isActive=true 
            // because 'Offboarded' vendors might have isActive=false
        } else {
            // Default: Only show active vendors (hide soft-deleted ones)
            query.isActive = true;
        }

        // Filter by risk tier
        if (req.query.riskTier) {
            query.riskTier = req.query.riskTier;
        }

        // Filter by industry
        if (req.query.industry) {
            query.industry = req.query.industry;
        }

        // Search by name
        if (req.query.search) {
            query.$or = [
                { name: { $regex: req.query.search, $options: 'i' } },
                { contactName: { $regex: req.query.search, $options: 'i' } },
                { contactEmail: { $regex: req.query.search, $options: 'i' } }
            ];
        }

        // Pagination
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        // Sorting
        const sortField = req.query.sortBy || 'createdAt';
        const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;

        // Execute query
        const vendors = await Vendor.find(query)
            .populate('internalOwner businessOwnerId assessorId', 'name email')
            .sort({ [sortField]: sortOrder })
            .skip(skip)
            .limit(limit);

        // Get total count
        const total = await Vendor.countDocuments(query);

        res.status(200).json({
            success: true,
            data: {
                vendors,
                pagination: {
                    page,
                    limit,
                    total,
                    pages: Math.ceil(total / limit)
                }
            }
        });

    } catch (error) {
        console.error('Get vendors error:', error);
        res.status(500).json({
            success: false,
            message: 'Error retrieving vendors',
            error: error.message
        });
    }
});

// =============================================================================
// GET /api/vendors/:id - Get single vendor with assessment history
// =============================================================================
router.get('/resource/:type/:id', authorizePermission('reports_view'), async (req, res) => {
    try {
        const query = { _id: req.params.id, tenantId: req.tenantId };

        // Vendor users can only see their own vendor
        if (req.user.role === 'Vendor' && req.user.vendorId) {
            query._id = req.user.vendorId;
        }

        const vendor = await Vendor.findOne(query)
            .populate('internalOwner businessOwnerId assessorId', 'name email');

        if (!vendor) {
            return res.status(404).json({
                success: false,
                message: 'Vendor not found'
            });
        }

        // Get assessment history for this vendor
        const assessments = await Assessment.find({
            vendorId: vendor._id,
            tenantId: req.tenantId
        })
            .select('name status dueDate riskScore completedDate')
            .sort({ createdAt: -1 })
            .limit(10);

        res.status(200).json({
            success: true,
            data: {
                vendor,
                assessments
            }
        });

    } catch (error) {
        console.error('Get vendor error:', error);
        res.status(500).json({
            success: false,
            message: 'Error retrieving vendor',
            error: error.message
        });
    }
});

// =============================================================================
// POST /api/vendors - Create new vendor
// =============================================================================
router.post('/',
    authorizePermission('assessments_manage'),
    [
        body('name').trim().notEmpty().withMessage('Vendor name is required'),
        body('contactName').trim().notEmpty().withMessage('Contact name is required'),
        body('contactEmail').isEmail().withMessage('Please provide a valid contact email'),
        body('riskTier').optional().isIn(['Critical', 'High', 'Medium', 'Low'])
            .withMessage('Invalid risk tier')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            const vendorData = {
                ...req.body,
                tenantId: req.tenantId
            };

            // Create vendor
            const vendor = await Vendor.create(vendorData);

            // Log the action
            await AuditLog.log({
                tenantId: req.tenantId,
                userId: req.user._id,
                userEmail: req.user.email,
                userRole: req.user.role,
                action: 'VENDOR_CREATE',
                resourceType: 'Vendor',
                resourceId: vendor._id,
                description: `Created new vendor: ${vendor.name}`,
                newState: { name: vendor.name, riskTier: vendor.riskTier },
                isSuccess: true
            });

            res.status(201).json({
                success: true,
                message: 'Vendor created successfully',
                data: { vendor }
            });

        } catch (error) {
            console.error('Create vendor error:', error);
            res.status(500).json({
                success: false,
                message: 'Error creating vendor',
                error: error.message
            });
        }
    }
);

// =============================================================================
// PUT /api/vendors/:id - Update vendor
// =============================================================================
router.put('/:id/send',
    authorizePermission('assessments_manage'),
    [
        body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
        body('contactEmail').optional().isEmail().withMessage('Please provide a valid email')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            const vendor = await Vendor.findOne({
                _id: req.params.id,
                tenantId: req.tenantId
            });

            if (!vendor) {
                return res.status(404).json({
                    success: false,
                    message: 'Vendor not found'
                });
            }

            // Store previous state
            const previousState = {
                name: vendor.name,
                status: vendor.status,
                riskTier: vendor.riskTier
            };

            // Update fields
            const updateFields = [
                'name', 'description', 'contactName', 'contactEmail', 'contactPhone',
                'website', 'address', 'industry', 'servicesProvided', 'riskTier',
                'businessOwnerId', 'internalOwner', 'assessorId', 'contract', 'dataClassification', 'certifications',
                'internalNotes', 'nextAssessmentDate'
            ];

            updateFields.forEach(field => {
                if (req.body[field] !== undefined) {
                    vendor[field] = req.body[field];
                }
            });

            await vendor.save();

            // Log the action
            await AuditLog.log({
                tenantId: req.tenantId,
                userId: req.user._id,
                userEmail: req.user.email,
                userRole: req.user.role,
                action: 'VENDOR_UPDATE',
                resourceType: 'Vendor',
                resourceId: vendor._id,
                description: `Updated vendor: ${vendor.name}`,
                previousState,
                newState: { name: vendor.name, status: vendor.status, riskTier: vendor.riskTier },
                isSuccess: true
            });

            res.status(200).json({
                success: true,
                message: 'Vendor updated successfully',
                data: { vendor }
            });

        } catch (error) {
            console.error('Update vendor error:', error);
            res.status(500).json({
                success: false,
                message: 'Error updating vendor',
                error: error.message
            });
        }
    }
);

// =============================================================================
// PUT /api/vendors/:id/status - Update vendor status
// =============================================================================
router.put('/:id/assessor-submit',
    authorizePermission('assessments_manage'),
    [
        body('status').isIn([
            'Pending Onboarding', 'Active', 'Under Review',
            'On Hold', 'Rejected', 'Offboarded'
        ]).withMessage('Invalid status')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            const vendor = await Vendor.findOne({
                _id: req.params.id,
                tenantId: req.tenantId
            });

            if (!vendor) {
                return res.status(404).json({
                    success: false,
                    message: 'Vendor not found'
                });
            }

            const previousStatus = vendor.status;
            vendor.status = req.body.status;
            await vendor.save();

            // Log the status change
            await AuditLog.log({
                tenantId: req.tenantId,
                userId: req.user._id,
                userEmail: req.user.email,
                userRole: req.user.role,
                action: 'VENDOR_STATUS_CHANGE',
                resourceType: 'Vendor',
                resourceId: vendor._id,
                description: `Changed vendor status from ${previousStatus} to ${vendor.status}`,
                previousState: { status: previousStatus },
                newState: { status: vendor.status },
                isSuccess: true
            });

            res.status(200).json({
                success: true,
                message: 'Vendor status updated successfully',
                data: { vendor }
            });

        } catch (error) {
            console.error('Update vendor status error:', error);
            res.status(500).json({
                success: false,
                message: 'Error updating vendor status',
                error: error.message
            });
        }
    }
);

// =============================================================================
// DELETE /api/vendors/:id - Delete vendor (soft delete)
// =============================================================================
router.delete('/:id', authorizePermission('vendors_manage'), async (req, res) => {
    try {
        const vendor = await Vendor.findOne({
            _id: req.params.id,
            tenantId: req.tenantId
        });

        if (!vendor) {
            return res.status(404).json({
                success: false,
                message: 'Vendor not found'
            });
        }

        // Check for active assessments
        // Allow deletion even with active assessments (Soft Delete)
        // We removed the blocking check here to allow standard "Delete" behavior.

        // Disable associated Vendor User account if it exists
        const { User } = require('../models');
        await User.findOneAndUpdate(
            { $or: [{ vendorId: vendor._id }, { email: vendor.contactEmail, role: 'Vendor' }] },
            { isActive: false }
        );

        // Soft delete
        vendor.isActive = false;
        vendor.status = 'Offboarded';
        await vendor.save();

        // Log the action
        await AuditLog.log({
            tenantId: req.tenantId,
            userId: req.user._id,
            userEmail: req.user.email,
            userRole: req.user.role,
            action: 'VENDOR_DELETE',
            resourceType: 'Vendor',
            resourceId: vendor._id,
            description: `Deleted vendor: ${vendor.name}`,
            isSuccess: true
        });

        res.status(200).json({
            success: true,
            message: 'Vendor deleted successfully'
        });

    } catch (error) {
        console.error('Delete vendor error:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting vendor',
            error: error.message
        });
    }
});

// =============================================================================
// POST /api/vendors/:id/onboarding - Start Onboarding (Inherent Risk)
// =============================================================================
router.put('/:id/responses/:responseId/flag', authorizePermission('assessments_manage'), async (req, res) => {
    try {
        const vendor = await Vendor.findOne({ _id: req.params.id, tenantId: req.tenantId });

        if (!vendor) {
            return res.status(404).json({ success: false, message: 'Vendor not found' });
        }

        if (!vendor.internalOwner) {
            return res.status(400).json({ success: false, message: 'Vendor must have an Internal Owner assigned before onboarding' });
        }

        // Use helper to get/create the questionnaire
        const ensureInherentRiskTemplate = require('../utils/onboardingHelper');
        const questionnaire = await ensureInherentRiskTemplate(req.tenantId, req.user.id);

        // Check if an open inherent assessment already exists
        const existingAssessment = await Assessment.findOne({
            vendorId: vendor._id,
            questionnaireId: questionnaire._id,
            status: { $nin: ['Approved', 'Rejected', 'Closed'] }
        });

        if (existingAssessment) {
            return res.status(400).json({
                success: false,
                message: 'Onboarding already in progress',
                data: { assessmentId: existingAssessment._id }
            });
        }

        // Create the Assessment
        const assessment = await Assessment.create({
            tenantId: req.tenantId,
            vendorId: vendor._id,
            questionnaireId: questionnaire._id,
            name: `Inherent Risk Assessment - ${vendor.name}`,
            status: 'Sent', // Sent to Internal Owner
            assessmentType: 'Inherent',
            dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
            initiatedBy: req.user.id,
            assignedTo: vendor.internalOwner, // Assign to Business Owner
            sentDate: new Date()
        });

        // Update vendor status to Stage 2: Inherent Assessment
        vendor.status = 'Inherent Assessment';
        await vendor.save();

        // Log action
        await AuditLog.create({
            action: 'ASSESSMENT_CREATE',
            userId: req.user.id,
            resourceType: 'Assessment',
            resourceId: assessment._id,
            description: `Started Inherent Risk Assessment for ${vendor.name}`,
            tenantId: req.tenantId
        });

        // Notify Business Owner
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

    } catch (error) {
        console.error('Onboarding start error:', error);
        res.status(500).json({ success: false, message: 'Failed to start onboarding', error: error.message });
    }
});

module.exports = router;
