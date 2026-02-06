/**
 * =============================================================================
 * Tenant Database Middleware
 * =============================================================================
 * Attaches the tenant's database connection to the request object.
 * Must be used AFTER the protect middleware.
 */

const { getTenantConnection } = require('../config/dbManager');
const { getMasterConnection } = require('../config/masterDb');
const MasterTenantSchema = require('../models/MasterTenant');

/**
 * Attach tenant database connection to request
 * Requires req.tenantId to be set (from protect middleware)
 */
const attachTenantDb = async (req, res, next) => {
    try {
        if (!req.tenantId) {
            return res.status(401).json({
                success: false,
                message: 'Tenant information missing. Please login again.'
            });
        }

        // Get master connection
        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

        // Find tenant in master database
        const tenant = await MasterTenant.findById(req.tenantId);

        if (!tenant) {
            return res.status(404).json({
                success: false,
                message: 'Tenant not found'
            });
        }

        if (!tenant.isActive) {
            return res.status(403).json({
                success: false,
                message: 'Tenant account has been deactivated'
            });
        }

        // Get tenant's dedicated database connection
        const tenantDb = await getTenantConnection(tenant.databaseName);

        // Attach to request
        req.tenantDb = tenantDb;
        req.tenant = tenant;
        req.databaseName = tenant.databaseName;

        next();
    } catch (error) {
        console.error('Tenant DB middleware error:', error);
        return res.status(500).json({
            success: false,
            message: 'Error connecting to tenant database',
            error: error.message
        });
    }
};

module.exports = {
    attachTenantDb
};
