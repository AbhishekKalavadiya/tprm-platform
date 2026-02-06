class AbuseChConnector {
    constructor(config = {}) {
        this.id = 'abuse-ch';
        this.name = 'Abuse.ch URLhaus';
        this.description = 'Checks if the domain is currently hosting malware URLs known to URLhaus.';
        this.apiKey = config.apiKey || null;
    }

    async execute(config, target) {
        const apiKey = config.api_key || this.apiKey;

        if (!apiKey) {
            console.warn('[Abuse.ch] No API Key provided (Global or Tenant). Skipping.');
            return [];
        }

        const { domain } = target;
        if (!domain) return [];

        console.log(`[Abuse.ch] Querying for ${domain}...`);

        try {
            // URLhaus API: POST /v1/host/
            const form = new FormData();
            form.append('host', domain);

            const response = await axios.post('https://urlhaus-api.abuse.ch/v1/host/', form, {
                headers: {
                    ...form.getHeaders(),
                    'Auth-Key': apiKey
                },
                timeout: 15000
            });

            const data = response.data;
            const findings = [];

            if (data.query_status === 'ok' && data.urls && data.urls.length > 0) {
                console.log(`[Abuse.ch] Found ${data.urls.length} malware URLs on ${domain}`);

                // Check for online/active threats
                const onlineUrls = data.urls.filter(u => u.url_status === 'online');

                if (onlineUrls.length > 0) {
                    findings.push({
                        type: 'THREAT_INTEL',
                        severity: 'CRITICAL',
                        title: `Active Malware Hosted on Domain`,
                        description: `Abuse.ch (URLhaus) reports ${onlineUrls.length} active malware URLs hosted on ${domain}. This is a critical compromise indicator.`,
                        status: 'OPEN',
                        source: {
                            connectorId: this.id,
                            sourceName: 'Abuse.ch URLhaus',
                            sourceUrl: `https://urlhaus.abuse.ch/host/${domain}/`
                        },
                        technicalDetails: {
                            malwareSamples: onlineUrls.slice(0, 5).map(u => ({ url: u.url, threat: u.threat, tags: u.tags }))
                        }
                    });
                } else {
                    // Only offline/historical findings
                    findings.push({
                        type: 'THREAT_INTEL',
                        severity: 'MEDIUM',
                        title: `Historical Malware Hosting`,
                        description: `Domain ${domain} was previously used to host malware (now offline), according to URLhaus.`,
                        status: 'OPEN',
                        source: {
                            connectorId: this.id,
                            sourceName: 'Abuse.ch URLhaus',
                            sourceUrl: `https://urlhaus.abuse.ch/host/${domain}/`
                        },
                        technicalDetails: {
                            offlineCount: data.urls.length
                        }
                    });
                }

            } else {
                console.log(`[Abuse.ch] No malware found for ${domain}`);
            }

            return findings;

        } catch (error) {
            console.error(`[Abuse.ch] Scan failed for ${domain}:`, error.message);
            // Don't crash
            return [];
        }
    }
}

module.exports = AbuseChConnector;
