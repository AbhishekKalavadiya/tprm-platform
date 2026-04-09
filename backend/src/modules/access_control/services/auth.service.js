/**
 * =============================================================================
 * Auth Service (Access Control Module)
 * =============================================================================
 */

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { getMasterConnection } = require('../../../../config/masterDb');
const { createTenantDatabase, getTenantConnection } = require('../../../../config/dbManager');
const MasterTenantSchema = require('../../admin/models/MasterTenant');
const UserModelFactory = require('../models/User');

class AuthService {

    /**
     * Register a new Tenant and First Admin User
     * @param {Object} data - { name, email, password, companyName }
     */
    static async register(data) {
        const { name, email, password, companyName, role } = data;

        // 1. Validate Uniqueness in Master DB
        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.models.MasterTenant || masterConn.model('MasterTenant', MasterTenantSchema);

        // Generate Slug
        const finalCompanyName = companyName || `${name}'s Organization`;
        const slug = finalCompanyName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

        const existingTenant = await MasterTenant.findOne({ slug });
        if (existingTenant) {
            throw new Error('A company with this name already exists');
        }

        // 2. Create Master Tenant Record
        const databaseName = `tprm_${slug}`;
        const baseUri = process.env.TENANT_DB_BASE_URI || 'mongodb://localhost:27017/';

        const masterTenant = await MasterTenant.create({
            name: finalCompanyName,
            slug,
            contactEmail: email,
            adminEmail: email,
            databaseName,
            databaseUri: `${baseUri}${databaseName}`
        });

        // 3. Create Tenant Database & User
        await createTenantDatabase(slug); // Creates DB connection
        const tenantDb = await getTenantConnection(databaseName);

        const User = UserModelFactory(tenantDb);

        const user = await User.create({
            name,
            email,
            password,
            role: 'Administrator'
        });

        // 4. Generate Token
        const token = this.generateToken(user, masterTenant);

        return { user, tenant: masterTenant, token };
    }

    /**
     * Login User
     * Supports Scoped Login (if req.db exists) or Global Search
     */
    static async login(email, password, tenantContext = null) {
        // Option A: Tenant Context is known (Optimized)
        if (tenantContext && tenantContext.db) {
            return this.loginScoped(tenantContext.db, tenantContext.tenant, email, password);
        }

        // Option B: Global Search (Legacy/Convenience)
        return this.loginGlobal(email, password);
    }

    static async loginScoped(db, tenant, email, password) {
        const User = UserModelFactory(db);
        const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

        if (!user) {
            console.log(`[AUTH] No user found for ${email} in DB: ${db.name}`);
            return null;
        }
        if (!user.isActive) {
            console.log(`[AUTH] User ${email} found in DB: ${db.name} but isActive=false`);
            return null;
        }

        console.log(`[AUTH] User ${email} found in DB: ${db.name}, role: ${user.role}, checking password...`);
        console.log(`[AUTH] Password hash starts with: ${user.password ? user.password.substring(0, 10) : 'MISSING'}`);
        
        const isMatch = await user.matchPassword(password);
        console.log(`[AUTH] Password match result for ${email}: ${isMatch}`);
        
        if (!isMatch) return null;

        // Update last login timestamp
        user.lastLogin = new Date();
        await user.save({ validateModifiedOnly: true });

        const token = this.generateToken(user, tenant);
        return { user, tenant, token };
    }

    static async loginGlobal(email, password) {
        console.log(`[AUTH] === Global Login Search for: ${email} ===`);
        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.models.MasterTenant || masterConn.model('MasterTenant', MasterTenantSchema);
        const tenants = await MasterTenant.find({ isActive: true });
        
        console.log(`[AUTH] Searching across ${tenants.length} active tenant(s): ${tenants.map(t => t.databaseName).join(', ')}`);

        for (const tenant of tenants) {
            try {
                const db = await getTenantConnection(tenant.databaseName);
                const result = await this.loginScoped(db, tenant, email, password);
                if (result) {
                    console.log(`[AUTH] ✅ Login SUCCESS for ${email} in tenant: ${tenant.databaseName}`);
                    return result;
                }
            } catch (err) {
                console.error(`[AUTH] ❌ Error searching tenant ${tenant.databaseName}:`, err.message);
            }
        }
        console.log(`[AUTH] ❌ Login FAILED for ${email} — not found in any tenant`);
        return null;
    }

    static generateToken(user, tenant) {
        return jwt.sign(
            {
                id: user._id,
                tenantId: tenant._id,
                role: user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRE || '7d' }
        );
    }
}

module.exports = AuthService;
