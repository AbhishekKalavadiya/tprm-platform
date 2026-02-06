const axios = require('axios');

class GoogleDorkConnector {
    constructor(config = {}) {
        this.id = 'google-dorks';
        this.name = 'Google Dorks (Leak Check)';
        this.description = 'Scans public paste sites (Pastebin, etc.) for leaked credentials or data related to the vendor domain using Google Custom Search.';
        this.apiKey = config.apiKey || null;
        this.searchEngineId = config.searchEngineId || null; // CX ID
    }

    async execute(config, target) {
        // Runtime config overrides
        const apiKey = config.api_key || this.apiKey;
        const searchEngineId = config.search_engine_id || this.searchEngineId;

        if (!apiKey || !searchEngineId) {
            console.warn('[GoogleDorks] Missing API Key or Search Engine ID (CX). Skipping.');
            return [];
        }

        const { domain } = target;
        if (!domain) return [];

        console.log(`[GoogleDorks] Dorking for ${domain}...`);

        // Dork Queries
        // 1. Pastebin leaks
        const queries = [
            `site:pastebin.com "${domain}"`,
            `site:github.com "${domain}" password`,
            `site:trello.com "${domain}"`
        ];

        const findings = [];

        try {
            // We'll just run the first query for the MVP to save quota (100 req/day free)
            // In a real app, we might loop or rotate queries.
            const query = queries[0];

            const response = await axios.get('https://www.googleapis.com/customsearch/v1', {
                params: {
                    key: apiKey,
                    cx: searchEngineId,
                    q: query
                },
                timeout: 10000
            });

            const items = response.data.items || [];

            if (items.length > 0) {
                console.log(`[GoogleDorks] Found ${items.length} potential leaks for ${domain}`);

                items.forEach(item => {
                    findings.push({
                        type: 'BREACH',
                        severity: 'HIGH', // Potential leak is high
                        title: `Potential Data Leak on Pastebin`,
                        description: `Google Search found a reference to ${domain} on Pastebin, which may indicate leaked chemicals or data.`,
                        status: 'OPEN',
                        source: {
                            connectorId: this.id,
                            sourceName: 'Google Dorks',
                            sourceUrl: item.link
                        },
                        technicalDetails: {
                            snippet: item.snippet,
                            link: item.link
                        }
                    });
                });
            } else {
                console.log(`[GoogleDorks] No results found for ${domain}`);
            }

            return findings;

        } catch (error) {
            console.error(`[GoogleDorks] Search failed for ${domain}:`, error.message);
            // Don't crash
            return [];
        }
    }
}

module.exports = GoogleDorkConnector;
