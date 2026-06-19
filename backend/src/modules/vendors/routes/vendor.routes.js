/**
 * =============================================================================
 * Vendor Routes (Vendors Module)
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const Joi = require('joi');
const VendorService = require('../services/vendor.service');
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard, RequirePermission } = require('../../../security/middleware/AuthGuard');
const validateRequest = require('../../../security/middleware/ValidationMiddleware');

// =============================================================================
// Validation Schemas
// =============================================================================

const createVendorSchema = Joi.object({
    name: Joi.string().required().trim().max(200),
    contactName: Joi.string().required().trim(),
    contactEmail: Joi.string().email().required(),
    riskTier: Joi.string().valid('Critical', 'High', 'Medium', 'Low').optional(),
    industry: Joi.string().optional(),
    description: Joi.string().optional().max(2000),
    website: Joi.string().uri().optional().allow(''),
    // ... allow other fields
}).unknown(true); // Allow other fields for now to ease migration

const updateVendorSchema = Joi.object({
    name: Joi.string().optional().trim().max(200),
    contactEmail: Joi.string().email().optional(),
    // ...
}).unknown(true);

// =============================================================================
// Middleware Chain for Module
// =============================================================================
// All vendor routes require Tenant Context and Auth
router.use(TenantResolver);
router.use(AuthGuard);

// =============================================================================
// Routes
// =============================================================================

/**
 * GET /api/vendors
 */
router.get('/', RequirePermission('vendors_view'), async (req, res) => {
    try {
        const service = new VendorService(req.db);

        // RBAC logic to restrict query
        const filters = { ...req.query };

        if (req.user.role === 'Business Owner') {
            const AssessmentModel = req.db.models.Assessment || require('../../assessments/models/Assessment')(req.db);
            const myAssignedAssessments = await AssessmentModel.distinct('vendorId', { assignedTo: req.user._id });
            
            filters._businessOwnerId = req.user._id;
            filters._allowedVendorIds = myAssignedAssessments;
        }

        const result = await service.getAll(filters, {
            page: parseInt(req.query.page),
            limit: parseInt(req.query.limit),
            sort: req.query.sortBy ? { [req.query.sortBy]: req.query.sortOrder === 'asc' ? 1 : -1 } : undefined
        });

        res.status(200).json({
            success: true,
            count: result.vendors.length,
            data: result
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/vendors/active
 * Get all vendors in "Approved - Active" stage (Live/Active vendors).
 * Supports ?business_owner_id query param for filtering.
 * Business Owners are automatically scoped to their assigned vendors.
 */
router.get('/active', RequirePermission('vendors_view'), async (req, res) => {
    try {
        const service = new VendorService(req.db);
        const filters = {};
        if (req.query.business_owner_id) filters.business_owner_id = req.query.business_owner_id;

        const result = await service.getActiveVendors(
            filters,
            req.user._id,
            req.user.role
        );

        res.status(200).json({
            success: true,
            count: result.count,
            data: result
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/vendors/pipeline
 * Kanban pipeline: vendors grouped by computed lifecycle stage.
 * Derives stage from vendor status + assessments + open risks + reassessment dates.
 */
router.get('/pipeline', RequirePermission('vendors_view'), async (req, res) => {
    try {
        const VendorFactory = require('../models/Vendor');
        const Vendor = VendorFactory(req.db);

        const vendors = await Vendor.find({ isActive: true })
            .select('name status vendor_status riskTier updatedAt createdAt contactName next_reassessment_date reassessmentDate')
            .sort({ updatedAt: -1 })
            .lean();

        const vendorIds = vendors.map(v => v._id);

        // Load assessments and risks in parallel
        let assessments = [], risks = [];
        try {
            const AssessmentFactory = require('../../assessments/models/Assessment');
            const Assessment = AssessmentFactory(req.db);
            assessments = await Assessment.find({ vendorId: { $in: vendorIds } })
                .select('vendorId status assessmentType completedDate')
                .lean();
        } catch {}

        try {
            const RiskFactory = require('../../risks/models/Risk');
            const Risk = RiskFactory(req.db);
            risks = await Risk.find({ vendorId: { $in: vendorIds }, currentStatus: { $nin: ['Closed', 'Resolved'] } })
                .select('vendorId currentStatus')
                .lean();
        } catch {}

        // Build lookup maps
        const assessmentsByVendor = {};
        for (const a of assessments) {
            const vid = String(a.vendorId);
            if (!assessmentsByVendor[vid]) assessmentsByVendor[vid] = [];
            assessmentsByVendor[vid].push(a);
        }
        const openRisksByVendor = {};
        for (const r of risks) {
            const vid = String(r.vendorId);
            openRisksByVendor[vid] = (openRisksByVendor[vid] || 0) + 1;
        }

        const now = new Date();
        const REASSESSMENT_WINDOW_DAYS = 10;

        // Compute effective pipeline stage for each vendor
        function computeStage(vendor) {
            const vid = String(vendor._id);
            const s = vendor.status;
            const vs = vendor.vendor_status;
            const vAssessments = assessmentsByVendor[vid] || [];
            const openRiskCount = openRisksByVendor[vid] || 0;

            // Explicitly Rejected / On Hold / Offboarded
            if (['Rejected', 'On Hold', 'Offboarded'].includes(s) ||
                ['Rejected', 'Offboarded'].includes(vs)) {
                return 'Other';
            }

            // Check assessment states
            const hasCompletedAssessment = vAssessments.some(a =>
                ['Completed', 'Approved', 'Closed'].includes(a.status)
            );
            const hasInProgressAssessment = vAssessments.some(a =>
                ['In Progress', 'Sent'].includes(a.status)
            );
            const hasUnderReviewAssessment = vAssessments.some(a =>
                ['Submitted', 'Under Review'].includes(a.status)
            );
            const hasInherentAssessment = vAssessments.some(a =>
                a.assessmentType === 'Inherent' || a.assessmentType === 'inherent'
            );
            const hasInherentComplete = vAssessments.some(a =>
                (a.assessmentType === 'Inherent' || a.assessmentType === 'inherent') &&
                ['Completed', 'Approved', 'Closed'].includes(a.status)
            );

            // Check if reassessment is due/overdue (within 30 days or past)
            const reassessDate = vendor.next_reassessment_date || vendor.reassessmentDate;
            if (reassessDate) {
                const rd = new Date(reassessDate);
                const daysUntil = (rd - now) / (1000 * 60 * 60 * 24);
                if (daysUntil <= REASSESSMENT_WINDOW_DAYS) {
                    return 'Reassessment';
                }
            }

            // Has open risks → Risk Management
            if (openRiskCount > 0) return 'Risk Management';

            // Under review assessment
            if (hasUnderReviewAssessment) return 'Under Review';

            // Vendor assessment in progress (inherent done, vendor questionnaire active)
            if (hasInProgressAssessment && hasInherentComplete) return 'Vendor In-Progress';

            // Has inherent assessment but not yet completed
            if (hasInherentAssessment && !hasInherentComplete) return 'Inherent Assessment';

            // Live: vendor has finished the full cycle (completed or approved-active)
            if (vs === 'Approved - Active') return 'Live';
            if (s === 'Completed') return 'Live';
            if (hasCompletedAssessment && !hasInProgressAssessment && !hasUnderReviewAssessment) {
                return 'Live';
            }

            // Inherent complete, no vendor assessment yet → waiting for vendor questionnaire
            if (hasInherentComplete && !hasInProgressAssessment) return 'Vendor In-Progress';

            // Onboarding by default (no assessments or just created)
            return 'Onboarding';
        }

        const stages = [
            'Onboarding',
            'Inherent Assessment',
            'Vendor In-Progress',
            'Under Review',
            'Risk Management',
            'Reassessment',
            'Live'
        ];

        const buckets = {};
        for (const stage of stages) buckets[stage] = [];

        const otherVendors = [];
        const debug = [];

        for (const vendor of vendors) {
            const effectiveStage = computeStage(vendor);
            debug.push({ name: vendor.name, status: vendor.status, vendor_status: vendor.vendor_status, computedStage: effectiveStage });
            if (effectiveStage === 'Other') {
                otherVendors.push(vendor);
            } else if (buckets[effectiveStage]) {
                buckets[effectiveStage].push(vendor);
            } else {
                buckets['Onboarding'].push(vendor);
            }
        }

        const pipeline = stages.map(stage => ({
            stage,
            count: buckets[stage].length,
            vendors: buckets[stage].slice(0, 50)
        }));

        if (otherVendors.length > 0) {
            pipeline.push({
                stage: 'Other',
                count: otherVendors.length,
                vendors: otherVendors.slice(0, 50)
            });
        }

        console.log('[Pipeline Debug]', JSON.stringify(debug, null, 2));
        res.json({ success: true, data: pipeline });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/vendors/contacts
 * Get unique contact names and emails from all vendors for suggestions.
 */
router.get('/contacts', RequirePermission('vendors_view'), async (req, res) => {
    try {
        const service = new VendorService(req.db);
        const contacts = await service.getUniqueContacts();
        res.status(200).json({ success: true, data: contacts });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/vendors/bulk-import/template
 * Download a CSV template for bulk vendor import.
 */
router.get('/bulk-import/template', RequirePermission('vendors_manage'), (req, res) => {
    const headers = ['Name', 'Contact Name', 'Contact Email', 'Contact Phone', 'Website', 'Industry', 'Risk Tier', 'Description', 'Department', 'Services', 'Tags', 'Data Elements', 'Business Owner Name', 'Business Owner Email', 'Assessor Name', 'Assessor Email'];
    const sampleRow1 = ['Acme Corp', 'John Doe', 'john@acme.com', '+1-555-0100', 'https://acme.com', 'SaaS', 'Medium', 'Cloud storage provider', 'IT', 'Cloud Storage, Backup', 'cloud, storage', 'PII, PHI', 'Sarah Owner', 'sarah@acme-internal.com', 'Alex Assessor', 'alex@acme-internal.com'];
    const sampleRow2 = ['DataGuard Inc', 'Jane Smith', 'jane@dataguard.io', '+1-555-0200', 'https://dataguard.io', 'IT Services', 'High', 'Security monitoring and SIEM', 'Security', 'SIEM, Log Management', 'security, monitoring', 'IP Address, Log Data', 'Sarah Owner', 'sarah@acme-internal.com', '', ''];
    const sampleRow3 = ['PayFlow Ltd', 'Mike Johnson', 'mike@payflow.com', '', 'https://payflow.com', 'Financial Services', 'Critical', 'Payment processing gateway', 'Finance', 'Payment Processing', 'payments, fintech', 'Financial Data', '', '', 'Alex Assessor', 'alex@acme-internal.com'];

    const csvContent = [
        headers.join(','),
        sampleRow1.map(c => `"${c}"`).join(','),
        sampleRow2.map(c => `"${c}"`).join(','),
        sampleRow3.map(c => `"${c}"`).join(','),
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=vendor_import_template.csv');
    res.send(csvContent);
});

/**
 * GET /api/vendors/:id
 */
router.get('/:id', RequirePermission('vendors_view'), async (req, res) => {
    try {
        const service = new VendorService(req.db);
        const vendor = await service.getById(req.params.id);

        if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

        // RBAC: Business Owners can only see vendors they own or are assigned to
        if (req.user.role === 'Business Owner') {
            const AssessmentModel = req.db.models.Assessment || require('../../assessments/models/Assessment')(req.db);
            const isAssigned = await AssessmentModel.exists({ vendorId: req.params.id, assignedTo: req.user._id });

            const internalOwnerId = vendor.internalOwner ? vendor.internalOwner._id.toString() : null;
            const businessOwnerId = vendor.businessOwnerId ? vendor.businessOwnerId._id.toString() : null;
            const userId = req.user._id.toString();

            if (internalOwnerId !== userId && businessOwnerId !== userId && !isAssigned) {
                return res.status(403).json({ success: false, message: 'Forbidden: You do not have access to this vendor.' });
            }
        }

        res.status(200).json({ success: true, data: { vendor } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/vendors/bulk-import/preview
 * Upload CSV/Excel file, parse and validate, return preview with per-row errors.
 */
const multer = require('multer');
const XLSX = require('xlsx');
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } }); // 5MB max

const VALID_INDUSTRIES = ['IT Services', 'Cloud Provider', 'SaaS', 'Consulting', 'Financial Services', 'Healthcare', 'Manufacturing', 'Marketing', 'Legal', 'HR Services', 'Other'];
const VALID_RISK_TIERS = ['Critical', 'High', 'Medium', 'Low'];

// Column name normalization map
const COLUMN_MAP = {
    'name': 'name', 'vendor name': 'name', 'vendor': 'name', 'company': 'name', 'company name': 'name',
    'contact name': 'contactName', 'contactname': 'contactName', 'contact': 'contactName', 'poc': 'contactName', 'point of contact': 'contactName',
    'contact email': 'contactEmail', 'contactemail': 'contactEmail', 'email': 'contactEmail',
    'contact phone': 'contactPhone', 'contactphone': 'contactPhone', 'phone': 'contactPhone',
    'website': 'website', 'url': 'website', 'site': 'website',
    'industry': 'industry', 'sector': 'industry',
    'risk tier': 'riskTier', 'risktier': 'riskTier', 'tier': 'riskTier', 'risk level': 'riskTier',
    'description': 'description', 'notes': 'description',
    'department': 'department', 'dept': 'department',
    'services': 'servicesProvided', 'services provided': 'servicesProvided',
    'tags': 'tags',
    'data elements': 'dataElements', 'dataelements': 'dataElements', 'data classification': 'dataElements',
    'business owner name': 'internalOwnerName', 'owner name': 'internalOwnerName', 'internal owner name': 'internalOwnerName',
    'business owner email': 'internalOwnerEmail', 'owner email': 'internalOwnerEmail', 'internal owner email': 'internalOwnerEmail',
    'assessor name': 'assessorName',
    'assessor email': 'assessorEmail',
};

function normalizeColumnName(col) {
    const key = String(col).trim().toLowerCase().replace(/[_\-]/g, ' ');
    return COLUMN_MAP[key] || null;
}

function validateRow(row, index, existingNames) {
    const errors = [];

    if (!row.name || !String(row.name).trim()) errors.push('Name is required');
    if (!row.contactName || !String(row.contactName).trim()) errors.push('Contact name is required');
    if (!row.contactEmail || !String(row.contactEmail).trim()) {
        errors.push('Contact email is required');
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(row.contactEmail).trim())) {
        errors.push(`Invalid email: ${row.contactEmail}`);
    }

    if (row.industry) {
        const found = VALID_INDUSTRIES.find(ind => ind.toLowerCase() === String(row.industry).toLowerCase().trim());
        if (found) {
            row.industry = found;
        } else {
            errors.push(`Invalid industry "${row.industry}". Valid: ${VALID_INDUSTRIES.join(', ')}`);
        }
    }
    if (row.riskTier) {
        const found = VALID_RISK_TIERS.find(tier => tier.toLowerCase() === String(row.riskTier).toLowerCase().trim());
        if (found) {
            row.riskTier = found;
        } else {
            errors.push(`Invalid risk tier "${row.riskTier}". Valid: ${VALID_RISK_TIERS.join(', ')}`);
        }
    }
    if (row.website && row.website.trim() && !/^https?:\/\/.+/.test(row.website.trim())) {
        // Auto-fix: prepend https://
        row.website = 'https://' + row.website.trim();
    }

    // Validate Business Owner
    if (row.internalOwnerEmail) {
        if (!row.internalOwnerName || !String(row.internalOwnerName).trim()) {
            errors.push('Business Owner Name is required when Business Owner Email is provided');
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(row.internalOwnerEmail).trim())) {
            errors.push(`Invalid Business Owner email: ${row.internalOwnerEmail}`);
        }
    } else if (row.internalOwnerName && String(row.internalOwnerName).trim()) {
        errors.push('Business Owner Email is required when Business Owner Name is provided');
    }

    // Validate Assessor
    if (row.assessorEmail) {
        if (!row.assessorName || !String(row.assessorName).trim()) {
            errors.push('Assessor Name is required when Assessor Email is provided');
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(row.assessorEmail).trim())) {
            errors.push(`Invalid Assessor email: ${row.assessorEmail}`);
        }
    } else if (row.assessorName && String(row.assessorName).trim()) {
        errors.push('Assessor Email is required when Assessor Name is provided');
    }

    // Check duplicate names within the file
    const normalizedName = String(row.name || '').trim().toLowerCase();
    if (normalizedName && existingNames.has(normalizedName)) {
        errors.push(`Duplicate vendor name in file: "${row.name}"`);
    }
    if (normalizedName) existingNames.add(normalizedName);

    return errors;
}

router.post('/bulk-import/preview', RequirePermission('vendors_manage'), upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No file uploaded. Use field name "file".' });
        }

        const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        if (!sheetName) {
            return res.status(400).json({ success: false, message: 'File has no sheets.' });
        }

        const rawRows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });
        
        // Filter out completely empty rows (where all fields are empty or whitespace)
        const activeRows = rawRows.filter(raw => {
            return Object.values(raw).some(val => val !== null && val !== undefined && String(val).trim() !== '');
        });

        if (activeRows.length === 0) {
            return res.status(400).json({ success: false, message: 'File is empty — no data rows found.' });
        }
        if (activeRows.length > 500) {
            return res.status(400).json({ success: false, message: `Too many rows (${activeRows.length}). Maximum is 500 vendors per import.` });
        }

        // Map columns
        const originalColumns = rawRows.length > 0 ? Object.keys(rawRows[0]) : [];
        const columnMapping = {};
        const unmappedColumns = [];
        for (const col of originalColumns) {
            const mapped = normalizeColumnName(col);
            if (mapped) {
                columnMapping[col] = mapped;
            } else {
                unmappedColumns.push(col);
            }
        }

        // Check required columns exist
        const mappedFields = new Set(Object.values(columnMapping));
        const missingRequired = [];
        if (!mappedFields.has('name')) missingRequired.push('name / vendor name');
        if (!mappedFields.has('contactName')) missingRequired.push('contact name');
        if (!mappedFields.has('contactEmail')) missingRequired.push('contact email / email');
        if (missingRequired.length > 0) {
            return res.status(400).json({
                success: false,
                message: `Missing required columns: ${missingRequired.join(', ')}`,
                detectedColumns: originalColumns
            });
        }

        // Check for existing vendor names in DB
        const service = new VendorService(req.db);
        const existingVendors = await service.Vendor.find({ isActive: true }).select('name').lean();
        const existingDbNames = new Set(existingVendors.map(v => v.name.trim().toLowerCase()));

        // Parse and validate each row
        const existingFileNames = new Set();
        const preview = activeRows.map((raw, i) => {
            const row = {};
            for (const [origCol, mappedCol] of Object.entries(columnMapping)) {
                let val = raw[origCol];
                if (typeof val === 'string') val = val.trim();
                // Handle comma-separated list fields
                if ((mappedCol === 'servicesProvided' || mappedCol === 'tags' || mappedCol === 'dataElements') && typeof val === 'string' && val) {
                    val = val.split(',').map(s => s.trim()).filter(Boolean);
                }
                row[mappedCol] = val;
            }

            const errors = validateRow(row, i, existingFileNames);

            // Check if vendor already exists in DB
            const normalizedName = String(row.name || '').trim().toLowerCase();
            if (normalizedName && existingDbNames.has(normalizedName)) {
                errors.push(`Vendor "${row.name}" already exists`);
            }

            return {
                rowNumber: i + 2, // +2 for header row + 0-index
                data: row,
                errors,
                valid: errors.length === 0
            };
        });

        const validCount = preview.filter(r => r.valid).length;
        const errorCount = preview.filter(r => !r.valid).length;

        res.json({
            success: true,
            data: {
                totalRows: preview.length,
                validRows: validCount,
                errorRows: errorCount,
                columnMapping,
                unmappedColumns,
                preview
            }
        });
    } catch (error) {
        console.error('[BulkImport] Preview error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/vendors/bulk-import/confirm
 * Create vendors from validated preview data.
 */
router.post('/bulk-import/confirm', RequirePermission('vendors_manage'), async (req, res) => {
    try {
        const { vendors } = req.body;
        if (!Array.isArray(vendors) || vendors.length === 0) {
            return res.status(400).json({ success: false, message: 'No vendors to import.' });
        }
        if (vendors.length > 500) {
            return res.status(400).json({ success: false, message: 'Maximum 500 vendors per import.' });
        }

        const service = new VendorService(req.db);
        const results = { created: 0, errors: [] };

        const UserFactory = require('../../access_control/models/User');
        const User = UserFactory(req.db);

        for (let i = 0; i < vendors.length; i++) {
            try {
                const data = vendors[i];
                // Ensure required fields
                if (!data.name || !data.contactName || !data.contactEmail) {
                    results.errors.push({ row: i + 1, name: data.name || 'Unknown', error: 'Missing required fields' });
                    continue;
                }

                let normalizedIndustry = 'Other';
                if (data.industry) {
                    const found = VALID_INDUSTRIES.find(ind => ind.toLowerCase() === String(data.industry).toLowerCase().trim());
                    if (found) normalizedIndustry = found;
                }

                let normalizedRiskTier;
                if (data.riskTier) {
                    const found = VALID_RISK_TIERS.find(tier => tier.toLowerCase() === String(data.riskTier).toLowerCase().trim());
                    if (found) normalizedRiskTier = found;
                }

                let internalOwnerId;
                if (data.internalOwnerEmail && data.internalOwnerName) {
                    const email = data.internalOwnerEmail.toLowerCase().trim();
                    let user = await User.findOne({ email });
                    if (!user) {
                        user = await User.create({
                            name: data.internalOwnerName.trim(),
                            email,
                            role: 'Business Owner',
                            password: 'ChangeMe@123'
                        });
                    }
                    internalOwnerId = user._id;
                }

                let assessorId;
                if (data.assessorEmail && data.assessorName) {
                    const email = data.assessorEmail.toLowerCase().trim();
                    let user = await User.findOne({ email });
                    if (!user) {
                        user = await User.create({
                            name: data.assessorName.trim(),
                            email,
                            role: 'Assessor',
                            password: 'ChangeMe@123'
                        });
                    }
                    assessorId = user._id;
                }

                // Also auto-create Vendor PoC user (contactName + contactEmail)
                if (data.contactName && data.contactEmail) {
                    const email = data.contactEmail.toLowerCase().trim();
                    let user = await User.findOne({ email });
                    if (!user) {
                        await User.create({
                            name: data.contactName.trim(),
                            email,
                            role: 'Vendor',
                            password: 'ChangeMe@123'
                        });
                    }
                }

                await service.create({
                    name: data.name.trim(),
                    contactName: data.contactName.trim(),
                    contactEmail: data.contactEmail.trim().toLowerCase(),
                    contactPhone: data.contactPhone || '',
                    website: data.website || '',
                    industry: normalizedIndustry,
                    riskTier: normalizedRiskTier,
                    description: data.description || '',
                    department: data.department || '',
                    servicesProvided: Array.isArray(data.servicesProvided) ? data.servicesProvided : [],
                    tags: Array.isArray(data.tags) ? data.tags : [],
                    dataElements: Array.isArray(data.dataElements) ? data.dataElements : [],
                    internalOwner: internalOwnerId,
                    assessorId: assessorId,
                }, req.user._id);
                results.created++;
            } catch (err) {
                results.errors.push({ row: i + 1, name: vendors[i].name || 'Unknown', error: err.message });
            }
        }

        res.json({
            success: true,
            message: `Imported ${results.created} of ${vendors.length} vendors.`,
            data: results
        });
    } catch (error) {
        console.error('[BulkImport] Confirm error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * Helper: Auto-create users from newInternalOwner / newAssessor fields in request body.
 * If the email already exists, reuses the existing user. Mutates req.body in place.
 */
async function autoCreateUsersFromBody(req) {
    const UserFactory = require('../../access_control/models/User');
    const User = UserFactory(req.db);

    // Auto-create Internal Business Owner
    if (req.body.newInternalOwner && req.body.newInternalOwner.name && req.body.newInternalOwner.email) {
        const { name, email } = req.body.newInternalOwner;
        let user = await User.findOne({ email: email.toLowerCase() });
        if (!user) {
            user = await User.create({
                name: name.trim(),
                email: email.toLowerCase().trim(),
                role: 'Business Owner',
                password: 'ChangeMe@123' // Temporary password — user should reset on first login
            });
        }
        req.body.internalOwner = user._id;
        delete req.body.newInternalOwner;
    }

    // Auto-create Assessor
    if (req.body.newAssessor && req.body.newAssessor.name && req.body.newAssessor.email) {
        const { name, email } = req.body.newAssessor;
        let user = await User.findOne({ email: email.toLowerCase() });
        if (!user) {
            user = await User.create({
                name: name.trim(),
                email: email.toLowerCase().trim(),
                role: 'Assessor',
                password: 'ChangeMe@123'
            });
        }
        req.body.assessorId = user._id;
        delete req.body.newAssessor;
    }

    // Auto-create Vendor PoC user (from contactName + contactEmail)
    if (req.body.contactName && req.body.contactEmail) {
        const pocEmail = req.body.contactEmail.toLowerCase().trim();
        let vendorUser = await User.findOne({ email: pocEmail });
        if (!vendorUser) {
            vendorUser = await User.create({
                name: req.body.contactName.trim(),
                email: pocEmail,
                role: 'Vendor',
                password: 'ChangeMe@123'
            });
        }
        // Store the created/found vendor user ID for linking after vendor is created
        req._vendorPocUserId = vendorUser._id;
    }
}

/**
 * POST /api/vendors
 */
router.post('/', RequirePermission('vendors_manage'), validateRequest(createVendorSchema), async (req, res) => {
    try {
        await autoCreateUsersFromBody(req);

        const service = new VendorService(req.db);
        const vendor = await service.create(req.body, req.user._id);

        // Link the Vendor PoC user to this vendor
        if (req._vendorPocUserId) {
            const UserFactory = require('../../access_control/models/User');
            const User = UserFactory(req.db);
            await User.findByIdAndUpdate(req._vendorPocUserId, { vendorId: vendor._id });
        }

        res.status(201).json({ success: true, message: 'Vendor created', data: { vendor } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/vendors/:id
 */
router.put('/:id', RequirePermission('vendors_manage'), validateRequest(updateVendorSchema), async (req, res) => {
    try {
        await autoCreateUsersFromBody(req);

        const service = new VendorService(req.db);
        const vendor = await service.update(req.params.id, req.body, req.user._id);

        if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

        // Link the Vendor PoC user to this vendor
        if (req._vendorPocUserId) {
            const UserFactory = require('../../access_control/models/User');
            const User = UserFactory(req.db);
            await User.findByIdAndUpdate(req._vendorPocUserId, { vendorId: vendor._id });
        }

        res.status(200).json({ success: true, message: 'Vendor updated', data: { vendor } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * DELETE /api/vendors/:id
 */
router.delete('/:id', RequirePermission('vendors_manage'), async (req, res) => {
    try {
        const service = new VendorService(req.db);
        const success = await service.delete(req.params.id, req.user._id);

        if (!success) return res.status(404).json({ success: false, message: 'Vendor not found' });

        res.status(200).json({ success: true, message: 'Vendor deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// Risk & Assessment Placeholders
// =============================================================================
// TODO: These endpoints heavily depend on 'Risk Engine' and 'Assessments' modules.
// Once those are migrated, we will re-integrate them here or route them to those modules.

router.post('/:id/calculate-risk', async (req, res) => {
    try {
        const RiskService = require('../../risk_engine/services/risk.service');
        const result = await RiskService.updateVendorRisk(req.params.id, req.db);

        if (!result) return res.status(404).json({ success: false, message: 'Vendor not found' });

        res.status(200).json({
            success: true,
            message: 'Risk calculation completed',
            data: result
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.post('/calculate-all-risks', async (req, res) => {
    try {
        const RiskService = require('../../risk_engine/services/risk.service');
        const VendorModel = req.db.models.Vendor || require('../models/Vendor')(req.db);
        const vendors = await VendorModel.find({ isActive: true });

        const results = [];
        for (const vendor of vendors) {
            results.push(await RiskService.updateVendorRisk(vendor._id, req.db));
        }

        res.status(200).json({
            success: true,
            message: `Risk calculation triggered for ${vendors.length} vendors`,
            count: results.length
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.post('/:id/onboarding', RequirePermission('vendors_manage'), async (req, res) => {
    try {
        const VendorService = require('../services/vendor.service');
        const service = new VendorService(req.db);
        // NOTE: service.getById() runs results through _enrichWithInherentRisk()
        // which calls .toObject(), so it returns a plain POJO. We need a real
        // Mongoose document here because we mutate + save below.
        const vendor = await service.Vendor.findById(req.params.id);

        if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

        // Update status for onboarding
        vendor.status = 'Inherent Assessment';
        await vendor.save();

        // 1. Ensure Inherent Risk Template exists
        const AssessmentService = require('../../assessments/services/assessment.service');
        const assessmentService = new AssessmentService(req.db);
        const questionnaire = await assessmentService.ensureInherentRiskTemplate(req.user._id);

        // 2. Create the Assessment
        const assessment = await assessmentService.create({
            vendorId: vendor._id,
            questionnaireId: questionnaire._id,
            name: `Inherent Risk Assessment - ${vendor.name}`,
            status: 'Sent',
            assessmentType: 'Inherent',
            dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
            assignedTo: vendor.businessOwnerId || vendor.internalOwner || req.user._id,
            sentDate: new Date()
        }, req.user._id);

        // 3. Create notification for owner + all Admins
        const NotificationFactory = require('../../shared/models/Notification');
        const Notification = req.db.models.Notification
            || req.db.model('Notification', NotificationFactory.schema);

        const ownerId = vendor.businessOwnerId || vendor.internalOwner || req.user._id;
        const recipientIds = new Set([ownerId.toString()]);
        const adminIds = await NotificationFactory.getAdminRecipientIds(req.db);
        adminIds.forEach(id => recipientIds.add(id));
        recipientIds.delete(req.user._id.toString()); // actor exclusion

        if (recipientIds.size > 0) {
            await Notification.insertMany(Array.from(recipientIds).map(rid => ({
                recipient: rid,
                title: 'Inherent Risk Assessment Assigned',
                message: `Please complete the Inherent Risk Assessment for ${vendor.name} to proceed with onboarding.`,
                type: 'SYSTEM',
                resourceType: 'Assessment',
                resourceId: assessment._id
            })));
        }

        res.status(200).json({
            success: true,
            message: 'Onboarding process initiated and assessment assigned',
            data: { vendor, assessment }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/vendors/:id/reassess
 * Manually trigger a reassessment for an active vendor.
 * Only Risk Managers and Admins can trigger this.
 */
router.post('/:id/reassess', RequirePermission('vendors_manage'), async (req, res) => {
    try {
        const ReassessmentService = require('../../assessments/services/reassessment.service');
        const reassessmentService = new ReassessmentService(req.db);

        const { reassessment_date, immediate } = req.body;

        if (immediate) {
            const result = await reassessmentService.triggerReassessment(
                req.params.id,
                req.user._id,
                { immediate: true }
            );
            return res.status(200).json({
                success: true,
                message: 'Reassessment triggered immediately',
                data: result
            });
        }

        if (!reassessment_date) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a reassessment_date or set immediate: true'
            });
        }

        // Schedule for a future date (just set the date, cron will trigger it)
        const VendorService = require('../services/vendor.service');
        const service = new VendorService(req.db);
        // Load a real Mongoose doc — service.getById returns a POJO via
        // _enrichWithInherentRisk().toObject() and has no .save().
        const vendor = await service.Vendor.findById(req.params.id);

        if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

        vendor.next_reassessment_due = new Date(reassessment_date);
        vendor.lastActivityDate = new Date();
        await vendor.save();

        res.status(200).json({
            success: true,
            message: `Reassessment scheduled for ${new Date(reassessment_date).toLocaleDateString()}`,
            data: { vendor }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.get('/:id/risk-breakdown', RequirePermission('vendors_view'), async (req, res) => {
    try {
        const RiskService = require('../../risk_engine/services/risk.service');
        const breakdown = await RiskService.getVendorRiskBreakdown(req.params.id, req.db);

        if (!breakdown) return res.status(404).json({ success: false, message: 'Vendor not found' });

        res.status(200).json({ success: true, data: breakdown });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Expose internals for testing
router.normalizeColumnName = normalizeColumnName;
router.validateRow = validateRow;
router.COLUMN_MAP = COLUMN_MAP;
router.VALID_INDUSTRIES = VALID_INDUSTRIES;
router.VALID_RISK_TIERS = VALID_RISK_TIERS;

module.exports = router;
