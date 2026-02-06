
/**
 * Verification Script for CM Connectors
 * Usage: node verify_connectors.js
 */

const crtsh = require('./src/modules/monitoring/services/connectors/crtsh');
const observatory = require('./src/modules/monitoring/services/connectors/observatory');

async function verify() {
    console.log('--- Starting Connector Verification ---');
    const target = { primaryDomain: 'hackerone.com', name: 'HackerOne' };

    // 1. Test Crt.sh
    console.log('\n[1] Testing Crt.sh (Asset Discovery)...');
    try {
        const start = Date.now();
        const results = await crtsh.scan(target);
        console.log(`Duration: ${(Date.now() - start)}ms`);
        console.log(`Assets Found: ${results.assets ? results.assets.length : 0}`);
        console.log(`Findings: ${results.findings ? results.findings.length : 0}`);
        if (results.findings && results.findings.length > 0) {
            console.log('Sample Finding:', JSON.stringify(results.findings[0], null, 2));
        }
        if (results.error) {
            console.error('Crt.sh Error:', results.error);
        }
    } catch (err) {
        console.error('Crt.sh Critical Fail:', err);
    }

    // 2. Test Observatory
    console.log('\n[2] Testing Mozilla Observatory (Hygiene)...');
    try {
        const start = Date.now();
        const results = await observatory.scan(target);
        console.log(`Duration: ${(Date.now() - start)}ms`);
        console.log(`Stats:`, results.stats);
        console.log(`Findings: ${results.findings ? results.findings.length : 0}`);
        if (results.findings && results.findings.length > 0) {
            console.log('Sample Finding:', JSON.stringify(results.findings[0], null, 2));
        }
        if (results.error) {
            console.error('Observatory Error:', results.error);
        }
    } catch (err) {
        console.error('Observatory Critical Fail:', err);
    }
}

verify();
