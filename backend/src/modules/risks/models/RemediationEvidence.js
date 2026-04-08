/**
 * =============================================================================
 * RemediationEvidence Model
 * =============================================================================
 * Stores metadata about files uploaded as remediation evidence.
 * Actual files live on disk (or S3 later) — fileUrl points to them.
 */
const mongoose = require('mongoose');

const RemediationEvidenceSchema = new mongoose.Schema({
    evidenceId: { type: String, required: true, unique: true, index: true },
    riskId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Risk',
        required: true,
        index: true
    },

    evidenceType: {
        type: String,
        required: true,
        enum: ['screenshot', 'document', 'config_file', 'certificate', 'log', 'other']
    },
    fileName: { type: String, required: true, trim: true },
    fileUrl: { type: String, required: true },
    fileSize: { type: Number, required: true },
    mimeType: { type: String, required: true },

    description: { type: String, maxlength: 1000 },
    uploadedAt: { type: Date, default: Date.now },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    isValidated: { type: Boolean, default: false, index: true },
    validatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    validatedAt: { type: Date },
    validationNotes: { type: String, maxlength: 2000 },
    validationStatus: {
        type: String,
        enum: ['pending', 'approved', 'rejected'],
        default: 'pending',
        index: true
    },

    remediationStepIndex: { type: Number },

    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

RemediationEvidenceSchema.index({ riskId: 1, isDeleted: 1 });
RemediationEvidenceSchema.index({ uploadedBy: 1 });

RemediationEvidenceSchema.statics.generateEvidenceId = async function () {
    const year = new Date().getFullYear();
    const prefix = `EVD-${year}-`;
    const last = await this.findOne({ evidenceId: { $regex: `^${prefix}` } })
        .sort({ evidenceId: -1 }).lean();
    const next = last ? parseInt(last.evidenceId.split('-')[2], 10) + 1 : 1;
    return `${prefix}${String(next).padStart(5, '0')}`;
};

const RemediationEvidenceFactory = (connection) => {
    if (connection.models.RemediationEvidence) {
        return connection.models.RemediationEvidence;
    }
    return connection.model('RemediationEvidence', RemediationEvidenceSchema);
};

RemediationEvidenceFactory.schema = RemediationEvidenceSchema;

module.exports = RemediationEvidenceFactory;
