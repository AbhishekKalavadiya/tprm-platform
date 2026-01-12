/**
 * =============================================================================
 * Assessment Routes - Assessment workflow management
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { Assessment, Vendor, Questionnaire, AuditLog, User, Notification } = require('../models');
const { protect } = require('../middleware/auth');
const { authorizePermission } = require('../middleware/authorizePermission');
const { sendAssessmentAssigned, sendAssessmentSubmitted, sendAssessmentApproved, sendAssessmentRejected } = require('../utils/emailService');

router.use(protect);

// GET /api/assessments - Get all assessments
router.get('/', async (req, res) => {
    try {
        const query = { tenantId: req.tenantId };

        // Role-based filtering
        if (req.user.role === 'Vendor') {
            console.log('Vendor Access:', req.user.email, 'VendorID:', req.user.vendorId);
            // Find ALL vendors associated with this user (by ID or Email) to handle duplicate vendor records
            const vendors = await Vendor.find({
                tenantId: req.tenantId,
                $or: [
                    { contactEmail: req.user.email },
                    req.user.vendorId ? { _id: req.user.vendorId } : undefined
                ].filter(Boolean)
            }).select('_id');

            const vendorIds = vendors.map(v => v._id);
            if (vendorIds.length > 0) {
                query.vendorId = { $in: vendorIds };
            } else {
                return res.status(200).json({ success: true, data: { assessments: [], pagination: {} } });
            }
            // Strict: Vendor can ONLY see Vendor assessments (not Inherent)
            query.assessmentType = 'Vendor';
        } else if (req.user.role === 'Reviewer') {
            query.$or = [{ assignedTo: req.user._id }, { status: 'Submitted' }];
        } else if (req.user.role === 'Assessor') {
            // Assessors see all assessments for vendors they are assigned to
            const assignedVendors = await Vendor.find({
                tenantId: req.tenantId,
                assessorId: req.user._id
            }).select('_id');
            const vendorIds = assignedVendors.map(v => v._id);
            query.vendorId = { $in: vendorIds };
        } else if (req.user.role === 'Collaborator') {
            query.collaborators = req.user._id;
        }

        if (req.query.status) query.status = req.query.status;

        // Secure Vendor ID filtering (Intersection)
        if (req.query.vendorId) {
            if (query.vendorId) {
                // If role-based filter exists (for Vendor/Assessor), ensure requested ID is allowed
                const requestedId = req.query.vendorId.toString();
                let allowed = false;

                if (query.vendorId.$in) {
                    // Check against allowed list (Assessor)
                    allowed = query.vendorId.$in.some(id => id.toString() === requestedId);
                } else if (query.vendorId.toString() === requestedId) {
                    // Check against single allowed ID (Vendor)
                    allowed = true;
                }

                if (allowed) {
                    query.vendorId = req.query.vendorId;
                } else {
                    // Access denied to this specific vendor
                    return res.status(200).json({ success: true, data: { assessments: [], pagination: {} } });
                }
            } else {
                // No role restriction (Admin/Reviewer), allow query
                query.vendorId = req.query.vendorId;
            }
        }

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;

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
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error retrieving assessments', error: error.message });
    }
});

// GET /api/assessments/:id
router.get('/:id', async (req, res) => {
    try {
        const assessment = await Assessment.findOne({ _id: req.params.id, tenantId: req.tenantId })
            .populate('vendorId', 'name contactName contactEmail riskTier')
            .populate('questionnaireId')
            .populate('initiatedBy', 'name email')
            .populate('assignedTo', 'name email')
            .populate('approvedBy', 'name email')
            .populate('responses.internalComments.userId', 'name');

        if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found' });

        // Security: Vendors cannot view Inherent assessments of themselves
        if (req.user.role === 'Vendor' && assessment.assessmentType === 'Inherent') {
            return res.status(403).json({ success: false, message: 'Access denied to Inherent Assessment' });
        }

        res.status(200).json({ success: true, data: { assessment } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error retrieving assessment', error: error.message });
    }
});

// POST /api/assessments - Create new assessment
router.post('/', authorizePermission('assessments_manage'),
    [
        body('vendorId').notEmpty().withMessage('Vendor ID is required'),
        body('questionnaireId').notEmpty().withMessage('Questionnaire ID is required'),
        body('name').trim().notEmpty().withMessage('Assessment name is required'),
        body('dueDate').isISO8601().withMessage('Valid due date is required')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

            const { vendorId, questionnaireId, name, dueDate, assignedTo, inherentRisk } = req.body;

            // Validate vendor and questionnaire exist
            const vendor = await Vendor.findOne({ _id: vendorId, tenantId: req.tenantId });
            if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

            const questionnaire = await Questionnaire.findOne({ _id: questionnaireId, tenantId: req.tenantId });
            if (!questionnaire) return res.status(404).json({ success: false, message: 'Questionnaire not found' });

            // Initialize responses array from questionnaire questions
            const responses = questionnaire.questions.map(q => ({
                questionId: q.questionId,
                answer: null,
                status: 'Pending'
            }));

            const assessment = await Assessment.create({
                tenantId: req.tenantId,
                vendorId,
                questionnaireId,
                name,
                dueDate,
                initiatedBy: req.user._id,
                assignedTo,
                inherentRisk: inherentRisk || { tier: vendor.riskTier },
                responses
            });

            await AuditLog.log({
                tenantId: req.tenantId, userId: req.user._id, userEmail: req.user.email,
                action: 'ASSESSMENT_CREATE', resourceType: 'Assessment', resourceId: assessment._id,
                description: `Created assessment: ${name} for vendor: ${vendor.name}`, isSuccess: true
            });

            res.status(201).json({ success: true, message: 'Assessment created', data: { assessment } });
        } catch (error) {
            console.error('Error creating assessment:', error);
            res.status(500).json({ success: false, message: 'Error creating assessment', error: error.message });
        }
    }
);

// PUT /api/assessments/:id/send - Send assessment to vendor
router.put('/:id/send', authorizePermission('assessments_manage'), async (req, res) => {
    try {
        const assessment = await Assessment.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found' });

        assessment.status = 'Sent';
        assessment.sentDate = new Date();
        await assessment.save();

        // Update vendor status
        await Vendor.findByIdAndUpdate(assessment.vendorId, { status: 'Under Review' });

        await AuditLog.log({
            tenantId: req.tenantId, userId: req.user._id, userEmail: req.user.email,
            action: 'ASSESSMENT_SEND', resourceType: 'Assessment', resourceId: assessment._id,
            description: `Sent assessment to vendor`, isSuccess: true
        });

        // Send email notification to vendor
        const vendor = await Vendor.findById(assessment.vendorId);
        if (vendor && vendor.contactEmail) {
            sendAssessmentAssigned(vendor.contactEmail, vendor.contactName || vendor.name, assessment.name, assessment.dueDate)
                .catch(err => console.error('Email send error:', err));

            // Create in-app notification for vendor user
            const vendorUser = await User.findOne({ email: vendor.contactEmail, tenantId: req.tenantId });
            if (vendorUser) {
                await Notification.create({
                    tenantId: req.tenantId, recipient: vendorUser._id, type: 'ASSESSMENT_ASSIGNED',
                    title: 'New Assessment Assigned', message: `You have been assigned assessment: ${assessment.name}`,
                    resourceId: assessment._id
                });
            }
        }

        res.status(200).json({ success: true, message: 'Assessment sent to vendor', data: { assessment } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error sending assessment', error: error.message });
    }
});

// PUT /api/assessments/:id/responses - Update responses (vendor)
router.put('/:id/responses', async (req, res) => {
    try {
        const assessment = await Assessment.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found' });

        const { responses } = req.body;

        // Update each response - CREATE if doesn't exist, UPDATE if it does
        responses.forEach(newResp => {
            const existingResp = assessment.responses.find(r => r.questionId === newResp.questionId);
            if (existingResp) {
                // Update existing response
                existingResp.answer = newResp.answer;
                existingResp.status = 'Answered';
                existingResp.updatedAt = new Date();
                if (newResp.attachments) existingResp.attachments = newResp.attachments;
            } else {
                // Create new response entry
                assessment.responses.push({
                    questionId: newResp.questionId,
                    answer: newResp.answer,
                    status: 'Answered',
                    attachments: newResp.attachments || [],
                    internalComments: [],
                    followUpQuestions: []
                });
            }
        });

        if (assessment.status === 'Sent') {
            assessment.status = 'In Progress';
            assessment.startedDate = new Date();
        }

        await assessment.save();
        res.status(200).json({ success: true, message: 'Responses updated', data: { assessment } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error updating responses', error: error.message });
    }
});

// PUT /api/assessments/:id/submit - User submits assessment
router.put('/:id/submit', async (req, res) => {
    try {
        const assessment = await Assessment.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found' });

        assessment.status = 'Submitted';
        assessment.submittedDate = new Date();
        await assessment.save();

        const isInternal = assessment.assessmentType === 'Inherent';
        const submitterName = isInternal ? 'Internal Owner' : 'Vendor';

        await AuditLog.log({
            tenantId: req.tenantId, userId: req.user._id, userEmail: req.user.email,
            action: 'ASSESSMENT_SUBMIT', resourceType: 'Assessment', resourceId: assessment._id,
            description: `${submitterName} submitted assessment: ${assessment.name}`, isSuccess: true
        });

        // If Vendor submitted, notify admins. If Internal submitted, maybe notify Risk Managers?
        // For now, consistent notification to Admins/Risk Managers
        // Update Vendor Status based on Assessment Type
        const vendor = await Vendor.findById(assessment.vendorId);
        if (vendor) {
            if (isInternal) {
                // Stage 3: Inherent assessment done, now waiting for vendor assessment
                vendor.status = 'Vendor In-Progress';
            } else {
                // Stage 4: Vendor submitted, now under assessor review
                vendor.status = 'Under Review';
            }
            await vendor.save();
        }

        // Notify Assessor if assigned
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
            // Don't notify the user who just submitted it (e.g. Risk Manager doing inherent)
            if (admin._id.toString() === req.user._id.toString()) continue;

            // Don't notify if admin is also the assessor we just notified (avoid duplicate)
            if (vendor?.assessorId && admin._id.toString() === vendor.assessorId.toString()) continue;

            const msgTitle = isInternal ? 'Inherent Risk Assessment Submitted' : 'Vendor Assessment Submitted';
            const msgBody = isInternal
                ? `${req.user.name} has completed the Inherent Risk Assessment for ${vendor?.name}`
                : `${vendor?.name} has submitted assessment: ${assessment.name}`;

            // Create in-app notification
            await Notification.create({
                tenantId: req.tenantId, recipient: admin._id, type: 'ASSESSMENT_SUBMITTED',
                title: msgTitle, message: msgBody,
                resourceId: assessment._id
            });

            // Email (optional, keep existing vendor flow or adapt)
            if (!isInternal) {
                sendAssessmentSubmitted(admin.email, vendor?.name || 'Unknown Vendor', assessment.name)
                    .catch(err => console.error('Email send error:', err));
            }
        }

        // Trigger Risk Engine if Inherent
        if (isInternal) {
            const runRiskEngine = require('../utils/riskEngine');
            // Run asynchronously to not block response
            runRiskEngine(assessment._id, req.tenantId, req.user._id)
                .catch(err => console.error('Risk Engine verification error:', err));
        }

        res.status(200).json({ success: true, message: 'Assessment submitted', data: { assessment } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error submitting assessment', error: error.message });
    }
});

// PUT /api/assessments/:id/approve - Approve assessment
router.put('/:id/approve', authorizePermission('assessments_manage'), async (req, res) => {
    try {
        const assessment = await Assessment.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found' });

        assessment.status = 'Completed'; // Final stage
        assessment.decision = req.body.decision || 'Approve';
        assessment.decisionNotes = req.body.notes;
        assessment.approvedBy = req.user._id;
        assessment.completedDate = new Date();
        await assessment.save();

        // Update vendor status
        await Vendor.findByIdAndUpdate(assessment.vendorId, {
            status: 'Completed',
            lastAssessmentDate: new Date()
        });

        await AuditLog.log({
            tenantId: req.tenantId, userId: req.user._id, userEmail: req.user.email,
            action: 'ASSESSMENT_APPROVE', resourceType: 'Assessment', resourceId: assessment._id,
            description: `Approved assessment`, isSuccess: true
        });

        // Send email notification to vendor
        const vendor = await Vendor.findById(assessment.vendorId);
        if (vendor && vendor.contactEmail) {
            sendAssessmentApproved(vendor.contactEmail, vendor.contactName || vendor.name, assessment.name, req.body.notes)
                .catch(err => console.error('Email send error:', err));

            // Create in-app notification
            const vendorUser = await User.findOne({ email: vendor.contactEmail, tenantId: req.tenantId });
            if (vendorUser) {
                await Notification.create({
                    tenantId: req.tenantId, recipient: vendorUser._id, type: 'ASSESSMENT_APPROVED',
                    title: 'Assessment Approved', message: `Your assessment ${assessment.name} has been approved.`,
                    resourceId: assessment._id
                });
            }
        }

        res.status(200).json({ success: true, message: 'Assessment approved', data: { assessment } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error approving assessment', error: error.message });
    }
});

// PUT /api/assessments/:id/reject - Reject assessment
router.put('/:id/reject', authorizePermission('assessments_manage'), async (req, res) => {
    try {
        const assessment = await Assessment.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found' });

        assessment.status = 'Rejected';
        assessment.decision = 'Reject';
        assessment.decisionNotes = req.body.notes;
        assessment.approvedBy = req.user._id;
        assessment.completedDate = new Date();
        await assessment.save();

        await Vendor.findByIdAndUpdate(assessment.vendorId, { status: 'Rejected' });

        await AuditLog.log({
            tenantId: req.tenantId, userId: req.user._id, userEmail: req.user.email,
            action: 'ASSESSMENT_REJECT', resourceType: 'Assessment', resourceId: assessment._id,
            description: `Rejected assessment`, isSuccess: true
        });

        // Send email notification to vendor
        const vendor = await Vendor.findById(assessment.vendorId);
        if (vendor && vendor.contactEmail) {
            sendAssessmentRejected(vendor.contactEmail, vendor.contactName || vendor.name, assessment.name, req.body.notes)
                .catch(err => console.error('Email send error:', err));

            // Create in-app notification
            const vendorUser = await User.findOne({ email: vendor.contactEmail, tenantId: req.tenantId });
            if (vendorUser) {
                await Notification.create({
                    tenantId: req.tenantId, recipient: vendorUser._id, type: 'ASSESSMENT_REJECTED',
                    title: 'Assessment Rejected', message: `Your assessment ${assessment.name} was rejected. Please review feedback.`,
                    resourceId: assessment._id
                });
            }
        }

        res.status(200).json({ success: true, message: 'Assessment rejected', data: { assessment } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error rejecting assessment', error: error.message });
    }
});

// PUT /api/assessments/:id/responses/:responseId/flag - Assessor flags a response
router.put('/:id/responses/:responseId/flag', authorizePermission('assessments_manage'), async (req, res) => {
    try {
        const { finding, comment } = req.body;

        const assessment = await Assessment.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found' });

        const response = assessment.responses.id(req.params.responseId);
        if (!response) return res.status(404).json({ success: false, message: 'Response not found' });

        // Update response status
        response.status = finding ? 'Flagged' : 'Accepted';

        // Add internal comment
        if (comment) {
            response.internalComments.push({
                userId: req.user._id,
                comment: comment,
                createdAt: new Date()
            });
        }

        await assessment.save();

        await AuditLog.log({
            tenantId: req.tenantId, userId: req.user._id, userEmail: req.user.email,
            action: 'ASSESSMENT_RESPONSE_FLAG', resourceType: 'Assessment', resourceId: assessment._id,
            description: `${finding ? 'Flagged' : 'Accepted'} response for question ${response.questionId}`, isSuccess: true
        });

        res.status(200).json({ success: true, message: 'Response updated', data: { assessment } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error updating response', error: error.message });
    }
});

// PUT /api/assessments/:id/assessor-submit - Assessor submits final rating
router.put('/:id/assessor-submit', authorizePermission('assessments_manage'), async (req, res) => {
    try {
        const { rating, notes } = req.body;

        const assessment = await Assessment.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found' });

        // Update assessment with assessor's rating
        assessment.riskLevel = rating; // 'Critical', 'High', 'Medium', 'Low'
        assessment.status = 'Pending Approval'; // Wait for Admin to confirm
        assessment.reviewStartedDate = assessment.reviewStartedDate || new Date();
        // assessment.completedDate = new Date(); // Not completed yet
        assessment.reviewedBy = req.user._id;

        if (notes) {
            assessment.notes.push({
                userId: req.user._id,
                note: notes,
                isInternal: true,
                createdAt: new Date()
            });
        }

        await assessment.save();

        // Vendor status remains 'Under Review' until Admin approves
        await AuditLog.log({
            tenantId: req.tenantId, userId: req.user._id, userEmail: req.user.email,
            action: 'ASSESSMENT_REVIEW', resourceType: 'Assessment', resourceId: assessment._id,
            description: `Assessor submitted rating: ${rating}. Pending Approval.`, isSuccess: true
        });

        // Notify Reviewers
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
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error submitting rating', error: error.message });
    }
});

module.exports = router;
