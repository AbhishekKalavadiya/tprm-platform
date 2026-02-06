/**
 * Crt.sh Connector (Layer A: Asset Discovery)
 * 
 * Purpose: Discover subdomains using Certificate Transparency logs.
 * Source: https://crt.sh/?q=%.domain.com&output=json
 */

const axios = require('axios');

class CrtShConnector {
    constructor() {
        this.id = 'crtsh';
        this.name = 'Certificate Transparency Discovery';
        this.type = 'DISCOVERY';
    }

    /**
     * Run Discovery Scan
     * @param {Object} vendor - The vendor object to scan
     * @returns {Object} - Results containing discovered assets and findings
     */
    async scan(vendor) {
        console.log(`[CrtSh] Scanning ${vendor.primaryDomain}...`);

        try {
            // Fetch certificates for wildcard domain
            const url = `https://crt.sh/?q=%.${vendor.primaryDomain}&output=json`;
            const response = await axios.get(url, { timeout: 60000 });

            const data = response.data;
            if (!Array.isArray(data)) {
                return { assets: [], findings: [] };
            }

            // Extract unique subdomains
            const domains = new Set();
            data.forEach(entry => {
                const nameValue = entry.name_value;
                const names = nameValue.split('\n');
                names.forEach(name => {
                    // Clean up and filter
                    const cleanName = name.trim().toLowerCase().replace('*.', '');
                    if (cleanName.endsWith(vendor.primaryDomain) && cleanName !== vendor.primaryDomain) {
                        domains.add(cleanName);
                    }
                });
            });

            const uniqueDomains = Array.from(domains);
            console.log(`[CrtSh] Found ${uniqueDomains.length} subdomains for ${vendor.primaryDomain}`);

            // Generate Findings
            const findings = [];

            // Example finding: New Subdomain Discovered
            if (uniqueDomains.length > 0) {
                findings.push({
                    type: 'ASSET_DISCOVERY',
                    title: `Discovered ${uniqueDomains.length} Subdomains`,
                    description: `Certificate transparency logs revealed ${uniqueDomains.length} subdomains associated with ${vendor.primaryDomain}.`,
                    severity: 'INFO',
                    source: {
                        connectorId: this.id,
                        sourceName: 'crt.sh',
                        sourceUrl: `https://crt.sh/?q=${vendor.primaryDomain}`
                    },
                    technicalDetails: {
                        assetType: 'domain',
                        assets: uniqueDomains.slice(0, 50) // Limit payload
                    },
                    status: 'OPEN'
                });
            }

            return {
                assets: uniqueDomains.map(d => ({ type: 'domain', value: d })),
                findings
            };

        } catch (error) {
            console.error(`[CrtSh] Scan failed for ${vendor.primaryDomain}:`, error.message);
            // Return empty results on error rather than crashing the whole scan
            return { assets: [], findings: [], error: error.message };
        }
    }
}

module.exports = new CrtShConnector();
