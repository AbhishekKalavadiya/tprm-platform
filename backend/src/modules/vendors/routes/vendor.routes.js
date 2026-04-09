/**
 * =============================================================================
 * Vendor Routes (Vendors Module)
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const Joi = require('joi');
const VendorService = require('../services/vendor.service');
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard, RequirePermission } = require('../../../security/middleware/AuthGuard');
const validateRequest = require('../../../security/middleware/ValidationMiddleware');

// =============================================================================
// Validation Schemas
// =============================================================================

const createVendorSchema = Joi.object({
    name: Joi.string().required().trim().max(200),
    contactName: Joi.string().required().trim(),
    contactEmail: Joi.string().email().required(),
    riskTier: Joi.string().valid('Critical', 'High', 'Medium', 'Low').optional(),
    industry: Joi.string().optional(),
    description: Joi.string().optional().max(2000),
    website: Joi.string().uri().optional().allow(''),
    // ... allow other fields
}).unknown(true); // Allow other fields for now to ease migration

const updateVendorSchema = Joi.object({
    name: Joi.string().optional().trim().max(200),
    contactEmail: Joi.string().email().optional(),
    // ...
}).unknown(true);

// =============================================================================
// Middleware Chain for Module
// =============================================================================
// All vendor routes require Tenant Context and Auth
router.use(TenantResolver);
router.use(AuthGuard);

// =============================================================================
// Routes
// =============================================================================

/**
 * GET /api/vendors
 */
router.get('/', RequirePermission('vendors_view'), async (req, res) => {
    try {
        const service = new VendorService(req.db);

        // RBAC logic to restrict query
        const filters = { ...req.query };

        if (req.user.role === 'Business Owner') {
            const AssessmentModel = req.db.models.Assessment || require('../../assessments/models/Assessment')(req.db);
            const myAssignedAssessments = await AssessmentModel.distinct('vendorId', { assignedTo: req.user._id });
            
            filters._businessOwnerId = req.user._id;
            filters._allowedVendorIds = myAssignedAssessments;
        }

        const result = await service.getAll(filters, {
            page: parseInt(req.query.page),
            limit: parseInt(req.query.limit),
            sort: req.query.sortBy ? { [req.query.sortBy]: req.query.sortOrder === 'asc' ? 1 : -1 } : undefined
        });

        res.status(200).json({
            success: true,
            count: result.vendors.length,
            data: result
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/vendors/active
 * Get all vendors in "Approved - Active" stage (Live/Active vendors).
 * Supports ?business_owner_id query param for filtering.
 * Business Owners are automatically scoped to their assigned vendors.
 */
router.get('/active', RequirePermission('vendors_view'), async (req, res) => {
    try {
        const service = new VendorService(req.db);
        const filters = {};
        if (req.query.business_owner_id) filters.business_owner_id = req.query.business_owner_id;

        const result = await service.getActiveVendors(
            filters,
            req.user._id,
            req.user.role
        );

        res.status(200).json({
            success: true,
            count: result.count,
            data: result
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/vendors/contacts
 * Get unique contact names and emails from all vendors for suggestions.
 */
router.get('/contacts', RequirePermission('vendors_view'), async (req, res) => {
    try {
        const service = new VendorService(req.db);
        const contacts = await service.getUniqueContacts();
        res.status(200).json({ success: true, data: contacts });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/vendors/:id
 */
router.get('/:id', RequirePermission('vendors_view'), async (req, res) => {
    try {
        const service = new VendorService(req.db);
        const vendor = await service.getById(req.params.id);

        if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

        // RBAC: Business Owners can only see vendors they own or are assigned to
        if (req.user.role === 'Business Owner') {
            const AssessmentModel = req.db.models.Assessment || require('../../assessments/models/Assessment')(req.db);
            const isAssigned = await AssessmentModel.exists({ vendorId: req.params.id, assignedTo: req.user._id });

            const internalOwnerId = vendor.internalOwner ? vendor.internalOwner._id.toString() : null;
            const businessOwnerId = vendor.businessOwnerId ? vendor.businessOwnerId._id.toString() : null;
            const userId = req.user._id.toString();

            if (internalOwnerId !== userId && businessOwnerId !== userId && !isAssigned) {
                return res.status(403).json({ success: false, message: 'Forbidden: You do not have access to this vendor.' });
            }
        }

        res.status(200).json({ success: true, data: { vendor } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/vendors
 */
router.post('/', RequirePermission('vendors_manage'), validateRequest(createVendorSchema), async (req, res) => {
    try {
        const service = new VendorService(req.db);
        const vendor = await service.create(req.body, req.user._id);

        res.status(201).json({ success: true, message: 'Vendor created', data: { vendor } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/vendors/:id
 */
router.put('/:id', RequirePermission('vendors_manage'), validateRequest(updateVendorSchema), async (req, res) => {
    try {
        const service = new VendorService(req.db);
        const vendor = await service.update(req.params.id, req.body, req.user._id);

        if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

        res.status(200).json({ success: true, message: 'Vendor updated', data: { vendor } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * DELETE /api/vendors/:id
 */
router.delete('/:id', RequirePermission('vendors_manage'), async (req, res) => {
    try {
        const service = new VendorService(req.db);
        const success = await service.delete(req.params.id, req.user._id);

        if (!success) return res.status(404).json({ success: false, message: 'Vendor not found' });

        res.status(200).json({ success: true, message: 'Vendor deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// Risk & Assessment Placeholders
// =============================================================================
// TODO: These endpoints heavily depend on 'Risk Engine' and 'Assessments' modules.
// Once those are migrated, we will re-integrate them here or route them to those modules.

router.post('/:id/calculate-risk', async (req, res) => {
    try {
        const RiskService = require('../../risk_engine/services/risk.service');
        const result = await RiskService.updateVendorRisk(req.params.id, req.db);

        if (!result) return res.status(404).json({ success: false, message: 'Vendor not found' });

        res.status(200).json({
            success: true,
            message: 'Risk calculation completed',
            data: result
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.post('/calculate-all-risks', async (req, res) => {
    try {
        const RiskService = require('../../risk_engine/services/risk.service');
        const VendorModel = req.db.models.Vendor || require('../models/Vendor')(req.db);
        const vendors = await VendorModel.find({ isActive: true });

        const results = [];
        for (const vendor of vendors) {
            results.push(await RiskService.updateVendorRisk(vendor._id, req.db));
        }

        res.status(200).json({
            success: true,
            message: `Risk calculation triggered for ${vendors.length} vendors`,
            count: results.length
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.post('/:id/onboarding', async (req, res) => {
    try {
        const VendorService = require('../services/vendor.service');
        const service = new VendorService(req.db);
        // NOTE: service.getById() runs results through _enrichWithInherentRisk()
        // which calls .toObject(), so it returns a plain POJO. We need a real
        // Mongoose document here because we mutate + save below.
        const vendor = await service.Vendor.findById(req.params.id);

        if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

        // Update status for onboarding
        vendor.status = 'Inherent Assessment';
        await vendor.save();

        // 1. Ensure Inherent Risk Template exists
        const AssessmentService = require('../../assessments/services/assessment.service');
        const assessmentService = new AssessmentService(req.db);
        const questionnaire = await assessmentService.ensureInherentRiskTemplate(req.user._id);

        // 2. Create the Assessment
        const assessment = await assessmentService.create({
            vendorId: vendor._id,
            questionnaireId: questionnaire._id,
            name: `Inherent Risk Assessment - ${vendor.name}`,
            status: 'Sent',
            assessmentType: 'Inherent',
            dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
            assignedTo: vendor.businessOwnerId || vendor.internalOwner || req.user._id,
            sentDate: new Date()
        }, req.user._id);

        // 3. Create notification for owner + all Admins
        const NotificationFactory = require('../../shared/models/Notification');
        const Notification = req.db.models.Notification
            || req.db.model('Notification', NotificationFactory.schema);

        const ownerId = vendor.businessOwnerId || vendor.internalOwner || req.user._id;
        const recipientIds = new Set([ownerId.toString()]);
        const adminIds = await NotificationFactory.getAdminRecipientIds(req.db);
        adminIds.forEach(id => recipientIds.add(id));
        recipientIds.delete(req.user._id.toString()); // actor exclusion

        if (recipientIds.size > 0) {
            await Notification.insertMany(Array.from(recipientIds).map(rid => ({
                recipient: rid,
                title: 'Inherent Risk Assessment Assigned',
                message: `Please complete the Inherent Risk Assessment for ${vendor.name} to proceed with onboarding.`,
                type: 'SYSTEM',
                resourceType: 'Assessment',
                resourceId: assessment._id
            })));
        }

        res.status(200).json({
            success: true,
            message: 'Onboarding process initiated and assessment assigned',
            data: { vendor, assessment }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/vendors/:id/reassess
 * Manually trigger a reassessment for an active vendor.
 * Only Risk Managers and Admins can trigger this.
 */
router.post('/:id/reassess', RequirePermission('vendors_manage'), async (req, res) => {
    try {
        const ReassessmentService = require('../../assessments/services/reassessment.service');
        const reassessmentService = new ReassessmentService(req.db);

        const { reassessment_date, immediate } = req.body;

        if (immediate) {
            const result = await reassessmentService.triggerReassessment(
                req.params.id,
                req.user._id,
                { immediate: true }
            );
            return res.status(200).json({
                success: true,
                message: 'Reassessment triggered immediately',
                data: result
            });
        }

        if (!reassessment_date) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a reassessment_date or set immediate: true'
            });
        }

        // Schedule for a future date (just set the date, cron will trigger it)
        const VendorService = require('../services/vendor.service');
        const service = new VendorService(req.db);
        // Load a real Mongoose doc — service.getById returns a POJO via
        // _enrichWithInherentRisk().toObject() and has no .save().
        const vendor = await service.Vendor.findById(req.params.id);

        if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

        vendor.next_reassessment_due = new Date(reassessment_date);
        vendor.lastActivityDate = new Date();
        await vendor.save();

        res.status(200).json({
            success: true,
            message: `Reassessment scheduled for ${new Date(reassessment_date).toLocaleDateString()}`,
            data: { vendor }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.get('/:id/risk-breakdown', RequirePermission('vendors_view'), async (req, res) => {
    try {
        const RiskService = require('../../risk_engine/services/risk.service');
        const breakdown = await RiskService.getVendorRiskBreakdown(req.params.id, req.db);

        if (!breakdown) return res.status(404).json({ success: false, message: 'Vendor not found' });

        res.status(200).json({ success: true, data: breakdown });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
