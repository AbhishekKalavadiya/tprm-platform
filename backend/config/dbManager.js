/**
 * =============================================================================
 * Multi-Tenant Database Connection Manager
 * =============================================================================
 * Manages database connections for multiple tenants.
 * Each tenant gets their own isolated MongoDB database.
 */

const mongoose = require('mongoose');

// Store active tenant database connections
const tenantConnections = new Map();

/**
 * Get tenant database connection
 * Creates new connection if doesn't exist (lazy loading)
 * 
 * @param {string} databaseName - Name of tenant's database (e.g., 'tprm_acme')
 * @returns {Connection} Mongoose connection to tenant database
 */
const getTenantConnection = async (databaseName) => {
    // 1. Check if connection exists
    if (tenantConnections.has(databaseName)) {
        const connection = tenantConnections.get(databaseName);

        // If connected, return it
        if (connection.readyState === 1) {
            return connection;
        }

        // If connecting (2), wait for it to be ready
        if (connection.readyState === 2) {
            console.log(`⏳ Waiting for existing connection to ${databaseName}...`);
            return connection.asPromise().then(() => connection);
        }

        // If disconnected/disconnecting (0 or 3), might want to remove and recreate
        // But for now, let's just proceed to recreate if not ready/connecting
    }

    // 2. Create new connection
    let baseUri = process.env.TENANT_DB_BASE_URI;
    
    // Auto-derive from MASTER_DB_URI if missing (critical for Vercel/Atlas)
    if (!baseUri && process.env.MASTER_DB_URI) {
        try {
            // Remove the database name and trailing slash/params if needed
            // For SRV: mongodb+srv://user:pass@cluster.net/dbname?params
            const masterUri = process.env.MASTER_DB_URI;
            if (masterUri.startsWith('mongodb+srv://')) {
                // mongodb+srv is special - we just need the host part
                const urlObj = new URL(masterUri);
                baseUri = `mongodb+srv://${urlObj.username}:${urlObj.password}@${urlObj.host}/`;
            } else {
                // Standard mongodb://
                baseUri = masterUri.substring(0, masterUri.lastIndexOf('/') + 1);
            }
            console.log(`ℹ️ Derived tenant base URI from MASTER_DB_URI`);
        } catch (e) {
            console.warn(`⚠️ Failed to derive tenant URI: ${e.message}`);
        }
    }

    // Final fallback
    baseUri = baseUri || 'mongodb://localhost:27017/';
    const tenantUri = `${baseUri}${databaseName}`;

    console.log(`🔗 Creating connection to tenant database: ${databaseName}`);

    // Mongoose 6+ createConnection returns Connection immediately
    const connection = mongoose.createConnection(tenantUri, {
        // Options
        authSource: 'admin', // often needed for local/docker setups if auth enabled
        serverSelectionTimeoutMS: 5000, // Fail fast if DB down
    });

    // Cache immediately to handle race conditions (otherreqs will see readyState=2)
    tenantConnections.set(databaseName, connection);

    // 3. Explicitly wait for connection to be ready
    try {
        await connection.asPromise();
        console.log(`✅ Connected to tenant database: ${databaseName}`);
        return connection;
    } catch (err) {
        console.error(`❌ Failed to connect to tenant database: ${databaseName}`, err);
        tenantConnections.delete(databaseName); // Remove failed connection
        throw err;
    }
};

/**
 * Create a new database for a tenant
 * 
 * @param {string} tenantSlug - Unique slug for tenant (e.g., 'acme')
 * @returns {string} Database name (e.g., 'tprm_acme')
 */
const createTenantDatabase = async (tenantSlug) => {
    const databaseName = `tprm_${tenantSlug}`;

    // Creating connection will create the database
    const connection = await getTenantConnection(databaseName);

    console.log(`🎉 Created new tenant database: ${databaseName}`);

    return databaseName;
};

/**
 * Close specific tenant database connection
 * 
 * @param {string} databaseName - Name of database to close
 */
const closeTenantConnection = async (databaseName) => {
    if (tenantConnections.has(databaseName)) {
        const connection = tenantConnections.get(databaseName);
        await connection.close();
        tenantConnections.delete(databaseName);
        console.log(`🔌 Closed connection to: ${databaseName}`);
    }
};

/**
 * Close all tenant database connections
 */
const closeAllTenantConnections = async () => {
    console.log(`🔌 Closing ${tenantConnections.size} tenant database connections...`);

    for (const [databaseName, connection] of tenantConnections.entries()) {
        await connection.close();
        console.log(`   ✓ Closed: ${databaseName}`);
    }

    tenantConnections.clear();
    console.log('✅ All tenant connections closed');
};

/**
 * Get count of active tenant connections
 */
const getActiveConnectionCount = () => {
    return tenantConnections.size;
};

/**
 * Get list of all connected tenant databases
 */
const getConnectedTenants = () => {
    return Array.from(tenantConnections.keys());
};

module.exports = {
    getTenantConnection,
    createTenantDatabase,
    closeTenantConnection,
    closeAllTenantConnections,
    getActiveConnectionCount,
    getConnectedTenants
};
