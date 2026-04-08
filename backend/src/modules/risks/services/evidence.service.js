/**
 * Evidence service — upload, list, update, delete, validate.
 * Files stored on local disk under backend/uploads/tenants/{tenantId}/risks/{riskId}/.
 * fileUrl stored is the relative public URL served by express.static.
 */
const fs = require('fs');
const path = require('path');

const TOTAL_CAP_PER_RISK = 100 * 1024 * 1024; // 100MB
const PER_FILE_CAP = 25 * 1024 * 1024;        // 25MB

const ALLOWED_MIME = new Set([
    'image/jpeg', 'image/png', 'image/gif', 'image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain', 'application/json',
    'text/xml', 'application/xml',
    'text/yaml', 'application/yaml',
    'application/x-x509-ca-cert', 'application/pkix-cert'
]);

class EvidenceService {
    constructor(db, tenantId) {
        this.db = db;
        this.tenantId = tenantId;
        this.RemediationEvidence = db.models.RemediationEvidence || require('../models/RemediationEvidence')(db);
        this.Risk = db.models.Risk || require('../models/Risk')(db);
    }

    _uploadRoot(riskId) {
        return path.join(__dirname, '../../../../uploads', 'tenants', String(this.tenantId), 'risks', String(riskId));
    }

    async list(riskId) {
        return this.RemediationEvidence
            .find({ riskId, isDeleted: false })
            .populate('uploadedBy', 'name email role')
            .populate('validatedBy', 'name email role')
            .sort({ createdAt: -1 });
    }

    async _totalSize(riskId) {
        const mongoose = require('mongoose');
        const agg = await this.RemediationEvidence.aggregate([
            { $match: { riskId: new mongoose.Types.ObjectId(String(riskId)), isDeleted: false } },
            { $group: { _id: null, total: { $sum: '$fileSize' } } }
        ]);
        return agg[0]?.total || 0;
    }

    async upload(riskId, file, user, metadata) {
        if (!file) { const e = new Error('VALIDATION_FAILED: file required'); e.code = 'VALIDATION_FAILED'; throw e; }
        if (file.size > PER_FILE_CAP) { const e = new Error('FILE_TOO_LARGE: per-file limit 25MB'); e.code = 'FILE_TOO_LARGE'; throw e; }
        if (!ALLOWED_MIME.has(file.mimetype)) { const e = new Error(`INVALID_FILE_TYPE: ${file.mimetype}`); e.code = 'INVALID_FILE_TYPE'; throw e; }

        const total = await this._totalSize(riskId);
        if (total + file.size > TOTAL_CAP_PER_RISK) {
            const e = new Error('FILE_TOO_LARGE: per-risk 100MB cap reached'); e.code = 'FILE_TOO_LARGE'; throw e;
        }

        const dir = this._uploadRoot(riskId);
        fs.mkdirSync(dir, { recursive: true });
        const safeName = `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const absPath = path.join(dir, safeName);
        fs.writeFileSync(absPath, file.buffer);

        const fileUrl = `/uploads/tenants/${this.tenantId}/risks/${riskId}/${safeName}`;
        const evidenceId = await this.RemediationEvidence.generateEvidenceId();

        const evidence = new this.RemediationEvidence({
            evidenceId,
            riskId,
            evidenceType: metadata.evidenceType || 'other',
            fileName: file.originalname,
            fileUrl,
            fileSize: file.size,
            mimeType: file.mimetype,
            description: metadata.description || '',
            uploadedBy: user._id,
            remediationStepIndex: metadata.stepIndex
        });
        await evidence.save();
        return evidence;
    }

    async updateMetadata(evidenceId, user, updates) {
        const evidence = await this.RemediationEvidence.findById(evidenceId);
        if (!evidence || evidence.isDeleted) {
            const e = new Error('EVIDENCE_NOT_FOUND'); e.code = 'EVIDENCE_NOT_FOUND'; throw e;
        }
        if (updates.description !== undefined) evidence.description = updates.description;
        if (updates.evidenceType) evidence.evidenceType = updates.evidenceType;
        await evidence.save();
        return evidence;
    }

    async softDelete(evidenceId, user) {
        const evidence = await this.RemediationEvidence.findById(evidenceId);
        if (!evidence || evidence.isDeleted) {
            const e = new Error('EVIDENCE_NOT_FOUND'); e.code = 'EVIDENCE_NOT_FOUND'; throw e;
        }
        evidence.isDeleted = true;
        evidence.deletedAt = new Date();
        evidence.deletedBy = user._id;
        await evidence.save();
        return evidence;
    }

    async validate(evidenceId, user, { status, notes }) {
        if (!['approved', 'rejected'].includes(status)) {
            const e = new Error('VALIDATION_FAILED: status must be approved|rejected'); e.code = 'VALIDATION_FAILED'; throw e;
        }
        const evidence = await this.RemediationEvidence.findById(evidenceId);
        if (!evidence || evidence.isDeleted) {
            const e = new Error('EVIDENCE_NOT_FOUND'); e.code = 'EVIDENCE_NOT_FOUND'; throw e;
        }
        evidence.isValidated = status === 'approved';
        evidence.validationStatus = status;
        evidence.validatedBy = user._id;
        evidence.validatedAt = new Date();
        evidence.validationNotes = notes;
        await evidence.save();
        return evidence;
    }
}

module.exports = EvidenceService;
