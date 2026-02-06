/**
 * =============================================================================
 * Master Database Connection
 * =============================================================================
 * Connects to the master database which stores tenant metadata and
 * database connection information.
 */

const mongoose = require('mongoose');

let masterConnection = null;

/**
 * Get or create master database connection
 */
const getMasterConnection = async () => {
    if (masterConnection && masterConnection.readyState === 1) {
        return masterConnection;
    }

    const masterUri = process.env.MASTER_DB_URI || 'mongodb://localhost:27017/tprm_master';

    masterConnection = await mongoose.createConnection(masterUri, {
        // Modern Mongoose/Driver defaults are sufficient
    });

    console.log('✅ Connected to Master Database');

    return masterConnection;
};

/**
 * Close master database connection
 */
const closeMasterConnection = async () => {
    if (masterConnection) {
        await masterConnection.close();
        masterConnection = null;
        console.log('🔌 Master database connection closed');
    }
};

module.exports = {
    getMasterConnection,
    closeMasterConnection
};
