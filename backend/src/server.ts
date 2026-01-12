/**
 * =============================================================================
 * TPRM Platform - Main Server Entry Point (TypeScript)
 * =============================================================================
 */

import dotenv from 'dotenv';
dotenv.config();

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import path from 'path';

// Import TypeScript routes
import {
    authRoutes,
    userRoutes,
    vendorRoutes,
    questionnaireRoutes,
    assessmentRoutes,
    auditLogRoutes,
    dashboardRoutes,
    uploadRoutes,
    notificationRoutes,
    tenantRoutes
} from './routes';

// Import middleware
import { auditLogger } from './middleware';

// =============================================================================
// Initialize Express Application
// =============================================================================
const app = express();

// =============================================================================
// Middleware Configuration
// =============================================================================

const allowedOrigins = [
    'http://localhost:3000',
    'http://localhost:3001',
    ...(process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(',').map(url => url.trim()) : [])
];

console.log('🔐 CORS Configuration:');
console.log('   Allowed Origins:', allowedOrigins);

app.use(cors({
    origin: allowedOrigins,
    credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use(auditLogger);

// =============================================================================
// API Routes
// =============================================================================

app.get('/api/health', (req: Request, res: Response) => {
    res.json({
        status: 'OK',
        message: 'TPRM API Server is running (TypeScript)',
        timestamp: new Date().toISOString()
    });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/vendors', vendorRoutes);
app.use('/api/questionnaires', questionnaireRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/audit-logs', auditLogRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/tenants', tenantRoutes);

// =============================================================================
// Error Handling Middleware
// =============================================================================

app.use((req: Request, res: Response, next: NextFunction) => {
    res.status(404).json({
        success: false,
        message: `Route ${req.originalUrl} not found`
    });
});

interface ErrorWithStatus extends Error {
    statusCode?: number;
}

app.use((err: ErrorWithStatus, req: Request, res: Response, next: NextFunction) => {
    console.error('Error:', err.stack);

    res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || 'Internal Server Error',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});

// =============================================================================
// Database Connection & Server Start
// =============================================================================

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/tprm_platform';

const startServer = (port: number): void => {
    const server = app.listen(port, () => {
        console.log(`🚀 Server running on http://localhost:${port}`);
        console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
        console.log(`🔷 TypeScript Mode: Active`);
    });

    server.on('error', (err: NodeJS.ErrnoException) => {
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
    .catch((err: Error) => {
        console.error('❌ MongoDB connection error:', err.message);
        process.exit(1);
    });

process.on('unhandledRejection', (err: Error) => {
    console.error('Unhandled Promise Rejection:', err);
    process.exit(1);
});

export default app;
