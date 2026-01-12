/**
 * =============================================================================
 * Assessment Routes (TypeScript)
 * =============================================================================
 */

import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import Assessment from '../models/Assessment';
import Vendor from '../models/Vendor';
import Questionnaire from '../models/Questionnaire';
import AuditLog from '../models/AuditLog';
import User from '../models/User';
import Notification from '../models/Notification';
import { protect } from '../middleware/auth';
import { authorizePermission } from '../middleware/authorizePermission';
const { sendAssessmentAssigned, sendAssessmentSubmitted, sendAssessmentApproved, sendAssessmentRejected, sendVendorCredentials } = require('../../utils/emailService');
import { createOrGetVendorUser } from '../utils/vendorUserHelper';
import { RuleEvaluator } from '../services/ruleEvaluator';

const router = Router();

router.use(protect);

// GET /api/assessments
router.get('/', async (req: Request, res: Response): Promise<void> => {
    try {
        const query: any = { tenantId: req.tenantId };

        if (req.user!.role === 'Vendor') {
            const vendors = await Vendor.find({
                tenantId: req.tenantId,
                $or: [
                    { contactEmail: req.user!.email },
                    req.user!.vendorId ? { _id: req.user!.vendorId } : {}
                ].filter(Boolean)
            }).select('_id');

            const vendorIds = vendors.map(v => v._id);
            if (vendorIds.length > 0) {
                query.vendorId = { $in: vendorIds };
            } else {
                res.status(200).json({ success: true, data: { assessments: [], pagination: {} } });
                return;
            }
            query.assessmentType = 'Vendor';
        } else if (req.user!.role === 'Reviewer') {
            query.$or = [{ assignedTo: req.user!._id }, { status: 'Submitted' }];
        } else if (req.user!.role === 'Assessor') {
            const assignedVendors = await Vendor.find({
                tenantId: req.tenantId,
                assessorId: req.user!._id
            }).select('_id');
            const vendorIds = assignedVendors.map(v => v._id);
            query.vendorId = { $in: vendorIds };
        } else if (req.user!.role === 'Collaborator') {
            query.collaborators = req.user!._id;
        }

        if (req.query.status) query.status = req.query.status;

        if (req.query.vendorId) {
            if (query.vendorId) {
                const requestedId = (req.query.vendorId as string).toString();
                let allowed = false;

                if (query.vendorId.$in) {
                    allowed = query.vendorId.$in.some((id: any) => id.toString() === requestedId);
                } else if (query.vendorId.toString() === requestedId) {
                    allowed = true;
                }

                if (allowed) {
                    query.vendorId = req.query.vendorId;
                } else {
                    res.status(200).json({ success: true, data: { assessments: [], pagination: {} } });
                    return;
                }
            } else {
                query.vendorId = req.query.vendorId;
            }
        }

        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;

        const assessments = await Assessment.find(query)
            .populate('vendorId', 'name riskTier')
            .populate('questionnaireId', 'title type')
            .populate('initiatedBy', 'name')
            .populate('assignedTo', 'name')
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit);

        const total = await Assessment.countDocuments(query);

        res.status(200).json({
            success: true,
            data: { assessments, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
        });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error retrieving assessments', error: error.message });
    }
});

// GET /api/assessments/:id
router.get('/:id', async (req: Request, res: Response): Promise<void> => {
    try {
        const assessment = await Assessment.findOne({ _id: req.params.id, tenantId: req.tenantId })
            .populate('vendorId', 'name contactName contactEmail riskTier department dataElements')
            .populate('questionnaireId')
            .populate('initiatedBy', 'name email')
            .populate('assignedTo', 'name email')
            .populate('approvedBy', 'name email')
            .populate('responses.internalComments.userId', 'name');

        if (!assessment) {
            res.status(404).json({ success: false, message: 'Assessment not found' });
            return;
        }

        if (req.user!.role === 'Vendor' && assessment.assessmentType === 'Inherent') {
            res.status(403).json({ success: false, message: 'Access denied to Inherent Assessment' });
            return;
        }

        res.status(200).json({ success: true, data: { assessment } });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error retrieving assessment', error: error.message });
    }
});

// POST /api/assessments
router.post('/', authorizePermission('assessments_manage'),
    [
        body('vendorId').notEmpty().withMessage('Vendor ID is required'),
        body('questionnaireId').notEmpty().withMessage('Questionnaire ID is required'),
        body('name').trim().notEmpty().withMessage('Assessment name is required'),
        body('dueDate').isISO8601().withMessage('Valid due date is required')
    ],
    async (req: Request, res: Response): Promise<void> => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                res.status(400).json({ success: false, errors: errors.array() });
                return;
            }

            const { vendorId, questionnaireId, name, dueDate, assignedTo, inherentRisk } = req.body;

            const vendor = await Vendor.findOne({ _id: vendorId, tenantId: req.tenantId });
            if (!vendor) {
                res.status(404).json({ success: false, message: 'Vendor not found' });
                return;
            }

            const questionnaire = await Questionnaire.findOne({ _id: questionnaireId, tenantId: req.tenantId });
            if (!questionnaire) {
                res.status(404).json({ success: false, message: 'Questionnaire not found' });
                return;
            }

            const responses = questionnaire.questions.map(q => ({
                questionId: q.questionId,
                answer: null,
                status: 'Pending' as const
            }));

            const assessment = await Assessment.create({
                tenantId: req.tenantId,
                vendorId,
                questionnaireId,
                name,
                dueDate,
                initiatedBy: req.user!._id,
                assignedTo,
                inherentRisk: inherentRisk || { tier: vendor.riskTier },
                responses
            });

            await AuditLog.log({
                tenantId: req.tenantId!,
                userId: req.user!._id,
                userEmail: req.user!.email,
                action: 'ASSESSMENT_CREATE',
                resourceType: 'Assessment',
                resourceId: assessment._id,
                description: `Created assessment: ${name} for vendor: ${vendor.name}`,
                isSuccess: true
            });

            res.status(201).json({ success: true, message: 'Assessment created', data: { assessment } });
        } catch (error: any) {
            console.error('Error creating assessment:', error);
            res.status(500).json({ success: false, message: 'Error creating assessment', error: error.message });
        }
    }
);

// PUT /api/assessments/:id/send
router.put('/:id/send', authorizePermission('assessments_manage'), async (req: Request, res: Response): Promise<void> => {
    try {
        const assessment = await Assessment.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!assessment) {
            res.status(404).json({ success: false, message: 'Assessment not found' });
            return;
        }

        assessment.status = 'Sent';
        assessment.sentDate = new Date();
        await assessment.save();

        await Vendor.findByIdAndUpdate(assessment.vendorId, { status: 'Vendor In-Progress' });

        await AuditLog.log({
            tenantId: req.tenantId!,
            userId: req.user!._id,
            userEmail: req.user!.email,
            action: 'ASSESSMENT_SEND',
            resourceType: 'Assessment',
            resourceId: assessment._id,
            description: `Sent assessment to vendor`,
            isSuccess: true
        });

        const vendor = await Vendor.findById(assessment.vendorId);
        if (vendor && vendor.contactEmail) {
            // Create or get vendor user
            const { user: vendorUser, isNew, tempPassword } = await createOrGetVendorUser(vendor, req.tenantId!.toString());

            // Send email with credentials if new user, otherwise just send assessment notification
            if (isNew && tempPassword) {
                const loginUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/login`;

                // Log credentials to console for development
                console.log('\n' + '='.repeat(60));
                console.log('🔐 VENDOR USER CREDENTIALS');
                console.log('='.repeat(60));
                console.log(`Email:    ${vendor.contactEmail}`);
                console.log(`Password: ${tempPassword}`);
                console.log(`Login:    ${loginUrl}`);
                console.log('='.repeat(60) + '\n');

                await sendVendorCredentials(
                    vendor.contactEmail,
                    vendor.contactName || vendor.name,
                    assessment.name,
                    tempPassword,
                    loginUrl
                ).catch(err => console.error('Email send error:', err));
            } else {
                await sendAssessmentAssigned(
                    vendor.contactEmail,
                    vendor.contactName || vendor.name,
                    assessment.name,
                    assessment.dueDate
                ).catch(err => console.error('Email send error:', err));
            }

            // Create notification
            await Notification.create({
                tenantId: req.tenantId,
                recipient: vendorUser._id,
                type: 'ASSESSMENT_ASSIGNED',
                title: 'New Assessment Assigned',
                message: `You have been assigned assessment: ${assessment.name}`,
                resourceId: assessment._id
            });
        }

        res.status(200).json({ success: true, message: 'Assessment sent to vendor', data: { assessment } });
    } catch (error: any) {
        console.error('Error sending assessment:', error);
        res.status(500).json({ success: false, message: 'Error sending assessment', error: error.message });
    }
});

// PUT /api/assessments/:id/responses
router.put('/:id/responses', async (req: Request, res: Response): Promise<void> => {
    try {
        const assessment = await Assessment.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!assessment) {
            res.status(404).json({ success: false, message: 'Assessment not found' });
            return;
        }

        const { responses } = req.body;

        responses.forEach((newResp: any) => {
            const existingResp = assessment.responses.find(r => r.questionId === newResp.questionId);
            if (existingResp) {
                existingResp.answer = newResp.answer;
                existingResp.status = 'Answered';
                existingResp.updatedAt = new Date();
                if (newResp.attachments) existingResp.attachments = newResp.attachments;
                if (newResp.comment !== undefined) existingResp.comment = newResp.comment;
            } else {
                assessment.responses.push({
                    questionId: newResp.questionId,
                    answer: newResp.answer,
                    status: 'Answered',
                    attachments: newResp.attachments || [],
                    comment: newResp.comment || '',
                    internalComments: [],
                    followUpQuestions: [],
                    updatedAt: new Date()
                });
            }
        });

        if (assessment.status === 'Sent') {
            assessment.status = 'In Progress';
            assessment.startedDate = new Date();
        }

        await assessment.save();
        res.status(200).json({ success: true, message: 'Responses updated', data: { assessment } });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error updating responses', error: error.message });
    }
});

// PUT /api/assessments/:id/submit
router.put('/:id/submit', async (req: Request, res: Response): Promise<void> => {
    try {
        const assessment = await Assessment.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!assessment) {
            res.status(404).json({ success: false, message: 'Assessment not found' });
            return;
        }

        assessment.status = 'Submitted';
        assessment.submittedDate = new Date();
        await assessment.save();

        const isInternal = assessment.assessmentType === 'Inherent';
        const submitterName = isInternal ? 'Internal Owner' : 'Vendor';

        // NEW: Check if this is an inherent assessment with trigger rules
        if (isInternal) {
            const populatedAssessment = await Assessment.findById(assessment._id)
                .populate('questionnaireId');

            const questionnaire = populatedAssessment?.questionnaireId as any;

            if (questionnaire?.triggerRules && questionnaire.triggerRules.length > 0) {
                console.log('🎯 Evaluating trigger rules for inherent assessment:', assessment.name);

                const triggeredQuestionnaireIds = RuleEvaluator.evaluateRules(
                    questionnaire.triggerRules,
                    assessment.responses
                );

                console.log('✅ Triggered questionnaires:', triggeredQuestionnaireIds);

                // Create vendor assessments for each triggered questionnaire
                const createdAssessments = [];

                for (const qId of triggeredQuestionnaireIds) {
                    const vendorQuestionnaire = await Questionnaire.findById(qId);

                    if (!vendorQuestionnaire) {
                        console.warn(`⚠️ Questionnaire ${qId} not found, skipping`);
                        continue;
                    }

                    const vendorAssessment = new Assessment({
                        tenantId: req.tenantId,
                        name: `${vendorQuestionnaire.title} - ${(await Vendor.findById(assessment.vendorId))?.name}`,
                        vendorId: assessment.vendorId,
                        questionnaireId: qId,
                        assessmentType: 'Vendor',
                        status: 'Sent',
                        sentDate: new Date(),
                        dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days
                        initiatedBy: assessment.initiatedBy,
                        triggeredBy: assessment._id,
                        responses: []
                    });

                    await vendorAssessment.save();
                    createdAssessments.push(vendorAssessment);

                    console.log(`📋 Created vendor assessment: ${vendorAssessment.name}`);

                    // Create or get vendor user and send credentials
                    const vendor = await Vendor.findById(assessment.vendorId);
                    if (vendor?.contactEmail) {
                        const { user: vendorUser, isNew, tempPassword } = await createOrGetVendorUser(
                            vendor,
                            req.tenantId!.toString()
                        );

                        // Log credentials if new user
                        if (isNew && tempPassword) {
                            const loginUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/login`;

                            console.log('\n' + '='.repeat(60));
                            console.log('🔐 VENDOR USER CREDENTIALS (Triggered Assessment)');
                            console.log('='.repeat(60));
                            console.log(`Email:    ${vendor.contactEmail}`);
                            console.log(`Password: ${tempPassword}`);
                            console.log(`Login:    ${loginUrl}`);
                            console.log('='.repeat(60) + '\n');
                        }

                        // Send notification to vendor
                        await Notification.create({
                            tenantId: req.tenantId,
                            recipient: vendorUser._id,
                            type: 'ASSESSMENT_ASSIGNED',
                            title: 'New Assessment Assigned',
                            message: `You have been assigned a new assessment: ${vendorAssessment.name}`,
                            resourceId: vendorAssessment._id
                        });
                    }
                }

                // Update parent assessment with triggered assessments
                assessment.triggeredAssessments = createdAssessments.map(a => a._id);
                await assessment.save();

                console.log(`✨ Created ${createdAssessments.length} triggered vendor assessments`);
            }
        }

        await AuditLog.log({
            tenantId: req.tenantId!,
            userId: req.user!._id,
            userEmail: req.user!.email,
            action: 'ASSESSMENT_SUBMIT',
            resourceType: 'Assessment',
            resourceId: assessment._id,
            description: `${submitterName} submitted assessment: ${assessment.name}`,
            isSuccess: true
        });

        const vendor = await Vendor.findById(assessment.vendorId);
        if (vendor) {
            if (isInternal) {
                vendor.status = 'Vendor In-Progress';
            } else {
                vendor.status = 'Under Review';
            }
            await vendor.save();
        }

        if (vendor && vendor.assessorId) {
            await Notification.create({
                tenantId: req.tenantId,
                recipient: vendor.assessorId,
                type: 'ASSESSMENT_SUBMITTED',
                title: 'Vendor Assessment Submitted',
                message: `${vendor.name} has submitted assessment: ${assessment.name}. Please review.`,
                resourceId: assessment._id
            });
        }

        const admins = await User.find({ tenantId: req.tenantId, role: { $in: ['Administrator', 'Risk Manager'] } });

        for (const admin of admins) {
            if (admin._id.toString() === req.user!._id.toString()) continue;
            if (vendor?.assessorId && admin._id.toString() === vendor.assessorId.toString()) continue;

            const msgTitle = isInternal ? 'Inherent Risk Assessment Submitted' : 'Vendor Assessment Submitted';
            const msgBody = isInternal
                ? `${req.user!.name} has completed the Inherent Risk Assessment for ${vendor?.name}`
                : `${vendor?.name} has submitted assessment: ${assessment.name}`;

            await Notification.create({
                tenantId: req.tenantId,
                recipient: admin._id,
                type: 'ASSESSMENT_SUBMITTED',
                title: msgTitle,
                message: msgBody,
                resourceId: assessment._id
            });

            if (!isInternal) {
                sendAssessmentSubmitted(admin.email, vendor?.name || 'Unknown Vendor', assessment.name)
                    .catch(err => console.error('Email send error:', err));
            }
        }

        if (isInternal) {
            const runRiskEngine = require('../utils/riskEngine').default;
            runRiskEngine(assessment._id, req.tenantId, req.user!._id)
                .catch((err: Error) => console.error('Risk Engine verification error:', err));
        }

        res.status(200).json({ success: true, message: 'Assessment submitted', data: { assessment } });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error submitting assessment', error: error.message });
    }
});

// PUT /api/assessments/:id/approve
router.put('/:id/approve', authorizePermission('assessments_manage'), async (req: Request, res: Response): Promise<void> => {
    try {
        const assessment = await Assessment.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!assessment) {
            res.status(404).json({ success: false, message: 'Assessment not found' });
            return;
        }

        assessment.status = 'Completed';
        assessment.decision = req.body.decision || 'Approve';
        assessment.decisionNotes = req.body.notes;
        assessment.approvedBy = req.user!._id;
        assessment.completedDate = new Date();
        await assessment.save();

        await Vendor.findByIdAndUpdate(assessment.vendorId, {
            status: 'Completed',
            lastAssessmentDate: new Date()
        });

        await AuditLog.log({
            tenantId: req.tenantId!,
            userId: req.user!._id,
            userEmail: req.user!.email,
            action: 'ASSESSMENT_APPROVE',
            resourceType: 'Assessment',
            resourceId: assessment._id,
            description: `Approved assessment`,
            isSuccess: true
        });

        const vendor = await Vendor.findById(assessment.vendorId);
        if (vendor && vendor.contactEmail) {
            sendAssessmentApproved(vendor.contactEmail, vendor.contactName || vendor.name, assessment.name, req.body.notes)
                .catch(err => console.error('Email send error:', err));

            const vendorUser = await User.findOne({ email: vendor.contactEmail, tenantId: req.tenantId });
            if (vendorUser) {
                await Notification.create({
                    tenantId: req.tenantId,
                    recipient: vendorUser._id,
                    type: 'ASSESSMENT_APPROVED',
                    title: 'Assessment Approved',
                    message: `Your assessment ${assessment.name} has been approved.`,
                    resourceId: assessment._id
                });
            }
        }

        res.status(200).json({ success: true, message: 'Assessment approved', data: { assessment } });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error approving assessment', error: error.message });
    }
});

// PUT /api/assessments/:id/reject
router.put('/:id/reject', authorizePermission('assessments_manage'), async (req: Request, res: Response): Promise<void> => {
    try {
        const assessment = await Assessment.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!assessment) {
            res.status(404).json({ success: false, message: 'Assessment not found' });
            return;
        }

        assessment.status = 'Rejected';
        assessment.decision = 'Reject';
        assessment.decisionNotes = req.body.notes;
        assessment.approvedBy = req.user!._id;
        assessment.completedDate = new Date();
        await assessment.save();

        await Vendor.findByIdAndUpdate(assessment.vendorId, { status: 'Rejected' });

        await AuditLog.log({
            tenantId: req.tenantId!,
            userId: req.user!._id,
            userEmail: req.user!.email,
            action: 'ASSESSMENT_REJECT',
            resourceType: 'Assessment',
            resourceId: assessment._id,
            description: `Rejected assessment`,
            isSuccess: true
        });

        const vendor = await Vendor.findById(assessment.vendorId);
        if (vendor && vendor.contactEmail) {
            sendAssessmentRejected(vendor.contactEmail, vendor.contactName || vendor.name, assessment.name, req.body.notes)
                .catch(err => console.error('Email send error:', err));

            const vendorUser = await User.findOne({ email: vendor.contactEmail, tenantId: req.tenantId });
            if (vendorUser) {
                await Notification.create({
                    tenantId: req.tenantId,
                    recipient: vendorUser._id,
                    type: 'ASSESSMENT_REJECTED',
                    title: 'Assessment Rejected',
                    message: `Your assessment ${assessment.name} was rejected. Please review feedback.`,
                    resourceId: assessment._id
                });
            }
        }

        res.status(200).json({ success: true, message: 'Assessment rejected', data: { assessment } });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error rejecting assessment', error: error.message });
    }
});

// PUT /api/assessments/:id/responses/:responseId/flag
router.put('/:id/responses/:responseId/flag', authorizePermission('assessments_manage'), async (req: Request, res: Response): Promise<void> => {
    try {
        const { finding, comment } = req.body;

        const assessment = await Assessment.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!assessment) {
            res.status(404).json({ success: false, message: 'Assessment not found' });
            return;
        }

        const response = (assessment.responses as any).id(req.params.responseId);
        if (!response) {
            res.status(404).json({ success: false, message: 'Response not found' });
            return;
        }

        response.status = finding ? 'Flagged' : 'Accepted';

        if (comment) {
            response.internalComments.push({
                userId: req.user!._id,
                comment: comment,
                createdAt: new Date()
            });
        }

        await assessment.save();

        await AuditLog.log({
            tenantId: req.tenantId!,
            userId: req.user!._id,
            userEmail: req.user!.email,
            action: 'ASSESSMENT_RESPONSE_FLAG',
            resourceType: 'Assessment',
            resourceId: assessment._id,
            description: `${finding ? 'Flagged' : 'Accepted'} response for question ${response.questionId}`,
            isSuccess: true
        });

        res.status(200).json({ success: true, message: 'Response updated', data: { assessment } });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error updating response', error: error.message });
    }
});

// PUT /api/assessments/:id/assessor-submit
router.put('/:id/assessor-submit', authorizePermission('assessments_manage'), async (req: Request, res: Response): Promise<void> => {
    try {
        const { rating, notes } = req.body;

        const assessment = await Assessment.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!assessment) {
            res.status(404).json({ success: false, message: 'Assessment not found' });
            return;
        }

        assessment.riskLevel = rating;
        assessment.status = 'Pending Approval';
        assessment.reviewStartedDate = assessment.reviewStartedDate || new Date();
        assessment.reviewedBy = req.user!._id;

        if (notes) {
            assessment.notes.push({
                userId: req.user!._id,
                note: notes,
                isInternal: true,
                createdAt: new Date()
            });
        }

        await assessment.save();

        await AuditLog.log({
            tenantId: req.tenantId!,
            userId: req.user!._id,
            userEmail: req.user!.email,
            action: 'ASSESSMENT_REVIEW',
            resourceType: 'Assessment',
            resourceId: assessment._id,
            description: `Assessor submitted rating: ${rating}. Pending Approval.`,
            isSuccess: true
        });

        const approvers = await User.find({ tenantId: req.tenantId, role: 'Reviewer' });
        for (const approver of approvers) {
            await Notification.create({
                tenantId: req.tenantId,
                recipient: approver._id,
                type: 'ASSESSMENT_REVIEW_NEEDED',
                title: 'Assessment Pending Approval',
                message: `Assessment for ${assessment.name} has been reviewed and requires your approval.`,
                resourceId: assessment._id
            });
        }

        res.status(200).json({ success: true, message: 'Assessment rating submitted', data: { assessment } });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error submitting rating', error: error.message });
    }
});

export default router;
