/**
 * =============================================================================
 * crt.sh Connector (Certificate Transparency)
 * =============================================================================
 * Fetches subdomain data from public Certificate Transparency logs.
 * Source: https://crt.sh
 */

const axios = require('axios');

const execute = async (config, target) => {
    const { domain } = target;
    const findings = [];

    try {
        console.log(`[crt.sh] Scanning ${domain}...`);

        // Fetch from crt.sh
        // %.domain.com wildcard search
        const response = await axios.get(`https://crt.sh/?q=%.${domain}&output=json`, {
            timeout: 25000 // 25s timeout
        });

        const data = response.data;
        if (!Array.isArray(data)) {
            console.warn('[crt.sh] Unexpected response format');
            return [];
        }

        // Extract unique subdomains
        const subdomains = new Set();
        data.forEach(entry => {
            const nameValue = entry.name_value;
            const names = nameValue.split('\n');
            names.forEach(name => {
                // strict check to ensure it belongs to the domain and excludes wildcards
                if (name.endsWith(domain) && !name.includes('*')) {
                    subdomains.add(name.toLowerCase());
                }
            });
        });

        console.log(`[crt.sh] Found ${subdomains.size} unique subdomains for ${domain}`);

        // Limit results to avoid flooding (max 20 for MVP)
        const processList = Array.from(subdomains).slice(0, 20);

        processList.forEach(subdomain => {
            // Don't report the root domain itself as a "discovery"
            if (subdomain === domain) return;

            findings.push({
                type: 'ASSET_DISCOVERY',
                severity: 'INFO',
                description: `Discovered public subdomain: ${subdomain}`,
                status: 'OPEN',
                technicalDetails: {
                    assetType: 'subdomain',
                    value: subdomain,
                    source: 'Certificate Transparency Log'
                }
            });
        });

    } catch (error) {
        console.error('[crt.sh] Scan failed:', error.message);
        // Return empty findings rather than crashing, maybe add a warning finding?
        findings.push({
            type: 'TECHNICAL',
            severity: 'LOW',
            description: `crt.sh scan failed: ${error.message}`,
            status: 'OPEN',
            technicalDetails: { error: error.message }
        });
    }

    return findings;
};

module.exports = {
    execute
};
