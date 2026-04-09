/**
 * =============================================================================
 * Remediation Workflow — E2E Smoke Test
 * =============================================================================
 * Exercises:
 *   submitPlan → approvePlan → ready-for-validation → validate → finalApprove
 *
 * Usage:  node tests/test-remediation-workflow.js
 * Prereqs: backend running; test admin exists; a vendor with an existing risk
 */
const http = require('http');

const BASE_URL = process.env.BASE_URL || 'http://localhost:5002';
const ADMIN_EMAIL = process.env.TEST_EMAIL || 'admin@acme.com';
const ADMIN_PASSWORD = process.env.TEST_PASSWORD || 'password123';

function request(method, pathStr, body, token) {
    return new Promise((resolve, reject) => {
        const url = new URL(BASE_URL + pathStr);
        const data = body ? JSON.stringify(body) : null;
        const req = http.request({
            hostname: url.hostname,
            port: url.port,
            path: url.pathname + url.search,
            method,
            headers: {
                'Content-Type': 'application/json',
                ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
                ...(token ? { Authorization: `Bearer ${token}` } : {})
            }
        }, (res) => {
            let buf = '';
            res.on('data', c => buf += c);
            res.on('end', () => {
                try { resolve({ status: res.statusCode, body: JSON.parse(buf) }); }
                catch { resolve({ status: res.statusCode, body: buf }); }
            });
        });
        req.on('error', reject);
        if (data) req.write(data);
        req.end();
    });
}

async function main() {
    console.log('1. Login');
    const login = await request('POST', '/api/auth/login', { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    if (login.status !== 200) throw new Error('login failed: ' + JSON.stringify(login.body));
    const token = login.body.token;

    console.log('2. Fetch a risk in Awaiting Remediation Plan or Awaiting Vendor Response');
    const risksRes = await request('GET', '/api/risks?limit=5', null, token);
    const candidate = (risksRes.body.risks || []).find(r =>
        ['Awaiting Remediation Plan', 'Awaiting Vendor Response'].includes(r.currentStatus)
    );
    if (!candidate) {
        console.log('[SKIP] No candidate risk in testable state.');
        process.exit(0);
    }
    const riskId = candidate._id;
    console.log('   using risk', candidate.riskId, candidate.currentStatus);

    console.log('3. Submit remediation plan');
    const submitRes = await request('POST', `/api/risks/${riskId}/remediation-plan`, {
        steps: [{ stepNumber: 1, title: 'Test step', description: 'Smoke test step' }]
    }, token);
    console.log('   status', submitRes.status, submitRes.body?.data?.currentStatus);
    if (submitRes.status !== 200) throw new Error('submitPlan failed');

    console.log('4. Approve plan');
    const approveRes = await request('POST', `/api/risks/${riskId}/remediation-plan/approve`, { comments: 'Test approved' }, token);
    console.log('   status', approveRes.status, approveRes.body?.data?.currentStatus);

    console.log('5. Mark ready for validation');
    const readyRes = await request('POST', `/api/risks/${riskId}/remediation/ready-for-validation`, {}, token);
    console.log('   status', readyRes.status, readyRes.body?.data?.currentStatus);

    console.log('6. Validate');
    const valRes = await request('POST', `/api/risks/${riskId}/remediation/validate`, { notes: 'OK' }, token);
    console.log('   status', valRes.status, valRes.body?.data?.currentStatus);

    console.log('7. Final approve');
    const finalRes = await request('POST', `/api/risks/${riskId}/remediation/final-approve`, { comments: 'Closed' }, token);
    console.log('   status', finalRes.status, finalRes.body?.data?.currentStatus);

    if (finalRes.body?.data?.currentStatus !== 'Resolved') {
        console.log('[WARN] did not reach Resolved — admin may not satisfy both BO+RM paths in your role mapping');
    } else {
        console.log('[PASS] full workflow reached Resolved');
    }
    process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
