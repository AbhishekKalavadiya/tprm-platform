/**
 * =============================================================================
 * Model Helper - Database-Per-Tenant Architecture
 * =============================================================================
 * 
 * Helper function to get models from tenant database.
 * This makes it easier to use models in routes without manually
 * calling req.tenantDb.model() everywhere.
 */

/**
 * Get a model from the tenant database
 * 
 * @param {Connection} tenantDb - Tenant database connection from req.tenantDb
 * @param {string} modelName - Name of the model (e.g., 'User', 'Vendor')
 * @param {Schema} schema - Mongoose schema (optional, uses existing if already registered)
 * @returns {Model} Mongoose model bound to tenant database
 */
const getTenantModel = (tenantDb, modelName, schema = null) => {
    try {
        // Try to get existing model first
        return tenantDb.model(modelName);
    } catch (error) {
        // Model doesn't exist, create it with schema
        if (schema) {
            return tenantDb.model(modelName, schema);
        }
        throw new Error(`Model ${modelName} not found and no schema provided`);
    }
};

/**
 * Get all common models from tenant database
 * 
 * @param {Request} req - Express request object (must have req.tenantDb)
 * @returns {Object} Object containing all models
 */
const getTenantModels = (req) => {
    if (!req.tenantDb) {
        throw new Error('req.tenantDb not found. Make sure protect middleware is used.');
    }

    // Load factoris
    const UserFactory = require('../../access_control/models/User');
    const VendorFactory = require('../../vendors/models/Vendor');
    const AssessmentFactory = require('../../assessments/models/Assessment');
    const QuestionnaireFactory = require('../../assessments/models/Questionnaire');
    const AuditLogFactory = require('../models/AuditLog');
    const NotificationFactory = require('../models/Notification');
    const AutomationRuleFactory = require('../../workflow/models/AutomationRule');
    const CustomAttributeModule = require('../models/CustomAttribute');
    const TenantConfigFactory = require('../models/TenantConfig');

    return {
        User: UserFactory(req.tenantDb),
        Vendor: VendorFactory(req.tenantDb),
        Assessment: AssessmentFactory(req.tenantDb),
        Questionnaire: QuestionnaireFactory(req.tenantDb),
        AuditLog: AuditLogFactory(req.tenantDb),
        Notification: NotificationFactory(req.tenantDb),
        AutomationRule: AutomationRuleFactory(req.tenantDb),
        CustomAttribute: CustomAttributeModule.CustomAttribute(req.tenantDb),
        AttributeGroup: CustomAttributeModule.AttributeGroup(req.tenantDb),
        TenantConfig: TenantConfigFactory(req.tenantDb)
    };
};

module.exports = {
    getTenantModel,
    getTenantModels
};
