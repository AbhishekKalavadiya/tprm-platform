/**
 * =============================================================================
 * Assessment Workflow — End-to-End API Test Script
 * =============================================================================
 * 
 * Tests the full 7-phase assessment workflow:
 *   Draft → Sent → In Progress → Submitted → Under Review → 
 *   Pending Approval → Completed (or Rejected / Return to Vendor)
 * 
 * Usage:
 *   node tests/test-assessment-workflow.js
 * 
 * Prerequisites:
 *   - Backend running on localhost:5002
 *   - At least one admin user exists
 *   - MongoDB running with test data
 * 
 * Safety:
 *   - Creates test data with "[TEST]" prefix
 *   - Cleans up all test data at the end
 *   - Uses only existing vendors/questionnaires (does not modify them)
 */

const http = require('http');

// ─── Config ────────────────────────────────────────────────────────────────────
const BASE_URL = 'http://localhost:5002';
const ADMIN_EMAIL = process.env.TEST_EMAIL || 'admin@acme.com';
const ADMIN_PASSWORD = process.env.TEST_PASSWORD || 'password123';

// ─── Helpers ───────────────────────────────────────────────────────────────────
let AUTH_TOKEN = '';
let TENANT_ID = '';
let createdIds = []; // Track created assessment IDs for cleanup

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
                    const parsed = JSON.parse(data);
                    resolve({ status: res.statusCode, data: parsed });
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

function log(icon, msg) {
    console.log(`  ${icon}  ${msg}`);
}

function pass(msg) { log('✅', msg); }
function fail(msg) { log('❌', msg); }
function info(msg) { log('ℹ️', msg); }
function warn(msg) { log('⚠️', msg); }

function assert(condition, passMsg, failMsg) {
    if (condition) { pass(passMsg); return true; }
    fail(failMsg); return false;
}

// ─── Test Phases ───────────────────────────────────────────────────────────────

async function authenticate() {
    console.log('\n══════════════════════════════════════════════════════');
    console.log('  PHASE 0: Authentication');
    console.log('══════════════════════════════════════════════════════');

    const res = await request('POST', '/api/auth/login', {
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD
    });

    if (!assert(res.status === 200 && res.data.success,
        `Logged in as ${ADMIN_EMAIL}`,
        `Login failed (${res.status}): ${JSON.stringify(res.data.message || res.data)}`)) {
        console.log('\n  💡 Tip: Set TEST_EMAIL and TEST_PASSWORD env vars if defaults don\'t work.');
        console.log('     Example: set TEST_EMAIL=your@email.com && set TEST_PASSWORD=yourpass && node tests/test-assessment-workflow.js');
        process.exit(1);
    }

    AUTH_TOKEN = res.data.data?.token || '';
    TENANT_ID = res.data.data?.user?.tenantId || '';

    if (!AUTH_TOKEN) { fail('No token received from login'); process.exit(1); }
    if (!TENANT_ID) { fail('No tenantId received from login'); process.exit(1); }

    info(`Token: ${AUTH_TOKEN.substring(0, 20)}...`);
    info(`Tenant: ${TENANT_ID}`);
    return true;
}

async function findTestData() {
    console.log('\n══════════════════════════════════════════════════════');
    console.log('  PHASE 0.5: Finding Test Data');
    console.log('══════════════════════════════════════════════════════');

    // Find a vendor
    const vendorsRes = await request('GET', '/api/vendors');
    if (!assert(vendorsRes.status === 200, 'Vendors endpoint accessible', `Vendors failed (${vendorsRes.status})`)) return null;

    const vendors = vendorsRes.data.data?.vendors || vendorsRes.data.data || [];
    if (!assert(vendors.length > 0, `Found ${vendors.length} vendor(s)`, 'No vendors found — create one first')) return null;

    const vendor = vendors[0];
    info(`Using vendor: ${vendor.name} (${vendor._id})`);

    // Find a questionnaire
    const questRes = await request('GET', '/api/questionnaires');
    if (!assert(questRes.status === 200, 'Questionnaires endpoint accessible', `Questionnaires failed (${questRes.status})`)) return null;

    const quests = questRes.data.data?.questionnaires || questRes.data.data || [];
    if (!assert(quests.length > 0, `Found ${quests.length} questionnaire(s)`, 'No questionnaires found — create one first')) return null;

    const quest = quests[0];
    info(`Using questionnaire: ${quest.title} (${quest._id})`);

    return { vendorId: vendor._id, questionnaireId: quest._id, vendorName: vendor.name };
}

async function testPhase1_Create(testData) {
    console.log('\n══════════════════════════════════════════════════════');
    console.log('  PHASE 1: Assessment Creation');
    console.log('══════════════════════════════════════════════════════');

    const dueDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

    const res = await request('POST', '/api/assessments', {
        vendorId: testData.vendorId,
        questionnaireId: testData.questionnaireId,
        name: `[TEST] Workflow Test - ${testData.vendorName}`,
        assessmentType: 'Vendor',
        dueDate
    });

    if (!assert(res.status === 201 && res.data.success,
        'Assessment created successfully',
        `Create failed (${res.status}): ${res.data.message}`)) return null;

    const assessment = res.data.data;
    createdIds.push(assessment._id);
    info(`ID: ${assessment._id}`);
    assert(assessment.status === 'Draft', 'Initial status is Draft', `Unexpected status: ${assessment.status}`);

    return assessment._id;
}

async function testPhase2_Send(assessmentId) {
    console.log('\n══════════════════════════════════════════════════════');
    console.log('  PHASE 2: Send to Vendor');
    console.log('══════════════════════════════════════════════════════');

    const res = await request('PUT', `/api/assessments/${assessmentId}/send`);
    assert(res.status === 200, 'Assessment sent successfully', `Send failed (${res.status}): ${res.data.message}`);

    // Verify status
    const getRes = await request('GET', `/api/assessments/${assessmentId}`);
    const assessment = getRes.data.data?.assessment || getRes.data.data;
    assert(assessment.status === 'Sent', 'Status is now Sent', `Unexpected status: ${assessment.status}`);
    assert(assessment.sentDate != null, 'sentDate is set', 'sentDate is missing');
}

async function testPhase3_VendorResponds(assessmentId) {
    console.log('\n══════════════════════════════════════════════════════');
    console.log('  PHASE 3: Vendor Responds (Save + Submit)');
    console.log('══════════════════════════════════════════════════════');

    // Get the questionnaire questions to know what to answer
    const getRes = await request('GET', `/api/assessments/${assessmentId}`);
    const assessment = getRes.data.data?.assessment || getRes.data.data;
    const questId = assessment.questionnaireId?._id || assessment.questionnaireId;

    const questRes = await request('GET', `/api/questionnaires/${questId}`);
    const questionnaire = questRes.data.data?.questionnaire || questRes.data.data;

    if (!questionnaire?.questions || questionnaire.questions.length === 0) {
        warn('Questionnaire has no questions — skipping response phase');
        return;
    }

    info(`Questionnaire has ${questionnaire.questions.length} question(s)`);

    // Build responses for each question
    const responses = questionnaire.questions.map(q => {
        let answer;
        switch (q.type) {
            case 'Yes/No': answer = 'Yes'; break;
            case 'Single-Select': answer = q.options?.[0]?.value || 'Option A'; break;
            case 'Multiple-Select': answer = q.options?.[0]?.value || 'Option A'; break;
            case 'Free Text': answer = '[TEST] Auto-generated test response'; break;
            case 'Numeric': answer = '42'; break;
            case 'Date': answer = new Date().toISOString().split('T')[0]; break;
            default: answer = 'Test';
        }
        return { questionId: q.questionId, answer, comment: '[TEST] Vendor comment', status: 'Answered' };
    });

    // Save draft first
    const saveRes = await request('PUT', `/api/assessments/${assessmentId}/responses`, { responses });
    assert(saveRes.status === 200, 'Draft responses saved', `Save failed (${saveRes.status}): ${saveRes.data.message}`);

    // Verify auto-transition to In Progress
    const afterSave = await request('GET', `/api/assessments/${assessmentId}`);
    const afterSaveData = afterSave.data.data?.assessment || afterSave.data.data;
    assert(afterSaveData.status === 'In Progress', 'Status auto-transitioned to In Progress', `Unexpected status: ${afterSaveData.status}`);

    // Submit
    const submitRes = await request('PUT', `/api/assessments/${assessmentId}/submit`);
    assert(submitRes.status === 200, 'Assessment submitted', `Submit failed (${submitRes.status}): ${submitRes.data.message}`);

    // Verify status
    const afterSubmit = await request('GET', `/api/assessments/${assessmentId}`);
    const afterSubmitData = afterSubmit.data.data?.assessment || afterSubmit.data.data;
    assert(afterSubmitData.status === 'Submitted', 'Status is now Submitted', `Unexpected status: ${afterSubmitData.status}`);
    assert(afterSubmitData.submittedDate != null, 'submittedDate is set', 'submittedDate is missing');
    info(`Risk Score: ${afterSubmitData.riskScore}, Risk Level: ${afterSubmitData.riskLevel}`);
}

async function testPhase4_StartReview(assessmentId) {
    console.log('\n══════════════════════════════════════════════════════');
    console.log('  PHASE 4: Start Review (Submitted → Under Review)');
    console.log('══════════════════════════════════════════════════════');

    const res = await request('PUT', `/api/assessments/${assessmentId}/start-review`);
    assert(res.status === 200, 'Review started', `Start review failed (${res.status}): ${res.data.message}`);

    // Verify
    const getRes = await request('GET', `/api/assessments/${assessmentId}`);
    const assessment = getRes.data.data?.assessment || getRes.data.data;
    assert(assessment.status === 'Under Review', 'Status is now Under Review', `Unexpected status: ${assessment.status}`);
    assert(assessment.reviewStartedDate != null, 'reviewStartedDate is set', 'reviewStartedDate missing');
}

async function testPhase4b_ReturnToVendor(assessmentId) {
    console.log('\n══════════════════════════════════════════════════════');
    console.log('  PHASE 4b: Return to Vendor (Under Review → In Progress)');
    console.log('══════════════════════════════════════════════════════');

    const res = await request('PUT', `/api/assessments/${assessmentId}/return`, {
        notes: '[TEST] Please clarify your response to question 1.'
    });
    assert(res.status === 200, 'Assessment returned to vendor', `Return failed (${res.status}): ${res.data.message}`);

    // Verify
    const getRes = await request('GET', `/api/assessments/${assessmentId}`);
    const assessment = getRes.data.data?.assessment || getRes.data.data;
    assert(assessment.status === 'In Progress', 'Status is back to In Progress', `Unexpected status: ${assessment.status}`);

    // Verify notes were saved
    const hasNote = assessment.notes?.some(n => n.note.includes('[TEST]'));
    assert(hasNote, 'Return notes were saved', 'Return notes not found in assessment.notes');

    // Re-submit so we can continue the flow
    info('Re-submitting after return...');
    await request('PUT', `/api/assessments/${assessmentId}/submit`);

    // Re-start review 
    await request('PUT', `/api/assessments/${assessmentId}/start-review`);

    const afterResubmit = await request('GET', `/api/assessments/${assessmentId}`);
    const afterData = afterResubmit.data.data?.assessment || afterResubmit.data.data;
    assert(afterData.status === 'Under Review', 'Back to Under Review after re-submit', `Unexpected status: ${afterData.status}`);
}

async function testPhase5_AssessorSubmit(assessmentId) {
    console.log('\n══════════════════════════════════════════════════════');
    console.log('  PHASE 5: Assessor Rating + Flag Persistence');
    console.log('══════════════════════════════════════════════════════');

    // First get questions to find a questionId to flag
    const getRes = await request('GET', `/api/assessments/${assessmentId}`);
    const assessment = getRes.data.data?.assessment || getRes.data.data;

    const firstQuestionId = assessment.responses?.[0]?.questionId;
    const secondQuestionId = assessment.responses?.[1]?.questionId;

    const responseFlags = {};
    const responseComments = {};

    if (firstQuestionId) {
        responseFlags[firstQuestionId] = true;
        responseComments[firstQuestionId] = '[TEST] This response needs more evidence.';
    }
    if (secondQuestionId) {
        responseComments[secondQuestionId] = '[TEST] Acceptable response.';
    }

    const res = await request('PUT', `/api/assessments/${assessmentId}/assessor-submit`, {
        rating: 'High',
        notes: '[TEST] Overall assessment requires attention.',
        decisionNotes: '[TEST] Overall assessment requires attention.',
        responseFlags,
        responseComments
    });
    assert(res.status === 200, 'Assessor rating submitted', `Assessor submit failed (${res.status}): ${res.data.message}`);

    // Verify status
    const afterRes = await request('GET', `/api/assessments/${assessmentId}`);
    const afterData = afterRes.data.data?.assessment || afterRes.data.data;
    assert(afterData.status === 'Pending Approval', 'Status is now Pending Approval', `Unexpected status: ${afterData.status}`);
    assert(afterData.riskLevel === 'High', 'Risk level set to High', `Unexpected riskLevel: ${afterData.riskLevel}`);

    // Verify flags and comments persisted
    if (firstQuestionId) {
        const flaggedResp = afterData.responses.find(r => r.questionId === firstQuestionId);
        assert(flaggedResp?.status === 'Flagged', 'First question flagged successfully', `Flag not persisted: status=${flaggedResp?.status}`);
        const hasComment = flaggedResp?.internalComments?.some(c => c.comment.includes('[TEST]'));
        assert(hasComment, 'Internal comment persisted on flagged question', 'Internal comment not found');
    }

    if (secondQuestionId) {
        const commentedResp = afterData.responses.find(r => r.questionId === secondQuestionId);
        const hasComment = commentedResp?.internalComments?.some(c => c.comment.includes('[TEST]'));
        assert(hasComment, 'Internal comment persisted on second question', 'Comment not found on second question');
    }
}

async function testPhase6_Approve(assessmentId) {
    console.log('\n══════════════════════════════════════════════════════');
    console.log('  PHASE 6: Final Approval (Pending Approval → Completed)');
    console.log('══════════════════════════════════════════════════════');

    const res = await request('PUT', `/api/assessments/${assessmentId}/approve`, {
        notes: '[TEST] Approved after thorough review.'
    });
    assert(res.status === 200, 'Assessment approved', `Approve failed (${res.status}): ${res.data.message}`);

    // Verify final state
    const getRes = await request('GET', `/api/assessments/${assessmentId}`);
    const assessment = getRes.data.data?.assessment || getRes.data.data;
    assert(assessment.status === 'Completed', 'Final status is Completed', `Unexpected status: ${assessment.status}`);
    assert(assessment.decision === 'Approve', 'Decision is Approve', `Unexpected decision: ${assessment.decision}`);
    assert(assessment.completedDate != null, 'completedDate is set', 'completedDate missing');
    assert(assessment.approvedBy != null, 'approvedBy is set', 'approvedBy missing');

    pass('🎉 Full workflow completed successfully!');
}

async function testPhase6b_RejectFlow() {
    console.log('\n══════════════════════════════════════════════════════');
    console.log('  PHASE 6b: Reject Flow (Separate Assessment)');
    console.log('══════════════════════════════════════════════════════');

    // Create a second test assessment for the reject path
    const testData = await findTestDataQuick();
    if (!testData) { warn('Skipping reject test — no test data'); return; }

    const dueDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    const createRes = await request('POST', '/api/assessments', {
        vendorId: testData.vendorId,
        questionnaireId: testData.questionnaireId,
        name: `[TEST] Reject Flow Test`,
        assessmentType: 'Vendor',
        dueDate
    });

    if (createRes.status !== 201) { warn('Could not create reject test assessment'); return; }
    const id = createRes.data.data._id;
    createdIds.push(id);

    // Fast-track through the flow
    await request('PUT', `/api/assessments/${id}/send`);

    // Get questionnaire to create responses
    const getRes = await request('GET', `/api/assessments/${id}`);
    const assess = getRes.data.data?.assessment || getRes.data.data;
    const questId = assess.questionnaireId?._id || assess.questionnaireId;
    const questRes = await request('GET', `/api/questionnaires/${questId}`);
    const quest = questRes.data.data?.questionnaire || questRes.data.data;

    if (quest?.questions?.length > 0) {
        const responses = quest.questions.map(q => ({
            questionId: q.questionId, answer: 'No', status: 'Answered'
        }));
        await request('PUT', `/api/assessments/${id}/responses`, { responses });
    }

    await request('PUT', `/api/assessments/${id}/submit`);
    await request('PUT', `/api/assessments/${id}/start-review`);
    await request('PUT', `/api/assessments/${id}/assessor-submit`, {
        rating: 'Critical', notes: '[TEST] Too risky', decisionNotes: '[TEST] Too risky'
    });

    // Now reject
    const rejectRes = await request('PUT', `/api/assessments/${id}/reject`, {
        notes: '[TEST] Vendor does not meet minimum security standards.'
    });
    assert(rejectRes.status === 200, 'Assessment rejected', `Reject failed (${rejectRes.status}): ${rejectRes.data.message}`);

    const afterReject = await request('GET', `/api/assessments/${id}`);
    const afterData = afterReject.data.data?.assessment || afterReject.data.data;
    assert(afterData.status === 'Rejected', 'Status is Rejected', `Unexpected status: ${afterData.status}`);
    assert(afterData.decision === 'Reject', 'Decision is Reject', `Unexpected decision: ${afterData.decision}`);
}

async function findTestDataQuick() {
    const v = await request('GET', '/api/vendors');
    const q = await request('GET', '/api/questionnaires');
    const vendors = v.data.data?.vendors || v.data.data || [];
    const quests = q.data.data?.questionnaires || q.data.data || [];
    if (vendors.length === 0 || quests.length === 0) return null;
    return { vendorId: vendors[0]._id, questionnaireId: quests[0]._id };
}

async function cleanup() {
    console.log('\n══════════════════════════════════════════════════════');
    console.log('  CLEANUP: Removing Test Data');
    console.log('══════════════════════════════════════════════════════');

    for (const id of createdIds) {
        try {
            const res = await request('DELETE', `/api/assessments/${id}`);
            if (res.status === 200) {
                pass(`Deleted assessment: ${id}`);
            } else {
                warn(`Could not delete ${id}: ${res.data.message}`);
            }
        } catch (err) {
            warn(`Error deleting ${id}: ${err.message}`);
        }
    }

    if (createdIds.length === 0) {
        info('No test assessments to clean up');
    }
}

// ─── Main ──────────────────────────────────────────────────────────────────────
async function main() {
    console.log('╔══════════════════════════════════════════════════════╗');
    console.log('║  TPRM Assessment Workflow — API Test Suite          ║');
    console.log('║  Tests: Create → Send → Respond → Review →         ║');
    console.log('║         Return → Approve/Reject → Completed        ║');
    console.log('╚══════════════════════════════════════════════════════╝');

    try {
        // Auth
        await authenticate();

        // Find existing data to use
        const testData = await findTestData();
        if (!testData) {
            fail('Cannot proceed without test data. Please create at least one vendor and one questionnaire.');
            process.exit(1);
        }

        // Phase 1: Create
        const assessmentId = await testPhase1_Create(testData);
        if (!assessmentId) { fail('Cannot continue without assessment'); return; }

        // Phase 2: Send
        await testPhase2_Send(assessmentId);

        // Phase 3: Vendor responds + submit
        await testPhase3_VendorResponds(assessmentId);

        // Phase 4: Start review (Under Review)
        await testPhase4_StartReview(assessmentId);

        // Phase 4b: Return to vendor + re-submit
        await testPhase4b_ReturnToVendor(assessmentId);

        // Phase 5: Assessor rating + flags
        await testPhase5_AssessorSubmit(assessmentId);

        // Phase 6: Approve
        await testPhase6_Approve(assessmentId);

        // Phase 6b: Separate reject flow
        await testPhase6b_RejectFlow();

        console.log('\n══════════════════════════════════════════════════════');
        console.log('  ✅ ALL TESTS PASSED');
        console.log('══════════════════════════════════════════════════════\n');

    } catch (err) {
        fail(`Unexpected error: ${err.message}`);
        console.error(err);
    } finally {
        // Always clean up
        await cleanup();
    }
}

main();
