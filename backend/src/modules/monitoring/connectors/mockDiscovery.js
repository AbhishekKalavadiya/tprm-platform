/**
 * =============================================================================
 * Mock Discovery Connector
 * =============================================================================
 * Simulates finding assets and vulnerabilities for verification purposes.
 * Does NOT make external network calls.
 */

const execute = async (config, target) => {
    const { domain } = target;
    const findings = [];

    // Simulate processing time
    await new Promise(resolve => setTimeout(resolve, 1500));

    // 1. Simulate Asset Discovery (Subdomain)
    findings.push({
        type: 'ASSET_DISCOVERY',
        severity: 'INFO',
        description: `Discovered subdomain: api.${domain}`,
        status: 'OPEN',
        technicalDetails: {
            assetType: 'subdomain',
            value: `api.${domain}`,
            ip: '192.168.1.50'
        }
    });

    // 2. Simulate Open Port
    findings.push({
        type: 'TECHNICAL',
        severity: 'MEDIUM',
        description: `Port 80 (HTTP) is open on ${domain}`,
        status: 'OPEN',
        technicalDetails: {
            port: 80,
            protocol: 'TCP',
            service: 'http'
        }
    });

    // 3. Simulate Certificate Issue (Random chance)
    if (Math.random() > 0.5) {
        findings.push({
            type: 'VULNERABILITY',
            severity: 'HIGH',
            description: `SSL Certificate for ${domain} expires in < 10 days`,
            status: 'OPEN',
            technicalDetails: {
                issuer: 'Let\'s Encrypt',
                expiryDate: new Date(Date.now() + 86400000 * 5).toISOString()
            }
        });
    }

    return findings;
};

module.exports = {
    execute
};
