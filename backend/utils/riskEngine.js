const { Vendor, Assessment, Questionnaire, Notification, User } = require('../models');
const templates = require('./standardTemplates');

/**
 * Calculates risk score and triggers next steps based on Inherent Risk Assessment
 * @param {string} assessmentId - The ID of the submitted Inherent Risk Assessment
 * @param {string} tenantId - The tenant ID
 * @param {string} userId - The ID of the user who submitted the assessment
 */
const runRiskEngine = async (assessmentId, tenantId, userId) => {
    console.log(`[RiskEngine] Starting for assessment ${assessmentId}`);

    const assessment = await Assessment.findById(assessmentId)
        .populate('vendorId');

    if (!assessment || assessment.assessmentType !== 'Inherent') {
        console.log('[RiskEngine] Invalid assessment type or not found');
        return;
    }

    const { vendorId } = assessment;
    const responses = assessment.responses || [];

    // 1. Calculate Risk Score
    // Simple logic: Count "Yes" for Critical/High impact questions
    // In a real app, this would be more complex with weights
    let riskScore = 0;

    // Map of Question IDs to their weight/impact
    // IR_01 (PII) = 5
    // IR_02 (PHI) = 5
    // IR_03 (Critical Ops) = 4
    // IR_04 (Internal Access) = 4
    // IR_05 (Spend) = Low(1), Medium(2), High(3), Critical(5)

    const weights = {
        'IR_01': 5,
        'IR_02': 5,
        'IR_03': 4,
        'IR_04': 4
    };

    responses.forEach(r => {
        if (weights[r.questionId] && r.answer === 'Yes') {
            riskScore += weights[r.questionId];
        }
        // Handle Spend Question
        if (r.questionId === 'IR_05') {
            if (r.answer === 'Critical') riskScore += 5;
            else if (r.answer === 'High') riskScore += 3;
            else if (r.answer === 'Medium') riskScore += 2;
            else riskScore += 1;
        }
    });

    // Max possible score ~23
    // Logic:
    // > 15 : Critical
    // 10 - 15 : High
    // 5 - 9 : Medium
    // < 5 : Low

    let calculatedTier = 'Low';
    if (riskScore >= 15) calculatedTier = 'Critical';
    else if (riskScore >= 10) calculatedTier = 'High';
    else if (riskScore >= 5) calculatedTier = 'Medium';

    console.log(`[RiskEngine] Calculated Score: ${riskScore} -> Tier: ${calculatedTier}`);

    // 2. Update Vendor Risk Tier
    const vendor = await Vendor.findById(vendorId._id);
    if (!vendor) return;

    vendor.inherentRiskTier = calculatedTier;
    vendor.riskTier = calculatedTier; // Set initial overall risk to inherent

    // Stage 3: Auto-advance to Vendor In-Progress as we are about to trigger the assessment
    vendor.status = 'Vendor In-Progress';

    await vendor.save();

    // 3. Select Next Questionnaire Template
    let targetTemplateKey = 'sig-lite'; // Default
    if (calculatedTier === 'Critical' || calculatedTier === 'High') {
        targetTemplateKey = 'iso-27001';
    } else {
        // Medium/Low
        targetTemplateKey = 'sig-lite';
    }

    // 4. Ensure Template Exists in DB
    const templateData = templates[targetTemplateKey];
    let questionnaire = await Questionnaire.findOne({
        tenantId,
        title: templateData.title,
        version: '1.0'
    });

    if (!questionnaire) {
        questionnaire = await Questionnaire.create({
            tenantId,
            title: templateData.title,
            description: templateData.description,
            type: templateData.type,
            usageType: 'Vendor',
            estimatedTime: templateData.estimatedTime,
            questions: templateData.questions,
            categories: templateData.categories,
            createdBy: userId, // System action but attributed to triggering user or system admin
            isActive: true,
            isTemplate: true
        });
    }

    // 5. Auto-Trigger Vendor Assessment
    // Check if one already exists to avoid duplicates
    const existingCheck = await Assessment.findOne({
        vendorId: vendor._id,
        questionnaireId: questionnaire._id,
        status: { $nin: ['Closed', 'Approved', 'Rejected'] }
    });

    if (!existingCheck) {
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + 14); // 2 weeks for vendor

        const newAssessment = await Assessment.create({
            tenantId,
            vendorId: vendor._id,
            questionnaireId: questionnaire._id,
            name: `${templateData.title} - ${vendor.name}`,
            status: 'Sent',
            assessmentType: 'Vendor',
            dueDate,
            initiatedBy: userId,
            invitedVendorEmail: vendor.contactEmail,
            linkedAssessmentId: assessmentId // Link to Inherent
        });

        console.log(`[RiskEngine] Triggered Assessment: ${newAssessment._id}`);

        // Create User for Vendor if not exists
        let vendorUser = await User.findOne({ email: vendor.contactEmail });
        let actionLink = 'http://localhost:3000/login';

        try {
            const crypto = require('crypto');

            if (!vendorUser) {
                const provisionalPassword = crypto.randomBytes(10).toString('hex');

                vendorUser = await User.create({
                    tenantId,
                    name: vendor.contactName,
                    email: vendor.contactEmail,
                    password: provisionalPassword,
                    role: 'Vendor',
                    vendorId: vendor._id,
                    isActive: true
                });
            }

            // ALWAYS Generate Reset Token for "Setup Account" flow if user is Vendor
            // This ensures they can set their password comfortably even if they existed before
            if (vendorUser.role === 'Vendor') {
                const resetToken = crypto.randomBytes(20).toString('hex');
                vendorUser.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
                vendorUser.resetPasswordExpire = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
                await vendorUser.save({ validateBeforeSave: false });

                actionLink = `http://localhost:3000/setup-account/${resetToken}`;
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
            tenantId,
            recipient: userId,
            type: 'ASSESSMENT_CREATED',
            title: 'Vendor Assessment Auto-Triggered',
            message: `Based on Inherent Risk (${calculatedTier}), a ${templateData.title} assessment has been sent to ${vendor.name}.`,
            resourceId: newAssessment._id
        });
    }

    // Update Inherent Assessment with Result
    assessment.riskScore = riskScore;
    assessment.decision = `Risk Tier Calculated: ${calculatedTier}`;
    assessment.status = 'Approved'; // Auto-approve inherent assessment as "Processed"
    await assessment.save();
};

module.exports = runRiskEngine;
