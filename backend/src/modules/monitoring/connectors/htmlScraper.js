const axios = require('axios');

class HTMLScraperConnector {
    constructor(config = {}) {
        this.id = 'html-scraper';
        this.name = 'Supply Chain Scanner';
        this.description = 'Analyzes the vendor\'s homepage HTML to identify 4th-party technologies and vendors (e.g., AWS, Analytics, CDNs).';
        // No API Key required
    }

    async execute(config, target) {
        const { domain } = target;
        if (!domain) return [];

        console.log(`[SupplyChain] Scraping ${domain} for 4th-party vendors...`);

        // Known Signatures (Simple String Matching)
        const SIGNATURES = [
            { id: 'google-analytics', name: 'Google Analytics', match: 'google-analytics.com', type: 'ANALYTICS' },
            { id: 'aws-s3', name: 'Amazon AWS S3', match: 's3.amazonaws.com', type: 'CLOUD_PROVIDER' },
            { id: 'cloudflare', name: 'Cloudflare', match: 'cloudflare.com', type: 'CDN' },
            { id: 'salesforce', name: 'Salesforce', match: 'salesforce.com', type: 'CRM' },
            { id: 'hubspot', name: 'HubSpot', match: 'hs-scripts.com', type: 'MARKETING' },
            { id: 'shopify', name: 'Shopify', match: 'shopify.com', type: 'ECOMMERCE' },
            { id: 'wordpress', name: 'WordPress', match: 'wp-content', type: 'CMS' },
            { id: 'jquery', name: 'jQuery', match: 'jquery', type: 'LIBRARY' },
            { id: 'bootstrap', name: 'Bootstrap', match: 'bootstrap', type: 'FRAMEWORK' },
            { id: 'react', name: 'React', match: 'react', type: 'FRAMEWORK' }, // Often minified, but worth a shot
            { id: 'stripe', name: 'Stripe', match: 'js.stripe.com', type: 'PAYMENT' },
            { id: 'hotjar', name: 'Hotjar', match: 'hotjar.com', type: 'ANALYTICS' },
            { id: 'intercom', name: 'Intercom', match: 'intercom.io', type: 'SUPPORT' }
        ];

        try {
            // Try HTTPS first
            let html = '';
            try {
                const response = await axios.get(`https://${domain}`, {
                    timeout: 10000,
                    headers: { 'User-Agent': 'TPRM-Platform-Scanner/1.0' },
                    maxRedirects: 3
                });
                html = response.data;
            } catch (httpsErr) {
                console.warn(`[SupplyChain] HTTPS failed for ${domain}, trying HTTP...`);
                const response = await axios.get(`http://${domain}`, {
                    timeout: 10000,
                    headers: { 'User-Agent': 'TPRM-Platform-Scanner/1.0' }
                });
                html = response.data;
            }

            if (!html || typeof html !== 'string') return [];

            const findings = [];
            const foundVendors = new Set();

            SIGNATURES.forEach(sig => {
                if (html.toLowerCase().includes(sig.match)) {
                    findings.push({
                        type: 'SUPPLY_CHAIN',
                        severity: 'INFO', // Supply chain discovery is usually INFO unless deprecated
                        title: `Discovered 4th-Party Vendor: ${sig.name}`,
                        description: `Detected usage of ${sig.name} (${sig.type}) on the homepage.`,
                        status: 'OPEN',
                        source: {
                            connectorId: this.id,
                            sourceName: 'HTML Analysis',
                            sourceUrl: `https://${domain}`
                        },
                        technicalDetails: {
                            vendor: sig.name,
                            category: sig.type,
                            signature: sig.match
                        }
                    });
                    foundVendors.add(sig.name);
                }
            });

            console.log(`[SupplyChain] Found ${findings.length} vendors on ${domain}:`, Array.from(foundVendors));
            return findings;

        } catch (error) {
            console.error(`[SupplyChain] Scraping failed for ${domain}:`, error.message);
            // Don't crash
            return [];
        }
    }
}

module.exports = HTMLScraperConnector;
