/**
 * =============================================================================
 * Reports & Analytics Routes
 * =============================================================================
 *
 * Provides aggregated analytics data for the Reports page:
 *   - Risk heatmap (5×5 impact × likelihood matrix)
 *   - Vendor risk trends (CMScoreHistory over time)
 *   - Assessment cycle time analytics
 *   - Compliance coverage (LLM validation results)
 *   - Executive summary data for PDF export
 */

const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard, RequirePermission } = require('../../../security/middleware/AuthGuard');

router.use(TenantResolver);
router.use(AuthGuard);

// =============================================================================
// GET /api/reports/risk-heatmap
// 5×5 matrix of impact × likelihood with risk counts per cell
// =============================================================================
router.get('/risk-heatmap', RequirePermission('reports_view'), async (req, res) => {
    try {
        const RiskFactory = require('../../risks/models/Risk');
        const Risk = RiskFactory(req.db);

        const risks = await Risk.find({ currentStatus: { $nin: ['Closed', 'Resolved'] } })
            .select('impact likelihood riskLevel title vendorId')
            .populate('vendorId', 'name')
            .lean();

        // Build 5×5 matrix
        const matrix = {};
        for (let impact = 1; impact <= 5; impact++) {
            for (let likelihood = 1; likelihood <= 5; likelihood++) {
                matrix[`${impact}-${likelihood}`] = { impact, likelihood, count: 0, risks: [] };
            }
        }

        for (const risk of risks) {
            const imp = Math.min(Math.max(risk.impact || 1, 1), 5);
            const lik = Math.min(Math.max(risk.likelihood || 1, 1), 5);
            const key = `${imp}-${lik}`;
            matrix[key].count++;
            if (matrix[key].risks.length < 5) {
                matrix[key].risks.push({
                    _id: risk._id,
                    title: risk.title,
                    riskLevel: risk.riskLevel,
                    vendor: risk.vendorId?.name || 'Unknown'
                });
            }
        }

        // Summary counts by level
        const summary = { Critical: 0, High: 0, Medium: 0, Low: 0 };
        for (const risk of risks) {
            if (summary[risk.riskLevel] !== undefined) summary[risk.riskLevel]++;
        }

        res.json({ success: true, data: { matrix: Object.values(matrix), summary, totalRisks: risks.length } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// GET /api/reports/vendor-trends
// Vendor risk score trends over time from CMScoreHistory
// =============================================================================
router.get('/vendor-trends', RequirePermission('reports_view'), async (req, res) => {
    try {
        const CMScoreHistoryFactory = require('../../monitoring/models/CMScoreHistory');
        const CMVendorFactory = require('../../monitoring/models/CMVendor');

        let CMScoreHistory, CMVendor;
        try {
            CMScoreHistory = CMScoreHistoryFactory(req.db);
            CMVendor = CMVendorFactory(req.db);
        } catch {
            return res.json({ success: true, data: { vendors: [] } });
        }

        const vendors = await CMVendor.find({ monitoringStatus: 'active' }).select('name primaryDomain currentRiskScore').lean();

        const vendorTrends = [];
        for (const vendor of vendors) {
            const history = await CMScoreHistory.find({ vendorId: vendor._id })
                .sort({ recordedAt: 1 })
                .limit(30)
                .lean();

            vendorTrends.push({
                vendorId: vendor._id,
                name: vendor.name,
                currentScore: vendor.currentRiskScore,
                history: history.map(h => ({
                    date: h.recordedAt,
                    score: h.score,
                    breakdown: h.breakdown || null
                }))
            });
        }

        res.json({ success: true, data: { vendors: vendorTrends } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// GET /api/reports/assessment-analytics
// Cycle time, bottleneck, and completion analytics
// =============================================================================
router.get('/assessment-analytics', RequirePermission('reports_view'), async (req, res) => {
    try {
        const AssessmentFactory = require('../../assessments/models/Assessment');
        const Assessment = AssessmentFactory(req.db);

        const assessments = await Assessment.find({})
            .select('status current_stage sentDate startedDate submittedDate reviewStartedDate completedDate dueDate createdAt name vendorId assessmentType')
            .populate('vendorId', 'name')
            .lean();

        // Cycle time analysis (only for assessments with enough date data)
        const cycleTimes = [];
        const stageTimings = { send_to_start: [], start_to_submit: [], submit_to_review: [], review_to_complete: [] };
        const statusCounts = {};
        let overdueCount = 0;
        const now = new Date();

        for (const a of assessments) {
            statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;

            if (a.dueDate && new Date(a.dueDate) < now && !['Completed', 'Approved', 'Closed', 'Cancelled'].includes(a.status)) {
                overdueCount++;
            }

            const sent = a.sentDate ? new Date(a.sentDate) : null;
            const started = a.startedDate ? new Date(a.startedDate) : null;
            const submitted = a.submittedDate ? new Date(a.submittedDate) : null;
            const reviewStarted = a.reviewStartedDate ? new Date(a.reviewStartedDate) : null;
            const completed = a.completedDate ? new Date(a.completedDate) : null;

            if (sent && started) stageTimings.send_to_start.push(daysBetween(sent, started));
            if (started && submitted) stageTimings.start_to_submit.push(daysBetween(started, submitted));
            if (submitted && reviewStarted) stageTimings.submit_to_review.push(daysBetween(submitted, reviewStarted));
            if (reviewStarted && completed) stageTimings.review_to_complete.push(daysBetween(reviewStarted, completed));

            if (sent && completed) {
                cycleTimes.push({
                    name: a.name,
                    vendor: a.vendorId?.name || 'Unknown',
                    days: daysBetween(sent, completed),
                    completedAt: completed
                });
            }
        }

        const avgCycleTime = cycleTimes.length > 0
            ? Math.round(cycleTimes.reduce((s, c) => s + c.days, 0) / cycleTimes.length)
            : null;

        // Bottleneck: which stage takes longest on average?
        const bottleneck = {};
        const stageLabels = {
            send_to_start: 'Sent → Started',
            start_to_submit: 'Started → Submitted',
            submit_to_review: 'Submitted → Under Review',
            review_to_complete: 'Under Review → Completed'
        };
        for (const [key, times] of Object.entries(stageTimings)) {
            bottleneck[key] = {
                label: stageLabels[key],
                avgDays: times.length > 0 ? Math.round(times.reduce((s, t) => s + t, 0) / times.length * 10) / 10 : null,
                count: times.length
            };
        }

        // Monthly completion trend (last 12 months)
        const monthlyCompletions = {};
        for (let i = 11; i >= 0; i--) {
            const d = new Date();
            d.setMonth(d.getMonth() - i);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            monthlyCompletions[key] = 0;
        }
        for (const ct of cycleTimes) {
            const key = `${ct.completedAt.getFullYear()}-${String(ct.completedAt.getMonth() + 1).padStart(2, '0')}`;
            if (monthlyCompletions[key] !== undefined) monthlyCompletions[key]++;
        }

        res.json({
            success: true,
            data: {
                totalAssessments: assessments.length,
                statusCounts,
                overdueCount,
                avgCycleTimeDays: avgCycleTime,
                bottleneck,
                monthlyCompletions,
                recentCompletions: cycleTimes.sort((a, b) => b.completedAt - a.completedAt).slice(0, 10)
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// GET /api/reports/compliance-coverage
// Controls validated vs gaps from LLM validation results
// =============================================================================
router.get('/compliance-coverage', RequirePermission('reports_view'), async (req, res) => {
    try {
        const AssessmentFactory = require('../../assessments/models/Assessment');
        const Assessment = AssessmentFactory(req.db);

        // Find assessments that have LLM suggestions
        const assessments = await Assessment.find({
            'responses.llmSuggestion': { $exists: true }
        }).select('responses name vendorId').populate('vendorId', 'name').lean();

        let totalQuestions = 0;
        let validated = 0;
        let consistent = 0;
        let conflicting = 0;
        let notFound = 0;
        let pending = 0;
        const controlsFound = {};
        const findingsBySeverity = { Critical: 0, High: 0, Medium: 0, Low: 0 };

        for (const a of assessments) {
            for (const resp of (a.responses || [])) {
                totalQuestions++;
                const sug = resp.llmSuggestion;
                if (!sug || !sug.socStatus) {
                    pending++;
                    continue;
                }
                validated++;
                if (sug.socStatus === 'found_consistent') consistent++;
                else if (sug.socStatus === 'found_conflicting') conflicting++;
                else notFound++;

                // Track controls coverage
                if (sug.controlsMapped && Array.isArray(sug.controlsMapped)) {
                    for (const ctrl of sug.controlsMapped) {
                        if (!controlsFound[ctrl]) controlsFound[ctrl] = { validated: 0, issues: 0 };
                        controlsFound[ctrl].validated++;
                        if (sug.socStatus === 'found_conflicting') controlsFound[ctrl].issues++;
                    }
                }

                if (sug.severity && findingsBySeverity[sug.severity] !== undefined) {
                    findingsBySeverity[sug.severity]++;
                }
            }
        }

        const coverageRate = totalQuestions > 0 ? Math.round((validated / totalQuestions) * 100) : 0;
        const consistencyRate = validated > 0 ? Math.round((consistent / validated) * 100) : 0;

        // Sort controls by most validated
        const controlsList = Object.entries(controlsFound)
            .map(([name, data]) => ({ name, ...data }))
            .sort((a, b) => b.validated - a.validated);

        res.json({
            success: true,
            data: {
                totalQuestions,
                validated,
                consistent,
                conflicting,
                notFound,
                pending,
                coverageRate,
                consistencyRate,
                controlsList,
                findingsBySeverity,
                assessmentsAnalyzed: assessments.length
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// GET /api/reports/executive-summary
// Aggregated data for the executive summary PDF
// =============================================================================
router.get('/executive-summary', RequirePermission('reports_view'), async (req, res) => {
    try {
        const VendorFactory = require('../../vendors/models/Vendor');
        const RiskFactory = require('../../risks/models/Risk');
        const AssessmentFactory = require('../../assessments/models/Assessment');
        const Vendor = VendorFactory(req.db);
        const Risk = RiskFactory(req.db);
        const Assessment = AssessmentFactory(req.db);

        const [vendors, risks, assessments] = await Promise.all([
            Vendor.find({ isActive: true }).select('name riskTier riskScore vendor_status industry').lean(),
            Risk.find({}).select('riskLevel currentStatus impact likelihood vendorId').lean(),
            Assessment.find({}).select('status completedDate responses').lean()
        ]);

        const vendorsByTier = { Critical: 0, High: 0, Medium: 0, Low: 0, Unassigned: 0 };
        const vendorsByStatus = {};
        let totalRiskScore = 0;
        let scoredVendors = 0;
        for (const v of vendors) {
            vendorsByTier[v.riskTier || 'Unassigned']++;
            vendorsByStatus[v.vendor_status] = (vendorsByStatus[v.vendor_status] || 0) + 1;
            if (v.riskScore != null) { totalRiskScore += v.riskScore; scoredVendors++; }
        }

        const openRisks = risks.filter(r => !['Closed', 'Resolved'].includes(r.currentStatus));
        const risksByLevel = { Critical: 0, High: 0, Medium: 0, Low: 0 };
        for (const r of openRisks) {
            if (risksByLevel[r.riskLevel] !== undefined) risksByLevel[r.riskLevel]++;
        }

        const completedAssessments = assessments.filter(a => ['Completed', 'Approved', 'Closed'].includes(a.status));
        const validatedQuestions = assessments.reduce((sum, a) => {
            return sum + (a.responses || []).filter(r => r.llmSuggestion?.socStatus).length;
        }, 0);

        res.json({
            success: true,
            data: {
                generatedAt: new Date().toISOString(),
                vendors: {
                    total: vendors.length,
                    byTier: vendorsByTier,
                    byStatus: vendorsByStatus,
                    avgRiskScore: scoredVendors > 0 ? Math.round(totalRiskScore / scoredVendors) : null
                },
                risks: {
                    total: risks.length,
                    open: openRisks.length,
                    byLevel: risksByLevel
                },
                assessments: {
                    total: assessments.length,
                    completed: completedAssessments.length,
                    validatedQuestions
                }
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

function daysBetween(d1, d2) {
    return Math.max(0, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)));
}

module.exports = router;
