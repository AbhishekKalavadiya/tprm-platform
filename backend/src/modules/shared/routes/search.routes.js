/**
 * =============================================================================
 * Global Search Routes (Shared Module)
 * =============================================================================
 *
 * GET /api/search?q=<query>
 * Searches across vendors, assessments, and risks.
 * Returns top results from each category.
 */

const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard } = require('../../../security/middleware/AuthGuard');

router.use(TenantResolver);
router.use(AuthGuard);

router.get('/', async (req, res) => {
    try {
        const { q } = req.query;
        if (!q || typeof q !== 'string' || q.trim().length < 2) {
            return res.json({ data: { vendors: [], assessments: [], risks: [] } });
        }

        const db = req.db;
        const query = q.trim();
        const regex = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

        const VendorFactory = require('../../vendors/models/Vendor');
        const AssessmentFactory = require('../../assessments/models/Assessment');
        const RiskFactory = require('../../risks/models/Risk');

        const Vendor = VendorFactory(db);
        const Assessment = AssessmentFactory(db);
        const Risk = RiskFactory(db);

        const [vendors, assessments, risks] = await Promise.all([
            Vendor.find({
                $or: [
                    { name: regex },
                    { vendorCode: regex },
                    { description: regex },
                    { industry: regex },
                    { 'contact.name': regex }
                ]
            })
            .select('name vendorCode industry riskTier status')
            .limit(5)
            .lean(),

            Assessment.find({
                $or: [
                    { name: regex },
                    { 'questionnaireId': regex }
                ]
            })
            .populate('vendorId', 'name')
            .populate('questionnaireId', 'title')
            .select('name status vendorId questionnaireId')
            .limit(5)
            .lean(),

            Risk.find({
                $or: [
                    { title: regex },
                    { description: regex },
                    { riskId: regex },
                    { category: regex }
                ]
            })
            .populate('vendorId', 'name')
            .select('title riskId priority riskLevel stage vendorId')
            .limit(5)
            .lean()
        ]);

        res.json({
            data: {
                vendors: vendors.map(v => ({
                    _id: v._id,
                    name: v.name,
                    vendorCode: v.vendorCode,
                    industry: v.industry,
                    riskTier: v.riskTier,
                    status: v.status
                })),
                assessments: assessments.map(a => ({
                    _id: a._id,
                    name: a.name || a.questionnaireId?.title || 'Assessment',
                    vendor: a.vendorId?.name,
                    status: a.status
                })),
                risks: risks.map(r => ({
                    _id: r._id,
                    title: r.title,
                    riskId: r.riskId,
                    priority: r.priority,
                    riskLevel: r.riskLevel,
                    stage: r.stage,
                    vendor: r.vendorId?.name
                }))
            }
        });
    } catch (err) {
        console.error('[Search] Error:', err.message);
        res.status(500).json({ error: 'Search failed' });
    }
});

module.exports = router;
