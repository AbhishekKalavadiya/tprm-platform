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

// Enable CORS - Allow frontend to communicate with backend
// In production, you should restrict this to your frontend domain
// Enable CORS - Allow frontend to communicate with backend
// In production, you should restrict this to your frontend domain
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000').split(',').map(o => o.trim().replace(/\/$/, ""));

app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);
        
        // Normalize origin for comparison (remove trailing slash)
        const normalizedOrigin = origin.replace(/\/$/, "");

        // Determine if origin is allowed
        const isAllowed = 
            allowedOrigins.indexOf(normalizedOrigin) !== -1 || 
            allowedOrigins.includes('*') ||
            normalizedOrigin.endsWith('.vercel.app'); // Auto-allow Vercel subdomains for easier deployment

        if (isAllowed) {
            callback(null, true);
        } else {
            console.warn(`[CORS] Blocked request from origin: ${origin}. Allowed: ${allowedOrigins.join(', ')}`);
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    optionsSuccessStatus: 200
}));

// CORS Debug Route - visit /api/debug-cors to see backend config
app.get('/api/debug-cors', (req, res) => {
    res.json({
        success: true,
        env: process.env.NODE_ENV,
        allowedOrigins,
        receivedOrigin: req.headers.origin || 'None'
    });
});

// Parse incoming JSON requests (req.body will contain parsed JSON)
app.use(express.json());

// Parse URL-encoded form data
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Custom audit logging middleware - logs all API requests
app.use(auditLogger);

// =============================================================================
// API Routes
// =============================================================================

// Health check endpoint - useful for monitoring
app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        message: 'TPRM API Server is running',
        timestamp: new Date().toISOString()
    });
});

// Root endpoint - friendly welcome message
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'TPRM API Server is live!',
        documentation: 'Use /api for API endpoints',
        healthCheck: '/api/health'
    });
});

// Mount route handlers
// Each route file handles a specific resource/feature

// Mount route handlers (Vertical Slices)
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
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

// Workflow & Integration
app.use('/api/automation', require('./src/modules/workflow/routes/automation.routes'));
app.use('/api/cm-connectors', require('./src/modules/integration/routes/connector.routes'));
app.use('/api/assessment-messages', require('./src/modules/assessments/routes/message.routes'));

// Risk Management Module
app.use('/api/risks', require('./src/modules/risks/routes/risk.routes'));
app.use('/api/risk-config', require('./src/modules/risks/routes/riskConfig.routes'));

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

const PORT = process.env.PORT || 5000;
const { getMasterConnection } = require('./config/masterDb');
const { closeAllTenantConnections } = require('./config/dbManager');

const startServer = (port) => {
    app.listen(port, () => {
        console.log(`🚀 Server running on http://localhost:${port}`);
        console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
        console.log(`🗄️  Architecture: Database-Per-Tenant`);
    }).on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.error(`❌ Port ${port} is already in use. Please stop the other process.`);
            process.exit(1);
        } else {
            console.error('Server error:', err);
            process.exit(1);
        }
    });
};

// Initialize Master Database Connection
getMasterConnection()
    .then(() => {
        console.log('✅ Connected to Master Database');
        console.log('🔗 Tenant databases will be connected on-demand');

        // Initialize Lifecycle Automation Scheduler
        try {
            const lifecycleAutomationScheduler = require('./src/modules/workflow/services/lifecycleAutomationScheduler');
            lifecycleAutomationScheduler.initialize();
        } catch (err) {
            console.warn('⚠️ Lifecycle Scheduler initialization skipped:', err.message);
        }

        // Initialize CM Scheduler
        try {
            const cmScheduler = require('./src/modules/monitoring/services/cmScheduler');
            cmScheduler.initScheduler();
        } catch (err) {
            console.warn('⚠️ CM Scheduler initialization skipped:', err.message);
        }

        // Initialize Assessment Reminder Service
        try {
            const assessmentReminderService = require('./src/modules/assessments/services/assessmentReminderService');
            assessmentReminderService.start();
        } catch (err) {
            console.warn('⚠️ Assessment Reminder Service initialization skipped:', err.message);
        }

        const initialPort = process.env.PORT ? parseInt(process.env.PORT) : 5000;
        startServer(initialPort);
    })
    .catch((err) => {
        console.error('❌ Master Database connection error:', err.message);
        process.exit(1);
    });

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
    console.error('Unhandled Promise Rejection:', err);
    // Close server & exit process
    process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('SIGTERM received. Closing database connections...');
    await closeAllTenantConnections();
    process.exit(0);
});

process.on('SIGINT', async () => {
    console.log('\nSIGINT received. Closing database connections...');
    await closeAllTenantConnections();
    process.exit(0);
});

module.exports = app;
