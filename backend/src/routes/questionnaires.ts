/**
 * =============================================================================
 * Questionnaire Management Routes (TypeScript)
 * =============================================================================
 */

import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import multer from 'multer';
import xlsx from 'xlsx';
import Questionnaire from '../models/Questionnaire';
import Assessment from '../models/Assessment';
import AuditLog from '../models/AuditLog';
import { protect } from '../middleware/auth';
import { authorizePermission } from '../middleware/authorizePermission';
import templates from '../utils/standardTemplates';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

router.use(protect);

// GET /api/questionnaires
router.get('/', async (req: Request, res: Response): Promise<void> => {
    try {
        const query: any = { tenantId: req.tenantId };
        if (req.query.type) query.type = req.query.type;
        if (req.query.isActive !== undefined) query.isActive = req.query.isActive === 'true';
        if (req.query.search) query.title = { $regex: req.query.search, $options: 'i' };

        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;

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
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error retrieving questionnaires', error: error.message });
    }
});

// GET /api/questionnaires/:id
router.get('/:id', async (req: Request, res: Response): Promise<void> => {
    try {
        const questionnaire = await Questionnaire.findOne({ _id: req.params.id, tenantId: req.tenantId })
            .populate('createdBy', 'name email');
        if (!questionnaire) {
            res.status(404).json({ success: false, message: 'Questionnaire not found' });
            return;
        }

        const usageCount = await Assessment.countDocuments({ questionnaireId: questionnaire._id });
        res.status(200).json({ success: true, data: { questionnaire, usageCount } });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error retrieving questionnaire', error: error.message });
    }
});

// POST /api/questionnaires
router.post('/', authorizePermission('questionnaires_manage'),
    [body('title').trim().notEmpty().withMessage('Title is required')],
    async (req: Request, res: Response): Promise<void> => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                res.status(400).json({ success: false, errors: errors.array() });
                return;
            }

            const { title, description, type, questions, categories, estimatedTime, usageType } = req.body;
            const processedQuestions = (questions || []).map((q: any, i: number) => ({
                ...q,
                questionId: q.questionId || `Q${i + 1}`,
                order: q.order || i
            }));

            const questionnaire = await Questionnaire.create({
                tenantId: req.tenantId,
                title,
                description,
                type: type || 'Custom',
                questions: processedQuestions,
                categories: categories || [],
                estimatedTime: estimatedTime || 30,
                usageType: usageType || 'Vendor',
                createdBy: req.user!._id,
                lastModifiedBy: req.user!._id
            });

            await AuditLog.log({
                tenantId: req.tenantId!,
                userId: req.user!._id,
                userEmail: req.user!.email,
                action: 'QUESTIONNAIRE_CREATE',
                resourceType: 'Questionnaire',
                resourceId: questionnaire._id,
                description: `Created questionnaire: ${questionnaire.title}`,
                isSuccess: true
            });

            res.status(201).json({ success: true, message: 'Questionnaire created', data: { questionnaire } });
        } catch (error: any) {
            res.status(500).json({ success: false, message: 'Error creating questionnaire', error: error.message });
        }
    }
);

// PUT /api/questionnaires/:id
router.put('/:id', authorizePermission('questionnaires_manage'), async (req: Request, res: Response): Promise<void> => {
    try {
        const questionnaire = await Questionnaire.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!questionnaire) {
            res.status(404).json({ success: false, message: 'Questionnaire not found' });
            return;
        }

        const fields = ['title', 'description', 'type', 'questions', 'categories', 'estimatedTime', 'isActive'];
        fields.forEach(field => {
            if (req.body[field] !== undefined) (questionnaire as any)[field] = req.body[field];
        });
        questionnaire.lastModifiedBy = req.user!._id;
        await questionnaire.save();

        res.status(200).json({ success: true, message: 'Questionnaire updated', data: { questionnaire } });
    } catch (error: any) {
        console.error('Update Questionnaire Error:', error);
        res.status(500).json({ success: false, message: 'Error updating questionnaire', error: error.message });
    }
});

// POST /api/questionnaires/import
router.post('/import', upload.single('file'), async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.file) {
            res.status(400).json({ success: false, message: 'No file uploaded' });
            return;
        }

        const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const data = xlsx.utils.sheet_to_json(sheet) as any[];

        if (!data || data.length === 0) {
            res.status(400).json({ success: false, message: 'Excel file is empty' });
            return;
        }

        const questions = data.map((row, index) => {
            let options: { label: string; value: string }[] = [];
            if (row['Options']) {
                options = row['Options'].split(',').map((opt: string) => ({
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

        const newQuestionnaire = await Questionnaire.create({
            title: req.body.title || `Imported Questionnaire ${new Date().toLocaleDateString()}`,
            description: req.body.description || 'Imported from Excel',
            type: req.body.type || 'Custom',
            estimatedTime: 30,
            questions: questions,
            tenantId: req.tenantId,
            createdBy: req.user!._id,
            isActive: true
        });

        await AuditLog.log({
            tenantId: req.tenantId!,
            userId: req.user!._id,
            action: 'QUESTIONNAIRE_IMPORT',
            resourceType: 'Questionnaire',
            resourceId: newQuestionnaire._id,
            description: `Imported questionnaire "${newQuestionnaire.title}" with ${questions.length} questions`,
            isSuccess: true
        });

        res.status(201).json({ success: true, message: 'Questionnaire imported successfully', data: { questionnaire: newQuestionnaire } });
    } catch (error: any) {
        console.error('Import Error:', error);
        res.status(500).json({ success: false, message: 'Failed to import questionnaire', error: error.message });
    }
});

// POST /api/questionnaires/from-template
router.post('/from-template', async (req: Request, res: Response): Promise<void> => {
    try {
        const { templateId } = req.body;
        const template = templates[templateId as keyof typeof templates];

        if (!template) {
            res.status(404).json({ success: false, message: 'Template not found' });
            return;
        }

        const newQuestionnaire = await Questionnaire.create({
            title: `${template.title} (Copy)`,
            description: template.description,
            type: template.type,
            estimatedTime: template.estimatedTime,
            questions: template.questions,
            categories: template.categories,
            tenantId: req.tenantId,
            createdBy: req.user!._id,
            isActive: true,
            usageType: (template as any).usageType || 'Vendor'
        });

        await AuditLog.log({
            tenantId: req.tenantId!,
            userId: req.user!._id,
            action: 'QUESTIONNAIRE_CREATE',
            resourceType: 'Questionnaire',
            resourceId: newQuestionnaire._id,
            description: `Created questionnaire from template "${template.title}"`,
            isSuccess: true
        });

        res.status(201).json({ success: true, message: 'Questionnaire created from template', data: { questionnaire: newQuestionnaire } });
    } catch (error: any) {
        console.error('Template Create Error:', error);
        res.status(500).json({ success: false, message: 'Failed to create from template', error: error.message });
    }
});

// PUT /api/questionnaires/:id/status
router.put('/:id/status', authorizePermission('questionnaires_manage'), async (req: Request, res: Response): Promise<void> => {
    try {
        const questionnaire = await Questionnaire.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!questionnaire) {
            res.status(404).json({ success: false, message: 'Questionnaire not found' });
            return;
        }

        questionnaire.isActive = req.body.isActive;
        await questionnaire.save();

        await AuditLog.log({
            tenantId: req.tenantId!,
            userId: req.user!._id,
            action: 'QUESTIONNAIRE_UPDATE',
            resourceType: 'Questionnaire',
            resourceId: questionnaire._id,
            description: `Updated questionnaire status to ${questionnaire.isActive ? 'Active' : 'Inactive'}`,
            isSuccess: true
        });

        res.status(200).json({ success: true, message: 'Status updated', data: { questionnaire } });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error updating status', error: error.message });
    }
});

// DELETE /api/questionnaires/:id
router.delete('/:id', authorizePermission('questionnaires_manage'), async (req: Request, res: Response): Promise<void> => {
    try {
        const questionnaire = await Questionnaire.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!questionnaire) {
            res.status(404).json({ success: false, message: 'Questionnaire not found' });
            return;
        }

        if (!questionnaire.isActive) {
            await Questionnaire.deleteOne({ _id: req.params.id });
            await AuditLog.log({
                tenantId: req.tenantId!,
                userId: req.user!._id,
                action: 'QUESTIONNAIRE_DELETE',
                resourceType: 'Questionnaire',
                resourceId: req.params.id as any,
                description: `Permanently deleted questionnaire: ${questionnaire.title}`,
                isSuccess: true
            });
            res.status(200).json({ success: true, message: 'Questionnaire permanently deleted' });
            return;
        }

        questionnaire.isActive = false;
        await questionnaire.save();

        await AuditLog.log({
            tenantId: req.tenantId!,
            userId: req.user!._id,
            action: 'QUESTIONNAIRE_UPDATE',
            resourceType: 'Questionnaire',
            resourceId: questionnaire._id,
            description: `Soft deleted questionnaire (set to inactive): ${questionnaire.title}`,
            isSuccess: true
        });

        res.status(200).json({ success: true, message: 'Questionnaire deactivated' });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error deleting questionnaire', error: error.message });
    }
});

// PUT /api/questionnaires/:id/trigger-rules
router.put('/:id/trigger-rules', authorizePermission('questionnaires_manage'), async (req: Request, res: Response): Promise<void> => {
    try {
        const questionnaire = await Questionnaire.findOne({ _id: req.params.id, tenantId: req.tenantId });
        if (!questionnaire) {
            res.status(404).json({ success: false, message: 'Questionnaire not found' });
            return;
        }

        // Only allow trigger rules for Inherent questionnaires
        if (questionnaire.usageType !== 'Inherent') {
            res.status(400).json({
                success: false,
                message: 'Trigger rules can only be set for Inherent questionnaires'
            });
            return;
        }

        questionnaire.triggerRules = req.body.triggerRules || [];
        questionnaire.lastModifiedBy = req.user!._id;
        await questionnaire.save();

        await AuditLog.log({
            tenantId: req.tenantId!,
            userId: req.user!._id,
            userEmail: req.user!.email,
            action: 'QUESTIONNAIRE_UPDATE',
            resourceType: 'Questionnaire',
            resourceId: questionnaire._id,
            description: `Updated trigger rules for questionnaire: ${questionnaire.title}`,
            isSuccess: true
        });

        res.status(200).json({
            success: true,
            message: 'Trigger rules updated successfully',
            data: { questionnaire }
        });
    } catch (error: any) {
        console.error('Update Trigger Rules Error:', error);
        res.status(500).json({ success: false, message: 'Error updating trigger rules', error: error.message });
    }
});

export default router;
