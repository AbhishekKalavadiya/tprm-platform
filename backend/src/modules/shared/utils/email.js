/**
 * Email Utility
 * Simple email sending utility (can be extended with nodemailer or other services)
 */

const nodemailer = require('nodemailer');

/**
 * Send an email
 * @param {Object} options - Email options
 * @param {string} options.to - Recipient email
 * @param {string} options.subject - Email subject
 * @param {string} options.text - Plain text body
 * @param {string} options.html - HTML body
 */
async function sendEmail({ to, subject, text, html }) {
    // Check if email is enabled
    if (process.env.EMAIL_ENABLED !== 'true') {
        console.log(`[Email] Not configured - would send to: ${to}, subject: ${subject}`);
        return { success: false, message: 'Email service not enabled' };
    }

    try {
        // Create transporter (configure with your SMTP settings)
        const transporter = nodemailer.createTransporter({
            host: process.env.SMTP_HOST || 'smtp.gmail.com',
            port: process.env.SMTP_PORT || 587,
            secure: process.env.SMTP_SECURE === 'true',
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            }
        });

        // Send email
        const info = await transporter.sendMail({
            from: process.env.SMTP_FROM || process.env.SMTP_USER,
            to,
            subject,
            text,
            html
        });

        console.log(`[Email] Sent successfully to ${to}: ${info.messageId}`);
        return { success: true, messageId: info.messageId };

    } catch (error) {
        console.error(`[Email] Failed to send to ${to}:`, error.message);
        return { success: false, error: error.message };
    }
}

module.exports = {
    sendEmail
};
