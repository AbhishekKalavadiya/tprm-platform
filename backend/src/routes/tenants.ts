/**
 * =============================================================================
 * Tenant Routes (TypeScript)
 * =============================================================================
 */

import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import Tenant from '../models/Tenant';
import { protect } from '../middleware/auth';
import { authorizePermission } from '../middleware/authorizePermission';

const router = Router();

router.use(protect);

// GET /api/tenants/settings
router.get('/settings', async (req: Request, res: Response): Promise<void> => {
    try {
        const tenant = await Tenant.findById(req.tenantId).select('name settings dataElementOptions');

        if (!tenant) {
            res.status(404).json({ success: false, message: 'Tenant not found' });
            return;
        }

        res.status(200).json({
            success: true,
            data: {
                settings: tenant.settings,
                dataElementOptions: tenant.dataElementOptions
            }
        });

    } catch (error: any) {
        console.error('Get tenant settings error:', error);
        res.status(500).json({ success: false, message: 'Error retrieving settings', error: error.message });
    }
});

// PUT /api/tenants/settings/data-elements
router.put('/settings/data-elements',
    authorizePermission('users_manage'), // Admin only usually has users_manage or we can assume Admins have all permissions
    [
        body('dataElementOptions').isArray().withMessage('Data Element Options must be an array of strings')
    ],
    async (req: Request, res: Response): Promise<void> => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
                return;
            }

            const tenant = await Tenant.findById(req.tenantId);

            if (!tenant) {
                res.status(404).json({ success: false, message: 'Tenant not found' });
                return;
            }

            tenant.dataElementOptions = req.body.dataElementOptions;
            await tenant.save();

            res.status(200).json({
                success: true,
                message: 'Data Element options updated successfully',
                data: { dataElementOptions: tenant.dataElementOptions }
            });

        } catch (error: any) {
            console.error('Update data elements error:', error);
            res.status(500).json({ success: false, message: 'Error updating data elements', error: error.message });
        }
    }
);

export default router;
