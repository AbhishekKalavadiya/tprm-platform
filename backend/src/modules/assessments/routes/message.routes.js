/**
 * =============================================================================
 * Message Routes (Assessment Module)
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const TenantResolver = require('../../../security/middleware/TenantResolver');
const AuthGuardModule = require('../../../security/middleware/AuthGuard');
const AuthGuard = AuthGuardModule.AuthGuard;

// Services
const { sendNewMessageNotification } = require('../../shared/utils/emailService');

router.use(TenantResolver);
router.use(AuthGuard);

// Summary
router.get('/:assessmentId/summary', async (req, res) => {
    try {
        const AssessmentMessageFactory = require('../models/AssessmentMessage');
        const AssessmentMessage = AssessmentMessageFactory(req.db);
        const { assessmentId } = req.params;

        const summary = await AssessmentMessage.aggregate([
            { $match: { assessmentId: new mongoose.Types.ObjectId(assessmentId) } },
            { $group: { _id: "$questionId", count: { $sum: 1 }, lastMessageAt: { $max: "$createdAt" } } }
        ]);

        const summaryMap = {};
        summary.forEach(item => { summaryMap[item._id] = item; });
        res.json({ success: true, data: summaryMap });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Get Messages
router.get('/:assessmentId/questions/:questionId', async (req, res) => {
    try {
        // Load Factories
        const AssessmentFactoryRef = require('../models/Assessment');
        const AssessmentMessageFactoryRef = require('../models/AssessmentMessage');

        const Assessment = AssessmentFactoryRef(req.db);
        const AssessmentMessage = AssessmentMessageFactoryRef(req.db);
        const { assessmentId, questionId } = req.params;

        const assessment = await Assessment.findById(assessmentId);
        if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found' });

        // Access Control
        if (req.user.role === 'Vendor' && assessment.vendorId.toString() !== req.user.vendorId) {
            return res.status(403).json({ success: false, message: 'Not authorized' });
        }

        const messages = await AssessmentMessage.find({ assessmentId, questionId }).sort({ createdAt: 1 });
        res.json({ success: true, count: messages.length, data: messages });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Send Message
router.post('/:assessmentId/questions/:questionId', async (req, res) => {
    try {
        const AssessmentFactoryRef = require('../models/Assessment');
        const AssessmentMessageFactoryRef = require('../models/AssessmentMessage');
        const Assessment = AssessmentFactoryRef(req.db);
        const AssessmentMessage = AssessmentMessageFactoryRef(req.db);
        const { assessmentId, questionId } = req.params;
        const { content } = req.body;

        if (!content) return res.status(400).json({ success: false, message: 'Content required' });

        const assessment = await Assessment.findById(assessmentId).populate('vendorId initiatedBy');
        if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found' });

        if (req.user.role === 'Vendor' && assessment.vendorId._id.toString() !== req.user.vendorId) {
            return res.status(403).json({ success: false, message: 'Not authorized' });
        }

        const message = await AssessmentMessage.create({
            assessmentId, questionId,
            sender: { userId: req.user.id, name: req.user.name, role: req.user.role },
            content
        });

        // Notifications logic ignored for brevity in this step, assume robust service handles it or added later
        // Ideally: await notificationService.notifyMessage(...)

        res.status(201).json({ success: true, data: message });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
