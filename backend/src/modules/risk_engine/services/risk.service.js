/**
 * =============================================================================
 * Risk Service (Risk Engine Module)
 * =============================================================================
 * 
 * Pure logic for calculating Risk Scores.
 * Stateless where possible.
 */

const { executeFormula } = require('../../shared/utils/formulaParser');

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

        // Fetch Data
        const assessments = await Assessment.find({ vendorId: vendor._id });
        const config = TenantConfig ? await TenantConfig.findOne().sort({ updatedAt: -1 }) : null;

        // Force 'Pending Inherent' if Inherent is not completed
        const inherentAssessments = assessments.filter(a => a.assessmentType === 'Inherent');
        const latestInherent = inherentAssessments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
        
        if (!latestInherent || !['Completed', 'Approved', 'Closed'].includes(latestInherent.status)) {
            vendor.riskScore = null;
            vendor.riskTier = 'Unassigned';
            vendor.scoringResults = {};
            await vendor.save();
            return { totalScore: null, tier: 'Unassigned', scoringResults: {}, breakdown: {}, recommendations: [] };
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
        return result;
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
        let totalScore = 0;
        let totalWeight = 0;
        const breakdown = {};

        // 1. Industry
        const industryScores = { 'it services': 60, 'financial services': 80, 'healthcare': 75, 'manufacturing': 55, 'retail': 50, 'other': 50 };
        const ind = (vendor.industry || 'other').toLowerCase();
        const indScore = industryScores[ind] || 50;

        breakdown.industry = indScore;
        totalScore += indScore * (weights.industry || 0);
        totalWeight += (weights.industry || 0);

        // 2. Data Elements
        const dataScore = Math.min((vendor.dataElements || []).length * 20, 100);
        breakdown.dataElements = dataScore;
        totalScore += dataScore * (weights.dataElements || 0);
        totalWeight += (weights.dataElements || 0);

        // 3. Assessment
        const completed = assessments.filter(a => a.status === 'Completed').sort((a, b) => new Date(b.completedDate) - new Date(a.completedDate));
        const assmtScore = completed.length > 0 ? (completed[0].riskScore || 0) : 50;
        breakdown.assessmentScore = assmtScore;
        totalScore += assmtScore * (weights.assessmentScore || 0);
        totalWeight += (weights.assessmentScore || 0);

        // 4. Contract Value
        // Higher contract values = higher risk exposure
        const contractValue = vendor.contract?.value || 0;
        let contractScore = 30; // Default low risk
        if (contractValue >= 1000000) contractScore = 90;
        else if (contractValue >= 500000) contractScore = 75;
        else if (contractValue >= 100000) contractScore = 60;
        else if (contractValue >= 50000) contractScore = 45;
        breakdown.contractValue = contractScore;
        totalScore += contractScore * (weights.contractValue || 0);
        totalWeight += (weights.contractValue || 0);

        // 5. Compliance
        // Based on certifications - more certs = lower risk
        const certifications = vendor.certifications || [];
        let complianceScore = 70; // Default medium risk (no certs)
        if (certifications.length >= 3) complianceScore = 20;
        else if (certifications.length >= 2) complianceScore = 35;
        else if (certifications.length >= 1) complianceScore = 50;
        breakdown.compliance = complianceScore;
        totalScore += complianceScore * (weights.compliance || 0);
        totalWeight += (weights.compliance || 0);

        // Final
        const finalScore = totalWeight > 0 ? Math.round(totalScore / totalWeight) : 50;

        return {
            totalScore: finalScore,
            tier: this.mapScoreToTier(finalScore, config),
            breakdown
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
