/**
 * =============================================================================
 * Tenant Resolver Middleware (Security Gate 1)
 * =============================================================================
 * 
 * Responsibilities:
 * 1. Identify Tenant context from Header (x-tenant-id)
 * 2. Resolve Database Connection
 * 3. Attach `req.db` (Scoped Database Connection)
 * 4. Attach `req.tenant` (Tenant Metadata)
 * 
 * This MUST be the first middleware in the chain for tenant-scoped routes.
 */

const { getMasterConnection } = require('../../../config/masterDb');
const { getTenantConnection } = require('../../../config/dbManager');
const MasterTenantSchema = require('../../modules/admin/models/MasterTenant');

const TenantResolver = async (req, res, next) => {
    try {
        // 1. Identify Tenant
        const tenantId = req.headers['x-tenant-id'];

        if (!tenantId) {
            // If no tenant context, we cannot proceed for tenant-scoped routes
            return res.status(400).json({
                success: false,
                message: 'Missing Tenant Context (x-tenant-id header)'
            });
        }

        // 2. Validate Tenant against Master DB
        const masterConn = await getMasterConnection();
        // Check if model already exists to avoid recompilation error
        const MasterTenant = masterConn.models.MasterTenant || masterConn.model('MasterTenant', MasterTenantSchema);

        const tenant = await MasterTenant.findOne({ _id: tenantId, isActive: true });

        if (!tenant) {
            return res.status(404).json({
                success: false,
                message: 'Tenant not found or inactive'
            });
        }

        // 3. Resolve Tenant Database
        const tenantDb = await getTenantConnection(tenant.databaseName);

        // 4. Attach Context to Request
        req.db = tenantDb;       // The Scoped DB Connection
        req.tenant = tenant;     // The Tenant Metadata
        req.tenantId = tenant._id; // The Tenant ID string/objectId

        // Log for debugging (remove in prod)
        // console.log(`[TenantResolver] Resolved: ${tenant.name} (${tenant.databaseName})`);

        next();

    } catch (error) {
        console.error('[TenantResolver] Critical Error:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal Server Error during Tenant Resolution'
        });
    }
};

module.exports = TenantResolver;
