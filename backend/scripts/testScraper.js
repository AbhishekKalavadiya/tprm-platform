const HTMLScraperConnector = require('../src/modules/monitoring/connectors/htmlScraper');

const runTest = async () => {
    const scraper = new HTMLScraperConnector();
    console.log('Testing HTML Scraper on netflix.com...');

    try {
        const findings = await scraper.execute({}, { domain: 'netflix.com', name: 'Netflix' });
        console.log('Findings:', JSON.stringify(findings, null, 2));
    } catch (err) {
        console.error('Fatal Error:', err);
    }
};

runTest();
