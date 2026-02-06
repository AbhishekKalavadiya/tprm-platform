const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const CMConnector = require('../src/modules/integration/models/CMConnector');

const connectors = [
    {
        connectorKey: 'news-monitor',
        name: 'News Monitor',
        description: 'Real-time monitoring of security news, breaches, and vulnerabilities from major RSS feeds (TheHackerNews, BleepingComputer, etc.).',
        type: 'NEWS_MONITOR',
        authType: 'NONE',
        supportedTiers: ['starter', 'growth', 'enterprise'],
        status: 'ACTIVE',
        rateLimitPerMin: 60,
        estimatedCostPerRun: 0
    },
    {
        connectorKey: 'mock-discovery',
        name: 'Mock Discovery Scanner',
        description: 'Simulates asset discovery and vulnerability scanning for testing and demonstration purposes.',
        type: 'PULL_API',
        authType: 'NONE',
        supportedTiers: ['starter', 'growth', 'enterprise'],
        status: 'ACTIVE',
        rateLimitPerMin: 100,
        estimatedCostPerRun: 0
    },
    {
        connectorKey: 'crtsh',
        name: 'Certificate Transparency (crt.sh)',
        description: 'Passive reconnaissance using Certificate Transparency logs to find subdomains.',
        type: 'SCRAPER',
        authType: 'NONE',
        supportedTiers: ['growth', 'enterprise'],
        status: 'ACTIVE',
        rateLimitPerMin: 10,
        estimatedCostPerRun: 0
    },
    {
        connectorKey: 'dark-web-mock',
        name: 'Dark Web Monitor',
        description: '(Mock) Scans dark web forums and marketplaces for compromised credentials and data leaks associated with your vendors.',
        type: 'PULL_API',
        authType: 'API_KEY', // Simulating need for key
        supportedTiers: ['enterprise'],
        status: 'ACTIVE',
        rateLimitPerMin: 5,
        estimatedCostPerRun: 0
    },
    {
        connectorKey: 'financial-mock',
        name: 'Financial Risk Intelligence',
        description: '(Mock) Monitors credit scores, bankruptcy filings, and financial stability indicators.',
        type: 'PULL_API',
        authType: 'API_KEY',
        supportedTiers: ['growth', 'enterprise'],
        status: 'ACTIVE',
        rateLimitPerMin: 20,
        estimatedCostPerRun: 0
    },
    {
        connectorKey: 'otx',
        name: 'AlienVault OTX',
        description: 'Open Threat Exchange - Crowd-sourced threat intelligence for domain and IP reputation.',
        type: 'THREAT_INTEL',
        authType: 'API_KEY',
        supportedTiers: ['starter', 'growth', 'enterprise'],
        status: 'ACTIVE',
        rateLimitPerMin: 1000,
        estimatedCostPerRun: 0
    },
    {
        connectorKey: 'observatory',
        name: 'Mozilla Observatory',
        description: 'Analyzes HTTP headers and SSL/TLS configuration for security best practices.',
        type: 'VULNERABILITY',
        authType: 'NONE',
        supportedTiers: ['starter', 'growth', 'enterprise'],
        status: 'ACTIVE',
        rateLimitPerMin: 10,
        estimatedCostPerRun: 0
    },
    {
        connectorKey: 'safe-browsing',
        name: 'Google Safe Browsing',
        description: 'Checks URLs against Google\'s lists of unsafe web resources (malware, phishing, etc).',
        type: 'THREAT_INTEL',
        authType: 'API_KEY',
        supportedTiers: ['starter', 'growth', 'enterprise'],
        status: 'ACTIVE',
        rateLimitPerMin: 1000,
        estimatedCostPerRun: 0
    },
    {
        connectorKey: 'google-dorks',
        name: 'Google Dorks (Leak Check)',
        description: 'Scans public paste sites (Pastebin, etc.) for leaked credentials using Google Custom Search.',
        type: 'BREACH',
        authType: 'API_KEY', // Special case: requires API_KEY + CX (Search Engine ID)
        supportedTiers: ['growth', 'enterprise'],
        status: 'ACTIVE',
        rateLimitPerMin: 100, // 100/day free usually
        estimatedCostPerRun: 0
    },
    {
        connectorKey: 'abuse-ch',
        name: 'Abuse.ch (URLhaus)',
        description: 'Checks if the domain is hosting malware payloads (URLhaus database).',
        type: 'THREAT_INTEL',
        authType: 'API_KEY', // Requires free credentials
        supportedTiers: ['starter', 'growth', 'enterprise'],
        status: 'ACTIVE',
        rateLimitPerMin: 60,
        estimatedCostPerRun: 0
    },
    {
        connectorKey: 'html-scraper',
        name: 'Supply Chain Scanner',
        description: 'Analyzes homepage HTML to identify 4th-party vendors (AWS, Analytics, etc.).',
        type: 'SUPPLY_CHAIN',
        authType: 'NONE',
        supportedTiers: ['starter', 'growth', 'enterprise'],
        status: 'ACTIVE',
        rateLimitPerMin: 60,
        estimatedCostPerRun: 0
    }
];

const CMConnectorField = require('../src/modules/integration/models/CMConnectorField');

const seedConnectors = async () => {
    try {
        const uri = process.env.MASTER_DB_URI || 'mongodb://localhost:27017/tprm_master';
        await mongoose.connect(uri, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
        });
        console.log('✅ Connected to MongoDB');

        const CMConnectorFactory = require('../src/modules/integration/models/CMConnector');
        const CMConnectorModel = CMConnectorFactory(mongoose.connection);
        const CMConnectorFieldFactory = require('../src/modules/integration/models/CMConnectorField');
        const CMConnectorFieldModel = CMConnectorFieldFactory(mongoose.connection);

        for (const connector of connectors) {
            // Upsert Connector
            const savedConnector = await CMConnectorModel.findOneAndUpdate(
                { connectorKey: connector.connectorKey },
                connector,
                { upsert: true, new: true, setDefaultsOnInsert: true }
            );
            console.log(`Synced connector: ${connector.name}`);

            // Seed Custom Fields (if any)
            if (connector.connectorKey === 'google-dorks') {
                await CMConnectorFieldModel.findOneAndUpdate(
                    { connectorId: savedConnector._id, key: 'search_engine_id' },
                    {
                        connectorId: savedConnector._id,
                        key: 'search_engine_id',
                        label: 'Search Engine ID (CX)',
                        type: 'text',
                        description: 'Google Custom Search Engine ID that searches Pastebin etc.',
                        required: true
                    },
                    { upsert: true }
                );
                console.log(` - Seeded field: search_engine_id`);
            }
        }

        console.log('🎉 Connector seeding complete!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Seeding failed:', error);
        process.exit(1);
    }
};

seedConnectors();
