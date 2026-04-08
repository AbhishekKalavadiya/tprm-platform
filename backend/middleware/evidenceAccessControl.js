/**
 * =============================================================================
 * Evidence Access Control Middleware
 * =============================================================================
 * Vendor: own uploads only
 * Business Owner: all evidence on risks they own
 * Admin / Risk Manager: all evidence
 * Business Manager: read-only, escalated risks only
 * Auditor: read-only
 */
module.exports = async function checkEvidenceAccess(req, res, next) {
    try {
        const db = req.db;
        const RemediationEvidence = db.models.RemediationEvidence
            || require('../src/modules/risks/models/RemediationEvidence')(db);
        const Risk = db.models.Risk
            || require('../src/modules/risks/models/Risk')(db);

        const evidenceId = req.params.evidenceId;
        if (!evidenceId) return next();

        const evidence = await RemediationEvidence.findById(evidenceId);
        if (!evidence) {
            return res.status(404).json({ success: false, error: { code: 'EVIDENCE_NOT_FOUND', message: 'Evidence not found' } });
        }
        const risk = await Risk.findById(evidence.riskId);
        if (!risk) {
            return res.status(404).json({ success: false, error: { code: 'RISK_NOT_FOUND', message: 'Risk not found' } });
        }

        const user = req.user;
        const isWrite = ['POST', 'PUT', 'DELETE'].includes(req.method);

        if (user.role === 'Vendor') {
            if (evidence.uploadedBy.toString() !== user._id.toString()) {
                return res.status(403).json({ success: false, error: { code: 'PERMISSION_DENIED', message: 'Vendor can only access own uploads' } });
            }
        } else if (user.role === 'Business Manager') {
            if (isWrite || risk.currentStatus !== 'Escalated') {
                return res.status(403).json({ success: false, error: { code: 'PERMISSION_DENIED', message: 'Business Manager read-only on escalated risks' } });
            }
        } else if (user.role === 'Auditor') {
            if (isWrite) {
                return res.status(403).json({ success: false, error: { code: 'PERMISSION_DENIED', message: 'Auditor is read-only' } });
            }
        }
        // Admin, Risk Manager, Business Owner, Assessor pass through

        req.evidence = evidence;
        req.risk = risk;
        next();
    } catch (err) {
        console.error('[evidenceAccessControl]', err);
        res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message } });
    }
};
