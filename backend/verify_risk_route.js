/**
 * verify_risk_route.js
 * Verifies that the new /api/risks/assessment/:id route is correctly registered
 */
const express = require('express');
const request = require('supertest');
const router = require('./src/modules/risks/routes/risk.routes');

// Mock dependencies
jest.mock('./src/modules/risks/services/risk.service');
jest.mock('./src/security/middleware/TenantResolver', () => (req, res, next) => next());
jest.mock('./src/security/middleware/AuthGuard', () => ({
    AuthGuard: (req, res, next) => {
        req.user = { _id: 'test-user', role: 'Administrator' };
        next();
    },
    RequirePermission: (perm) => (req, res, next) => next()
}));

const app = express();
app.use(express.json());
app.use('/api/risks', router);

describe('Risk Routes - Assessment Filter', () => {
    it('should have the /assessment/:assessmentId route registered', async () => {
        const response = await request(app).get('/api/risks/assessment/test-assessment-id');
        // We expect a 200 if the service call (mocked) succeeds
        expect(response.status).not.toBe(404);
    });
});
