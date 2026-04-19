/**
 * =============================================================================
 * Monitoring Routes (Monitoring Module)
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const AuthGuardModule = require('../../../security/middleware/AuthGuard');
const AuthGuard = AuthGuardModule.AuthGuard;
const RequirePermission = AuthGuardModule.RequirePermission;

const CMVendorFactory = require('../models/CMVendor');
const CMNotificationFactory = require('../models/CMNotification');

const CMFeatureGate = require('../../../security/middleware/CMFeatureGate');

// Middleware
router.use(TenantResolver);
router.use(AuthGuard);
router.use(CMFeatureGate);

// Note: For this migration, we are accessing legacy models dynamically via req.db
// Ideally these should be moved to Factory Pattern in this module.

/**
 * GET /api/monitoring/vendors
 */
router.get('/vendors', RequirePermission('cm_view'), async (req, res) => {
    try {
        const CMVendor = CMVendorFactory(req.db);

        const vendors = await CMVendor.find({ monitoringStatus: { $ne: 'archived' } }).sort({ createdAt: -1 });
        res.json({ success: true, count: vendors.length, data: { vendors } });
    } catch (error) {
        // Fallback or Error
        console.error('Monitoring List Error', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/monitoring/vendors
 */
router.post('/vendors', RequirePermission('cm_manage'), async (req, res) => {
    try {
        const { name, primaryDomain, description, tags } = req.body;
        const CMVendor = CMVendorFactory(req.db);

        if (!name || !primaryDomain) return res.status(400).json({ success: false, message: 'Missing fields' });

        const existing = await CMVendor.findOne({ primaryDomain: primaryDomain.toLowerCase() });
        if (existing) return res.status(400).json({ success: false, message: 'Domain already exists' });

        const vendor = await CMVendor.create({
            name,
            primaryDomain: primaryDomain.toLowerCase(),
            description,
            tags: tags || [],
            monitoringStatus: 'active'
        });

        res.status(201).json({ success: true, data: vendor });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/monitoring/notifications
 */
router.get('/notifications', RequirePermission('cm_view'), async (req, res) => {
    try {
        const CMNotification = CMNotificationFactory(req.db);

        const notifications = await CMNotification.find({})
            .sort({ read: 1, createdAt: -1 })
            .limit(50);

        res.json({ success: true, count: notifications.length, data: { notifications } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// GET /api/monitoring/vendors/:id
// =============================================================================
router.get('/vendors/:id', RequirePermission('cm_view'), async (req, res) => {
    try {
        const CMVendor = CMVendorFactory(req.db);
        const vendor = await CMVendor.findById(req.params.id);

        if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

        res.json({ success: true, data: vendor });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// DELETE /api/monitoring/vendors/:id
// =============================================================================
router.delete('/vendors/:id', RequirePermission('cm_manage'), async (req, res) => {
    try {
        const CMVendor = CMVendorFactory(req.db);
        await CMVendor.findByIdAndDelete(req.params.id);
        res.json({ success: true, message: 'Vendor deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// GET /api/monitoring/vendors/:id/findings
// =============================================================================
router.get('/vendors/:id/findings', RequirePermission('cm_view'), async (req, res) => {
    try {
        const CMFindingFactory = require('../models/CMFinding');
        const CMFinding = CMFindingFactory(req.db);

        const findings = await CMFinding.find({ vendorId: req.params.id }).sort({ observedAt: -1 });
        res.json({ success: true, data: findings });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// GET /api/monitoring/vendors/:id/score-history
// =============================================================================
router.get('/vendors/:id/score-history', RequirePermission('cm_view'), async (req, res) => {
    try {
        const CMScoreHistoryFactory = require('../models/CMScoreHistory');
        const CMScoreHistory = CMScoreHistoryFactory(req.db);

        const history = await CMScoreHistory.find({ vendorId: req.params.id })
            .sort({ recordedAt: 1 })
            .limit(30); // Last 30 points

        res.json({ success: true, data: history });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// POST /api/monitoring/vendors/:id/scan
// =============================================================================
router.post('/vendors/:id/scan', RequirePermission('cm_manage'), async (req, res) => {
    try {
        const { scanVendorInternal } = require('../services/cmScheduler');
        const CMVendor = CMVendorFactory(req.db);
        const vendor = await CMVendor.findById(req.params.id);

        if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

        // Wait for the scan to complete to give immediate feedback
        // Pass the vendor document and the EXISTING connection (req.db)
        const result = await scanVendorInternal(vendor, req.db);

        res.json({
            success: true,
            message: 'Scan complete',
            data: {
                findingsCount: result.findingsCount,
                score: result.score
            }
        });
    } catch (error) {
        console.error('Scan Error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// GET /api/cm/export - Export all CM vendors and findings as CSV
// =============================================================================
router.get('/export', RequirePermission('cm_view'), async (req, res) => {
    try {
        const CMVendor = CMVendorFactory(req.db);
        const CMFindingFactory = require('../models/CMFinding');
        const CMFinding = CMFindingFactory(req.db);

        const vendors = await CMVendor.find({ monitoringStatus: { $ne: 'archived' } });

        // Build CSV content  
        const headers = ['Vendor Name', 'Domain', 'Risk Score', 'Status', 'Findings Count', 'Last Scanned'];
        const rows = [];

        for (const vendor of vendors) {
            const findingsCount = await CMFinding.countDocuments({ vendorId: vendor._id });
            rows.push([
                vendor.name,
                vendor.primaryDomain,
                vendor.riskScore || 'N/A',
                vendor.monitoringStatus,
                findingsCount,
                vendor.lastScannedAt ? new Date(vendor.lastScannedAt).toISOString() : 'Never'
            ]);
        }

        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        ].join('\n');

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename=cm_export_${new Date().toISOString().split('T')[0]}.csv`);
        res.send(csvContent);
    } catch (error) {
        console.error('Export Error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
