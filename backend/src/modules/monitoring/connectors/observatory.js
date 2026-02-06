/**
 * Mozilla Observatory Connector (Layer B: Hygiene & Configuration)
 * 
 * Purpose: Analyze HTTP Headers and SSL Configuration via Mozilla Observatory.
 * API: https://http-observatory.security.mozilla.org/api/v1/analyze?host=domain.com
 */

const axios = require('axios');

class ObservatoryConnector {
    constructor() {
        this.id = 'observatory';
        this.name = 'Mozilla Observatory (Headers & SSL)';
        this.type = 'VULNERABILITY';
    }

    /**
     * Standard Execute Interface
     * @param {Object} config - Connector configuration
     * @param {Object} target - Target info { domain, name }
     */
    async execute(config, target) {
        const domain = target.domain;
        console.log(`[Observatory] Scanning ${domain}...`);

        try {
            // 1. Initiate/Retrieve Scan
            // Note: Use 'hidden=true' to avoid listing in public results if desired.
            let data = null;
            const apiUrl = `https://http-observatory.security.mozilla.org/api/v1/analyze?host=${domain}`;

            try {
                // Attempt to trigger a scan (POST)
                const response = await axios.post(apiUrl, {
                    hidden: true,
                    rescan: false
                }, {
                    timeout: 30000,
                    headers: { 'User-Agent': 'TPRM-Platform-Scanner/1.0' }
                });
                data = response.data;
            } catch (err) {
                // If POST fails (e.g. rate limit), try GET
                console.log('[Observatory] POST failed, trying GET...');
                const response = await axios.get(apiUrl, {
                    timeout: 30000,
                    headers: { 'User-Agent': 'TPRM-Platform-Scanner/1.0' }
                });
                data = response.data;
            }

            if (!data) return [];

            // Process Grade
            const findings = [];
            const grade = data.grade || 'U';
            const score = data.score || 0;

            console.log(`[Observatory] Grade for ${domain}: ${grade}`);

            // Generate Finding based on Grade
            if (['F', 'D', 'C'].includes(grade)) {
                findings.push({
                    type: 'CONFIGURATION_RISK',
                    title: `Poor Security Configuration (Grade ${grade})`,
                    description: `Mozilla Observatory rated this site as Grade ${grade} (Score: ${score}/100). This indicates missing security headers or SSL issues.`,
                    severity: grade === 'F' ? 'HIGH' : 'MEDIUM',
                    source: {
                        connectorId: this.id,
                        sourceName: 'Mozilla Observatory',
                        sourceUrl: `https://observatory.mozilla.org/analyze/${domain}`
                    },
                    technicalDetails: {
                        grade,
                        score,
                        testsFailed: Object.keys(data.tests_failed || {}).length
                    },
                    status: 'OPEN'
                });
            }

            return findings;

        } catch (error) {
            console.error(`[Observatory] Scan failed for ${domain}:`, error.message);
            // Don't fail the entire scan pipeline
            return [];
        }
    }
}

module.exports = new ObservatoryConnector();
