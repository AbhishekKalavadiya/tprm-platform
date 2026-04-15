/**
 * =============================================================================
 * Upload Middleware (LLM Validation Module)
 * =============================================================================
 *
 * Multer config for compliance document uploads.
 * Mirrors pattern from shared/routes/upload.routes.js.
 */

const multer = require('multer');
const path = require('path');
const fs = require('fs');
const os = require('os');

const ALLOWED_MIMES = {
    'application/pdf': 'pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx'
};

function createUploadMiddleware() {
    const maxMb = Number(process.env.LLM_VALIDATION_MAX_UPLOAD_MB) || 25;

    const storage = multer.diskStorage({
        destination: (req, file, cb) => {
            const tenantId = req.db?.name || 'default';
            const assessmentId = req.params.id;
            const dir = path.join(os.tmpdir(), 'uploads', 'llm-validation', tenantId, assessmentId);
            fs.mkdirSync(dir, { recursive: true });
            cb(null, dir);
        },
        filename: (req, file, cb) => {
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
            const ext = path.extname(file.originalname);
            cb(null, `upload-${uniqueSuffix}${ext}`);
        }
    });

    const fileFilter = (req, file, cb) => {
        if (ALLOWED_MIMES[file.mimetype]) {
            cb(null, true);
        } else {
            const allowed = Object.values(ALLOWED_MIMES).join(', ');
            cb(new Error(`Unsupported file type. Allowed: ${allowed}`), false);
        }
    };

    return multer({
        storage,
        fileFilter,
        limits: { fileSize: maxMb * 1024 * 1024 }
    }).single('complianceDocument');
}

module.exports = { createUploadMiddleware };
