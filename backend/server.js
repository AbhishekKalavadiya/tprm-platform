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
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const vendorRoutes = require('./routes/vendors');
const questionnaireRoutes = require('./routes/questionnaires');
const assessmentRoutes = require('./routes/assessments');
const auditLogRoutes = require('./routes/auditLogs');
const dashboardRoutes = require('./routes/dashboard');
const uploadRoutes = require('./routes/upload');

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
app.use(cors({
    origin: 'http://localhost:3000',  // React dev server URL
    credentials: true                  // Allow cookies/auth headers
}));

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

// Mount route handlers
// Each route file handles a specific resource/feature
app.use('/api/auth', authRoutes);              // Authentication (login, register)
app.use('/api/users', userRoutes);             // User management
app.use('/api/vendors', vendorRoutes);         // Vendor management
app.use('/api/questionnaires', questionnaireRoutes);  // Questionnaire templates
app.use('/api/assessments', assessmentRoutes); // Assessment workflows
app.use('/api/audit-logs', auditLogRoutes);    // Audit trail
app.use('/api/dashboard', dashboardRoutes);    // Dashboard statistics
app.use('/api/upload', uploadRoutes);          // File uploads
app.use('/api/notifications', require('./routes/notifications')); // Notifications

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
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/tprm_platform';

const startServer = (port) => {
    app.listen(port, () => {
        console.log(`🚀 Server running on http://localhost:${port}`);
        console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
    }).on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            const fallbackPort = port + 1;
            console.warn(`Port ${port} in use, trying fallback port ${fallbackPort}`);
            startServer(fallbackPort);
        } else {
            console.error('Server error:', err);
            process.exit(1);
        }
    });
};

mongoose.connect(MONGODB_URI)
    .then(() => {
        console.log('✅ Connected to MongoDB successfully');
        const initialPort = process.env.PORT ? parseInt(process.env.PORT) : 5000;
        startServer(initialPort);
    })
    .catch((err) => {
        console.error('❌ MongoDB connection error:', err.message);
        process.exit(1);
    });

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
    console.error('Unhandled Promise Rejection:', err);
    // Close server & exit process
    process.exit(1);
});

module.exports = app;
