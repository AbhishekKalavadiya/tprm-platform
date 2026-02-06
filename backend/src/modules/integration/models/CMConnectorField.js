/**
 * =============================================================================
 * CM Connector Field Model (Global)
 * =============================================================================
 * Defines the configuration fields required for a connector.
 * Used to dynamically build the settings form for tenants.
 */

const mongoose = require('mongoose');

const CMConnectorFieldSchema = require('./schemas/cmConnectorFieldSchema');

// Compound index to ensure keys are unique per connector
CMConnectorFieldSchema.index({ connectorId: 1, key: 1 }, { unique: true });

const CMConnectorFieldFactory = (connection) => {
    if (connection.models.CMConnectorField) {
        return connection.models.CMConnectorField;
    }
    return connection.model('CMConnectorField', CMConnectorFieldSchema);
};

CMConnectorFieldFactory.schema = CMConnectorFieldSchema;
module.exports = CMConnectorFieldFactory;
