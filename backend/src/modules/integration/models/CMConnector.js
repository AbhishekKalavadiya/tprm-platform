/**
 * =============================================================================
 * CM Connector Model (Master/Global Database)
 * =============================================================================
 * Stores connector definitions globally (not per-tenant).
 * Managed by Super Admin only.
 */

const mongoose = require('mongoose');

const CMConnectorSchema = require('./schemas/cmConnectorSchema');

const CMConnectorFactory = (connection) => {
    if (connection.models.CMConnector) {
        return connection.models.CMConnector;
    }
    return connection.model('CMConnector', CMConnectorSchema);
};

CMConnectorFactory.schema = CMConnectorSchema;
module.exports = CMConnectorFactory;
