/**
 * =============================================================================
 * CM Connector Registry
 * =============================================================================
 * Central registry for all available CM connectors.
 * Dynamically enables connectors based on System Configuration (API Keys).
 */

const { getMasterConnection } = require('../../../../config/masterDb');

// Import Connectors
const mockDiscovery = require('../connectors/mockDiscovery');
const CrtShConnector = require('../connectors/crtsh');        // Instance
const ObservatoryConnector = require('../connectors/observatory'); // Instance
const newsMonitor = require('../connectors/newsMonitor');      // Instance
const OTXConnector = require('../connectors/otx');             // Class
const SafeBrowsingConnector = require('../connectors/safeBrowsing'); // Class
const GoogleDorkConnector = require('../connectors/googleDorks');    // Class
const AbuseChConnector = require('../connectors/abuseCh');           // Class
const HTMLScraperConnector = require('../connectors/htmlScraper');   // Class

// Default Free/Mock Connectors that are always enabled
const DEFAULT_CONNECTORS = {
    'mock-discovery': mockDiscovery,
    'crtsh': CrtShConnector,
    'observatory': ObservatoryConnector
};

// Config-Dependent Connectors
// For Class-based connectors (like OTX) that require config injection
const OPTIONAL_CLASSES = {
    'otx': { Class: OTXConnector, key: 'OTX_API_KEY' },
    'safe-browsing': { Class: SafeBrowsingConnector, key: 'SAFE_BROWSING_API_KEY' },
    'google-dorks': { Class: GoogleDorkConnector, key: 'GOOGLE_SEARCH_API_KEY' },
    'abuse-ch': { Class: AbuseChConnector, key: 'ABUSE_CH_API_KEY' },
    'html-scraper': { Class: HTMLScraperConnector, key: null }
};

// For Instance-based connectors that might just need enablement (like newsMonitor)
const OPTIONAL_INSTANCES = {
    'news-monitor': { instance: newsMonitor, key: 'NEWS_API_KEY' }
};

let activeRegistry = { ...DEFAULT_CONNECTORS };

/**
 * Initialize/Refresh the registry based on SystemConfig
 */
const initialize = async () => {
    try {
        const masterConn = await getMasterConnection();
        const SystemConfigSchema = require('../../admin/models/SystemConfig');
        const SystemConfig = masterConn.models.SystemConfig || masterConn.model('SystemConfig', SystemConfigSchema);

        const config = await SystemConfig.findOne({ key: 'CM_API_KEYS' });

        // Convert Map to Object for easier lookup, or use Map methods
        const apiKeys = config?.value || new Map();

        // Create a helper to get key securely
        const getKey = (name) => {
            if (apiKeys instanceof Map) return apiKeys.get(name);
            return apiKeys[name];
        };

        // Reset to defaults
        activeRegistry = { ...DEFAULT_CONNECTORS };

        // 1. Enable Class-based connectors (Inject Config - Global or Empty)
        for (const [id, def] of Object.entries(OPTIONAL_CLASSES)) {
            const keyVal = getKey(def.key);
            // Instantiate with Global Key if available, otherwise empty (Runtime/Tenant key will be provided later)
            activeRegistry[id] = new def.Class({ apiKey: keyVal });
            console.log(`[CM Registry] Enabled CLASS connector: ${id} (Key: ${!!keyVal})`);
        }

        // 2. Enable Instance-based connectors
        for (const [id, def] of Object.entries(OPTIONAL_INSTANCES)) {
            const keyVal = getKey(def.key);
            // Enable if key exists OR if it's News Monitor (Free)
            if (keyVal || id === 'news-monitor') {
                activeRegistry[id] = def.instance;
                console.log(`[CM Registry] Enabled INSTANCE connector: ${id} (Key: ${!!keyVal})`);
            }
        }

        console.log('[CM Registry] Active Connectors:', Object.keys(activeRegistry));

    } catch (error) {
        console.error('[CM Registry] Initialization failed:', error);
        console.error(error.stack);
        // Fallback to defaults
        activeRegistry = { ...DEFAULT_CONNECTORS };
    }
};


const getConnector = (connectorId) => {
    return activeRegistry[connectorId];
};

const getAllConnectors = () => {
    return Object.keys(activeRegistry);
};

module.exports = {
    initialize,
    getConnector,
    getAllConnectors
};
