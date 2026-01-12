/**
 * =============================================================================
 * Email Service - Send notifications using Nodemailer
 * =============================================================================
 * 
 * This service handles all outgoing email notifications.
 * Configure SMTP settings in .env file.
 * 
 * For development/testing, we use Ethereal (fake SMTP).
 * For production, configure a real SMTP provider (SendGrid, Mailgun, etc.)
 * =============================================================================
 */

const nodemailer = require('nodemailer');

// Create reusable transporter
let transporter;

/**
 * Initialize the email transporter
 * Uses Ethereal for dev/testing, real SMTP for production
 */
const initTransporter = async () => {
    if (transporter) return transporter;

    if (process.env.NODE_ENV === 'production' && process.env.SMTP_HOST) {
        // Production: Use configured SMTP
        transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: process.env.SMTP_PORT || 587,
            secure: process.env.SMTP_SECURE === 'true',
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            }
        });
    } else {
        // Development: Use Ethereal (fake SMTP for testing)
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
        console.log('📧 Email: Using Ethereal test account');
        console.log(`   Preview emails at: https://ethereal.email/login`);
        console.log(`   User: ${testAccount.user}`);
    }

    return transporter;
};

/**
 * Send an email
 * @param {Object} options - Email options
 * @param {string} options.to - Recipient email
 * @param {string} options.subject - Email subject
 * @param {string} options.text - Plain text body
 * @param {string} options.html - HTML body (optional)
 */
const sendEmail = async ({ to, subject, text, html }) => {
    try {
        const transport = await initTransporter();

        const mailOptions = {
            from: process.env.EMAIL_FROM || '"TPRM Platform" <noreply@tprm.local>',
            to,
            subject,
            text,
            html: html || text
        };

        const info = await transport.sendMail(mailOptions);

        // For Ethereal, log the preview URL
        if (process.env.NODE_ENV !== 'production') {
            console.log('📧 Email sent! Preview URL:', nodemailer.getTestMessageUrl(info));
        }

        return { success: true, messageId: info.messageId };
    } catch (error) {
        console.error('Email send error:', error);
        return { success: false, error: error.message };
    }
};

// =============================================================================
// Email Templates
// =============================================================================

/**
 * Notify vendor that an assessment has been assigned
 */
const sendAssessmentAssigned = async (vendorEmail, vendorName, assessmentName, dueDate, actionLink) => {
    const link = actionLink || 'http://localhost:3000/assessments';
    return sendEmail({
        to: vendorEmail,
        subject: `New Assessment Assigned: ${assessmentName}`,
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
const sendAssessmentSubmitted = async (adminEmail, vendorName, assessmentName) => {
    return sendEmail({
        to: adminEmail,
        subject: `Assessment Submitted: ${assessmentName}`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #28a745;">Assessment Submitted for Review</h2>
                <p>A vendor has submitted an assessment for your review:</p>
                <div style="background: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
                    <p><strong>Vendor:</strong> ${vendorName}</p>
                    <p><strong>Assessment:</strong> ${assessmentName}</p>
                    <p><strong>Submitted:</strong> ${new Date().toLocaleDateString()}</p>
                </div>
                <a href="http://localhost:3000/assessments" style="display: inline-block; background: #28a745; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Review Assessment</a>
                <p style="color: #666; margin-top: 30px; font-size: 12px;">This is an automated message from the TPRM Platform.</p>
            </div>
        `
    });
};

/**
 * Notify vendor that their assessment has been approved
 */
const sendAssessmentApproved = async (vendorEmail, vendorName, assessmentName, notes) => {
    return sendEmail({
        to: vendorEmail,
        subject: `Assessment Approved: ${assessmentName}`,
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
const sendAssessmentRejected = async (vendorEmail, vendorName, assessmentName, notes) => {
    return sendEmail({
        to: vendorEmail,
        subject: `Assessment Requires Attention: ${assessmentName}`,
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
                <a href="http://localhost:3000/assessments" style="display: inline-block; background: #dc3545; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">View Assessment</a>
                <p style="color: #666; margin-top: 30px; font-size: 12px;">This is an automated message from the TPRM Platform.</p>
            </div>
        `
    });
};

/**
 * Send vendor login credentials with assessment notification
 */
const sendVendorCredentials = async (vendorEmail, vendorName, assessmentName, tempPassword, loginUrl) => {
    return sendEmail({
        to: vendorEmail,
        subject: `Action Required: Complete ${assessmentName}`,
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

module.exports = {
    sendEmail,
    sendAssessmentAssigned,
    sendAssessmentSubmitted,
    sendAssessmentApproved,
    sendAssessmentRejected,
    sendVendorCredentials
};
