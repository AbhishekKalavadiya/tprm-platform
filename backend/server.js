/**
 * =============================================================================
 * TPRM Platform - Main Server Entry Point
 * =============================================================================
 * 
 * This is the main entry point for the backend API server.
 * It sets up Express, connects to MongoDB, and mounts all routes.
 * 
 * Tech Stack: Node.js + Express + MongoDB + JWT Authentication
 * =============================================================================
 */

// Load environment variables from .env file FIRST (before any other imports)
require('dotenv').config();

// Import required packages
const express = require('express');      // Web framework for Node.js
const cors = require('cors');            // Enable Cross-Origin Resource Sharing
const mongoose = require('mongoose');    // MongoDB object modeling tool
const path = require('path');            // Node.js path utilities

// Import route files (we'll create these next)
// Import route files (Vertical Slices)
const authRoutes = require('./src/modules/access_control/routes/auth.routes');
const userRoutes = require('./src/modules/access_control/routes/user.routes');
const vendorRoutes = require('./src/modules/vendors/routes/vendor.routes');
const assessmentRoutes = require('./src/modules/assessments/routes/assessment.routes');
const questionnaireRoutes = require('./src/modules/assessments/routes/questionnaire.routes');
const monitoringRoutes = require('./src/modules/monitoring/routes/monitoring.routes');

// Import middleware
const { auditLogger } = require('./middleware/auditLogger');

// =============================================================================
// Initialize Express Application
// =============================================================================
const app = express();

// =============================================================================
// Middleware Configuration
// =============================================================================

// 1. CORS Configuration (MUST BE FIRST)
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000').split(',')
    .map(o => o.trim().replace(/\/$/, ""));

console.log(`[CORS] Allowed Origins: ${allowedOrigins.join(', ')}`);

const corsOptions = {
    origin: function (origin, callback) {
        // Allow all if explicitly requested via env (Diagnostic mode)
        if (process.env.CORS_ALLOW_ALL === 'true') {
            return callback(null, true);
        }

        if (!origin) return callback(null, true);
        const normalizedOrigin = origin.replace(/\/$/, "");
        
        const isAllowed = 
            allowedOrigins.includes('*') || 
            allowedOrigins.includes(normalizedOrigin) || 
            normalizedOrigin.endsWith('.vercel.app');

        if (isAllowed) {
            callback(null, true);
        } else {
            console.warn(`[CORS] Blocked request from: ${origin}. If this should be allowed, update FRONTEND_URL or set CORS_ALLOW_ALL=true`);
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    optionsSuccessStatus: 200
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// 1.5. Diagnostic & Health Routes (BEFORE Database check)
app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        message: 'TPRM API Server is running',
        timestamp: new Date().toISOString()
    });
});

app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'TPRM API Server is live!',
        documentation: 'Use /api for API endpoints',
        healthCheck: '/api/health'
    });
});

app.get('/api/debug-cors', (req, res) => {
    res.json({
        success: true,
        env: process.env.NODE_ENV,
        allowedOrigins,
        receivedOrigin: req.headers.origin || 'None',
        headers: req.headers
    });
});

app.get('/api/db-status', async (req, res) => {
    const masterUri = process.env.MASTER_DB_URI;
    if (!masterUri) {
        return res.json({ success: false, message: 'MASTER_DB_URI is not defined' });
    }

    // Mask URI for safety
    const maskedUri = masterUri.replace(/\/\/.*:.*@/, "//***:***@");

    try {
        console.log('[Diagnostic] Attempting direct DB connection test...');
        const testConn = await mongoose.createConnection(masterUri, {
            serverSelectionTimeoutMS: 5000, // 5 second timeout
        }).asPromise();
        
        const state = testConn.readyState;
        await testConn.close();
        
        res.json({
            success: true,
            message: 'Direct connection test successful',
            uri: maskedUri,
            readyState: state,
            info: 'The database is reachable from Vercel.'
        });
    } catch (err) {
        console.error('[Diagnostic] Direct connection test failed:', err.message);
        res.json({
            success: false,
            message: 'Direct connection test failed',
            uri: maskedUri,
            error: err.message,
            code: err.code,
            suggestion: err.message.includes('timeout') ? 'Check Atlas IP Whitelist (allow 0.0.0.0/0)' : 'Check authentication credentials'
        });
    }
});

// 2. Database Connection Middleware (Ensure connection before PROTECTED routes)
const { getMasterConnection } = require('./config/masterDb');
app.use(async (req, res, next) => {
    try {
        // Set a timeout for DB connection to avoid Vercel Function Timeout (usually 10s default)
        const connectionPromise = getMasterConnection();
        const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Database connection timeout (10s)')), 10000)
        );

        await Promise.race([connectionPromise, timeoutPromise]);
        next();
    } catch (err) {
        console.error('❌ Master Database connection error:', err.message);
        
        // Explicitly set CORS headers on error response in case middleware was bypassed or failed
        const origin = req.headers.origin;
        if (origin) {
            res.setHeader('Access-Control-Allow-Origin', origin);
            res.setHeader('Access-Control-Allow-Credentials', 'true');
        }

        res.status(500).json({
            success: false,
            message: 'Database connection failed. Ensure your Atlas IP Whitelist allows all (0.0.0.0/0) for Vercel.',
            error: process.env.NODE_ENV === 'development' ? err.message : 'Database offline'
        });
    }
});

// 3. Body Parsing & Static Files
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(auditLogger);

// =============================================================================
// API Routes
// =============================================================================

// 4. Mount route handlers
// Each route file handles a specific resource/feature

// Mount route handlers (Vertical Slices)
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/profile', require('./src/modules/access_control/routes/profile.routes'));
app.use('/api/vendors', vendorRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/questionnaires', questionnaireRoutes);
app.use('/api/cm', monitoringRoutes); // CM Module (Maps from legacy /api/cm)

// Platform Modules
app.use('/api/admin', require('./src/modules/admin/routes/admin.routes'));
app.use('/api/tenants', require('./src/modules/admin/routes/tenant.routes'));
app.use('/api/tenant-config', require('./src/modules/admin/routes/tenantConfig.routes'));

// Shared Modules
app.use('/api/audit-logs', require('./src/modules/shared/routes/audit.routes'));
app.use('/api/dashboard', require('./src/modules/shared/routes/dashboard.routes'));
app.use('/api/upload', require('./src/modules/shared/routes/upload.routes'));
app.use('/api/notifications', require('./src/modules/shared/routes/notification.routes'));
app.use('/api/custom-attributes', require('./src/modules/shared/routes/attribute.routes'));
app.use('/api/search', require('./src/modules/shared/routes/search.routes'));
app.use('/api/reports', require('./src/modules/shared/routes/reports.routes'));

// Workflow & Integration
app.use('/api/automation', require('./src/modules/workflow/routes/automation.routes'));
app.use('/api/workflow-config', require('./src/modules/workflow/routes/workflowConfig.routes'));
app.use('/api/cm-connectors', require('./src/modules/integration/routes/connector.routes'));
app.use('/api/assessment-messages', require('./src/modules/assessments/routes/message.routes'));
app.use('/api/security-domains', require('./src/modules/assessments/routes/securityDomain.routes'));
app.use('/api/trust-cards', require('./src/modules/assessments/routes/trustCard.routes'));

// Risk Management Module
app.use('/api/risks', require('./src/modules/risks/routes/risk.routes'));
app.use('/api/risk-config', require('./src/modules/risks/routes/riskConfig.routes'));
app.use('/api/admin/remediation-sla', require('./src/modules/risks/routes/slaConfig.routes'));
app.use('/api/remediation-templates', require('./src/modules/risks/routes/remediationTemplate.routes'));

// LLM Validation Module (feature-flagged)
if (process.env.LLM_VALIDATION_ENABLED === 'true') {
    app.use('/api/assessments/:id/llm-validation', require('./src/modules/llm_validation/routes/validation.routes'));
    app.use('/api/assessments/:id/evidence', require('./src/modules/llm_validation/routes/evidence.routes'));
    console.log('[LLM-Validation] Routes registered (+ Evidence Intelligence)');
} else {
    console.log('[LLM-Validation] Disabled (LLM_VALIDATION_ENABLED != true)');
}

// =============================================================================
// Error Handling Middleware
// =============================================================================

// 404 Handler - Route not found
app.use((req, res, next) => {
    res.status(404).json({
        success: false,
        message: `Route ${req.originalUrl} not found`
    });
});

// Global Error Handler - Catches all errors
app.use((err, req, res, next) => {
    console.error('Error:', err.stack);

    res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || 'Internal Server Error',
        // Only show stack trace in development
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});

// =============================================================================
// Database Connection & Server Start
// =============================================================================

const { closeAllTenantConnections } = require('./config/dbManager');

// Initialize other services (Skip in Vercel/Serverless to avoid timeouts/leaks)
if (!process.env.VERCEL) {
    console.log('🔄 Initializing background services (Non-Vercel environment)...');
    try {
        const lifecycleAutomationScheduler = require('./src/modules/workflow/services/lifecycleAutomationScheduler');
        lifecycleAutomationScheduler.initialize();
    } catch (err) {
        console.warn('⚠️ Lifecycle Scheduler initialization skipped:', err.message);
    }

    try {
        const cmScheduler = require('./src/modules/monitoring/services/cmScheduler');
        cmScheduler.initScheduler();
    } catch (err) {
        console.warn('⚠️ CM Scheduler initialization skipped:', err.message);
    }

    try {
        const assessmentReminderService = require('./src/modules/assessments/services/assessmentReminderService');
        assessmentReminderService.start();
    } catch (err) {
        console.warn('⚠️ Assessment Reminder Service initialization skipped:', err.message);
    }

    try {
        require('./src/modules/risks/jobs/remediationSLACheck').start();
    } catch (err) {
        console.warn('⚠️ Remediation SLA cron initialization skipped:', err.message);
    }

    // Reassessment Cron
    try {
        const startReassessmentCron = require('./src/modules/assessments/services/reassessmentCron');
        startReassessmentCron();
    } catch (err) {
        console.warn('⚠️ Reassessment Cron initialization skipped:', err.message);
    }

    // LLM Validation Cleanup Cron (daily at 02:00)
    if (process.env.LLM_VALIDATION_ENABLED === 'true') {
        try {
            const cron = require('node-cron');
            const CleanupService = require('./src/modules/llm_validation/services/cleanup.service');
            cron.schedule('0 2 * * *', () => {
                console.log('[LLM-Cleanup] Running daily cleanup...');
                CleanupService.runForAllTenants().catch(err => {
                    console.error('[LLM-Cleanup] Cron failed:', err.message);
                });
            });
            console.log('[LLM-Validation] Cleanup cron scheduled (daily 02:00)');
        } catch (err) {
            console.warn('⚠️ LLM Cleanup Cron initialization skipped:', err.message);
        }
    }
} else {
    console.log('ℹ️ Running on Vercel: Background schedulers disabled.');
}

// Start local server if not running in a serverless environment (like Vercel)
let server;
if (process.env.NODE_ENV !== 'production' || !process.env.VERCEL) {
    const port = process.env.PORT || 5002;
    server = app.listen(port, () => {
        console.log(`🚀 Server running on http://localhost:${port}`);
    });
}

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
    console.error('Unhandled Promise Rejection:', err);
});

// Graceful shutdown helper
const gracefulShutdown = async (signal) => {
    console.log(`${signal} received. Shutting down...`);
    if (server) server.close();
    await closeAllTenantConnections();
    process.exit(0);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
// Nodemon on Windows sends SIGHUP for restarts
process.once('SIGHUP', () => gracefulShutdown('SIGHUP'));

module.exports = app;
