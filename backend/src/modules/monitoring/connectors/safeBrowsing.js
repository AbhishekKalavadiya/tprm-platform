const axios = require('axios');

class SafeBrowsingConnector {
    constructor(config = {}) {
        this.id = 'safe-browsing';
        this.name = 'Google Safe Browsing';
        this.description = 'Checks URLs against Google\'s constantly updated lists of unsafe web resources (malware, phishing, etc).';
        // Config will contain the API key injected by the Registry/Scheduler
        this.apiKey = config.apiKey || null;
    }

    async execute(config, target) {
        // Prioritize runtime config (Tenant-Specific), fallback to instance config (Global)
        const apiKey = config.api_key || this.apiKey;

        if (!apiKey) {
            console.warn('[SafeBrowsing] No API Key provided (Global or Tenant). Skipping.');
            return [];
        }

        const { domain } = target;
        if (!domain) return [];

        try {
            console.log(`[SafeBrowsing] Querying for ${domain}...`);

            const requestBody = {
                client: {
                    clientId: 'tprm-platform',
                    clientVersion: '1.0.0'
                },
                threatInfo: {
                    threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE', 'POTENTIALLY_HARMFUL_APPLICATION'],
                    platformTypes: ['ANY_PLATFORM'],
                    threatEntryTypes: ['URL'],
                    threatEntries: [
                        { url: `http://${domain}` },
                        { url: `https://${domain}` }
                    ]
                }
            };

            const response = await axios.post(
                `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${apiKey}`,
                requestBody,
                { timeout: 10000 }
            );

            const matches = response.data.matches || [];
            const findings = [];

            if (matches.length > 0) {
                console.log(`[SafeBrowsing] Found ${matches.length} threat matches for ${domain}`);

                // Group matches by threat type
                const threats = {};
                matches.forEach(m => {
                    if (!threats[m.threatType]) threats[m.threatType] = [];
                    threats[m.threatType].push(m.threatEntry.url);
                });

                for (const [threatType, urls] of Object.entries(threats)) {
                    findings.push({
                        type: 'THREAT_INTEL',
                        severity: 'CRITICAL',
                        title: `Active Threat Detected: ${threatType}`,
                        description: `Google Safe Browsing detected ${threatType} on ${urls.length} URLs associated with this vendor.`,
                        status: 'OPEN',
                        source: {
                            connectorId: this.id,
                            sourceName: 'Google Safe Browsing',
                            sourceUrl: `https://transparencyreport.google.com/safe-browsing/search?url=${domain}`
                        },
                        technicalDetails: {
                            threatType,
                            urls
                        }
                    });
                }
            } else {
                console.log(`[SafeBrowsing] No threats found for ${domain}`);
            }

            return findings;

        } catch (error) {
            console.error(`[SafeBrowsing] Error scanning ${domain}:`, error.message);
            return [];
        }
    }
}

module.exports = SafeBrowsingConnector;
