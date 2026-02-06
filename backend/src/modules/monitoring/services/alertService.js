/**
 * =============================================================================
 * Alert Service
 * =============================================================================
 * Evaluates changes in vendor risk posture and generates notifications.
 */

const processScanResult = async (conn, vendor, previousScore, newFindings) => {
    const CMNotification = conn.model('CMNotification', require('../models/CMNotification'));
    const notifications = [];

    // 1. Check for Risk Score Drop
    if (previousScore !== null && vendor.currentRiskScore < previousScore) {
        const drop = previousScore - vendor.currentRiskScore;
        // Only alert on significant drops (> 5 points) or if it crosses a threshold?
        // For MVP, alert on ANY drop to show it working.

        await CMNotification.create({
            type: 'RISK_SCORE_DROP',
            title: `Risk Score Dropped for ${vendor.name}`,
            message: `Risk score decreased by ${drop} points (from ${previousScore} to ${vendor.currentRiskScore}).`,
            vendorId: vendor._id
        });
        notifications.push('Score Drop');
    }

    // 2. Check for New Critical/High Findings
    for (const finding of newFindings) {
        if (finding.severity === 'CRITICAL') {
            await CMNotification.create({
                type: 'NEW_CRITICAL_FINDING',
                title: `Critical Issue Detected: ${vendor.name}`,
                message: `New Critical finding found: ${finding.title}`,
                vendorId: vendor._id,
                findingId: finding._id
            });
            notifications.push('New Critical Finding');
        } else if (finding.severity === 'HIGH') {
            await CMNotification.create({
                type: 'NEW_HIGH_FINDING',
                title: `High Risk Issue Detected: ${vendor.name}`,
                message: `New High severity finding found: ${finding.title}`,
                vendorId: vendor._id,
                findingId: finding._id
            });
            notifications.push('New High Finding');
        }
    }

    if (notifications.length > 0) {
        console.log(`[AlertService] Generated ${notifications.length} alerts for ${vendor.name}`);
    }
};

module.exports = {
    processScanResult
};
