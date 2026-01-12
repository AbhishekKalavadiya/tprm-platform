/**
 * =============================================================================
 * Models Index - Export all models from a single file
 * =============================================================================
 * 
 * This file exports all MongoDB models for easy importing elsewhere.
 * Usage: const { User, Vendor, Assessment } = require('./models');
 * =============================================================================
 */

const User = require('./User');
const Tenant = require('./Tenant');
const Vendor = require('./Vendor');
const Questionnaire = require('./Questionnaire');
const Assessment = require('./Assessment');
const AuditLog = require('./AuditLog');
const Notification = require('./Notification');

module.exports = {
    User,
    Tenant,
    Vendor,
    Questionnaire,
    Assessment,
    AuditLog,
    Notification
};
