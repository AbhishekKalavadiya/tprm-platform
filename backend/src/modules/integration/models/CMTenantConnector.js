/**
 * =============================================================================
 * CM Tenant Connector Model (Tenant Specific)
 * =============================================================================
 * Stores the association between a Tenant and a Connector.
 * Contains the tenant-specific configuration (e.g., their API keys).
 * 
 * NOTE: In a real production system, 'config' should be encrypted.
 * For this MVP, we store it as plain JSON but restricted by RLS.
 */

const mongoose = require('mongoose');

const CMTenantConnectorSchema = require('./schemas/cmTenantConnectorSchema');
const CMTenantConnectorFactory = (connection) => {
    if (connection.models.CMTenantConnector) {
        return connection.models.CMTenantConnector;
    }
    return connection.model('CMTenantConnector', CMTenantConnectorSchema);
};

CMTenantConnectorFactory.schema = CMTenantConnectorSchema;

module.exports = CMTenantConnectorFactory;
