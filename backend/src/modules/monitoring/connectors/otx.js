const axios = require('axios');

class OTXConnector {
    constructor(config = {}) {
        this.id = 'otx';
        this.name = 'AlienVault OTX';
        this.description = 'Checks AlienVault Open Threat Exchange for active threat pulses related to the domain.';
        // Config will contain the API key injected by the Registry
        this.apiKey = config.apiKey || null;
    }

    async execute(config, target) {
        // Prioritize runtime config (Tenant-Specific), fallback to instance config (Global)
        const apiKey = config.apiKey || this.apiKey;

        if (!apiKey) {
            console.warn('[OTX] No API Key provided (Global or Tenant). Skipping.');
            return [];
        }

        const { domain } = target;
        if (!domain) return [];

        try {
            console.log(`[OTX] Querying for ${domain}...`);

            // OTX API - General Domain Info (contains pulse counts)
            const response = await axios.get(`https://otx.alienvault.com/api/v1/indicators/domain/${domain}/general`, {
                headers: {
                    'X-OTX-API-KEY': apiKey
                },
                timeout: 10000
            });

            const data = response.data;
            const findings = [];

            // Check for Pulses
            const pulseCount = data.pulse_info?.count || 0;

            if (pulseCount > 0) {
                // If we have pulses, fetch the specific pulses (optional, but general gives us the count)
                // For MVP, if count > 0, we flag it.
                // We can look at `pulse_info.pulses` if available.

                const pulses = data.pulse_info.pulses || [];
                const threatTags = new Set();
                pulses.forEach(p => p.tags.forEach(t => threatTags.add(t)));

                findings.push({
                    type: 'THREAT_INTEL',
                    severity: 'HIGH', // OTX Pulses are usually significant
                    description: `Domain linked to ${pulseCount} AlienVault OTX Threat Pulses`,
                    technicalDetails: {
                        pulseCount,
                        tags: Array.from(threatTags),
                        references: pulses.map(p => `https://otx.alienvault.com/pulse/${p.id}`).slice(0, 5) // Top 5 links
                    }
                });
            } else {
                console.log(`[OTX] No pulses found for ${domain}`);
            }

            return findings;

        } catch (error) {
            console.error(`[OTX] Error scanning ${domain}:`, error.message);
            // Don't crash the scan, just return empty
            return [];
        }
    }
}

module.exports = OTXConnector;
