/**
 * =============================================================================
 * Automation Rules — End-to-End API Test Script
 * =============================================================================
 * 
 * Tests CRUD operations for automation rules and verifies trigger wiring.
 * 
 * Usage:
 *   cd backend && node tests/test-automation-rules.js
 * 
 * Prerequisites:
 *   - Backend running on localhost:5002
 *   - Admin user exists
 */

const http = require('http');

// ─── Config ────────────────────────────────────────────────────────────────────
const BASE_URL = 'http://localhost:5002';
const ADMIN_EMAIL = process.env.TEST_EMAIL || 'admin@acme.com';
const ADMIN_PASSWORD = process.env.TEST_PASSWORD || 'password123';

// ─── Helpers ───────────────────────────────────────────────────────────────────
let AUTH_TOKEN = '';
let TENANT_ID = '';
let createdRuleIds = [];
let passed = 0;
let failed = 0;

function request(method, path, body = null) {
    return new Promise((resolve, reject) => {
        const url = new URL(path, BASE_URL);
        const options = {
            hostname: url.hostname,
            port: url.port,
            path: url.pathname + url.search,
            method,
            headers: {
                'Content-Type': 'application/json',
                ...(AUTH_TOKEN ? { 'Authorization': `Bearer ${AUTH_TOKEN}` } : {}),
                ...(TENANT_ID ? { 'x-tenant-id': TENANT_ID } : {})
            }
        };

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, data: JSON.parse(data) });
                } catch {
                    resolve({ status: res.statusCode, data: data });
                }
            });
        });
        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

function pass(msg) { passed++; console.log(`  [PASS]  ${msg}`); }
function fail(msg) { failed++; console.log(`  [FAIL]  ${msg}`); }
function info(msg) { console.log(`  [INFO]  ${msg}`); }

function assert(condition, passMsg, failMsg) {
    if (condition) { pass(passMsg); return true; }
    fail(failMsg); return false;
}

// ─── Tests ─────────────────────────────────────────────────────────────────────

async function authenticate() {
    console.log('\n======================================================');
    console.log('  PHASE 0: Authentication');
    console.log('======================================================');

    const res = await request('POST', '/api/auth/login', {
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD
    });

    if (!assert(res.status === 200 && res.data.success,
        `Logged in as ${ADMIN_EMAIL}`,
        `Login failed (${res.status}): ${JSON.stringify(res.data.message || res.data)}`)) {
        process.exit(1);
    }

    AUTH_TOKEN = res.data.data?.token || '';
    TENANT_ID = res.data.data?.user?.tenantId || '';

    if (!AUTH_TOKEN || !TENANT_ID) { fail('Missing token or tenantId'); process.exit(1); }
    info(`Token: ${AUTH_TOKEN.substring(0, 20)}...`);
    info(`Tenant: ${TENANT_ID}`);
    return true;
}

async function testListRules() {
    console.log('\n======================================================');
    console.log('  TEST 1: List Rules (GET /api/automation/rules)');
    console.log('======================================================');

    const res = await request('GET', '/api/automation/rules');
    assert(res.status === 200 && res.data.success,
        `List rules endpoint: ${res.data.count || 0} rule(s)`,
        `List failed (${res.status}): ${res.data.message}`);
    return res.data.data?.rules || [];
}

async function testCreateRule() {
    console.log('\n======================================================');
    console.log('  TEST 2: Create Rule (POST /api/automation/rules)');
    console.log('======================================================');

    // Test 2a: Create a vendor_created rule with send_notification action
    const rule1 = await request('POST', '/api/automation/rules', {
        name: '[TEST] Alert on New Vendor',
        description: 'Send notification when vendor is created',
        isActive: true,
        trigger: {
            type: 'vendor_created',
            conditions: []
        },
        actions: [{
            type: 'send_notification',
            config: {
                title: 'New Vendor Added',
                message: 'A new vendor {{vendor.name}} was added.',
                type: 'info'
            }
        }]
    });

    if (assert(rule1.status === 201 && rule1.data.success,
        'Created "Alert on New Vendor" rule',
        `Create failed (${rule1.status}): ${rule1.data.message}`)) {
        createdRuleIds.push(rule1.data.data._id);
        info(`Rule ID: ${rule1.data.data._id}`);
        assert(rule1.data.data.name === '[TEST] Alert on New Vendor', 'Rule name correct', 'Rule name mismatch');
        assert(rule1.data.data.trigger.type === 'vendor_created', 'Trigger type correct', 'Trigger type mismatch');
        assert(rule1.data.data.actions.length === 1, 'Has 1 action', 'Action count mismatch');
        assert(rule1.data.data.isActive === true, 'Rule is active', 'Rule not active');
    }

    // Test 2b: Create an assessment_completed rule with conditions
    const rule2 = await request('POST', '/api/automation/rules', {
        name: '[TEST] High Risk Assessment Alert',
        description: 'Alert when high-risk assessment completes',
        isActive: true,
        trigger: {
            type: 'assessment_completed',
            conditions: [{
                field: 'riskLevel',
                operator: 'equals',
                value: 'High'
            }]
        },
        actions: [{
            type: 'send_email',
            config: {
                to: 'risk-team@example.com',
                subject: 'High Risk Assessment Completed',
                body: 'Assessment {{assessment.name}} completed with High risk.'
            }
        }]
    });

    if (assert(rule2.status === 201 && rule2.data.success,
        'Created "High Risk Assessment Alert" rule',
        `Create failed (${rule2.status}): ${rule2.data.message}`)) {
        createdRuleIds.push(rule2.data.data._id);
        assert(rule2.data.data.trigger.conditions.length === 1, 'Has 1 condition', 'No conditions');
        assert(rule2.data.data.trigger.conditions[0].field === 'riskLevel', 'Condition field correct', 'Condition field mismatch');
    }

    // Test 2c: Create a vendor_updated rule with change_status action
    const rule3 = await request('POST', '/api/automation/rules', {
        name: '[TEST] Auto-Flag Critical Vendors',
        description: 'When vendor updated to Critical tier, change status',
        isActive: false,
        trigger: {
            type: 'vendor_updated',
            conditions: [{
                field: 'riskTier',
                operator: 'equals',
                value: 'Critical'
            }]
        },
        actions: [{
            type: 'change_status',
            config: { model: 'Vendor', newStatus: 'Under Review' }
        }]
    });

    if (assert(rule3.status === 201 && rule3.data.success,
        'Created "Auto-Flag Critical Vendors" rule (inactive)',
        `Create failed (${rule3.status}): ${rule3.data.message}`)) {
        createdRuleIds.push(rule3.data.data._id);
        assert(rule3.data.data.isActive === false, 'Rule is inactive', 'Should be inactive');
    }

    return createdRuleIds;
}

async function testCreateRuleValidation() {
    console.log('\n======================================================');
    console.log('  TEST 3: Create Rule Validation');
    console.log('======================================================');

    // Missing required name
    const res = await request('POST', '/api/automation/rules', {
        trigger: { type: 'vendor_created' },
        actions: [{ type: 'send_email', config: {} }]
    });
    assert(res.status === 500 || res.status === 400,
        'Rule without name rejected',
        `Expected error but got ${res.status}`);

    // Missing trigger type
    const res2 = await request('POST', '/api/automation/rules', {
        name: '[TEST] Invalid Rule',
        trigger: { type: 'invalid_trigger' },
        actions: [{ type: 'send_email', config: {} }]
    });
    assert(res2.status === 500 || res2.status === 400,
        'Rule with invalid trigger type rejected',
        `Expected error but got ${res2.status}`);
}

async function testUpdateRule(ruleId) {
    console.log('\n======================================================');
    console.log('  TEST 4: Update Rule (PUT /api/automation/rules/:id)');
    console.log('======================================================');

    const res = await request('PUT', `/api/automation/rules/${ruleId}`, {
        name: '[TEST] Alert on New Vendor (Updated)',
        description: 'Updated description'
    });

    assert(res.status === 200 && res.data.success,
        'Rule updated successfully',
        `Update failed (${res.status}): ${res.data.message}`);
    assert(res.data.data.name === '[TEST] Alert on New Vendor (Updated)',
        'Updated name persisted',
        `Name not updated: ${res.data.data.name}`);

    // Verify via GET
    const listRes = await request('GET', '/api/automation/rules');
    const rule = listRes.data.data?.rules?.find(r => r._id === ruleId);
    assert(rule?.description === 'Updated description',
        'Updated description verified via list',
        `Description not updated: ${rule?.description}`);
}

async function testToggleRule(ruleId) {
    console.log('\n======================================================');
    console.log('  TEST 5: Toggle Rule (POST /api/automation/rules/:id/toggle)');
    console.log('======================================================');

    // Get current state
    const listRes = await request('GET', '/api/automation/rules');
    const rule = listRes.data.data?.rules?.find(r => r._id === ruleId);
    const wasBefore = rule?.isActive;

    // Toggle
    const res = await request('POST', `/api/automation/rules/${ruleId}/toggle`);
    assert(res.status === 200 && res.data.success,
        `Rule toggled from ${wasBefore} to ${res.data.data.isActive}`,
        `Toggle failed (${res.status}): ${res.data.message}`);
    assert(res.data.data.isActive === !wasBefore,
        'isActive flipped correctly',
        `Expected ${!wasBefore} but got ${res.data.data.isActive}`);

    // Toggle back
    const res2 = await request('POST', `/api/automation/rules/${ruleId}/toggle`);
    assert(res2.data.data.isActive === wasBefore,
        'Toggled back to original state',
        `Expected ${wasBefore} but got ${res2.data.data.isActive}`);
}

async function testListAfterCreate() {
    console.log('\n======================================================');
    console.log('  TEST 6: Verify List After Creates');
    console.log('======================================================');

    const res = await request('GET', '/api/automation/rules');
    assert(res.status === 200 && res.data.success, 'List endpoint working', 'List failed');

    const rules = res.data.data?.rules || [];
    const testRules = rules.filter(r => r.name.includes('[TEST]'));
    assert(testRules.length >= 3,
        `Found ${testRules.length} test rules in list`,
        `Expected at least 3 test rules, found ${testRules.length}`);

    // Verify populated createdBy
    const withCreator = testRules.find(r => r.createdBy?.name || r.createdBy?.email);
    assert(withCreator != null,
        'createdBy is populated with user data',
        'createdBy not populated');
}

async function testDeleteRule() {
    console.log('\n======================================================');
    console.log('  TEST 7: Delete Rule (DELETE /api/automation/rules/:id)');
    console.log('======================================================');

    // Create a temp rule to delete
    const createRes = await request('POST', '/api/automation/rules', {
        name: '[TEST] Temp Rule to Delete',
        trigger: { type: 'vendor_created' },
        actions: [{ type: 'send_notification', config: { title: 'test', message: 'test' } }]
    });

    if (createRes.status !== 201) { fail('Cannot create temp rule'); return; }
    const tempId = createRes.data.data._id;

    const res = await request('DELETE', `/api/automation/rules/${tempId}`);
    assert(res.status === 200 && res.data.success,
        'Rule deleted successfully',
        `Delete failed (${res.status}): ${res.data.message}`);

    // Verify it's gone
    const listRes = await request('GET', '/api/automation/rules');
    const found = listRes.data.data?.rules?.find(r => r._id === tempId);
    assert(!found, 'Deleted rule not in list', 'Deleted rule still in list');
}

async function testNotFound() {
    console.log('\n======================================================');
    console.log('  TEST 8: 404 Handling');
    console.log('======================================================');

    const fakeId = '000000000000000000000000';

    const updateRes = await request('PUT', `/api/automation/rules/${fakeId}`, { name: 'Nope' });
    assert(updateRes.status === 404, 'Update returns 404 for non-existent rule', `Expected 404, got ${updateRes.status}`);

    const deleteRes = await request('DELETE', `/api/automation/rules/${fakeId}`);
    assert(deleteRes.status === 404, 'Delete returns 404 for non-existent rule', `Expected 404, got ${deleteRes.status}`);

    const toggleRes = await request('POST', `/api/automation/rules/${fakeId}/toggle`);
    assert(toggleRes.status === 404, 'Toggle returns 404 for non-existent rule', `Expected 404, got ${toggleRes.status}`);
}

async function cleanup() {
    console.log('\n======================================================');
    console.log('  CLEANUP: Removing Test Rules');
    console.log('======================================================');

    for (const id of createdRuleIds) {
        try {
            const res = await request('DELETE', `/api/automation/rules/${id}`);
            if (res.status === 200) {
                pass(`Deleted rule: ${id}`);
            } else {
                info(`Could not delete ${id}: ${res.data.message}`);
            }
        } catch (err) {
            info(`Error deleting ${id}: ${err.message}`);
        }
    }

    if (createdRuleIds.length === 0) {
        info('No test rules to clean up');
    }
}

// ─── Main ──────────────────────────────────────────────────────────────────────
async function main() {
    console.log('======================================================');
    console.log('  Automation Rules — API Test Suite');
    console.log('  Tests: CRUD + Toggle + Validation + 404 Handling');
    console.log('======================================================');

    try {
        await authenticate();

        // Check initial state
        await testListRules();

        // CRUD
        const ruleIds = await testCreateRule();
        await testCreateRuleValidation();
        if (ruleIds.length > 0) {
            await testUpdateRule(ruleIds[0]);
            await testToggleRule(ruleIds[0]);
        }

        // Verify list
        await testListAfterCreate();

        // Delete
        await testDeleteRule();

        // 404 handling
        await testNotFound();

        console.log('\n======================================================');
        if (failed === 0) {
            console.log(`  ALL ${passed} TESTS PASSED`);
        } else {
            console.log(`  ${passed} PASSED, ${failed} FAILED`);
        }
        console.log('======================================================\n');

    } catch (err) {
        fail(`Unexpected error: ${err.message}`);
        console.error(err);
    } finally {
        await cleanup();
    }
}

main();
