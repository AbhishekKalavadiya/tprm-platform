/**
 * =============================================================================
 * Assessment Service (Assessments Module)
 * =============================================================================
 */

const AssessmentModelFactory = require('../models/Assessment');
const QuestionnaireModelFactory = require('../models/Questionnaire');

class AssessmentService {
    constructor(db) {
        this.db = db;
        this.Assessment = AssessmentModelFactory(db);
        this.Questionnaire = QuestionnaireModelFactory(db);

        // Ensure Vendor and User models are registered for population
        const VendorModelFactory = require('../../vendors/models/Vendor');
        const UserModelFactory = require('../../access_control/models/User');
        VendorModelFactory(db);
        UserModelFactory(db);
    }

    async ensureInherentRiskTemplate(userId) {
        // Priority 1: Find DEFAULT Inherent
        let questionnaire = await this.Questionnaire.findOne({
            usageType: 'Inherent',
            isDefault: true,
            isActive: true
        });

        // Priority 2: Find ANY active Inherent
        if (!questionnaire) {
            questionnaire = await this.Questionnaire.findOne({
                usageType: 'Inherent',
                isActive: true
            });
        }

        if (questionnaire) return questionnaire;

        // Create from Standard Template if missing
        console.log('[AssessmentService] No Inherent Risk Template found, creating from standard template...');
        const templates = require('../../shared/utils/standardTemplates');
        const template = templates['inherent-risk'];

        if (!template) throw new Error('Standard Inherent Risk template not found');

        questionnaire = await this.Questionnaire.create({
            title: template.title,
            description: template.description,
            type: template.type,
            usageType: template.usageType,
            estimatedTime: template.estimatedTime,
            questions: template.questions,
            categories: template.categories,
            createdBy: userId,
            isActive: true,
            isDefault: true,
            isTemplate: true
        });

        return questionnaire;
    }

    async create(data, userId) {
        const assessment = await this.Assessment.create({
            ...data,
            initiatedBy: userId,
            sentDate: new Date() // Assuming it's sent immediately
        });
        return assessment;
    }

    async getById(id) {
        return this.Assessment.findById(id)
            .populate('vendorId', 'name contactName contactEmail')
            .populate('questionnaireId', 'title version type')
            .populate('initiatedBy assignedTo reviewedBy approvedBy', 'name email');
    }

    async updateResponses(id, responses, userId) {
        const assessment = await this.Assessment.findById(id);
        if (!assessment) throw new Error('Assessment not found');

        // Only allow update in editable statuses
        if (!['Draft', 'Sent', 'In Progress'].includes(assessment.status)) {
            throw new Error(`Cannot update responses in status: ${assessment.status}`);
        }

        // Update responses
        responses.forEach(newResp => {
            const index = assessment.responses.findIndex(r => r.questionId === newResp.questionId);
            if (index > -1) {
                assessment.responses[index].answer = newResp.answer;
                if (newResp.comment !== undefined) assessment.responses[index].comment = newResp.comment;
                assessment.responses[index].updatedAt = new Date();
                if (newResp.attachments) assessment.responses[index].attachments = newResp.attachments;
            } else {
                assessment.responses.push({
                    ...newResp,
                    status: 'Answered',
                    updatedAt: new Date()
                });
            }
        });

        if (assessment.status === 'Sent') assessment.status = 'In Progress';
        if (!assessment.startedDate) assessment.startedDate = new Date();

        await assessment.save();
        return assessment;
    }

    async submitAssessment(id, userId) {
        const assessment = await this.Assessment.findById(id);
        if (!assessment) throw new Error('Assessment not found');

        assessment.status = 'Submitted';
        assessment.submittedDate = new Date();

        // Calculate Score immediately on submission
        await assessment.calculateRiskScore();

        // Initialize Notification Model
        const NotificationFactory = require('../../shared/models/Notification');
        const Notification = NotificationFactory(this.db);
        const User = this.db.models.User || this.db.model('User');

        await assessment.save();

        // NOTIFICATION LOGIC
        // Notify Admins and Risk Managers about the submission
        try {
            const recipients = await User.find({
                role: { $in: ['Administrator', 'Risk Manager'] },
                isActive: true
            });

            const notifications = recipients.map(user => ({
                recipient: user._id,
                type: 'ASSESSMENT_SUBMITTED',
                title: 'Assessment Submitted',
                message: `${assessment.name} has been submitted for review.`,
                resourceId: assessment._id,
                resourceType: 'Assessment'
            }));

            if (notifications.length > 0) {
                await Notification.insertMany(notifications);
            }
        } catch (error) {
            console.error('[AssessmentService] Failed to send submission notifications:', error);
            // Don't block submission flow
        }

        // --- AUTOMATION: Trigger Vendor Assessment (if Inherent) ---
        if (assessment.assessmentType === 'Inherent' && assessment.vendorId) {
            try {
                const Vendor = this.db.models.Vendor;
                const vendor = await Vendor.findById(assessment.vendorId);

                if (vendor) {
                    // 1. Update Vendor Status
                    vendor.status = 'Vendor In-Progress';
                    vendor.inherentRiskTier = assessment.riskLevel || 'Medium';
                    await vendor.save();

                    // 2. Find Vendor User (if exists)
                    const User = this.db.models.User || this.db.model('User');
                    const vendorUser = await User.findOne({ vendorId: vendor._id, role: 'Vendor' });

                    // 3. Find Default Vendor Questionnaire
                    let vendorQuestionnaire = await this.Questionnaire.findOne({
                        usageType: 'Vendor',
                        isDefault: true,
                        isActive: true
                    });

                    // Fallback to any active vendor questionnaire
                    if (!vendorQuestionnaire) {
                        vendorQuestionnaire = await this.Questionnaire.findOne({
                            usageType: 'Vendor',
                            isActive: true
                        });
                    }

                    // 4. Create Vendor Assessment
                    if (vendorQuestionnaire) {
                        const newAssessment = await this.Assessment.create({
                            vendorId: vendor._id,
                            questionnaireId: vendorQuestionnaire._id,
                            name: `${vendor.name} - Security Assessment`,
                            assessmentType: 'Vendor',
                            triggeredBy: userId,
                            initiatedBy: userId,
                            assignedTo: vendorUser ? vendorUser._id : null, // Assign if user exists
                            status: vendorUser ? 'Sent' : 'Draft', // Send if user exists, else Draft
                            dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // Default 14 days
                            sentDate: vendorUser ? new Date() : null
                        });

                        console.log(`[AssessmentService] Auto-created Vendor Assessment: ${newAssessment._id}`);
                    }
                }
            } catch (err) {
                console.error('[AssessmentService] Failed to auto-trigger Vendor Assessment:', err);
            }
        }

        // --- AUTOMATION: Update Vendor Offboarding Status (if Offboard Assessment) ---
        if (assessment.assessmentType === 'Offboard' && assessment.vendorId) {
            try {
                const Vendor = this.db.models.Vendor;
                const vendor = await Vendor.findById(assessment.vendorId);

                if (vendor && vendor.offboardingStatus === 'Pending Questionnaire') {
                    vendor.offboardingStatus = 'Pending Approval';
                    await vendor.save();
                    console.log(`[AssessmentService] Offboard questionnaire submitted for ${vendor.name}, status changed to Pending Approval`);
                }
            } catch (err) {
                console.error('[AssessmentService] Failed to update vendor offboarding status:', err);
            }
        }

        return assessment;
    }

    async assessorSubmit(id, ratingData, userId) {
        const assessment = await this.Assessment.findById(id);
        if (!assessment) throw new Error('Assessment not found');

        // Update with assessor notes and rating
        assessment.riskLevel = ratingData.rating;
        assessment.decisionNotes = ratingData.notes;
        assessment.reviewedBy = userId;
        assessment.status = 'Pending Approval';
        assessment.reviewStartedDate = assessment.reviewStartedDate || new Date();

        await assessment.save();
        return assessment;
    }

    async approve(id, notes, userId) {
        const assessment = await this.Assessment.findById(id)
            .populate('vendorId');
        if (!assessment) throw new Error('Assessment not found');

        assessment.status = 'Approved';
        assessment.approvedBy = userId;
        assessment.completedDate = new Date();
        if (notes) assessment.decisionNotes = notes;

        // --- Post-Approval Side Effects ---
        // 1. If Inherent Assessment, update Vendor Tier
        if (assessment.assessmentType === 'Inherent' && assessment.vendorId) {
            const Vendor = this.db.models.Vendor;
            const vendor = await Vendor.findById(assessment.vendorId._id);
            if (vendor) {
                vendor.riskTier = assessment.riskLevel || 'Medium';
                vendor.status = 'Active'; // Move from 'Inherent Assessment' to 'Active'
                await vendor.save();
            }
        }

        // 2. Trigger Risk Engine Refresh
        try {
            const RiskService = require('../../risk_engine/services/risk.service');
            await RiskService.updateVendorRisk(assessment.vendorId._id, this.db);
        } catch (err) {
            console.error('[AssessmentService] Failed to trigger Risk Engine:', err.message);
        }

        await assessment.save();
        return assessment;
    }

    async reject(id, notes, userId) {
        const assessment = await this.Assessment.findById(id);
        if (!assessment) throw new Error('Assessment not found');

        assessment.status = 'Rejected';
        assessment.completedDate = new Date();
        if (notes) assessment.decisionNotes = notes;

        await assessment.save();
        return assessment;
    }
}

module.exports = AssessmentService;
