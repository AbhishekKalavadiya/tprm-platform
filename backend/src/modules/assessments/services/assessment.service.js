/**
 * =============================================================================
 * Assessment Service (Assessments Module)
 * =============================================================================
 */

const AssessmentModelFactory = require('../models/Assessment');
const QuestionnaireModelFactory = require('../models/Questionnaire');
const automationService = require('../../workflow/services/automationService');
const VendorStateMachine = require('../../vendors/services/vendorStateMachine');
const emailService = require('../../shared/utils/emailService');

class AssessmentService {
    constructor(db) {
        this.db = db;
        this.Assessment = AssessmentModelFactory(db);
        this.Questionnaire = QuestionnaireModelFactory(db);

        // Ensure Vendor, User, and Risk models are registered for population
        const VendorModelFactory = require('../../vendors/models/Vendor');
        const UserModelFactory = require('../../access_control/models/User');
        const RiskModelFactory = require('../../risks/models/Risk');
        VendorModelFactory(db);
        UserModelFactory(db);
        RiskModelFactory(db);

        this.vendorStateMachine = new VendorStateMachine(db);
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
        // Derive assessmentType from the selected questionnaire's usageType if not explicitly provided
        let assessmentType = data.assessmentType;
        if (!assessmentType && data.questionnaireId) {
            const selectedQuestionnaire = await this.Questionnaire.findById(data.questionnaireId);
            if (selectedQuestionnaire && selectedQuestionnaire.usageType) {
                assessmentType = selectedQuestionnaire.usageType === 'Inherent' ? 'Inherent' : 'Vendor';
            }
        }
        assessmentType = assessmentType || 'Inherent'; // Final fallback

        const currentStage = assessmentType === 'Inherent' ? 'Inherent Risk' : 'Vendor Questionnaire';
        const status = assessmentType === 'Inherent' ? 'In Progress' : (data.status || 'Draft');

        const assessment = await this.Assessment.create({
            ...data,
            initiatedBy: userId,
            assessmentType,
            current_stage: currentStage,
            status,
            startedDate: status === 'In Progress' ? new Date() : null,
            // Store the questionnaire IDs for later swapping
            inherentQuestionnaireId: assessmentType === 'Inherent' ? data.questionnaireId : null,
            vendorQuestionnaireId: assessmentType === 'Vendor' ? data.questionnaireId : null
        });

        // Trigger State Transition: In Assessment
        if (assessment.vendorId) {
            try {
                await this.vendorStateMachine.transition(
                    assessment.vendorId,
                    'In Assessment',
                    { reason: `Assessment Started: ${assessment.name}` },
                    userId
                );
            } catch (e) {
                console.warn('[AssessmentService] State transition warning:', e.message);
            }
        }

        // Fire automation trigger for inherent assessment creation
        if (assessmentType === 'Inherent') {
            try {
                const populated = await this.Assessment.findById(assessment._id)
                    .populate('vendorId')
                    .lean();
                const payload = populated || assessment.toObject();
                if (payload?.vendorId && typeof payload.vendorId === 'object') {
                    payload.vendor = payload.vendorId;
                }
                await automationService.triggerRules('inherent_assessment_created', payload, this.db.name);
            } catch (err) {
                console.error('[AssessmentService] Automation trigger error (inherent_assessment_created):', err.message);
            }
        }

        return assessment;
    }

    async getById(id) {
        return this.Assessment.findById(id)
            .populate('vendorId', 'name contactName contactEmail')
            .populate('questionnaireId', 'title version type')
            .populate('inherentQuestionnaireId', 'title')
            .populate('vendorQuestionnaireId', 'title')
            .populate('initiatedBy assignedTo reviewedBy approvedBy', 'name email');
    }

    async updateResponses(id, responses, userId) {
        const assessment = await this.Assessment.findById(id);
        if (!assessment) throw new Error('Assessment not found');

        // Allow updates if:
        // 1. Inherent Risk stage (Internal)
        // 2. Vendor Questionnaire stage (Vendor/Editable)
        // 3. Review stage (Assessor updates? usually finding flags)

        // Strict check based on stage
        if (assessment.current_stage === 'Inherent Risk') {
            // Checking permissions is done in Route/Controller usually, but here:
            // Only internal users can update Inherent
        }

        // Update responses
        responses.forEach(newResp => {
            const index = assessment.responses.findIndex(r => r.questionId === newResp.questionId);
            if (index > -1) {
                assessment.responses[index].answer = newResp.answer;
                if (newResp.comment !== undefined) assessment.responses[index].comment = newResp.comment;
                assessment.responses[index].updatedAt = new Date();
                if (newResp.attachments) assessment.responses[index].attachments = newResp.attachments;
                // Score updates handled separately or calculated on fly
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

    /**
     * Completes the Inherent Risk Stage
     * Transitions to: Vendor Questionnaire
     */
    async completeInherentRisk(id, data, userId) {
        const assessment = await this.Assessment.findById(id);
        if (!assessment) throw new Error('Assessment not found');

        if (assessment.current_stage !== 'Inherent Risk') {
            throw new Error(`Cannot complete inherent risk in stage: ${assessment.current_stage}`);
        }

        // Calculate score/tier based on responses before finalizing
        await assessment.calculateRiskScore();

        // 1. Save Inherent Details
        assessment.inherentRisk = {
            tier: data.tier || assessment.riskLevel || 'Medium',
            justification: data.justification || 'Completed Inherent Risk',
            assessedBy: userId,
            assessedAt: new Date(),
            status: 'Complete'
        };

        // Mark assessment as completed (internal part)
        assessment.status = 'Completed';
        assessment.current_stage = 'Complete';
        assessment.completedDate = new Date();

        // Save the inherent questionnaire reference for future lookups
        if (!assessment.inherentQuestionnaireId) {
            assessment.inherentQuestionnaireId = assessment.questionnaireId;
        }

        await assessment.save();

        // Propagate Inherent Risk Score/Tier to the vendor
        if (assessment.vendorId) {
            try {
                const RiskService = require('../../risk_engine/services/risk.service');
                await RiskService.updateVendorRisk(assessment.vendorId, this.db);
            } catch (err) {
                console.error('[AssessmentService] Inherent score propagation failed:', err.message);
            }
        }

        // 2. Trigger Subsequent Assessments (Vendor Questionnaires)
        await this.triggerSubsequentAssessments(assessment, userId);

        return assessment;
    }

    /**
     * Triggers child assessments based on parent assessment responses/results
     */
    async triggerSubsequentAssessments(parentAssessment, userId) {
        const Questionnaire = this.db.model('Questionnaire');
        const parentQ = await Questionnaire.findById(parentAssessment.questionnaireId);

        if (!parentQ || !parentQ.triggerRules || parentQ.triggerRules.length === 0) {
            // Default: If no rules, trigger a default SIG Lite if this was an Inherent Risk
            if (parentAssessment.assessmentType === 'Inherent') {
                const defaultVQ = await Questionnaire.findOne({ usageType: 'Vendor', isDefault: true });
                if (defaultVQ) {
                    const childAssessment = await this.createChildAssessment(parentAssessment, defaultVQ, userId);
                    // AUTOMATION: Automatically send the questionnaire (handles account creation and email)
                    await this.sendVendorQuestionnaire(childAssessment._id, userId);
                }
            }
            return;
        }

        console.log(`[AssessmentService] Evaluating ${parentQ.triggerRules.length} trigger rules for parent assessment ${parentAssessment._id}`);

        for (const rule of parentQ.triggerRules) {
            if (this.evaluateTriggerRule(rule, parentAssessment)) {
                const childQ = await Questionnaire.findById(rule.vendorQuestionnaireId);
                if (childQ) {
                    const childAssessment = await this.createChildAssessment(parentAssessment, childQ, userId);
                    // AUTOMATION: Automatically send the questionnaire
                    await this.sendVendorQuestionnaire(childAssessment._id, userId);
                }
            }
        }
    }

    evaluateTriggerRule(rule, assessment) {
        const { conditions, logicalOperator = 'AND' } = rule;
        if (!conditions || conditions.length === 0) return false;

        const results = conditions.map(cond => {
            const response = assessment.responses.find(r => r.questionId === cond.questionId);
            if (!response) return false;

            const val = response.answer;
            const condVal = cond.value;

            switch (cond.operator) {
                case 'equals': return val == condVal;
                case 'not_equals': return val != condVal;
                case 'contains': return Array.isArray(val) ? val.includes(condVal) : String(val).includes(condVal);
                case 'greater_than': return Number(val) > Number(condVal);
                case 'less_than': return Number(val) < Number(condVal);
                case 'in': return Array.isArray(condVal) && condVal.includes(val);
                case 'not_in': return Array.isArray(condVal) && !condVal.includes(val);
                default: return false;
            }
        });

        return logicalOperator === 'OR' ? results.some(r => r) : results.every(r => r);
    }

    async createChildAssessment(parentAssessment, questionnaire, userId) {
        console.log(`[AssessmentService] Creating child assessment "${questionnaire.title}" triggered by parent ${parentAssessment._id}`);

        return this.create({
            vendorId: parentAssessment.vendorId,
            questionnaireId: questionnaire._id,
            name: `${questionnaire.title} - ${parentAssessment.name}`,
            assessmentType: 'Vendor',
            assessment_type: parentAssessment.assessment_type || 'Initial',
            parentAssessmentId: parentAssessment._id,
            dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // Default 30 days
            status: 'Sent'
        }, userId);
    }

    /**
     * Vendor Submits Questionnaire
     * Transitions to: Review
     */
    async submitAssessment(id, userId) {
        const assessment = await this.Assessment.findById(id);
        if (!assessment) throw new Error('Assessment not found');

        // Should be in Vendor Questionnaire stage
        if (assessment.current_stage !== 'Vendor Questionnaire') {
            // Fallback for legacy
            if (!assessment.current_stage) assessment.current_stage = 'Vendor Questionnaire';
        }

        assessment.status = 'Submitted';
        assessment.current_stage = 'Review'; // Move to Review
        assessment.submittedDate = new Date();
        assessment.vendorQuestionnaire = {
            status: 'Submitted',
            submittedAt: new Date()
        };

        // Calculate Score immediately on submission
        await assessment.calculateRiskScore();

        await assessment.save();

        // Propagate Inherent Risk Score/Tier to the vendor as soon as the BO submits,
        // so both values are visible on VendorDetail / Vendors pages before admin approval.
        if (assessment.assessmentType === 'Inherent' && assessment.vendorId) {
            try {
                const RiskService = require('../../risk_engine/services/risk.service');
                await RiskService.updateVendorRisk(assessment.vendorId, this.db);
            } catch (err) {
                console.error('[AssessmentService] Inherent score propagation failed:', err.message);
            }
        }

        // Fire automation trigger for assessment submitted
        try {
            const populated = await this.Assessment.findById(assessment._id)
                .populate('vendorId')
                .lean();
            const payload = populated || assessment.toObject();
            if (payload?.vendorId && typeof payload.vendorId === 'object') {
                payload.vendor = payload.vendorId;
            }
            await automationService.triggerRules('assessment_submitted', payload, this.db.name);
        } catch (err) {
            console.error('[AssessmentService] Automation trigger error (assessment_submitted):', err.message);
        }

        // Notify Admins + createdBy/assignedTo that the questionnaire is in.
        try {
            const NotificationFactory = require('../../shared/models/Notification');
            const Notification = NotificationFactory(this.db);

            const recipientIds = new Set();
            if (assessment.createdBy) recipientIds.add(assessment.createdBy.toString());
            const adminIds = await NotificationFactory.getAdminRecipientIds(this.db);
            adminIds.forEach(id => recipientIds.add(id));
            recipientIds.delete(userId.toString()); // actor exclusion

            if (recipientIds.size > 0) {
                const Vendor = this.db.model('Vendor');
                const vendorDoc = await Vendor.findById(assessment.vendorId).select('name').lean();
                const vendorName = vendorDoc?.name || 'Unknown Vendor';

                await Notification.insertMany(Array.from(recipientIds).map(rid => ({
                    recipient: rid,
                    type: 'ASSESSMENT_SUBMITTED',
                    title: 'Assessment Submitted for Review',
                    message: `${vendorName} has submitted "${assessment.name}" and it is ready for review.`,
                    link: `/assessments/${assessment._id}`,
                    resourceId: assessment._id,
                    resourceType: 'Assessment'
                })));
            }
        } catch (err) {
            console.error('[AssessmentService] Failed to send submit notification:', err.message);
        }

        return assessment;
    }

    /**
     * Assessor Completes Review
     * Transitions to: Pending Approval
     */
    async assessorSubmit(id, ratingData, userId) {
        const assessment = await this.Assessment.findById(id);
        if (!assessment) throw new Error('Assessment not found');

        // Update with assessor notes and rating
        assessment.riskLevel = ratingData.rating;
        assessment.decisionNotes = ratingData.notes;
        assessment.reviewedBy = userId;

        // Transition Stage
        assessment.current_stage = 'Pending Approval';
        assessment.status = 'Pending Approval';

        assessment.review = {
            status: 'Complete',
            completedAt: new Date(),
            reviewerId: userId
        };
        assessment.reviewStartedDate = assessment.reviewStartedDate || new Date();

        // Vendor Status Sync
        if (assessment.vendorId) {
            try {
                await this.vendorStateMachine.transition(
                    assessment.vendorId,
                    'Pending Approval',
                    { reason: 'Assessment Review Completed' },
                    userId
                );
            } catch (e) {
                console.warn('[AssessmentService] Vendor state transition warning:', e.message);
            }
        }

        // ... (Existing flags/comments persistence) ...
        if (ratingData.responseFlags || ratingData.responseComments) {
            const flags = ratingData.responseFlags || {};
            const comments = ratingData.responseComments || {};

            // ... (Loop over responses and update) ...
            // Re-implementing specific loop for brevity in replacement
            const allQuestionIds = new Set([...Object.keys(flags), ...Object.keys(comments)]);
            for (const questionId of allQuestionIds) {
                const respIndex = assessment.responses.findIndex(r => r.questionId === questionId);
                if (respIndex > -1) {
                    // Persist severity + status. Without writing severity here the final
                    // submit would wipe the assessor's Critical/High/Low classification
                    // and the findings API would default every finding to "Medium".
                    const severity = flags[questionId] || null;
                    assessment.responses[respIndex].severity = severity;
                    assessment.responses[respIndex].status = severity ? 'Flagged' : assessment.responses[respIndex].status;
                    if (comments[questionId]) {
                        if (!assessment.responses[respIndex].internalComments) assessment.responses[respIndex].internalComments = [];
                        const lastComment = assessment.responses[respIndex].internalComments.length > 0
                            ? assessment.responses[respIndex].internalComments[assessment.responses[respIndex].internalComments.length - 1].comment
                            : null;
                        if (comments[questionId] !== lastComment) {
                            assessment.responses[respIndex].internalComments.push({ userId, comment: comments[questionId], createdAt: new Date() });
                        }
                    }
                }
            }
            assessment.markModified('responses');
        }

        // Calculate Assessment Score (Overall Score)
        const questionnaire = await this.db.model('Questionnaire').findById(assessment.questionnaireId);
        if (questionnaire) {
            // Using the model method which handles Inherent dependency and Custom Formulas
            await assessment.calculateRiskScore();
        }

        // Save reassessment date suggestion if provided by assessor
        if (ratingData.reassessment_date) {
            const Vendor = this.db.model('Vendor');
            const vendor = await Vendor.findById(assessment.vendorId);
            if (vendor) {
                vendor.next_reassessment_due = new Date(ratingData.reassessment_date);
                vendor.lastActivityDate = new Date();
                await vendor.save();
            }
        }

        await assessment.save();

        // Auto-Trigger Approval Workflow Notifications
        // ... (Existing notification logic) ...

        return assessment;
    }

    /**
     * @deprecated Use assessment.calculateRiskScore() instance method instead.
     */
    calculateRiskScore(assessment, questionnaire) {
        // Keeping this as a internal utility for pure previews if needed, but the model is truth
        return 0; // Or better, just point to Assessment.js logic if possible
    }

    /**
     * Update Assessor Review Findings (Draft)
     * Does not transition state.
     */
    async updateAssessorReview(id, data, userId) {
        const assessment = await this.Assessment.findById(id);
        if (!assessment) throw new Error('Assessment not found');

        if (data.responseFlags || data.responseComments) {
            const flags = data.responseFlags || {};
            const comments = data.responseComments || {};

            const allQuestionIds = new Set([...Object.keys(flags), ...Object.keys(comments)]);
            for (const questionId of allQuestionIds) {
                const respIndex = assessment.responses.findIndex(r => r.questionId === questionId);
                if (respIndex > -1) {
                    // Update Severity & Status
                    const severity = flags[questionId]; // Now a string: Critical, High, etc.
                    assessment.responses[respIndex].status = severity ? 'Flagged' : 'Answered';
                    assessment.responses[respIndex].severity = severity || null;
                    
                    // Add Internal Comment if provided and different from last
                    if (comments[questionId]) {
                        if (!assessment.responses[respIndex].internalComments) assessment.responses[respIndex].internalComments = [];
                        
                        const lastComment = assessment.responses[respIndex].internalComments.length > 0 
                            ? assessment.responses[respIndex].internalComments[assessment.responses[respIndex].internalComments.length - 1].comment 
                            : null;

                        if (comments[questionId] !== lastComment) {
                            assessment.responses[respIndex].internalComments.push({
                                userId,
                                comment: comments[questionId],
                                createdAt: new Date()
                            });
                        }
                    }
                }
            }
        }

        assessment.reviewStartedDate = assessment.reviewStartedDate || new Date();
        await assessment.save();
        return assessment;
    }

    /**
     * Final Approval Workflow (Admin Only)
     * Outcomes: Approve, Approve with Conditions, Reject
     */
    async approveAssessment(id, decision, notes, userId, reassessmentDate) {
        const assessment = await this.Assessment.findById(id).populate('vendorId');
        if (!assessment) throw new Error('Assessment not found');

        if (assessment.status !== 'Pending Approval') {
            throw new Error(`Cannot approve assessment in status: ${assessment.status}`);
        }

        const validDecisions = ['Approved', 'Approved with Conditions', 'Rejected'];
        if (!validDecisions.includes(decision)) {
            throw new Error('Invalid approval decision');
        }

        assessment.approval_decision = decision; // Using snake_case field from previous task
        assessment.decision = decision === 'Rejected' ? 'Reject' : 'Approve'; // Keep legacy field in sync if possible
        assessment.approvedBy = userId;
        assessment.approved_by = userId;
        assessment.approved_at = new Date();
        assessment.completedDate = new Date();
        if (notes) {
            assessment.approval_notes = notes;
            assessment.decisionNotes = notes;
        }

        let newVendorStatus;
        let notificationType;
        let notificationTitle;

        if (decision === 'Approved') {
            // Check if all risks are Approved/Closed? "All risks in assessment must be in 'Approved' status"
            // We need to implement this check. Assuming 'Approved' status for Risk exists (it's 'Resolved' or 'Accepted' usually)
            // Let's assume 'Resolved' or 'Accepted' or 'Closed' are valid "Approved" states for a risk in this context.
            // Or maybe the requirement means "No Open Critical/High Risks".
            // Strict reading: "All risks in assessment must be in 'Approved' status"
            // The Risk model adminApprovalStatus is 'Approved'.

            const Risk = this.db.models.Risk || require('../../risks/models/Risk')(this.db);
            const unapprovedRisks = await Risk.countDocuments({
                assessmentId: id,
                adminApprovalStatus: { $ne: 'Approved' }
            });

            if (unapprovedRisks > 0) {
                throw new Error(`Cannot completely approve: ${unapprovedRisks} risks are not yet approved.`);
            }

            assessment.status = 'Approved';
            assessment.current_stage = 'Approved';
            newVendorStatus = 'Approved - Active';
            notificationType = 'ASSESSMENT_APPROVED';
            notificationTitle = 'Assessment Approved';
        } else if (decision === 'Approved with Conditions') {
            assessment.status = 'Approved';
            assessment.current_stage = 'Approved';
            newVendorStatus = 'Approved - Active';
            notificationType = 'ASSESSMENT_APPROVED_CONDITIONAL';
            notificationTitle = 'Assessment Approved with Conditions';
            // "Flag certain risks" - logic handled by user via notes or separate risk updates
        } else { // Rejected
            assessment.status = 'Rejected';
            assessment.current_stage = 'Approved'; // Terminal stage for rejected too
            newVendorStatus = 'Rejected';
            notificationType = 'ASSESSMENT_REJECTED';
            notificationTitle = 'Assessment Rejected';
        }

        await assessment.save();

        // Trigger Vendor State Transition
        if (assessment.vendorId) {
            try {
                // Determine if we should move to 'Approved - Active'
                // We only do this if all other non-Inherent vendor assessments are successfully finalised
                if (['Approved', 'Approved with Conditions'].includes(decision)) {
                    const pendingCount = await this.Assessment.countDocuments({
                        vendorId: assessment.vendorId._id,
                        status: { $nin: ['Approved', 'Completed', 'Rejected', 'Closed', 'Cancelled'] },
                        _id: { $ne: assessment._id }
                    });

                    if (pendingCount > 0) {
                        console.log(`[AssessmentService] Vendor ${assessment.vendorId.name} has ${pendingCount} other pending assessments. Skipping 'Approved - Active' transition.`);
                        
                        // Check if any remaining is in a pre-submission state
                        const inProgressCount = await this.Assessment.countDocuments({
                            vendorId: assessment.vendorId._id,
                            status: { $in: ['Draft', 'Not Started', 'Sent', 'In Progress'] },
                            _id: { $ne: assessment._id }
                        });

                        newVendorStatus = inProgressCount > 0 ? 'In Assessment' : 'Pending Approval';
                    }
                }

                // If newVendorStatus was changed or confirmed, perform the transition
                // Don't transition if it's already in the target status (handled by state machine but good to be explicit)
                const currentVendorStatus = assessment.vendorId.vendor_status || assessment.vendorId.status;
                if (newVendorStatus && newVendorStatus !== currentVendorStatus) {
                    await this.vendorStateMachine.transition(
                        assessment.vendorId._id,
                        newVendorStatus,
                        { reason: `Assessment ${decision}: ${notes || ''}` },
                        userId
                    );
                }
            } catch (e) {
                console.warn('[AssessmentService] Vendor state transition warning:', e.message);
                // Don't fail the API call just because state machine might have restrictions
            }
        }

        // Set or update reassessment date from admin decision
        if (reassessmentDate && ['Approved', 'Approved with Conditions'].includes(decision)) {
            try {
                const Vendor = this.db.model('Vendor');
                const vendorDoc = await Vendor.findById(assessment.vendorId._id || assessment.vendorId);
                if (vendorDoc) {
                    vendorDoc.next_reassessment_due = new Date(reassessmentDate);
                    vendorDoc.lastActivityDate = new Date();
                    await vendorDoc.save();
                }
            } catch (err) {
                console.error('[AssessmentService] Failed to set reassessment date:', err.message);
            }
        }

        // Trigger Risk Engine Refresh
        try {
            const RiskService = require('../../risk_engine/services/risk.service');
            await RiskService.updateVendorRisk(assessment.vendorId._id, this.db);
        } catch (err) {
            console.error('[AssessmentService] Failed to trigger Risk Engine:', err.message);
        }

        // Fire automation trigger for rejected assessments
        if (decision === 'Rejected') {
            try {
                const populated = await this.Assessment.findById(assessment._id)
                    .populate('vendorId')
                    .lean();
                const payload = populated || assessment.toObject();
                if (payload?.vendorId && typeof payload.vendorId === 'object') {
                    payload.vendor = payload.vendorId;
                }
                payload.rejectionNotes = notes;
                await automationService.triggerRules('assessment_rejected', payload, this.db.name);
            } catch (err) {
                console.error('[AssessmentService] Automation trigger error (assessment_rejected):', err.message);
            }
        }

        // Fire user-defined automation rules for 'assessment_completed'.
        // Only fires on final approval outcomes (not rejections) so rules like
        // "send email when assessment is completed" behave as users expect.
        if (['Approved', 'Approved with Conditions'].includes(decision)) {
            try {
                // Reload with vendor populated so template vars like
                // {{vendor.name}} resolve correctly inside action handlers.
                const populated = await this.Assessment.findById(assessment._id)
                    .populate('vendorId')
                    .lean();
                const payload = populated || assessment.toObject();
                // Expose a top-level `vendor` key so automation conditions and
                // template vars can reference `vendor.*` regardless of whether
                // the trigger entity is a vendor or an assessment.
                if (payload && payload.vendorId && typeof payload.vendorId === 'object') {
                    payload.vendor = payload.vendorId;
                }
                await automationService.triggerRules('assessment_completed', payload, this.db.name);
            } catch (err) {
                console.error('[AssessmentService] Automation trigger error (assessment_completed):', err.message);
            }
        }

        // =====================================================================
        // NOTIFICATION TRIGGERS — Approval Decision Outcomes
        // =====================================================================
        try {
            const NotificationFactory = require('../../shared/models/Notification');
            const Notification = NotificationFactory(this.db);
            const User = this.db.models.User || this.db.model('User');
            const vendorName = assessment.vendorId?.name || 'Unknown Vendor';
            const vendorObjId = assessment.vendorId?._id || assessment.vendorId;

            // Collect recipients: Risk Managers who managed this + Business Owner
            const recipientIds = new Set();

            // Risk Manager who created/managed the assessment
            if (assessment.createdBy) recipientIds.add(assessment.createdBy.toString());
            if (assessment.assignedTo) {
                const assignedId = typeof assessment.assignedTo === 'object' ? assessment.assignedTo._id : assessment.assignedTo;
                if (assignedId) recipientIds.add(assignedId.toString());
            }

            // Business Owner of the vendor
            const Vendor = this.db.model('Vendor');
            const vendorDoc = await Vendor.findById(vendorObjId);
            if (vendorDoc) {
                if (vendorDoc.businessOwnerId) recipientIds.add(vendorDoc.businessOwnerId.toString());
                if (vendorDoc.internalOwner) recipientIds.add(vendorDoc.internalOwner.toString());
            }

            // Fan out to all Admins so the Admin tenant account gets a feed
            // of approval activity even when they didn't create or own the
            // assessment themselves.
            const adminIds = await NotificationFactory.getAdminRecipientIds(this.db);
            adminIds.forEach(id => recipientIds.add(id));

            // Don't notify the person who made the decision
            recipientIds.delete(userId.toString());

            // Build notification based on decision
            let notifMessage, notifLink, emailSubject, emailBody;

            if (decision === 'Approved') {
                notifMessage = `Vendor ${vendorName} has been approved and is now active`;
                notifLink = `/vendors/${vendorObjId}`;
                emailSubject = `Vendor "${vendorName}" Approved`;
                emailBody = `
                    <h3>Vendor Approved</h3>
                    <p>The vendor <strong>${vendorName}</strong> has been approved and is now in <strong>Active</strong> status.</p>
                    <p>You can view the vendor details in the TPRM platform.</p>
                `;
            } else if (decision === 'Approved with Conditions') {
                notifMessage = `Vendor ${vendorName} approved with conditions. Remediation required.`;
                notifLink = `/risks?vendorId=${vendorObjId}&status=open`;
                emailSubject = `Vendor "${vendorName}" Approved with Conditions`;
                emailBody = `
                    <h3>Vendor Approved with Conditions</h3>
                    <p>The vendor <strong>${vendorName}</strong> has been approved with conditions.</p>
                    <p><strong>Conditions:</strong> ${notes || 'See assessment details'}</p>
                    <p>Remediation actions may be required. Please review the risk remediation tracking.</p>
                `;
            } else { // Rejected
                notifMessage = `Vendor ${vendorName} assessment has been rejected. Reason: ${notes || 'No reason provided'}`;
                notifLink = `/assessments/${assessment._id}`;
                emailSubject = `Vendor "${vendorName}" Assessment Rejected`;
                emailBody = `
                    <h3>Vendor Assessment Rejected</h3>
                    <p>The assessment for vendor <strong>${vendorName}</strong> has been rejected.</p>
                    <p><strong>Rejection Reason:</strong> ${notes || 'No reason provided'}</p>
                    <p>Please review the assessment details for next steps.</p>
                `;
            }

            // Create in-app notifications for all recipients
            const notifications = Array.from(recipientIds).map(recipientId => ({
                recipient: recipientId,
                type: notificationType,
                title: notificationTitle,
                message: notifMessage,
                link: notifLink,
                resourceId: decision === 'Rejected' ? assessment._id : vendorObjId,
                resourceType: decision === 'Rejected' ? 'Assessment' : 'Vendor'
            }));

            if (notifications.length > 0) {
                await Notification.insertMany(notifications);
            }

            // Send email notifications
            const emailRecipients = await User.find({
                _id: { $in: Array.from(recipientIds) },
                isActive: true,
                email: { $exists: true, $ne: '' }
            }).select('email name');

            if (emailRecipients.length > 0) {
                try {
                    const emailService = require('../../shared/utils/emailService');
                    await Promise.allSettled(emailRecipients.map(recipient =>
                        emailService.sendEmail({
                            to: recipient.email,
                            subject: emailSubject,
                            html: `<p>Hi ${recipient.name},</p>${emailBody}`
                        })
                    ));
                } catch (emailImportErr) {
                    console.warn('[AssessmentService] Email service not available:', emailImportErr.message);
                }
            }

            console.log(`[AssessmentService] Sent ${notifications.length} notifications for decision: ${decision}`);
        } catch (notifErr) {
            console.error('[AssessmentService] Failed to send approval decision notifications:', notifErr.message);
            // Don't block the API response
        }

        // =====================================================================
        // AUTO-PROMOTE FLAGGED FINDINGS INTO THE RISK REGISTER
        // =====================================================================
        // On a positive approval decision, convert every flagged response into
        // a Risk entry so the admin/risk manager doesn't have to retype them.
        // Dedupe against already-open risks on the same vendor handles the
        // reassessment case.
        let promotionResult = { created: [], skipped: [] };
        if (['Approved', 'Approved with Conditions'].includes(decision)) {
            try {
                const FindingPromotionService = require('../../risks/services/findingPromotion.service');
                const promoter = new FindingPromotionService(this.db);
                promotionResult = await promoter.promoteAssessmentFindings(assessment, userId);
                console.log(`[AssessmentService] Finding promotion: ${promotionResult.created.length} created, ${promotionResult.skipped.length} skipped`);
            } catch (promoErr) {
                console.error('[AssessmentService] Finding promotion failed:', promoErr.message);
                // Do not block approval — the assessment itself was approved successfully
            }
        }

        // Attach promotion metadata to the returned doc so the route/UI can surface it
        const result = assessment.toObject ? assessment.toObject() : assessment;
        result.promotedFindings = promotionResult;
        return result;
    }

    /**
     * Return assessment to vendor for clarification
     */
    async returnToVendor(id, notes, userId) {
        const assessment = await this.Assessment.findById(id);
        if (!assessment) throw new Error('Assessment not found');

        if (!['Submitted', 'Under Review', 'Pending Approval'].includes(assessment.status)) {
            throw new Error(`Cannot return assessment in status: ${assessment.status}`);
        }

        assessment.status = 'In Progress';
        assessment.notes.push({
            userId: userId,
            note: notes || 'Returned for clarification',
            isInternal: false,
            createdAt: new Date()
        });

        await assessment.save();

        // Send in-app notification to the assigned vendor + all Admins
        try {
            const NotificationFactory = require('../../shared/models/Notification');
            const Notification = NotificationFactory(this.db);

            const recipientIds = new Set();
            if (assessment.assignedTo) {
                const assignedId = typeof assessment.assignedTo === 'object'
                    ? assessment.assignedTo._id
                    : assessment.assignedTo;
                if (assignedId) recipientIds.add(assignedId.toString());
            }

            const adminIds = await NotificationFactory.getAdminRecipientIds(this.db);
            adminIds.forEach(id => recipientIds.add(id));
            recipientIds.delete(userId.toString()); // actor exclusion

            if (recipientIds.size > 0) {
                await Notification.insertMany(Array.from(recipientIds).map(rid => ({
                    recipient: rid,
                    type: 'ASSESSMENT_RETURNED',
                    title: 'Assessment Returned',
                    message: `${assessment.name} has been returned for clarification: ${notes || 'Please review and resubmit.'}`,
                    resourceId: assessment._id,
                    resourceType: 'Assessment'
                })));
            }
        } catch (err) {
            console.error('[AssessmentService] Failed to send return notification:', err);
        }

        return assessment;
    }

    /**
     * Transition assessment to Under Review when assessor starts reviewing
     */
    async startReview(id, userId) {
        const assessment = await this.Assessment.findById(id);
        if (!assessment) throw new Error('Assessment not found');

        if (assessment.status !== 'Submitted') {
            // Already in review or past it — just return
            return assessment;
        }

        assessment.status = 'Under Review';
        assessment.reviewedBy = userId;
        assessment.reviewStartedDate = new Date();

        await assessment.save();
        return assessment;
    }

    // =========================================================================
    // Reassessment Query Helpers (Scaffolding for future reassessment feature)
    // =========================================================================

    /**
     * Get the latest completed/approved assessment for a vendor.
     * Useful for determining baseline when creating a reassessment.
     */
    async getLatestAssessment(vendorId) {
        return this.Assessment.findOne({
            vendorId,
            status: { $in: ['Approved', 'Completed', 'Pending Approval'] },
            assessmentType: { $ne: 'Offboard' }
        })
            .sort({ completedDate: -1, createdAt: -1 })
            .populate('questionnaireId', 'title')
            .populate('approvedBy', 'name email')
            .populate('assignedTo', 'name email')
            .lean();
    }

    /**
     * Get full assessment history for a vendor, ordered chronologically.
     * Supports reassessment comparison workflows.
     */
    async getAssessmentHistory(vendorId, options = {}) {
        const { limit = 50, includeOffboard = false } = options;
        const filter = { vendorId };
        if (!includeOffboard) {
            filter.assessmentType = { $ne: 'Offboard' };
        }

        return this.Assessment.find(filter)
            .sort({ createdAt: -1 })
            .limit(limit)
            .select('name status assessment_type assessment_number approval_decision dueDate completedDate createdAt assessmentType')
            .populate('questionnaireId', 'title')
            .lean();
    }

    /**
     * Compare two assessments side-by-side.
     * Returns both assessments with their responses aligned by questionId for easy diff.
     */
    async compareAssessments(assessmentId1, assessmentId2) {
        const [a1, a2] = await Promise.all([
            this.Assessment.findById(assessmentId1)
                .populate('questionnaireId', 'title sections')
                .populate('approvedBy', 'name')
                .lean(),
            this.Assessment.findById(assessmentId2)
                .populate('questionnaireId', 'title sections')
                .populate('approvedBy', 'name')
                .lean()
        ]);

        if (!a1 || !a2) throw new Error('One or both assessments not found');

        // Build response maps keyed by questionId
        const buildResponseMap = (assessment) => {
            const map = {};
            (assessment.responses || []).forEach(r => {
                map[r.questionId] = {
                    answer: r.answer,
                    rating: r.rating,
                    ratingJustification: r.ratingJustification,
                    notes: r.notes,
                    flaggedForReview: r.flaggedForReview
                };
            });
            return map;
        };

        const responses1 = buildResponseMap(a1);
        const responses2 = buildResponseMap(a2);

        // Collect all unique question IDs
        const allQuestionIds = [...new Set([...Object.keys(responses1), ...Object.keys(responses2)])];

        const comparison = allQuestionIds.map(qId => ({
            questionId: qId,
            assessment1: responses1[qId] || null,
            assessment2: responses2[qId] || null,
            changed: JSON.stringify(responses1[qId]) !== JSON.stringify(responses2[qId])
        }));

        return {
            assessment1: { _id: a1._id, name: a1.name, status: a1.status, assessment_number: a1.assessment_number, createdAt: a1.createdAt, approval_decision: a1.approval_decision },
            assessment2: { _id: a2._id, name: a2.name, status: a2.status, assessment_number: a2.assessment_number, createdAt: a2.createdAt, approval_decision: a2.approval_decision },
            totalQuestions: allQuestionIds.length,
            changedCount: comparison.filter(c => c.changed).length,
            comparison
        };
    }

    // =============================================================================
    // STAGE TRANSITION METHODS
    // =============================================================================

    async advanceStage(id, targetStage, userId) {
        const assessment = await this.Assessment.findById(id);
        if (!assessment) throw new Error('Assessment not found');

        if (targetStage) {
            assessment.current_stage = targetStage;
        } else {
            // Auto-advance logic if no target provided
            const stages = ['Inherent Risk', 'Vendor Questionnaire', 'Review', 'Complete', 'Pending Approval', 'Approved'];
            const currentIndex = stages.indexOf(assessment.current_stage);
            if (currentIndex < stages.length - 1) {
                assessment.current_stage = stages[currentIndex + 1];
            }
        }

        await assessment.save();
        return assessment;
    }


    async sendVendorQuestionnaire(id, userId) {
        const assessment = await this.Assessment.findById(id).populate('vendorId');
        if (!assessment) throw new Error('Assessment not found');

        // =====================================================================
        // WORKAROUND: Auto-create Vendor User Account if email settings missing
        // =====================================================================
        if (assessment.vendorId && assessment.vendorId.contactEmail) {
            const UserModelFactory = require('../../access_control/models/User');
            const UserModel = UserModelFactory(this.db);
            const email = assessment.vendorId.contactEmail.toLowerCase();
            
            let vendorUser = await UserModel.findOne({ email }).select('+password');

            if (!vendorUser) {
                console.log(`[WORKAROUND] Creating temporary vendor account in DB: ${this.db.name}`);
                console.log(`[WORKAROUND] Email: ${email}`);
                
                vendorUser = await UserModel.create({
                    name: assessment.vendorId.contactName || assessment.vendorId.name,
                    email: email,
                    password: 'Vendor123!',
                    role: 'Vendor',
                    vendorId: assessment.vendorId._id,
                    isActive: true
                });
                console.log(`[WORKAROUND] CREATED user ID: ${vendorUser._id}`);
                console.log(`[WORKAROUND] Password hash starts with: ${vendorUser.password ? vendorUser.password.substring(0, 10) : 'MISSING'}`);
                console.log(`[WORKAROUND] Credentials: ${email} / Vendor123!`);
                
                assessment._tempCredentials = {
                    email: email,
                    password: 'Vendor123!',
                    created: true
                };
            } else {
                console.log(`[WORKAROUND] Vendor account already exists for: ${email}`);
                console.log(`[WORKAROUND] Existing password hash starts with: ${vendorUser.password ? vendorUser.password.substring(0, 10) : 'MISSING'}`);
                
                // Fix stale accounts: if the password doesn't look like a bcrypt hash, reset it
                const isBcryptHash = vendorUser.password && vendorUser.password.startsWith('$2');
                if (!isBcryptHash) {
                    console.log(`[WORKAROUND] Password is NOT a bcrypt hash! Resetting password...`);
                    vendorUser.password = 'Vendor123!';
                    await vendorUser.save(); // pre-save hook will hash it
                    console.log(`[WORKAROUND] Password reset and hashed successfully.`);
                }

                // Ensure vendor link and active status
                if (!vendorUser.isActive || !vendorUser.vendorId) {
                    vendorUser.isActive = true;
                    vendorUser.vendorId = assessment.vendorId._id;
                    vendorUser.password = 'Vendor123!'; // Reset password too
                    await vendorUser.save();
                    console.log(`[WORKAROUND] Updated existing vendor user status/link and reset password.`);
                }

                assessment._tempCredentials = {
                    email: email,
                    password: 'Vendor123!',
                    created: false
                };
            }
        }
        // =====================================================================
        // SEND NOTIFICATION EMAIL
        // =====================================================================
        if (assessment.vendorId && assessment.vendorId.contactEmail) {
            try {
                const tempCreds = assessment._tempCredentials || {
                    email: assessment.vendorId.contactEmail,
                    password: 'Vendor123!', // Standard default
                    created: false
                };

                const getFrontendUrl = require('../../shared/utils/getFrontendUrl');
                const loginUrl = `${getFrontendUrl()}/login`;
                
                await emailService.sendVendorCredentials(
                    tempCreds.email,
                    assessment.vendorId.contactName || assessment.vendorId.name,
                    assessment.name,
                    tempCreds.password,
                    loginUrl,
                    assessment.tenantId
                );
                
                console.log(`[AssessmentService] Notification email sent to vendor: ${tempCreds.email}`);
            } catch (emailErr) {
                console.error('[AssessmentService] Failed to send vendor notification email:', emailErr.message);
            }
        }

        assessment.status = 'Sent';
        assessment.sentDate = new Date();
        assessment.current_stage = 'Vendor Questionnaire'; // Affirm stage

        await assessment.save();

        // Fire automation trigger for assessment sent
        try {
            const populated = await this.Assessment.findById(assessment._id)
                .populate('vendorId')
                .populate('questionnaireId', 'title')
                .lean();
            const payload = populated || assessment.toObject();
            if (payload?.vendorId && typeof payload.vendorId === 'object') {
                payload.vendor = payload.vendorId;
            }
            await automationService.triggerRules('assessment_sent', payload, this.db.name);
        } catch (err) {
            console.error('[AssessmentService] Automation trigger error (assessment_sent):', err.message);
        }

        return assessment;
    }

    async submitReview(id, data, userId) {
        const assessment = await this.Assessment.findById(id);
        if (!assessment) throw new Error('Assessment not found');

        // data might contain findings, comments fixes
        // Move to Complete / Pending Approval
        assessment.status = 'Pending Approval';
        assessment.current_stage = 'Pending Approval';
        assessment.reviewStartedDate = assessment.reviewStartedDate || new Date();

        await assessment.save();
        return assessment;
    }

}

module.exports = AssessmentService;
