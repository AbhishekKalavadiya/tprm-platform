/**
 * =============================================================================
 * Email Service - Send notifications using Nodemailer
 * =============================================================================
 * 
 * This service handles all outgoing email notifications.
 * It supports:
 * 1. Dynamic Tenant Configuration (from Database)
 * 2. System Fallback Configuration (from .env)
 * 3. Ethereal Email (Dev/Test fallback)
 * =============================================================================
 */

const nodemailer = require('nodemailer');
const mongoose = require('mongoose');

// Cache transporters to avoid recreating them constantly
// Key: tenantId (or 'system'/'test'), Value: { transporter, timestamp }
const transporterCache = new Map();
const CACHE_TTL = 1000 * 60 * 15; // 15 minutes

/**
 * Get or create an email transporter
 * @param {string} tenantId - Optional tenant ID to fetch specific config
 */
const getTransporter = async (tenantId = null) => {
    const cacheKey = tenantId || 'system';
    const cached = transporterCache.get(cacheKey);

    // Return cached transporter if valid
    if (cached && (Date.now() - cached.timestamp < CACHE_TTL)) {
        return cached.transporter;
    }

    let config = null;

    // 1. Try to fetch Tenant Configuration if tenantId is provided.
    // IMPORTANT: TenantConfig is a per-tenant singleton stored inside each
    // tenant DB — not the master. The previous implementation looked it up on
    // `mongoose.connection` (master), which always returned null, so user
    // email settings saved in Workflow Settings were silently ignored.
    // Here we resolve the correct tenant DB from the passed-in db name
    // (automation + assessment services both pass `this.db.name`, which is
    // the full DB name like `tenant_abc`).
    if (tenantId) {
        try {
            const tenantDb = mongoose.connection.useDb(tenantId, { useCache: true });
            const TenantConfigSchema = require('../models/TenantConfig').schema;
            const TenantConfig = tenantDb.models.TenantConfig
                || tenantDb.model('TenantConfig', TenantConfigSchema);

            // Singleton — always pick the most recently updated config doc
            // regardless of its stored `tenantId` value (legacy docs may be
            // missing it or hold the short id instead of the db name).
            const tenantConfig = await TenantConfig.findOne().sort({ updatedAt: -1 });

            if (tenantConfig && tenantConfig.emailSettings && tenantConfig.emailSettings.enabled) {
                config = {
                    host: tenantConfig.emailSettings.host,
                    port: tenantConfig.emailSettings.port,
                    secure: tenantConfig.emailSettings.secure,
                    auth: {
                        user: tenantConfig.emailSettings.user,
                        pass: tenantConfig.emailSettings.pass
                    },
                    from: tenantConfig.emailSettings.fromEmail ?
                        `"${tenantConfig.emailSettings.fromName || 'TPRM'}" <${tenantConfig.emailSettings.fromEmail}>` : null
                };
                console.log(`[Email] Using configuration for tenant: ${tenantId}`);
            }
        } catch (error) {
            console.error(`[Email] Error fetching tenant config for ${tenantId}:`, error);
            // Continue to fallback
        }
    }

    // 2. Fallback to System Environment Configuration
    if (!config && process.env.EMAIL_ENABLED === 'true' && process.env.SMTP_HOST) {
        config = {
            host: process.env.SMTP_HOST,
            port: process.env.SMTP_PORT || 587,
            secure: process.env.SMTP_SECURE === 'true',
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            },
            from: process.env.SMTP_FROM
        };
        console.log('[Email] Using system/env configuration');
    }

    let transporter;

    if (config) {
        // Create Real Transporter
        transporter = nodemailer.createTransport(config);

        // attach sender default to transporter object for easy access
        transporter.defaultFrom = config.from;
    } else {
        // 3. Fallback to Ethereal (Dev/Test)
        if (process.env.NODE_ENV !== 'production') {
            const testAccount = await nodemailer.createTestAccount();
            transporter = nodemailer.createTransport({
                host: 'smtp.ethereal.email',
                port: 587,
                secure: false,
                auth: {
                    user: testAccount.user,
                    pass: testAccount.pass
                }
            });
            transporter.isEthereal = true;
            console.log('[Email] Using Ethereal test account (No valid config found)');
            console.log(`[Email] Preview Url: https://ethereal.email/login`);
            console.log(`[Email] User: ${testAccount.user}`);
        } else {
            console.warn('[Email] Email configuration missing in PRODUCTION! Emails will not be sent.');
            return null;
        }
    }

    // Cache the transporter
    transporterCache.set(cacheKey, {
        transporter,
        timestamp: Date.now()
    });

    return transporter;
};

/**
 * Send an email
 * @param {Object} options - Email options
 * @param {string} options.to - Recipient email
 * @param {string} options.subject - Email subject
 * @param {string} options.text - Plain text body
 * @param {string} options.html - HTML body (optional)
 * @param {string} options.tenantId - Context tenant ID for dynamic config
 */
const sendEmail = async ({ to, subject, text, html, tenantId }) => {
    try {
        const transport = await getTransporter(tenantId);

        if (!transport) {
            return { success: false, error: 'Email service not configured' };
        }

        const mailOptions = {
            from: transport.defaultFrom || process.env.EMAIL_FROM || '"TPRM Platform" <noreply@tprm.local>',
            to,
            subject,
            text,
            html: html || text
        };

        const info = await transport.sendMail(mailOptions);

        if (transport.isEthereal) {
            console.log('📧 [Email] Sent (Ethereal)! Preview URL:', nodemailer.getTestMessageUrl(info));
        } else {
            console.log(`📧 [Email] Sent successfully to ${to} (ID: ${info.messageId})`);
        }

        return { success: true, messageId: info.messageId };
    } catch (error) {
        console.error('[Email] Send error:', error);
        return { success: false, error: error.message };
    }
};

// =============================================================================
// Email Templates
// =============================================================================

/**
 * Notify vendor that an assessment has been assigned
 */
const sendAssessmentAssigned = async (vendorEmail, vendorName, assessmentName, dueDate, actionLink, tenantId) => {
    const link = actionLink || `${process.env.FRONTEND_URL || 'http://localhost:3000'}/assessments`;
    return sendEmail({
        to: vendorEmail,
        subject: `New Assessment Assigned: ${assessmentName}`,
        tenantId,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #2c3e50;">New Assessment Assigned</h2>
                <p>Dear ${vendorName},</p>
                <p>You have been assigned a new assessment that requires your attention:</p>
                <div style="background: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
                    <p><strong>Assessment:</strong> ${assessmentName}</p>
                    <p><strong>Due Date:</strong> ${new Date(dueDate).toLocaleDateString()}</p>
                </div>
                <p>Please log in to the TPRM Portal to complete this assessment.</p>
                ${actionLink ? '<p><strong>First time? Set up your account here:</strong></p>' : ''}
                <a href="${link}" style="display: inline-block; background: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
                    ${actionLink ? 'Setup Account & View Assessment' : 'View Assessment'}
                </a>
                <p style="color: #666; margin-top: 30px; font-size: 12px;">This is an automated message from the TPRM Platform.</p>
            </div>
        `
    });
};

/**
 * Notify admin/risk manager that a vendor has submitted an assessment
 */
const sendAssessmentSubmitted = async (adminEmail, vendorName, assessmentName, tenantId) => {
    return sendEmail({
        to: adminEmail,
        subject: `Assessment Submitted: ${assessmentName}`,
        tenantId,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #28a745;">Assessment Submitted for Review</h2>
                <p>A vendor has submitted an assessment for your review:</p>
                <div style="background: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
                    <p><strong>Vendor:</strong> ${vendorName}</p>
                    <p><strong>Assessment:</strong> ${assessmentName}</p>
                    <p><strong>Submitted:</strong> ${new Date().toLocaleDateString()}</p>
                </div>
                <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/assessments" style="display: inline-block; background: #28a745; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Review Assessment</a>
                <p style="color: #666; margin-top: 30px; font-size: 12px;">This is an automated message from the TPRM Platform.</p>
            </div>
        `
    });
};

/**
 * Notify vendor that their assessment has been approved
 */
const sendAssessmentApproved = async (vendorEmail, vendorName, assessmentName, notes, tenantId) => {
    return sendEmail({
        to: vendorEmail,
        subject: `Assessment Approved: ${assessmentName}`,
        tenantId,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #28a745;">✓ Assessment Approved</h2>
                <p>Dear ${vendorName},</p>
                <p>Great news! Your assessment has been approved:</p>
                <div style="background: #d4edda; padding: 15px; border-radius: 5px; margin: 20px 0;">
                    <p><strong>Assessment:</strong> ${assessmentName}</p>
                    <p><strong>Status:</strong> Approved ✓</p>
                    ${notes ? `<p><strong>Notes:</strong> ${notes}</p>` : ''}
                </div>
                <p>Thank you for your cooperation.</p>
                <p style="color: #666; margin-top: 30px; font-size: 12px;">This is an automated message from the TPRM Platform.</p>
            </div>
        `
    });
};

/**
 * Notify vendor that their assessment has been rejected
 */
const sendAssessmentRejected = async (vendorEmail, vendorName, assessmentName, notes, tenantId) => {
    return sendEmail({
        to: vendorEmail,
        subject: `Assessment Requires Attention: ${assessmentName}`,
        tenantId,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #dc3545;">Assessment Requires Attention</h2>
                <p>Dear ${vendorName},</p>
                <p>Your assessment requires additional attention:</p>
                <div style="background: #f8d7da; padding: 15px; border-radius: 5px; margin: 20px 0;">
                    <p><strong>Assessment:</strong> ${assessmentName}</p>
                    <p><strong>Status:</strong> Needs Revision</p>
                    ${notes ? `<p><strong>Feedback:</strong> ${notes}</p>` : ''}
                </div>
                <p>Please log in to review the feedback and make necessary updates.</p>
                <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/assessments" style="display: inline-block; background: #dc3545; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">View Assessment</a>
                <p style="color: #666; margin-top: 30px; font-size: 12px;">This is an automated message from the TPRM Platform.</p>
            </div>
        `
    });
};

/**
 * Send vendor login credentials with assessment notification
 */
const sendVendorCredentials = async (vendorEmail, vendorName, assessmentName, tempPassword, loginUrl, tenantId) => {
    return sendEmail({
        to: vendorEmail,
        subject: `Action Required: Complete ${assessmentName}`,
        tenantId,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #2c3e50;">Vendor Assessment - Action Required</h2>
                <p>Dear ${vendorName},</p>
                <p>You have been assigned a vendor assessment that requires your completion:</p>
                
                <div style="background: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
                    <p><strong>Assessment:</strong> ${assessmentName}</p>
                </div>

                <h3 style="color: #2c3e50;">Your Login Credentials</h3>
                <div style="background: #e3f2fd; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #007bff;">
                    <p style="margin: 5px 0;"><strong>Email:</strong> ${vendorEmail}</p>
                    <p style="margin: 5px 0;"><strong>Temporary Password:</strong> <code style="background: #fff; padding: 5px 10px; border-radius: 3px; font-family: monospace; font-size: 14px;">${tempPassword}</code></p>
                </div>

                <p style="color: #dc3545; font-weight: bold;">⚠️ Important: Please change your password after first login for security.</p>

                <a href="${loginUrl}" style="display: inline-block; background: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; margin-top: 20px; font-weight: bold;">
                    Login & Complete Assessment
                </a>

                <p style="color: #666; margin-top: 30px; font-size: 12px;">
                    If you have any questions, please contact your relationship manager.<br/>
                    This is an automated message from the TPRM Platform.
                </p>
            </div>
        `
    });
};


/**
 * Notify user of a new in-app message
 */
const sendNewMessageNotification = async (recipientEmail, recipientName, assessmentName, senderName, messagePreview, tenantId) => {
    return sendEmail({
        to: recipientEmail,
        subject: `New Message regarding Assessment: ${assessmentName}`,
        tenantId,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #2c3e50;">New Message</h2>
                <p>Dear ${recipientName},</p>
                <p><strong>${senderName}</strong> has sent you a message regarding assessment <strong>${assessmentName}</strong>:</p>
                
                <div style="background: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #007bff;">
                    <p style="margin: 0; font-style: italic;">"${messagePreview}"</p>
                </div>

                <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/assessments" style="display: inline-block; background: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
                    View Conversation
                </a>
                
                <p style="color: #666; margin-top: 30px; font-size: 12px;">This is an automated message from the TPRM Platform.</p>
            </div>
        `
    });
};

module.exports = {
    sendEmail,
    sendAssessmentAssigned,
    sendAssessmentSubmitted,
    sendAssessmentApproved,
    sendAssessmentRejected,
    sendVendorCredentials,
    sendNewMessageNotification
};
