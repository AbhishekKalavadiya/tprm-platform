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
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } }); // 5MB limit

const VALID_QUESTION_TYPES = ['Yes/No', 'Yes/No/NA', 'Single-Select', 'Multiple-Select', 'Free Text', 'Text', 'Numeric', 'Date', 'File Upload'];
const REQUIRED_HEADERS = ['Question Text', 'Type'];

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

        // Validate that required column headers exist
        const fileHeaders = Object.keys(data[0]);
        const missingHeaders = REQUIRED_HEADERS.filter(h => !fileHeaders.includes(h));
        if (missingHeaders.length > 0) {
            return res.status(400).json({
                success: false,
                message: `Missing required columns: ${missingHeaders.join(', ')}. Expected headers: Question Text, Type, Required, Is Scored, Category, Weight, Options, Help Text`
            });
        }

        // Determine questionnaire usageType
        const usageType = req.body.usageType || 'Vendor';

        // Filter out empty rows (no question text) and collect validation errors
        const validationErrors = [];
        const questions = [];

        data.forEach((row, index) => {
            const rowNum = index + 2; // Excel row (1-based + header)
            const questionText = (row['Question Text'] || row['Text'] || '').toString().trim();

            // Skip empty rows
            if (!questionText) return;

            // Validate question type
            const questionType = (row['Type'] || 'Yes/No').toString().trim();
            if (!VALID_QUESTION_TYPES.includes(questionType)) {
                validationErrors.push(`Row ${rowNum}: Invalid type "${questionType}". Valid types: ${VALID_QUESTION_TYPES.join(', ')}`);
                return;
            }

            const weight = parseFloat(row['Weight']) || 1;

            // STRICT VALIDATION FOR INHERENT RISK
            if (usageType === 'Inherent') {
                if (questionType !== 'Yes/No/NA') {
                    validationErrors.push(`Row ${rowNum}: Inherent Risk assessments only support "Yes/No/NA" type. Found "${questionType}".`);
                    return;
                }
                if (weight < 1 || weight > 10) {
                    validationErrors.push(`Row ${rowNum}: Inherent Risk weight must be 1-10. Found "${weight}".`);
                    return;
                }
            }

            // Validate select types have options
            if ((questionType === 'Single-Select' || questionType === 'Multiple-Select') && !row['Options']) {
                validationErrors.push(`Row ${rowNum}: "${questionType}" requires Options (comma-separated values).`);
                return;
            }

            // Parse options (comma-separated for Select types)
            let options = [];
            if (row['Options']) {
                options = row['Options'].toString().split(',').map((opt) => ({
                    label: opt.trim(),
                    value: opt.trim().toLowerCase().replace(/\s+/g, '_'),
                    score: 0
                })).filter(opt => opt.label); // Remove empty options
            }

            // Auto-generate options for Yes/No and Yes/No/NA types
            if (questionType === 'Yes/No' && options.length === 0) {
                options = [
                    { label: 'Yes', value: 'yes', score: 0 },
                    { label: 'No', value: 'no', score: 0 }
                ];
            }
            if (questionType === 'Yes/No/NA' && options.length === 0) {
                options = [
                    { label: 'Yes', value: 'yes', score: 0 },
                    { label: 'No', value: 'no', score: 0 },
                    { label: 'N/A', value: 'na', score: 0 }
                ];
            }

            questions.push({
                questionId: `Q${Date.now()}_${index}`,
                text: questionText,
                type: questionType,
                isRequired: row['Required'] === 'Yes' || row['Required'] === 'true' || row['Required'] === true,
                isScored: row['Is Scored'] !== 'No' && row['Is Scored'] !== 'false',
                category: (row['Category'] || 'General').toString().trim(),
                weight: weight,
                options: options,
                helpText: (row['Help Text'] || '').toString().trim(),
                order: questions.length
            });
        });

        // Return all validation errors at once
        if (validationErrors.length > 0) {
            return res.status(400).json({
                success: false,
                message: `Import validation failed with ${validationErrors.length} error(s)`,
                errors: validationErrors
            });
        }

        if (questions.length === 0) {
            return res.status(400).json({ success: false, message: 'No valid questions found in the file. Ensure "Question Text" column has values.' });
        }

        // Determine questionnaire title
        const title = req.body.title || `Imported Questionnaire - ${new Date().toLocaleDateString()}`;
        const estimatedTime = parseInt(req.body.estimatedTime) || Math.ceil(questions.length * 2);

        // Create new Questionnaire
        const newQuestionnaire = await Questionnaire.create({
            title,
            description: req.body.description || 'Imported from Excel file',
            type: req.body.type || 'Custom',
            usageType: usageType,
            questions,
            estimatedTime,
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
        const statusCode = error.name === 'ValidationError' ? 400 : 500;
        res.status(statusCode).json({ success: false, message: error.message || 'Failed to import questionnaire' });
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
