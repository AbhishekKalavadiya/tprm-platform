/**
 * =============================================================================
 * Trust Card Routes
 * =============================================================================
 *
 * Mounted at /api/trust-cards
 */

const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard, RequirePermission } = require('../../../security/middleware/AuthGuard');
const TrustCardService = require('../services/trustCard.service');

// =========================================================================
// Public route — no auth, email-gated access
// =========================================================================

/**
 * GET /api/trust-cards/public/:publicToken
 * Access a shared trust card (email + accessToken required, or card is public)
 */
router.get('/public/:publicToken', async (req, res) => {
    try {
        // We need to resolve tenant from the card itself
        // Public cards need a different approach — find the card across tenants
        // For now, require token+email in query params
        const { token, email } = req.query;
        const { publicToken } = req.params;

        if (!publicToken) {
            return res.status(400).json({ success: false, message: 'Invalid card link' });
        }

        // We need db context. For public access, the tenant info must come from the card.
        // Solution: use a middleware-free DB lookup. Import the master tenant to find which DB has this card.
        const MasterTenant = require('../../admin/models/MasterTenant');
        const mongoose = require('mongoose');
        const tenants = await MasterTenant.find({ isActive: true }).lean();

        let foundCard = null;
        for (const tenant of tenants) {
            try {
                const tenantDb = mongoose.connection.useDb(`tprm_${tenant.tenantId}`, { useCache: true });
                const TrustCard = tenantDb.models.TrustCard || require('../models/TrustCard')(tenantDb);
                const card = await TrustCard.findOne({ publicToken, status: 'completed' }).lean();

                if (card) {
                    // Check access
                    if (card.isPublic) {
                        foundCard = card;
                        break;
                    }
                    if (token && email) {
                        const access = card.sharedAccess.find(s => s.accessToken === token && s.email === email);
                        if (access) {
                            // Update last accessed
                            await TrustCard.updateOne(
                                { _id: card._id, 'sharedAccess._id': access._id },
                                { $set: { 'sharedAccess.$.lastAccessedAt': new Date() } }
                            );
                            foundCard = card;
                            break;
                        }
                    }
                }
            } catch {
                // Skip tenant if DB error
            }
        }

        if (!foundCard) {
            return res.status(403).json({
                success: false,
                message: 'Access denied. Please check your email and access link, or contact the organization that shared this card.'
            });
        }

        // Strip sensitive fields for public view
        const { sharedAccess, ...publicCard } = foundCard;
        res.json({ success: true, data: publicCard });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =========================================================================
// Authenticated routes
// =========================================================================

router.use(TenantResolver);
router.use(AuthGuard);

/**
 * GET /api/trust-cards
 * List all trust cards for this tenant
 */
router.get('/', RequirePermission('assessments_view'), async (req, res) => {
    try {
        const TrustCard = req.db.models.TrustCard || require('../models/TrustCard')(req.db);
        const cards = await TrustCard.find()
            .sort({ createdAt: -1 })
            .populate('generatedBy', 'name email')
            .lean();

        res.json({ success: true, data: cards });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/trust-cards/:id
 * Get a specific trust card
 */
router.get('/:id', RequirePermission('assessments_view'), async (req, res) => {
    try {
        const TrustCard = req.db.models.TrustCard || require('../models/TrustCard')(req.db);
        const card = await TrustCard.findById(req.params.id)
            .populate('generatedBy', 'name email')
            .lean();

        if (!card) return res.status(404).json({ success: false, message: 'Trust card not found' });
        res.json({ success: true, data: card });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/trust-cards/generate
 * Generate a trust card for an assessment
 */
router.post('/generate', RequirePermission('assessments_review'), async (req, res) => {
    try {
        const { assessmentId } = req.body;
        if (!assessmentId) {
            return res.status(400).json({ success: false, message: 'assessmentId is required' });
        }

        // Get tenant name for "Assessed by" field
        const MasterTenant = require('../../admin/models/MasterTenant');
        const tenant = await MasterTenant.findOne({ tenantId: req.tenantId }).lean();
        const tenantName = tenant?.name || tenant?.tenantId || 'Organization';

        const service = new TrustCardService(req.db);
        const card = await service.generate(assessmentId, req.user._id, tenantName);

        res.status(201).json({ success: true, data: card, message: 'Trust card generation started' });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/trust-cards/:id/share
 * Share a trust card with an email
 */
router.post('/:id/share', RequirePermission('assessments_review'), async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ success: false, message: 'email is required' });

        const service = new TrustCardService(req.db);
        const result = await service.shareWithEmail(req.params.id, email, req.user._id);

        res.json({ success: true, data: result });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * DELETE /api/trust-cards/:id/share/:accessId
 * Revoke shared access
 */
router.delete('/:id/share/:accessId', RequirePermission('assessments_review'), async (req, res) => {
    try {
        const service = new TrustCardService(req.db);
        await service.revokeAccess(req.params.id, req.params.accessId);
        res.json({ success: true, message: 'Access revoked' });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * DELETE /api/trust-cards/:id
 * Delete a trust card
 */
router.delete('/:id', RequirePermission('assessments_review'), async (req, res) => {
    try {
        const TrustCard = req.db.models.TrustCard || require('../models/TrustCard')(req.db);
        const card = await TrustCard.findByIdAndDelete(req.params.id);
        if (!card) return res.status(404).json({ success: false, message: 'Trust card not found' });
        res.json({ success: true, message: 'Trust card deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
