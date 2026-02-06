const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { protect } = require('../middleware/auth');
const { getTenantModels } = require('../utils/modelHelper');
const { sendNewMessageNotification } = require('../utils/emailService');
const AssessmentMessage = require('../models/AssessmentMessage');

router.use(protect);


// GET /api/assessment-messages/:assessmentId/summary
// Get message counts for all questions in assessment
router.get('/:assessmentId/summary', async (req, res) => {
    try {
        const { assessmentId } = req.params;

        // Aggregate messages by questionId
        const summary = await AssessmentMessage.aggregate([
            { $match: { assessmentId: new mongoose.Types.ObjectId(assessmentId) } },
            {
                $group: {
                    _id: "$questionId",
                    count: { $sum: 1 },
                    lastMessageAt: { $max: "$createdAt" }
                }
            }
        ]);

        // Convert to map for easy frontend lookup
        const summaryMap = {};
        summary.forEach(item => {
            summaryMap[item._id] = item;
        });

        res.json({ success: true, data: summaryMap });
    } catch (err) {
        console.error('Get Message Summary Error:', err);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// GET /api/assessment-messages/:assessmentId/questions/:questionId
// Get all messages for a specific question
router.get('/:assessmentId/questions/:questionId', async (req, res) => {
    try {
        const { assessmentId, questionId } = req.params;
        const { Assessment } = getTenantModels(req);

        // Verify Assessment existence & Access
        const assessment = await Assessment.findById(assessmentId);
        if (!assessment) {
            return res.status(404).json({ success: false, message: 'Assessment not found' });
        }

        // Access Control
        if (req.user.role === 'Vendor') {
            // Vendor can only see their own assessments
            if (assessment.vendorId.toString() !== req.user.vendorId) {
                return res.status(403).json({ success: false, message: 'Not authorized' });
            }
        } else if (req.user.role === 'Business Owner') {
            // Business Owner Restriction (per plan)
            return res.status(403).json({ success: false, message: 'Business Owners cannot access messages' });
        }
        // Admins/Risk Managers can see all

        // Fetch Messages
        const messages = await AssessmentMessage.find({
            assessmentId,
            questionId
        }).sort({ createdAt: 1 });

        res.json({
            success: true,
            count: messages.length,
            data: messages
        });

    } catch (err) {
        console.error('Get Messages Error:', err);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// POST /api/assessment-messages/:assessmentId/questions/:questionId
// Send a new message
router.post('/:assessmentId/questions/:questionId', async (req, res) => {
    try {
        const { assessmentId, questionId } = req.params;
        const { content } = req.body;
        const { Assessment } = getTenantModels(req);

        if (!content) {
            return res.status(400).json({ success: false, message: 'Message content is required' });
        }

        // Verify Assessment & Access
        const assessment = await Assessment.findById(assessmentId)
            .populate('vendorId')
            .populate('initiatedBy'); // Need this for notification

        if (!assessment) {
            return res.status(404).json({ success: false, message: 'Assessment not found' });
        }

        // Access Control
        if (req.user.role === 'Vendor') {
            if (assessment.vendorId._id.toString() !== req.user.vendorId) {
                return res.status(403).json({ success: false, message: 'Not authorized' });
            }
        } else if (req.user.role === 'Business Owner') {
            return res.status(403).json({ success: false, message: 'Business Owners cannot send messages' });
        }

        // Create Message
        const message = await AssessmentMessage.create({
            assessmentId,
            questionId,
            sender: {
                userId: req.user.id,
                name: req.user.name,
                role: req.user.role,
                model: req.user.role === 'Vendor' ? 'VendorUser' : 'User'
            },
            content
        });

        // Notifications (Email)
        // Feature Flag: We assume ON for now as requested
        try {
            if (req.user.role === 'Vendor') {
                // Vendor replied -> Notify Assessor (initiatedBy)
                if (assessment.initiatedBy && assessment.initiatedBy.email) {
                    await sendNewMessageNotification(
                        assessment.initiatedBy.email,
                        assessment.initiatedBy.name,
                        assessment.name,
                        req.user.name + ' (Vendor)',
                        content.substring(0, 100) + (content.length > 100 ? '...' : '')
                    );
                }
            } else {
                // Assessor asked -> Notify Vendor
                // Target: Vendor Contact Email
                const vendorEmail = assessment.vendorId.contactEmail;
                const vendorName = assessment.vendorId.name;

                if (vendorEmail) {
                    await sendNewMessageNotification(
                        vendorEmail,
                        vendorName,
                        assessment.name,
                        req.user.name + ' (Assessor)',
                        content.substring(0, 100) + (content.length > 100 ? '...' : '')
                    );
                }
            }
        } catch (emailErr) {
            console.error('Failed to send message notification:', emailErr);
            // Don't fail the request, just log it
        }

        res.status(201).json({
            success: true,
            data: message
        });

    } catch (err) {
        console.error('Send Message Error:', err);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
});

module.exports = router;
