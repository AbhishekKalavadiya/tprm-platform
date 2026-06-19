/**
 * Automation Service
 * Evaluates automation rules and executes configured actions
 */

const mongoose = require('mongoose');
const emailService = require('../../shared/utils/emailService');
const { getTenantConnection } = require('../../../../config/dbManager');

class AutomationService {
    constructor() {
        // No local transporter init needed
    }

    /**
     * Trigger automation rules for a specific event
     */
    async triggerRules(triggerType, entityData, tenantDbName) {
        try {
            const tenantDb = await getTenantConnection(tenantDbName);
            const AutomationRuleSchema = require('../models/AutomationRule').schema;
            const AutomationRule = tenantDb.models.AutomationRule || tenantDb.model('AutomationRule', AutomationRuleSchema);

            // Find active rules for this trigger type
            const rules = await AutomationRule.find({
                isActive: true,
                'trigger.type': triggerType
            });

            console.log(`[Automation] Found ${rules.length} rules for trigger: ${triggerType}`);

            for (const rule of rules) {
                try {
                    // Check if rule should execute
                    if (await this.shouldExecuteRule(rule, entityData, tenantDb)) {
                        await this.executeRule(rule, entityData, tenantDb, tenantDbName);
                    }
                } catch (error) {
                    console.error(`[Automation] Error executing rule ${rule.name}:`, error);
                    rule.lastError = error.message;
                    await rule.save();
                }
            }

        } catch (error) {
            console.error('[Automation] Error triggering rules:', error);
        }
    }

    /**
     * Check if rule conditions are met
     */
    async shouldExecuteRule(rule, entityData, tenantDb) {
        // Check cooldown period
        if (rule.cooldownMinutes > 0 && rule.lastExecuted) {
            const minutesSinceExecution = (new Date() - rule.lastExecuted) / (1000 * 60);
            if (minutesSinceExecution < rule.cooldownMinutes) {
                console.log(`[Automation] Rule ${rule.name} in cooldown period`);
                return false;
            }
        }

        // Evaluate conditions
        if (rule.trigger.conditions && rule.trigger.conditions.length > 0) {
            for (const condition of rule.trigger.conditions) {
                if (!this.evaluateCondition(condition, entityData)) {
                    return false;
                }
            }
        }

        return true;
    }

    /**
     * Evaluate a single condition
     */
    evaluateCondition(condition, entityData) {
        const fieldValue = this.getNestedValue(entityData, condition.field);
        const { operator, value } = condition;

        switch (operator) {
            case 'equals':
                return fieldValue == value;
            case 'not_equals':
                return fieldValue != value;
            case 'greater_than':
                return Number(fieldValue) > Number(value);
            case 'less_than':
                return Number(fieldValue) < Number(value);
            case 'contains':
                return String(fieldValue).includes(value);
            case 'in':
                return Array.isArray(value) && value.includes(fieldValue);
            case 'exists':
                return fieldValue !== null && fieldValue !== undefined;
            default:
                return false;
        }
    }

    /**
     * Get nested object value by path (e.g., 'contract.value')
     */
    getNestedValue(obj, path) {
        return path.split('.').reduce((current, key) => current?.[key], obj);
    }

    /**
     * Execute all actions in a rule
     */
    async executeRule(rule, entityData, tenantDb, tenantId) {
        console.log(`[Automation] Executing rule: ${rule.name}`);

        for (const action of rule.actions) {
            try {
                await this.executeAction(action, entityData, tenantDb, tenantId);
            } catch (error) {
                console.error(`[Automation] Error executing action ${action.type}:`, error);
                throw error;
            }
        }

        // Update rule execution tracking
        rule.lastExecuted = new Date();
        rule.executionCount += 1;
        rule.lastError = null;
        await rule.save();

        console.log(`[Automation] Rule ${rule.name} executed successfully`);
    }

    /**
     * Execute a single action
     */
    async executeAction(action, entityData, tenantDb, tenantId) {
        const { type, config } = action;

        switch (type) {
            case 'send_email':
                await this.sendEmailAction(config, entityData, tenantId);
                break;

            case 'update_field':
                await this.updateFieldAction(config, entityData, tenantDb);
                break;

            case 'create_assessment':
                await this.createAssessmentAction(config, entityData, tenantDb);
                break;

            case 'change_status':
                await this.changeStatusAction(config, entityData, tenantDb);
                break;

            case 'assign_user':
                await this.assignUserAction(config, entityData, tenantDb);
                break;

            case 'archive_vendor':
                await this.archiveVendorAction(config, entityData, tenantDb);
                break;

            case 'send_notification':
                await this.sendNotificationAction(config, entityData, tenantDb);
                break;

            case 'webhook':
                await this.webhookAction(config, entityData);
                break;

            default:
                console.warn(`[Automation] Unknown action type: ${type}`);
        }
    }

    /**
     * Action: Send Email
     */
    async sendEmailAction(config, entityData, tenantId) {
        const { to, subject, body, template } = config;

        // Resolve dynamic recipient (supports {{vendor.contactEmail}}, {{assignedTo.email}}, etc.)
        const resolvedTo = this.replaceTemplateVars(to, entityData);

        if (!resolvedTo || !resolvedTo.includes('@')) {
            console.warn(`[Automation] Email skipped — could not resolve recipient: "${to}" → "${resolvedTo}"`);
            return;
        }

        // Replace template variables
        const replacedSubject = this.replaceTemplateVars(subject, entityData);
        const replacedBody = this.replaceTemplateVars(body || template, entityData);

        await emailService.sendEmail({
            to: resolvedTo,
            subject: replacedSubject,
            html: replacedBody,
            tenantId
        });

        console.log(`[Automation] Email action triggered to ${resolvedTo}`);
    }

    /**
     * Action: Update Field
     */
    async updateFieldAction(config, entityData, tenantDb) {
        const { model, field, value } = config;
        const Model = tenantDb.model(model);

        const entity = await Model.findById(entityData._id);
        if (!entity) {
            throw new Error(`${model} not found`);
        }

        // Set field value (supports nested fields)
        this.setNestedValue(entity, field, value);
        await entity.save();

        console.log(`[Automation] Updated ${model}.${field} to ${value}`);
    }

    /**
     * Action: Create Assessment
     */
    async createAssessmentAction(config, entityData, tenantDb) {
        const Assessment = tenantDb.models.Assessment || require('../../assessments/models/Assessment')(tenantDb);

        const assessmentData = {
            vendorId: entityData._id,
            type: config.assessmentType || 'Security Assessment',
            status: 'Not Started',
            dueDate: config.dueDate ? new Date(config.dueDate) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            assignedTo: config.assignedTo
        };

        const assessment = new Assessment(assessmentData);
        await assessment.save();

        console.log(`[Automation] Created assessment for vendor ${entityData._id}`);
    }

    /**
     * Action: Change Status
     */
    async changeStatusAction(config, entityData, tenantDb) {
        const { model, newStatus } = config;
        const Model = tenantDb.models[model] || (() => {
            if (model === 'Vendor') return require('../../vendors/models/Vendor')(tenantDb);
            if (model === 'Assessment') return require('../../assessments/models/Assessment')(tenantDb);
            return tenantDb.model(model);
        })();

        const entity = await Model.findById(entityData._id);
        if (!entity) {
            throw new Error(`${model} not found`);
        }

        entity.status = newStatus;
        await entity.save();

        console.log(`[Automation] Changed ${model} status to ${newStatus}`);
    }

    /**
     * Action: Assign User
     */
    async assignUserAction(config, entityData, tenantDb) {
        const { model, field, userId } = config;
        const Model = tenantDb.models[model] || (() => {
            if (model === 'Vendor') return require('../../vendors/models/Vendor')(tenantDb);
            if (model === 'Assessment') return require('../../assessments/models/Assessment')(tenantDb);
            return tenantDb.model(model);
        })();

        const entity = await Model.findById(entityData._id);
        if (!entity) {
            throw new Error(`${model} not found`);
        }

        entity[field] = userId;
        await entity.save();

        console.log(`[Automation] Assigned user ${userId} to ${model}.${field}`);
    }

    /**
     * Action: Archive Vendor
     */
    async archiveVendorAction(config, entityData, tenantDb) {
        const Vendor = tenantDb.models.Vendor || require('../../vendors/models/Vendor')(tenantDb);

        const vendor = await Vendor.findById(entityData._id);
        if (!vendor) {
            throw new Error('Vendor not found');
        }

        vendor.status = 'Offboarded';
        vendor.isActive = false;
        await vendor.save();

        console.log(`[Automation] Archived vendor ${vendor.name}`);
    }

    /**
     * Action: Send Notification
     */
    async sendNotificationAction(config, entityData, tenantDb) {
        const Notification = tenantDb.models.Notification || require('../../shared/models/Notification')(tenantDb);

        const notification = new Notification({
            userId: config.userId,
            title: this.replaceTemplateVars(config.title, entityData),
            message: this.replaceTemplateVars(config.message, entityData),
            type: config.notificationType || 'SYSTEM',
            resourceType: config.resourceType,
            resourceId: entityData._id
        });

        await notification.save();

        console.log(`[Automation] Created notification for user ${config.userId}`);
    }

    /**
     * Action: Webhook
     */
    async webhookAction(config, entityData) {
        const { url, method, headers, body } = config;

        const response = await fetch(url, {
            method: method || 'POST',
            headers: headers || { 'Content-Type': 'application/json' },
            body: JSON.stringify(body || entityData)
        });

        if (!response.ok) {
            throw new Error(`Webhook failed: ${response.statusText}`);
        }

        console.log(`[Automation] Webhook called: ${url}`);
    }

    /**
     * Replace template variables like {{vendor.name}}
     */
    replaceTemplateVars(template, data) {
        if (!template) return '';

        return template.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
            return this.getNestedValue(data, path.trim()) || match;
        });
    }

    /**
     * Set nested object value by path
     */
    setNestedValue(obj, path, value) {
        const keys = path.split('.');
        const lastKey = keys.pop();
        const target = keys.reduce((current, key) => {
            if (!current[key]) current[key] = {};
            return current[key];
        }, obj);
        target[lastKey] = value;
    }
}

// Create singleton instance
const automationService = new AutomationService();

module.exports = automationService;
