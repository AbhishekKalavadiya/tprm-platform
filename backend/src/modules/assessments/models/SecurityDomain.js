/**
 * =============================================================================
 * SecurityDomain Model
 * =============================================================================
 *
 * Admin-configurable security domains used to categorize questionnaire questions
 * and structure Vendor Trust Card summaries.
 *
 * Factory function to register on a specific Tenant Connection.
 */

const mongoose = require('mongoose');

const SecurityDomainSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, maxlength: 500, default: '' },
    icon: { type: String, default: 'Shield' }, // Lucide icon name
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

SecurityDomainSchema.index({ order: 1 });
SecurityDomainSchema.index({ name: 1 }, { unique: true });

const SecurityDomainFactory = (connection) => {
    if (connection.models.SecurityDomain) {
        return connection.models.SecurityDomain;
    }
    return connection.model('SecurityDomain', SecurityDomainSchema);
};

SecurityDomainFactory.schema = SecurityDomainSchema;

module.exports = SecurityDomainFactory;
