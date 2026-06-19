const templates = require('./standardTemplates');
const getFrontendUrl = require('./getFrontendUrl');
const { getMasterConnection } = require('../config/masterDb');
const { getTenantConnection } = require('../config/dbManager');
const MasterTenantSchema = require('../models/MasterTenant');
const VendorSchema = require('../models/Vendor').schema;
const AssessmentSchema = require('../models/Assessment').schema;
const QuestionnaireSchema = require('../models/Questionnaire').schema;
const NotificationSchema = require('../models/Notification').schema;
const UserSchema = require('../models/User').schema;

/**
 * Calculates risk score and triggers next steps based on Inherent Risk Assessment
 * @param {string} assessmentId - The ID of the submitted Inherent Risk Assessment
 * @param {string} tenantId - The master tenant ID
 * @param {string} userId - The ID of the user who submitted the assessment
 */
const runRiskEngine = async (assessmentId, tenantId, userId) => {
    console.log(`[RiskEngine] Starting for assessment ${assessmentId}`);

    // Get tenant info and database
    const masterConn = await getMasterConnection();
    const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);
    const tenant = await MasterTenant.findById(tenantId);

    if (!tenant) {
        console.error('[RiskEngine] Tenant not found');
        return;
    }

    // Get tenant database connection
    const tenantDb = await getTenantConnection(tenant.databaseName);

    // Get models from tenant DB
    const Assessment = tenantDb.model('Assessment', AssessmentSchema);
    const Vendor = tenantDb.model('Vendor', VendorSchema);
    const Questionnaire = tenantDb.model('Questionnaire', QuestionnaireSchema);
    const Notification = tenantDb.model('Notification', NotificationSchema);
    const User = tenantDb.model('User', UserSchema);

    const assessment = await Assessment.findById(assessmentId).populate('vendorId');

    if (!assessment || assessment.assessmentType !== 'Inherent') {
        console.log('[RiskEngine] Invalid assessment type or not found');
        return;
    }

    const { vendorId } = assessment;
    const responses = assessment.responses || [];

    // 1. Calculate Risk Score using Assessment Model logic (Dynamic Formula)
    // This ensures we use the proper "Inherent Risk Score" weights and Formula Ranges
    const riskScore = await assessment.calculateRiskScore();
    await assessment.save(); // Save the calculated score and level

    // Determine Tier from the calculated level
    // If level is 'Critical', 'High', etc.
    let calculatedTier = assessment.riskLevel || 'Medium';

    console.log(`[RiskEngine] Dynamic Calculation: Score ${riskScore} -> Level: ${calculatedTier}`);

    // 2. Update Vendor Risk Tier
    const vendor = await Vendor.findById(vendorId._id);
    const fs = require('fs');
    const path = require('path');
    const logPath = path.join(__dirname, '../debug_risk.log');

    const log = (msg) => fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${msg}\n`);

    log(`[RiskEngine] Processing for Vendor ${vendor.name} (${vendor._id})`);
    log(`[RiskEngine] Current Status: ${vendor.status}`);

    vendor.inherentRiskTier = calculatedTier;
    vendor.riskTier = calculatedTier;

    // Ensure array init
    if (!vendor.statusHistory) vendor.statusHistory = [];

    // ALWAYS track this event, even if status is already set (handling retries)
    vendor.statusHistory.push({
        status: 'Vendor In-Progress',
        changedBy: userId,
        changedAt: new Date(),
        reason: `Automated: Inherent Risk Assessment Completed (Risk: ${calculatedTier})`
    });

    vendor.status = 'Vendor In-Progress';
    vendor.lastActivityDate = new Date();

    try {
        const savedVendor = await vendor.save();
        log(`[RiskEngine] SUCCESS. History Length: ${savedVendor.statusHistory.length}`);
    } catch (e) {
        log(`[RiskEngine] ERROR SAVING: ${e.message}`);
        console.error(e);
    }

    // 2.b Auto-recalculate risk score using Dynamic Formulas (NEW)
    try {
        const vendorRiskScoringService = require('../services/vendorRiskScoringService');
        const TenantConfigSchema = require('../models/TenantConfig').schema;
        const TenantConfig = tenantDb.model('TenantConfig', TenantConfigSchema);
        await vendorRiskScoringService.updateVendorRisk(vendorId._id, Vendor, Assessment, TenantConfig);
    } catch (error) {
        console.warn('[RiskEngine] Risk recalculation failed:', error.message);
    }

    // 3. Select Next Questionnaire Template
    let nextQuestionnaire = null;

    // A. Check Trigger Rules from Inherent Questionnaire
    const inherentQuestionnaire = await Questionnaire.findById(assessment.questionnaireId);

    if (inherentQuestionnaire && inherentQuestionnaire.triggerRules && inherentQuestionnaire.triggerRules.length > 0) {
        console.log(`[RiskEngine] Evaluating ${inherentQuestionnaire.triggerRules.length} trigger rules...`);

        for (const rule of inherentQuestionnaire.triggerRules) {
            // Evaluator
            const results = rule.conditions.map(condition => {
                const response = responses.find(r => r.questionId === condition.questionId);
                // If question not answered, treat as false? Or check if not_equals?
                // Minimal implementation: if response missing, check if looking for 'null' or 'empty'
                const answer = response ? response.answer : '';
                const value = condition.value;

                switch (condition.operator) {
                    case 'equals': return answer == value;
                    case 'not_equals': return answer != value;
                    case 'contains': return Array.isArray(answer) ? answer.includes(value) : String(answer).includes(value);
                    case 'greater_than': return Number(answer) > Number(value);
                    case 'less_than': return Number(answer) < Number(value);
                    case 'in': return String(value).split(',').includes(String(answer));
                    case 'not_in': return !String(value).split(',').includes(String(answer));
                    default: return false;
                }
            });

            const isTriggered = rule.logicalOperator === 'OR'
                ? results.some(Boolean)
                : results.every(Boolean);

            if (isTriggered) {
                console.log(`[RiskEngine] Rule Matched: "${rule.name}" -> triggering ${rule.vendorQuestionnaireId}`);
                nextQuestionnaire = await Questionnaire.findById(rule.vendorQuestionnaireId);
                if (nextQuestionnaire) break;
            }
        }
    }

    // B. Fallback: Use Default Vendor Questionnaire
    if (!nextQuestionnaire) {
        console.log('[RiskEngine] No trigger rules matched. Checking for default vendor questionnaire...');
        nextQuestionnaire = await Questionnaire.findOne({ usageType: 'Vendor', isDefault: true, isActive: true });
        if (nextQuestionnaire) {
            console.log(`[RiskEngine] Using default vendor questionnaire: ${nextQuestionnaire.title}`);
        }
    }

    // C. Last Resort: Use Risk Tier Standard Templates
    if (!nextQuestionnaire) {
        console.log('[RiskEngine] No default found. Using risk tier standard templates.');
        let targetTemplateKey = (calculatedTier === 'Critical' || calculatedTier === 'High') ? 'iso-27001' : 'sig-lite';
        const templateData = templates[targetTemplateKey];

        nextQuestionnaire = await Questionnaire.findOne({ title: templateData.title, version: '1.0' });

        if (!nextQuestionnaire) {
            nextQuestionnaire = await Questionnaire.create({
                title: templateData.title,
                description: templateData.description,
                type: templateData.type,
                usageType: 'Vendor',
                estimatedTime: templateData.estimatedTime,
                questions: templateData.questions,
                categories: templateData.categories,
                createdBy: userId,
                isActive: true,
                isTemplate: true
            });
        }
    }

    if (!nextQuestionnaire) {
        console.error('[RiskEngine] Failed to determine next questionnaire.');
        return;
    }

    // 5. Auto-Trigger Vendor Assessment
    const existingCheck = await Assessment.findOne({
        vendorId: vendor._id,
        questionnaireId: nextQuestionnaire._id,
        status: { $nin: ['Closed', 'Approved', 'Rejected'] }
    });

    if (!existingCheck) {
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + 14); // 2 weeks for vendor

        const newAssessment = await Assessment.create({
            vendorId: vendor._id,
            questionnaireId: nextQuestionnaire._id,
            name: `${nextQuestionnaire.title} - ${vendor.name}`,
            status: 'Sent',
            assessmentType: 'Vendor',
            dueDate,
            initiatedBy: userId,
            invitedVendorEmail: vendor.contactEmail,
            linkedAssessmentId: assessmentId
        });

        console.log(`[RiskEngine] Triggered Assessment: ${newAssessment._id}`);

        // Create User for Vendor if not exists
        let vendorUser = await User.findOne({ email: vendor.contactEmail });
        let actionLink = `${getFrontendUrl()}/login`;

        try {
            const crypto = require('crypto');

            if (!vendorUser) {
                const provisionalPassword = crypto.randomBytes(10).toString('hex');

                vendorUser = await User.create({
                    name: vendor.contactName,
                    email: vendor.contactEmail,
                    password: provisionalPassword,
                    role: 'Vendor',
                    vendorId: vendor._id,
                    isActive: true
                });
                console.log(`[RiskEngine] 🔑 Created Vendor User: ${vendor.contactEmail} | Password: ${provisionalPassword}`);
            }

            // ALWAYS Generate Reset Token for "Setup Account" flow if user is Vendor
            if (vendorUser.role === 'Vendor') {
                const resetToken = crypto.randomBytes(20).toString('hex');
                vendorUser.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
                vendorUser.resetPasswordExpire = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
                await vendorUser.save({ validateBeforeSave: false });

                actionLink = `${getFrontendUrl()}/setup-account/${resetToken}`;
                console.log(`[RiskEngine] Generated Setup Link for ${vendor.contactEmail}: ${actionLink}`);
            }

        } catch (err) {
            console.error('[RiskEngine] Error managing vendor user:', err);
        }

        // Notify Vendor
        const { sendAssessmentAssigned } = require('./emailService');
        if (vendor.contactEmail) {
            sendAssessmentAssigned(vendor.contactEmail, vendor.contactName, newAssessment.name, dueDate, actionLink)
                .catch(err => console.error('Email error:', err));
        }

        // Notify Internal Owner
        await Notification.create({
            recipient: userId,
            type: 'SYSTEM',
            title: 'Vendor Assessment Auto-Triggered',
            message: `Based on Inherent Risk (${calculatedTier}), a ${nextQuestionnaire.title} assessment has been sent to ${vendor.name}.`,
            resourceId: newAssessment._id
        });
    }

    // Update Inherent Assessment with Result
    assessment.riskScore = riskScore;
    assessment.riskLevel = calculatedTier; // Ensure consistence
    assessment.decision = 'Approve';
    assessment.decisionNotes = `Automated Inherent Risk Calculation: ${calculatedTier} (Score: ${riskScore})`;
    assessment.status = 'Approved'; // Auto-approve inherent assessment as "Processed"
    await assessment.save();
};

module.exports = runRiskEngine;
