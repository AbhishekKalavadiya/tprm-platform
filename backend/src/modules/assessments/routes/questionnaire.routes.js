/**
 * =============================================================================
 * Questionnaire Management Routes (Assessments Module)
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const AuthGuardModule = require('../../../security/middleware/AuthGuard');
const AuthGuard = AuthGuardModule.AuthGuard;
const RequirePermission = AuthGuardModule.RequirePermission;

const QuestionnaireFactory = require('../models/Questionnaire');
const AuditLogFactory = require('../../shared/models/AuditLog');
const AssessmentFactory = require('../models/Assessment');

// Middleware
router.use(TenantResolver);
router.use(AuthGuard);

/**
 * Auto-default helpers:
 * - autoSetDefaultIfFirst: marks a questionnaire as default if no other default exists for its usageType
 * - promoteNextDefault: when a default is removed/deactivated, promotes the next oldest active one
 */
async function autoSetDefaultIfFirst(Questionnaire, questionnaire) {
    const existingDefault = await Questionnaire.findOne({
        usageType: questionnaire.usageType,
        isDefault: true,
        isActive: true,
        _id: { $ne: questionnaire._id }
    });
    if (!existingDefault) {
        questionnaire.isDefault = true;
        await questionnaire.save();
    }
}

async function promoteNextDefault(Questionnaire, usageType) {
    const hasDefault = await Questionnaire.findOne({ usageType, isDefault: true, isActive: true });
    if (!hasDefault) {
        const next = await Questionnaire.findOne({ usageType, isActive: true }).sort({ createdAt: 1 });
        if (next) {
            next.isDefault = true;
            await next.save();
        }
    }
}

/**
 * GET /api/questionnaires
 */
router.get('/', RequirePermission('questionnaires_view'), async (req, res) => {
    try {
        const Questionnaire = QuestionnaireFactory(req.db);

        const query = { isActive: true };
        if (req.query.type) query.type = req.query.type;
        if (req.query.search) query.title = { $regex: req.query.search, $options: 'i' };

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const questionnaires = await Questionnaire.find(query)
            .populate('createdBy', 'name email')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const total = await Questionnaire.countDocuments(query);

        res.status(200).json({
            success: true,
            count: questionnaires.length,
            data: {
                questionnaires,
                pagination: {
                    page,
                    limit,
                    total,
                    pages: Math.ceil(total / limit)
                }
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error retrieving questionnaires', error: error.message });
    }
});

/**
 * GET /api/questionnaires/:id
 */
router.get('/:id', RequirePermission('questionnaires_view'), async (req, res) => {
    try {
        const Questionnaire = QuestionnaireFactory(req.db);
        const Assessment = AssessmentFactory(req.db);

        const questionnaire = await Questionnaire.findById(req.params.id)
            .populate('createdBy', 'name email');

        if (!questionnaire) return res.status(404).json({ success: false, message: 'Questionnaire not found' });

        const usageCount = await Assessment.countDocuments({ questionnaireId: questionnaire._id });

        res.status(200).json({
            success: true,
            data: { questionnaire, usageCount }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error retrieving questionnaire', error: error.message });
    }
});

/**
 * POST /api/questionnaires
 */
router.post('/', RequirePermission('questionnaires_manage'), async (req, res) => {
    try {
        const Questionnaire = QuestionnaireFactory(req.db);
        const AuditLog = AuditLogFactory(req.db);

        const { title, description, type, usageType, questions, categories, estimatedTime } = req.body;

        const questionnaire = await Questionnaire.create({
            title,
            description,
            type: type || 'Custom',
            usageType: usageType || 'Vendor',
            questions: questions || [],
            categories: categories || [],
            estimatedTime: estimatedTime || 15,
            createdBy: req.user._id,
            isActive: true
        });

        // Auto-set as default if first of its usageType
        await autoSetDefaultIfFirst(Questionnaire, questionnaire);

        await AuditLog.create({
            userId: req.user._id,
            action: 'QUESTIONNAIRE_CREATE',
            resourceType: 'Questionnaire',
            resourceId: questionnaire._id,
            description: `Created questionnaire: ${questionnaire.title}`
        });

        res.status(201).json({ success: true, message: 'Questionnaire created', data: { questionnaire } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error creating questionnaire', error: error.message });
    }
});

/**
 * POST /api/questionnaires/import
 */
const multer = require('multer');
const xlsx = require('xlsx');
const upload = multer({ storage: multer.memoryStorage() });

router.post('/import', RequirePermission('questionnaires_manage'), upload.single('file'), async (req, res) => {
    try {
        const Questionnaire = QuestionnaireFactory(req.db);
        const AuditLog = AuditLogFactory(req.db);

        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No file uploaded' });
        }

        // Parse Excel file
        const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const data = xlsx.utils.sheet_to_json(sheet);

        if (!data || data.length === 0) {
            return res.status(400).json({ success: false, message: 'Excel file is empty or has no data rows' });
        }

        // Determine questionnaire usageType
        const usageType = req.body.usageType || 'Vendor';

        // Transform Excel rows into Question format
        const questions = data.map((row, index) => {
            // Parse options (comma-separated for Select types)
            let options = [];
            if (row['Options']) {
                options = row['Options'].split(',').map((opt, optIndex) => ({
                    label: opt.trim(),
                    value: opt.trim().toLowerCase().replace(/\s+/g, '_'),
                    score: 0 // Default score, can be adjusted later
                }));
            }

            // For Yes/No type, auto-generate options
            const questionType = row['Type'] || 'Yes/No';
            if (questionType === 'Yes/No' && options.length === 0) {
                options = [
                    { label: 'Yes', value: 'yes', score: 0 },
                    { label: 'No', value: 'no', score: 0 }
                ];
            }

            const weight = parseFloat(row['Weight']) || 1;

            // STRICT VALIDATION FOR INHERENT RISK
            if (usageType === 'Inherent') {
                if (questionType !== 'Yes/No/NA') {
                    throw new Error(`Row ${index + 2}: Inherent Risk assessments strictly only support 'Yes/No/NA' question types. Found '${questionType}'.`);
                }
                if (weight < 1 || weight > 10) {
                    throw new Error(`Row ${index + 2}: Inherent Risk weights must be between 1 and 10. Found '${weight}'.`);
                }
            }

            return {
                questionId: `Q${Date.now()}_${index}`,
                text: row['Question Text'] || row['Text'] || 'Untitled Question',
                type: questionType,
                isRequired: row['Required'] === 'Yes' || row['Required'] === 'true' || row['Required'] === true,
                isScored: row['Is Scored'] !== 'No' && row['Is Scored'] !== 'false', // Default true
                category: row['Category'] || 'General',
                weight: weight,
                options: options,
                helpText: row['Help Text'] || '',
                order: index
            };
        });

        // Determine questionnaire title
        const title = req.body.title || `Imported Questionnaire - ${new Date().toLocaleDateString()}`;

        // Create new Questionnaire
        const newQuestionnaire = await Questionnaire.create({
            title,
            description: req.body.description || 'Imported from Excel file',
            type: req.body.type || 'Custom',
            usageType: usageType,
            questions,
            estimatedTime: Math.ceil(questions.length * 2), // ~2 min per question
            createdBy: req.user._id,
            lastModifiedBy: req.user._id,
            isActive: true
        });

        // Auto-set as default if first of its usageType
        await autoSetDefaultIfFirst(Questionnaire, newQuestionnaire);

        // Create Audit Log
        await AuditLog.create({
            userId: req.user._id,
            action: 'QUESTIONNAIRE_IMPORT',
            resourceType: 'Questionnaire',
            resourceId: newQuestionnaire._id,
            description: `Imported questionnaire "${newQuestionnaire.title}" with ${questions.length} questions`
        });

        res.status(201).json({
            success: true,
            message: `Questionnaire imported successfully with ${questions.length} questions`,
            data: { questionnaire: newQuestionnaire }
        });
    } catch (error) {
        console.error('Import Error:', error);
        res.status(500).json({ success: false, message: 'Failed to import questionnaire', error: error.message });
    }
});

/**
 * POST /api/questionnaires/from-template
 */
router.post('/from-template', RequirePermission('questionnaires_manage'), async (req, res) => {
    try {
        const Questionnaire = QuestionnaireFactory(req.db);
        const AuditLog = AuditLogFactory(req.db);
        const { templateId } = req.body;

        // Load standard templates
        const standardTemplates = require('../../shared/utils/standardTemplates');

        const template = standardTemplates[templateId];
        if (!template) {
            return res.status(404).json({
                success: false,
                message: `Template '${templateId}' not found. Available templates: ${Object.keys(standardTemplates).join(', ')}`
            });
        }

        // Create questionnaire from template
        const usageType = req.body.usageType || template.usageType || 'Vendor';

        const questionnaire = await Questionnaire.create({
            title: req.body.title || template.title,
            description: req.body.description || template.description,
            type: req.body.type || template.type || 'Custom',
            usageType: usageType,
            questions: template.questions.map((q, index) => {
                const weight = q.weight || 1;
                const type = q.type || 'Yes/No';

                // Validation for safety
                if (usageType === 'Inherent') {
                    if (type !== 'Yes/No/NA') {
                        throw new Error(`Template Error: Inherent Risk assessments strictly only support 'Yes/No/NA' question types. Found '${type}'.`);
                    }
                }

                return {
                    questionId: q.questionId || `Q_${Date.now()}_${index}`,
                    text: q.text,
                    type: type,
                    options: q.options || [],
                    isRequired: q.isRequired !== false,
                    isScored: q.isScored !== false,
                    category: q.category || 'General',
                    weight: usageType === 'Inherent' ? Math.min(10, Math.max(1, weight)) : weight,
                    helpText: q.helpText || '',
                    order: index
                };
            }),
            categories: template.categories || [],
            estimatedTime: req.body.estimatedTime || template.estimatedTime || 30,
            createdBy: req.user._id,
            lastModifiedBy: req.user._id,
            isActive: true,
            isTemplate: false
        });

        // Auto-set as default if first of its usageType
        await autoSetDefaultIfFirst(Questionnaire, questionnaire);

        // Audit Log
        await AuditLog.create({
            userId: req.user._id,
            action: 'QUESTIONNAIRE_CREATE',
            resourceType: 'Questionnaire',
            resourceId: questionnaire._id,
            description: `Created questionnaire from template: ${template.title}`
        });

        res.status(201).json({
            success: true,
            message: `Questionnaire created from ${template.title} template`,
            data: { questionnaire }
        });
    } catch (error) {
        console.error('From-Template Error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/questionnaires/:id/status
 */
router.put('/:id/status', RequirePermission('questionnaires_manage'), async (req, res) => {
    try {
        const Questionnaire = QuestionnaireFactory(req.db);
        const questionnaire = await Questionnaire.findById(req.params.id);
        if (!questionnaire) return res.status(404).json({ success: false, message: 'Questionnaire not found' });

        const wasDefault = questionnaire.isDefault;
        const usageType = questionnaire.usageType;
        questionnaire.isActive = req.body.isActive;

        // If deactivating a default, clear its default flag and promote next
        if (!req.body.isActive && wasDefault) {
            questionnaire.isDefault = false;
        }
        await questionnaire.save();

        if (!req.body.isActive && wasDefault) {
            await promoteNextDefault(Questionnaire, usageType);
        }

        // If re-activating and no default exists, auto-set this one
        if (req.body.isActive) {
            await autoSetDefaultIfFirst(Questionnaire, questionnaire);
        }

        res.status(200).json({ success: true, data: { questionnaire } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/questionnaires/:id/set-default
 */
router.put('/:id/set-default', RequirePermission('questionnaires_manage'), async (req, res) => {
    try {
        const Questionnaire = QuestionnaireFactory(req.db);
        const questionnaire = await Questionnaire.findById(req.params.id);
        if (!questionnaire) return res.status(404).json({ success: false, message: 'Questionnaire not found' });

        // Unset other defaults for same usageType
        await Questionnaire.updateMany(
            { usageType: questionnaire.usageType, _id: { $ne: questionnaire._id } },
            { isDefault: false }
        );

        questionnaire.isDefault = true;
        await questionnaire.save();

        res.status(200).json({ success: true, data: { questionnaire } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/questionnaires/:id/trigger-rules - Save trigger rules
 */
router.put('/:id/trigger-rules', RequirePermission('questionnaires_manage'), async (req, res) => {
    try {
        const Questionnaire = QuestionnaireFactory(req.db);
        const AuditLog = AuditLogFactory(req.db);

        const questionnaire = await Questionnaire.findById(req.params.id);
        if (!questionnaire) return res.status(404).json({ success: false, message: 'Questionnaire not found' });

        questionnaire.triggerRules = req.body.triggerRules || [];
        questionnaire.lastModifiedBy = req.user._id;
        await questionnaire.save();

        await AuditLog.create({
            userId: req.user._id,
            action: 'QUESTIONNAIRE_UPDATE',
            resourceType: 'Questionnaire',
            resourceId: questionnaire._id,
            description: `Updated trigger rules for questionnaire: ${questionnaire.title}`
        });

        res.status(200).json({ success: true, message: 'Trigger rules saved', data: { questionnaire } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/questionnaires/:id - Update Questionnaire
 */
router.put('/:id', RequirePermission('questionnaires_manage'), async (req, res) => {
    try {
        const Questionnaire = QuestionnaireFactory(req.db);
        const AuditLog = AuditLogFactory(req.db);

        const questionnaire = await Questionnaire.findById(req.params.id);
        if (!questionnaire) {
            return res.status(404).json({ success: false, message: 'Questionnaire not found' });
        }

        // Update allowed fields
        const updateableFields = ['title', 'description', 'type', 'usageType', 'questions', 'categories', 'estimatedTime', 'isActive', 'scoringConfig'];
        updateableFields.forEach(field => {
            if (req.body[field] !== undefined) {
                questionnaire[field] = req.body[field];
            }
        });

        questionnaire.lastModifiedBy = req.user._id;
        await questionnaire.save();

        // Audit Log
        await AuditLog.create({
            userId: req.user._id,
            action: 'QUESTIONNAIRE_UPDATE',
            resourceType: 'Questionnaire',
            resourceId: questionnaire._id,
            description: `Updated questionnaire: ${questionnaire.title}`
        });

        res.status(200).json({ success: true, message: 'Questionnaire updated', data: { questionnaire } });
    } catch (error) {
        console.error('Update Questionnaire Error:', error);
        res.status(500).json({ success: false, message: 'Error updating questionnaire', error: error.message });
    }
});

/**
 * DELETE /api/questionnaires/:id
 */
router.delete('/:id', RequirePermission('questionnaires_manage'), async (req, res) => {
    try {
        const Questionnaire = QuestionnaireFactory(req.db);
        const questionnaire = await Questionnaire.findById(req.params.id);
        if (!questionnaire) return res.status(404).json({ success: false, message: 'Questionnaire not found' });

        // Soft delete
        const wasDefault = questionnaire.isDefault;
        const usageType = questionnaire.usageType;
        questionnaire.isActive = false;
        questionnaire.isDefault = false;
        await questionnaire.save();

        // If it was the default, promote the next oldest active one
        if (wasDefault) {
            await promoteNextDefault(Questionnaire, usageType);
        }

        res.status(200).json({ success: true, message: 'Questionnaire deactivated' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
