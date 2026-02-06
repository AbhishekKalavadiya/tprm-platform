/**
 * =============================================================================
 * CM Scheduler - Automated Continuous Monitoring Jobs
 * =============================================================================
 * 
 * Runs scheduled scans for all CM vendors across all tenants.
 * Default schedule: Every 24 hours at 2:00 AM server time.
 * 
 * Usage: Started automatically when server.js loads this module.
 * =============================================================================
 */

const cron = require('node-cron');
const { getMasterConnection } = require('../../../../config/masterDb');
const MasterTenantSchema = require('../../admin/models/MasterTenant');
const { mapFinding } = require('./complianceMapper');

// Configuration
const SCAN_SCHEDULE = process.env.CM_SCAN_SCHEDULE || '0 2 * * *'; // Default: 2:00 AM daily
const SCAN_ENABLED = process.env.CM_SCAN_ENABLED !== 'false'; // Default: enabled

/**
 * Run scans for all vendors of a specific tenant
 */
// Config-Dependent Connectors
const connectorRegistry = require('./connectorRegistry');

/**
 * Core Logic: Scan a single vendor
 */
async function scanVendorInternal(vendor, tenantConn) {
    // Load models for this tenant connection
    const CMFindingFactory = require('../models/CMFinding');
    const CMScoreHistoryFactory = require('../models/CMScoreHistory');
    const CMNotificationFactory = require('../models/CMNotification');

    const CMFinding = CMFindingFactory(tenantConn);
    const CMScoreHistory = CMScoreHistoryFactory(tenantConn);
    const CMNotification = CMNotificationFactory(tenantConn);

    console.log(`[CM Scheduler] Scanning vendor: ${vendor.name} (${vendor.primaryDomain})`);

    // Ensure registry is initialized
    await connectorRegistry.initialize();

    // Fetch Tenant-Specific Connector Configs
    const CMTenantConnectorFactory = require('../../integration/models/CMTenantConnector'); // Assuming model moved
    // Fallback if not moved yet (handling the migration state)
    let CMTenantConnector;
    try {
        CMTenantConnector = CMTenantConnectorFactory(tenantConn);
    } catch (e) {
        // Fallback to old location if move failed
        CMTenantConnector = require('../models/CMTenantConnector')(tenantConn);
    }

    const tenantConnectors = await CMTenantConnector.find({ status: 'ACTIVE' });
    const tenantConfigs = {};
    tenantConnectors.forEach(tc => {
        if (tc.config) tenantConfigs[tc.connectorId] = tc.config;
    });

    const previousScore = vendor.currentRiskScore;
    const connectors = connectorRegistry.getAllConnectors();
    const allFindings = [];

    // Run each connector
    console.log(`[CM Scheduler] Connectors to run: ${connectors.join(', ')}`);
    for (const connectorId of connectors) {
        try {
            console.log(`[CM Scheduler] running connector: ${connectorId}`);
            const connector = connectorRegistry.getConnector(connectorId);

            if (!connector) {
                console.error(`[CM Scheduler] Failed to get instance for ${connectorId}`);
                continue;
            }

            // Merge Global Config (already in instance) with Tenant Config (Runtime)
            const runtimeConfig = tenantConfigs[connectorId] || {};

            const results = await connector.execute(runtimeConfig, {
                name: vendor.name,
                domain: vendor.primaryDomain
            });

            console.log(`[CM Scheduler] ${connectorId} returned ${results ? results.length : 0} findings`);

            const sourceNames = {
                'crtsh': 'crt.sh',
                'mock-discovery': 'Mock Scanner',
                'news-monitor': 'News Monitor',
                'observatory': 'Mozilla Observatory',
                'html-scraper': 'Supply Chain Scanner'
            };

            const taggedResults = results.map(r => ({
                ...r,
                sourceId: connectorId,
                sourceName: sourceNames[connectorId] || connectorId
            }));

            allFindings.push(...taggedResults);
        } catch (connectorErr) {
            console.error(`[CM Scheduler] Connector ${connectorId} failed for ${vendor.name}:`, connectorErr.message);
        }
    }

    // Save findings
    const savedFindings = [];
    let findingsCount = 0;

    for (const f of allFindings) {
        try {
            // Check for duplicate (same validation logic would be good here)
            // Ideally use a hash, but for now unique by Vendor+Type+Title
            const existing = await CMFinding.findOne({
                vendorId: vendor._id,
                type: f.type,
                title: f.description.substring(0, 100),
                status: 'OPEN' // Only deduce duplicates if currently open
            });

            if (!existing) {
                // Map to Compliance Controls (Layer E)
                const complianceTags = mapFinding(f);

                const finding = await CMFinding.create({
                    vendorId: vendor._id,
                    type: f.type,
                    title: f.description.substring(0, 100),
                    severity: f.severity,
                    description: f.description,
                    status: f.status,
                    source: {
                        connectorId: f.sourceId,
                        sourceName: f.sourceName,
                        confidence: 1.0
                    },
                    technicalDetails: f.technicalDetails,
                    complianceTags: complianceTags, // Added field
                    observedAt: new Date(),
                    firstSeenAt: new Date(),
                    lastSeenAt: new Date()
                });
                savedFindings.push(finding);
                findingsCount++;
            } else {
                // Update ObservedAt
                existing.observedAt = new Date();
                await existing.save();
            }

            // Stats update for assets
            if (f.technicalDetails?.assets) {
                const newAssets = f.technicalDetails.assets;
                // Merge assets logic if needed (e.g. discoveredDomains)
                // vendor.discoveredDomains.addToSet(...newAssets);
            }

        } catch (err) {
            // Likely duplicate
        }
    }

    // Calculate new score with Weighted Scoring Engine
    let newScore = 100;

    // Weight Definition (Impact on Score)
    const WEIGHTS = {
        'CRITICAL': 20,
        'HIGH': 10,
        'MEDIUM': 5,
        'LOW': 1,
        'INFO': 0
    };

    // We should count ALL open findings, not just new ones
    const activeFindings = await CMFinding.find({ vendorId: vendor._id, status: 'OPEN' });

    // Calculate deductions
    let totalDeduction = 0;
    activeFindings.forEach(f => {
        const severity = f.severity?.toUpperCase() || 'LOW';
        const deduction = WEIGHTS[severity] || 0;
        totalDeduction += deduction;
    });

    // Apply deductions with floor of 0
    newScore = Math.max(0, 100 - totalDeduction);

    console.log(`[Risk Scoring] Vendor: ${vendor.name}, Findings: ${activeFindings.length}, Deduction: ${totalDeduction}, Final Score: ${newScore}`);

    // Update vendor
    vendor.currentRiskScore = newScore;

    // Update Risk Tier
    if (newScore < 50) vendor.riskTier = 'CRITICAL';
    else if (newScore < 70) vendor.riskTier = 'HIGH';
    else if (newScore < 90) vendor.riskTier = 'MEDIUM';
    else vendor.riskTier = 'LOW';

    vendor.lastScoredAt = new Date();

    // Update stats
    if (!vendor.stats) vendor.stats = {};
    vendor.stats.lastScan = new Date();
    vendor.stats.findingsCount = activeFindings.length;
    vendor.stats.assetsDiscovered = (vendor.discoveredDomains?.length || 0) + (vendor.discoveredIps?.length || 0);

    vendor.markModified('stats'); // Ensure mixed/nested update is saved
    await vendor.save();

    // Save score history
    await CMScoreHistory.create({
        vendorId: vendor._id,
        score: newScore,
        recordedAt: new Date()
    });

    console.log(`[CM Scheduler] Completed scan for ${vendor.name}: ${savedFindings.length} NEW findings, Score: ${newScore}`);

    return {
        findingsCount: savedFindings.length, // valid new findings
        totalCount: activeFindings.length,
        score: newScore
    };
}

/**
 * Scan a single vendor manually (by ID)
 */
async function scanSingleVendor(tenantDbName, vendorId) {
    const mongoose = require('mongoose');

    // Connect to tenant database
    const masterUri = process.env.MASTER_DB_URI || 'mongodb://localhost:27017/tprm_master';
    const baseUri = masterUri.replace('/tprm_master', '');
    const tenantUri = `${baseUri}/${tenantDbName}`;
    const tenantConn = await mongoose.createConnection(tenantUri).asPromise();

    try {
        const CMVendorFactory = require('../models/CMVendor');
        const CMVendor = CMVendorFactory(tenantConn);

        const vendor = await CMVendor.findById(vendorId);
        if (!vendor) throw new Error('Vendor not found');

        const result = await scanVendorInternal(vendor, tenantConn);
        return result;
    } finally {
        await tenantConn.close();
    }
}

/**
 * Run scans for all vendors of a specific tenant
 */
async function scanTenantVendors(tenantDbName) {
    const mongoose = require('mongoose');

    // Connect to tenant database
    const masterUri = process.env.MASTER_DB_URI || 'mongodb://localhost:27017/tprm_master';
    const baseUri = masterUri.replace('/tprm_master', '');
    const tenantUri = `${baseUri}/${tenantDbName}`;
    const tenantConn = await mongoose.createConnection(tenantUri).asPromise();

    try {
        const CMVendorFactory = require('../models/CMVendor');
        const CMVendor = CMVendorFactory(tenantConn);

        // Get all active vendors
        const vendors = await CMVendor.find({ monitoringStatus: 'active' });
        console.log(`[CM Scheduler] Scanning ${vendors.length} vendors for tenant: ${tenantDbName}`);

        for (const vendor of vendors) {
            await scanVendorInternal(vendor, tenantConn);
        }

    } catch (err) {
        console.error(`[CM Scheduler] Error scanning tenant ${tenantDbName}:`, err.message);
    } finally {
        await tenantConn.close();
    }
}

/**
 * Main scheduled job: Scan all tenants
 */
async function runScheduledScan() {
    // ... (Existing implementation kept via original code flow, but simplied here for brevity since we only changed the helpers)
    // Re-implementing to be safe since we are replacing the block
    console.log(`[CM Scheduler] Starting scheduled scan at ${new Date().toISOString()}`);

    try {
        // Get all tenants from master DB
        const masterConn = await getMasterConnection();
        const MasterTenantSchema = require('../../admin/models/MasterTenant');
        const MasterTenant = masterConn.models.MasterTenant || masterConn.model('MasterTenant', MasterTenantSchema);

        const tenants = await MasterTenant.find({
            isActive: true,
            'modules.cmEnabled': true
        });

        console.log(`[CM Scheduler] Found ${tenants.length} CM-enabled tenants`);

        // Scan each tenant sequentially to avoid overload
        for (const tenant of tenants) {
            await scanTenantVendors(tenant.databaseName);
        }

        console.log(`[CM Scheduler] Completed scheduled scan at ${new Date().toISOString()}`);

    } catch (err) {
        console.error('[CM Scheduler] Scheduled scan failed:', err);
    }
}

/**
 * Initialize the scheduler
 */
function initScheduler() {
    if (!SCAN_ENABLED) return;
    if (!cron.validate(SCAN_SCHEDULE)) return;

    cron.schedule(SCAN_SCHEDULE, () => {
        runScheduledScan().catch(err => console.error(err));
    });
    console.log('[CM Scheduler] ✅ Scheduler initialized successfully');
}

module.exports = {
    initScheduler,
    runScheduledScan,
    scanTenantVendors,
    scanSingleVendor,
    scanVendorInternal
};
