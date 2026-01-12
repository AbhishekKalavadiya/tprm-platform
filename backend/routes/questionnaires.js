/**
 * =============================================================================
 * Questionnaire Management Routes
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { Questionnaire, Assessment, AuditLog } = require('../models');
const { protect } = require('../middleware/auth');
const { authorizePermission } = require('../middleware/authorizePermission');

router.use(protect);

// GET /api/questionnaires - Get all questionnaires
router.get('/', async (req, res) => {
    try {
        const query = { tenantId: req.tenantId };
        if (req.query.type) query.type = req.query.type;
        if (req.query.isActive !== undefined) query.isActive = req.query.isActive === 'true';
        if (req.query.search) query.title = { $regex: req.query.search, $options: 'i' };

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;

        const questionnaires = await Questionnaire.find(query)
            .populate('createdBy', 'name email')
            .select('-questions')
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit);

        const total = await Questionnaire.countDocuments(query);

        res.status(200).json({
            success: true,
            data: { questionnaires, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error retrieving questionnaires', error: error.message });
    }
});

// GET /api/questionnaires/:id
router.get('/:id', async (req, res) => {
    try {
        const questionnaire = await Questionnaire.findOne({ _id: req.params.id, tenantId: req.tenantId })
            .populate('createdBy', 'name email');
        if (!questionnaire) return res.status(404).json({ success: false, message: 'Questionnaire not found' });

        const usageCount = await Assessment.countDocuments({ questionnaireId: questionnaire._id });
        res.status(200).json({ success: true, data: { questionnaire, usageCount } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error retrieving questionnaire', error: error.message });
    }
});

// POST /api/questionnaires - Create new questionnaire
router.post('/', authorizePermission('questionnaires_manage'),
    [body('title').trim().notEmpty().withMessage('Title is required')],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

            const { title, description, type, questions, categories, estimatedTime } = req.body;
            const processedQuestions = (questions || []).map((q, i) => ({ ...q, questionId: q.questionId || `Q${i + 1}`, order: q.order || i }));

            const questionnaire = await Questionnaire.create({
                tenantId: req.tenantId, title, description, type: type || 'Custom',
                questions: processedQuestions, categories: categories || [],
                estimatedTime: estimatedTime || 30, createdBy: req.user._id, lastModifiedBy: req.user._id
            });

            await AuditLog.log({
                tenantId: req.tenantId, userId: req.user._id, userEmail: req.user.email,
                action: 'QUESTIONNAIRE_CREATE', resourceType: 'Questionnaire', resourceId: questionnaire._id,
                description: `Created questionnaire: ${questionnaire.title}`, isSuccess: true
            });

            res.status(201).json({ success: true, message: 'Questionnaire created', data: { questionnaire } });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Error creating questionnaire', error: error.message });
        }
    }
);

// PUT /api/questionnaires/:id
router.put('/:id', authorizePermission('questionnaires_manage'), async (req, res) => {
    try {
        const questionnaire = await Questionnaire.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!questionnaire) return res.status(404).json({ success: false, message: 'Questionnaire not found' });

        ['title', 'description', 'type', 'questions', 'categories', 'estimatedTime', 'isActive'].forEach(field => {
            if (req.body[field] !== undefined) questionnaire[field] = req.body[field];
        });
        questionnaire.lastModifiedBy = req.user._id;
        await questionnaire.save();

        res.status(200).json({ success: true, message: 'Questionnaire updated', data: { questionnaire } });
    } catch (error) {
        console.error('Update Questionnaire Error:', error); // Added debug log
        res.status(500).json({ success: false, message: 'Error updating questionnaire', error: error.message });
    }
});

// =============================================================================
// Excel Import Logic
// =============================================================================
const multer = require('multer');
const xlsx = require('xlsx');
const upload = multer({ storage: multer.memoryStorage() }); // Store in memory for parsing

// POST /api/questionnaires/import - Import Questionnaire from Excel
router.post('/import', upload.single('file'), async (req, res) => {
    console.log('--------------------------------------------------');
    console.log('IMPORT REQUEST RECEIVED');
    console.log('Headers:', req.headers);
    console.log('Body:', req.body);
    console.log('File:', req.file);
    try {
        if (!req.file) {
            console.error('ERROR: No file uploaded');
            return res.status(400).json({ success: false, message: 'No file uploaded' });
        }

        // Parse Excel
        const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const data = xlsx.utils.sheet_to_json(sheet);

        console.log('Excel Data Rows:', data ? data.length : 0);

        if (!data || data.length === 0) {
            console.error('ERROR: Excel file is empty');
            return res.status(400).json({ success: false, message: 'Excel file is empty' });
        }


        // Transform Data into Questionnaire Format
        const questions = data.map((row, index) => {
            // Options parsing (comma separated for Select types)
            let options = [];
            if (row['Options']) {
                options = row['Options'].split(',').map(opt => ({
                    label: opt.trim(),
                    value: opt.trim().toLowerCase().replace(/\s/g, '_')
                }));
            }

            return {
                questionId: `Q${Date.now()}_${index}`,
                text: row['Question Text'] || 'Untitled Question',
                type: row['Type'] || 'Yes/No',
                isRequired: row['Required'] === 'Yes' || row['Required'] === true,
                category: row['Category'] || 'General',
                weight: row['Weight'] || 1,
                options: options,
                helpText: row['Help Text'] || ''
            };
        });

        // Create Questionnaire
        const newQuestionnaire = await Questionnaire.create({
            title: req.body.title || `Imported Questionnaire ${new Date().toLocaleDateString()}`,
            description: req.body.description || 'Imported from Excel',
            type: req.body.type || 'Custom',
            estimatedTime: 30, // Default
            questions: questions,
            tenantId: req.tenantId,
            createdBy: req.user.id,
            isActive: true
        });

        // Audit Log
        await AuditLog.create({
            action: 'QUESTIONNAIRE_IMPORT',
            userId: req.user.id,
            resourceType: 'Questionnaire',
            resourceId: newQuestionnaire._id,
            description: `Imported questionnaire "${newQuestionnaire.title}" with ${questions.length} questions`,
            tenantId: req.tenantId
        });

        res.status(201).json({
            success: true,
            message: 'Questionnaire imported successfully',
            data: { questionnaire: newQuestionnaire }
        });

    } catch (error) {
        console.error('Import Error:', error);
        res.status(500).json({ success: false, message: 'Failed to import questionnaire', error: error.message });
    }
});

// =============================================================================
// Template Library Logic
// =============================================================================
const templates = require('../utils/standardTemplates');

// POST /api/questionnaires/from-template - Create from Standard Template
router.post('/from-template', async (req, res) => {
    try {
        const { templateId } = req.body;
        const template = templates[templateId];

        if (!template) {
            return res.status(404).json({ success: false, message: 'Template not found' });
        }

        // Clone the template
        const newQuestionnaire = await Questionnaire.create({
            title: `${template.title} (Copy)`,
            description: template.description,
            type: template.type,
            estimatedTime: template.estimatedTime,
            questions: template.questions,
            categories: template.categories,
            tenantId: req.tenantId,
            createdBy: req.user.id,
            questions: template.questions,
            categories: template.categories,
            tenantId: req.tenantId,
            createdBy: req.user.id,
            isActive: true,
            usageType: template.usageType || 'Vendor' // Default to Vendor if not specified
        });

        // Audit Log
        await AuditLog.create({
            action: 'QUESTIONNAIRE_CREATE',
            userId: req.user.id,
            resourceType: 'Questionnaire',
            resourceId: newQuestionnaire._id,
            description: `Created questionnaire from template "${template.title}"`,
            tenantId: req.tenantId
        });

        res.status(201).json({
            success: true,
            message: 'Questionnaire created from template',
            data: { questionnaire: newQuestionnaire }
        });

    } catch (error) {
        console.error('Template Create Error:', error);
        res.status(500).json({ success: false, message: 'Failed to create from template', error: error.message });
    }
});

// PUT /api/questionnaires/:id/status - Toggle Active Status
router.put('/:id/status', authorizePermission('questionnaires_manage'), async (req, res) => {
    try {
        const questionnaire = await Questionnaire.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!questionnaire) return res.status(404).json({ success: false, message: 'Questionnaire not found' });

        questionnaire.isActive = req.body.isActive;
        await questionnaire.save();

        // Audit Log
        await AuditLog.create({
            action: 'QUESTIONNAIRE_UPDATE',
            userId: req.user.id,
            resourceType: 'Questionnaire',
            resourceId: questionnaire._id,
            description: `Updated questionnaire status to ${questionnaire.isActive ? 'Active' : 'Inactive'}`,
            tenantId: req.tenantId
        });

        res.status(200).json({ success: true, message: 'Status updated', data: { questionnaire } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error updating status', error: error.message });
    }
});

// DELETE /api/questionnaires/:id
router.delete('/:id', authorizePermission('questionnaires_manage'), async (req, res) => {
    try {
        const questionnaire = await Questionnaire.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!questionnaire) return res.status(404).json({ success: false, message: 'Questionnaire not found' });

        if (!questionnaire.isActive) {
            // Already inactive -> Permanent Delete
            await Questionnaire.deleteOne({ _id: req.params.id });
            await AuditLog.create({
                action: 'QUESTIONNAIRE_DELETE',
                userId: req.user.id,
                resourceType: 'Questionnaire',
                resourceId: req.params.id, // ID is gone, but we log strictly what was deleted
                description: `Permanently deleted questionnaire: ${questionnaire.title}`,
                tenantId: req.tenantId
            });
            return res.status(200).json({ success: true, message: 'Questionnaire permanently deleted' });
        }

        // Active -> Soft Delete
        questionnaire.isActive = false;
        await questionnaire.save();

        await AuditLog.create({
            action: 'QUESTIONNAIRE_UPDATE',
            userId: req.user.id,
            resourceType: 'Questionnaire',
            resourceId: questionnaire._id,
            description: `Soft deleted questionnaire (set to inactive): ${questionnaire.title}`,
            tenantId: req.tenantId
        });

        res.status(200).json({ success: true, message: 'Questionnaire deactivated' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error deleting questionnaire', error: error.message });
    }
});

module.exports = router;
