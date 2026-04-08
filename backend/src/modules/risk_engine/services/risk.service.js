/**
 * =============================================================================
 * Risk Service (Risk Engine Module)
 * =============================================================================
 * 
 * Pure logic for calculating Risk Scores.
 * Stateless where possible.
 */

const { executeFormula } = require('../../shared/utils/formulaParser');
const automationService = require('../../workflow/services/automationService');

class RiskService {
    constructor() {
        // Default weights
        this.defaultWeights = {
            industry: 20,
            dataElements: 25,
            assessmentScore: 30,
            contractValue: 15,
            compliance: 10
        };

        // Static tiers
        this.tierThresholds = {
            'Critical': { min: 80, max: 100 },
            'High': { min: 60, max: 79 },
            'Medium': { min: 40, max: 59 },
            'Low': { min: 0, max: 39 }
        };
    }

    /**
     * Orchestrator: Update Vendor Risk in DB
     * @param {string} vendorId 
     * @param {Object} db - Tenant DB Connection
     */
    async updateVendorRisk(vendorId, db) {
        // Load Models dynamically from the DB connection
        const Vendor = db.models.Vendor || require('../../vendors/models/Vendor')(db);
        const Assessment = db.models.Assessment || require('../../assessments/models/Assessment')(db);
        let TenantConfig;
        try {
            TenantConfig = db.model('TenantConfig');
        } catch (e) { }

        const vendor = await Vendor.findById(vendorId);
        if (!vendor) return null;

        // Capture previous score/tier before mutations so we can detect an
        // actual change and fire the 'risk_score_changed' automation trigger.
        const previousRiskScore = typeof vendor.riskScore === 'number' ? vendor.riskScore : null;
        const previousRiskTier = vendor.riskTier || 'Unassigned';

        // Fetch Data
        const assessments = await Assessment.find({ vendorId: vendor._id });
        const config = TenantConfig ? await TenantConfig.findOne().sort({ updatedAt: -1 }) : null;

        // Force 'Pending Inherent' if Inherent is not completed
        const inherentAssessments = assessments.filter(a => a.assessmentType === 'Inherent');
        const latestInherent = inherentAssessments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];

        // Propagate Inherent Risk fields from the latest Inherent assessment to the vendor,
        // regardless of the overall residual-scoring gate below. This lets the UI show the
        // inherent tier and numeric score as soon as the BO submits the inherent assessment.
        if (latestInherent) {
            if (latestInherent.riskLevel && latestInherent.riskLevel !== 'Unassigned') {
                vendor.inherentRiskTier = latestInherent.riskLevel;
            }
            if (typeof latestInherent.riskScore === 'number') {
                vendor.inherentRiskScore = latestInherent.riskScore;
            }
        } else {
            vendor.inherentRiskTier = 'Unassigned';
            vendor.inherentRiskScore = null;
        }

        if (!latestInherent || !['Completed', 'Approved', 'Closed'].includes(latestInherent.status)) {
            vendor.riskScore = null;
            vendor.riskTier = 'Unassigned';
            vendor.scoringResults = {};
            await vendor.save();
            return {
                totalScore: null,
                tier: 'Unassigned',
                scoringResults: {},
                breakdown: {},
                recommendations: [],
                inherentRiskScore: vendor.inherentRiskScore,
                inherentRiskTier: vendor.inherentRiskTier
            };
        }

        // Calculate
        const result = await this.calculateRisk(vendor, assessments, config);

        // Save
        vendor.riskScore = result.totalScore;
        vendor.riskTier = result.tier;
        if (result.scoringResults) {
            vendor.scoringResults = result.scoringResults;
        }

        await vendor.save();

        // Fire 'risk_score_changed' automation trigger only when the score or
        // tier actually changed, so user-defined rules like "notify on risk
        // score change" do not spam on every recompute.
        const scoreChanged = previousRiskScore !== vendor.riskScore;
        const tierChanged = previousRiskTier !== vendor.riskTier;
        if (scoreChanged || tierChanged) {
            try {
                const payload = vendor.toObject();
                payload.previousRiskScore = previousRiskScore;
                payload.previousRiskTier = previousRiskTier;
                // Expose `vendor.*` so conditions/templates can use it.
                payload.vendor = payload;
                await automationService.triggerRules('risk_score_changed', payload, db.name);
            } catch (err) {
                console.error('[RiskService] Automation trigger error (risk_score_changed):', err.message);
            }
        }

        return {
            ...result,
            inherentRiskScore: vendor.inherentRiskScore,
            inherentRiskTier: vendor.inherentRiskTier
        };
    }

    /**
     * Read-only breakdown retrieval
     */
    async getVendorRiskBreakdown(vendorId, db) {
        const Vendor = db.models.Vendor || require('../../vendors/models/Vendor')(db);
        const Assessment = db.models.Assessment || require('../../assessments/models/Assessment')(db);
        let TenantConfig;
        try {
            TenantConfig = db.model('TenantConfig');
        } catch (e) { }

        const vendor = await Vendor.findById(vendorId);
        if (!vendor) return null;

        const assessments = await Assessment.find({ vendorId: vendor._id });
        const config = TenantConfig ? await TenantConfig.findOne().sort({ updatedAt: -1 }) : null;

        const inherentAssessments = assessments.filter(a => a.assessmentType === 'Inherent');
        const latestInherent = inherentAssessments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
        
        if (!latestInherent || !['Completed', 'Approved', 'Closed'].includes(latestInherent.status)) {
            return { totalScore: null, tier: 'Unassigned', scoringResults: {}, breakdown: {}, recommendations: [] };
        }

        return this.calculateRisk(vendor, assessments, config);
    }

    /**
     * Pure Calculation Logic
     */
    async calculateRisk(vendor, assessments, config) {
        // 1. Prepare Context
        const context = this.prepareContext(vendor, assessments);
        const scoringResults = {};

        // 2. Evaluate Dynamic Formulas
        if (config && config.riskFormulas) {
            for (const formula of config.riskFormulas) {
                if (formula.isActive === false) continue;

                // Dependencies: FormulaParser must be available
                // If pure logic, we assume formula parser is just a util
                const evalResult = executeFormula(formula.tokens || [], context);
                const score = (evalResult.success && evalResult.result !== undefined) ? evalResult.result : 0;

                let matchedRange = null;
                if (formula.ranges) {
                    matchedRange = formula.ranges.find(r => score >= r.min && score <= r.max);
                }

                scoringResults[formula._id.toString()] = {
                    score: score,
                    label: matchedRange ? matchedRange.label : 'N/A',
                    color: matchedRange ? matchedRange.color : '#808080',
                    calculatedAt: new Date()
                };
            }
        }

        // 3. Legacy Score
        const legacy = this.calculateLegacyScore(vendor, assessments, config);
        const weights = (config && config.riskFactorWeights) ? config.riskFactorWeights : this.defaultWeights;

        return {
            totalScore: legacy.totalScore,
            tier: legacy.tier,
            scoringResults,
            breakdown: legacy.breakdown,
            weights: weights,
            recommendations: this.generateRecommendations(legacy.totalScore, legacy.breakdown)
        };
    }

    prepareContext(vendor, assessments) {
        const context = {};

        // SumInherentScore
        const inherentAssessments = assessments.filter(a => a.assessmentType === 'Inherent');
        context['SumInherentScore'] = inherentAssessments.reduce((sum, a) => sum + (a.riskScore || 0), 0);

        // TotalInherent
        context['TotalInherent'] = vendor.riskScore || 0; // Proxy

        // QuestionnaireScore (Latest)
        const sorted = [...assessments].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
        context['QuestionnaireScore'] = sorted.length > 0 ? (sorted[0].riskScore || 0) : 0;

        return context;
    }

    calculateLegacyScore(vendor, assessments, config) {
        const weights = (config && config.riskFactorWeights) ? config.riskFactorWeights : this.defaultWeights;
        const mappings = (config && config.riskScoreMappings) ? config.riskScoreMappings : null;
        let totalScore = 0;
        let totalWeight = 0;
        const breakdown = {};
        const breakdownDetail = {}; // Stores human-readable explanation for each factor

        // Helper to read Map or plain object from Mongoose
        const getMapValue = (mapOrObj, key) => {
            if (!mapOrObj) return undefined;
            if (typeof mapOrObj.get === 'function') return mapOrObj.get(key);
            return mapOrObj[key];
        };

        // 1. Industry — use configurable mapping or defaults.
        // The "Other" key has been removed from the editable mapping; unknown
        // industries fall back to a hardcoded neutral score (50).
        const INDUSTRY_FALLBACK_SCORE = 50;
        const defaultIndustryScores = { 'IT Services': 60, 'Cloud Provider': 65, 'SaaS': 60, 'Consulting': 45, 'Financial Services': 80, 'Healthcare': 75, 'Manufacturing': 55, 'Marketing': 40, 'Legal': 50, 'HR Services': 40, 'Retail': 50 };
        const industryMap = mappings?.industry || null;
        const vendorIndustry = vendor.industry || '';
        let indScore;
        if (industryMap) {
            indScore = getMapValue(industryMap, vendorIndustry);
            if (indScore === undefined) indScore = INDUSTRY_FALLBACK_SCORE;
        } else {
            indScore = defaultIndustryScores[vendorIndustry] !== undefined
                ? defaultIndustryScores[vendorIndustry]
                : INDUSTRY_FALLBACK_SCORE;
        }
        breakdown.industry = indScore;
        breakdownDetail.industry = `${vendorIndustry} → ${indScore}`;
        totalScore += indScore * (weights.industry || 0);
        totalWeight += (weights.industry || 0);

        // 2. Data Elements — sum individual element scores (configurable) capped at 100.
        // "Other" has been removed from the editable mapping; unknown elements
        // fall back to a hardcoded low score (10).
        const DATA_ELEMENT_FALLBACK_SCORE = 10;
        const defaultDataScores = { 'PII': 30, 'PHI': 35, 'Financial Data': 25, 'Credentials': 30, 'Intellectual Property': 20, 'Public Data': 5, 'Internal Data': 10 };
        const dataMap = mappings?.dataElements || null;
        const vendorElements = vendor.dataElements || [];
        let dataScore = 0;
        const dataDetails = [];
        if (vendorElements.length === 0) {
            dataScore = 0;
            dataDetails.push('No data elements');
        } else {
            for (const el of vendorElements) {
                let elScore;
                if (dataMap) {
                    elScore = getMapValue(dataMap, el);
                    if (elScore === undefined) elScore = DATA_ELEMENT_FALLBACK_SCORE;
                } else {
                    elScore = defaultDataScores[el] !== undefined
                        ? defaultDataScores[el]
                        : DATA_ELEMENT_FALLBACK_SCORE;
                }
                dataScore += elScore;
                dataDetails.push(`${el}: ${elScore}`);
            }
            dataScore = Math.min(dataScore, 100);
        }
        breakdown.dataElements = dataScore;
        breakdownDetail.dataElements = dataDetails.join(', ') + ` (total: ${dataScore}, capped at 100)`;
        totalScore += dataScore * (weights.dataElements || 0);
        totalWeight += (weights.dataElements || 0);

        // 3. Assessment — latest completed assessment score (no config needed)
        const completed = assessments.filter(a => a.status === 'Completed').sort((a, b) => new Date(b.completedDate) - new Date(a.completedDate));
        const assmtScore = completed.length > 0 ? (completed[0].riskScore || 0) : 50;
        breakdown.assessmentScore = assmtScore;
        breakdownDetail.assessmentScore = completed.length > 0 ? `Latest assessment score: ${assmtScore}` : 'No completed assessments (default: 50)';
        totalScore += assmtScore * (weights.assessmentScore || 0);
        totalWeight += (weights.assessmentScore || 0);

        // 4. Contract Value — use configurable thresholds or defaults
        const contractValue = vendor.contract?.value || 0;
        const defaultThresholds = [
            { min: 1000000, max: null, score: 90 },
            { min: 500000, max: 999999, score: 75 },
            { min: 100000, max: 499999, score: 60 },
            { min: 50000, max: 99999, score: 45 },
            { min: 0, max: 49999, score: 30 }
        ];
        const thresholds = mappings?.contractValue?.length > 0
            ? [...mappings.contractValue].sort((a, b) => b.min - a.min)
            : defaultThresholds;
        let contractScore = 30;
        for (const t of thresholds) {
            if (contractValue >= t.min && (t.max === null || contractValue <= t.max)) {
                contractScore = t.score;
                break;
            }
        }
        breakdown.contractValue = contractScore;
        breakdownDetail.contractValue = `$${contractValue.toLocaleString()} → ${contractScore}`;
        totalScore += contractScore * (weights.contractValue || 0);
        totalWeight += (weights.contractValue || 0);

        // 5. Compliance — sum cert reduction points from base score (configurable).
        // "Other" has been removed from the editable mapping; unknown
        // certifications fall back to a hardcoded small reduction (10).
        const CERT_FALLBACK_REDUCTION = 10;
        const defaultCertScores = { 'SOC 2': 25, 'ISO 27001': 20, 'GDPR Compliant': 15, 'HIPAA': 20, 'PCI DSS': 15 };
        const certMap = mappings?.compliance || null;
        const baseComplianceScore = mappings?.complianceBaseScore ?? 70;
        const certifications = vendor.certifications || [];
        let totalReduction = 0;
        const compDetails = [];
        for (const cert of certifications) {
            const certName = cert.name || '';
            let reduction;
            if (certMap) {
                reduction = getMapValue(certMap, certName);
                if (reduction === undefined) reduction = CERT_FALLBACK_REDUCTION;
            } else {
                reduction = defaultCertScores[certName] !== undefined
                    ? defaultCertScores[certName]
                    : CERT_FALLBACK_REDUCTION;
            }
            totalReduction += reduction;
            compDetails.push(`${certName}: -${reduction}`);
        }
        const complianceScore = Math.max(baseComplianceScore - totalReduction, 0);
        breakdown.compliance = complianceScore;
        breakdownDetail.compliance = certifications.length > 0
            ? `Base: ${baseComplianceScore}, ${compDetails.join(', ')} = ${complianceScore}`
            : `No certifications (base: ${baseComplianceScore})`;
        totalScore += complianceScore * (weights.compliance || 0);
        totalWeight += (weights.compliance || 0);

        // Final
        const finalScore = totalWeight > 0 ? Math.round(totalScore / totalWeight) : 50;

        return {
            totalScore: finalScore,
            tier: this.mapScoreToTier(finalScore, config),
            breakdown,
            breakdownDetail
        };
    }

    mapScoreToTier(score, config) {
        // Simple mapping
        if (score >= 80) return 'Critical';
        if (score >= 60) return 'High';
        if (score >= 40) return 'Medium';
        return 'Low';
    }

    generateRecommendations(score, breakdown) {
        const recs = [];
        if (score >= 80) recs.push("Critical risk. Immediate action required.");
        return recs;
    }
}

module.exports = new RiskService();
