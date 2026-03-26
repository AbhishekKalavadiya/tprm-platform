/**
 * =============================================================================
 * ONE-TIME MIGRATION: Set vendor_status for all existing vendors
 * =============================================================================
 *
 * PURPOSE: Backfill the vendor_status lifecycle field based on assessment history.
 *
 * USAGE:
 *   node scripts/migrate_vendor_status.js
 *   node scripts/migrate_vendor_status.js --dry-run     (preview only, no writes)
 *
 * This script iterates all tenants and for each vendor determines the correct
 * vendor_status based on their assessment history and existing fields.
 */

const mongoose = require('mongoose');
require('dotenv').config();

const DRY_RUN = process.argv.includes('--dry-run');
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/tprm_master';

// ─── Inline Schemas (lightweight, migration-only) ────────────────────────────

const VendorSchema = new mongoose.Schema({
    name: String,
    status: String,
    vendor_status: String,
    isActive: Boolean,
    offboardedAt: Date,
    offboardingStatus: String,
    statusHistory: [{ status: String, changedBy: mongoose.Schema.Types.ObjectId, changedAt: Date, reason: String }],
    updatedAt: Date,
    createdAt: Date
}, { strict: false });

const AssessmentSchema = new mongoose.Schema({
    vendorId: mongoose.Schema.Types.ObjectId,
    name: String,
    status: String,
    approval_decision: String,
    approved_at: Date,
    reviewStartedDate: Date,
    completedDate: Date,
    createdAt: Date,
    updatedAt: Date
}, { strict: false });

const AuditLogSchema = new mongoose.Schema({
    userId: mongoose.Schema.Types.ObjectId,
    action: String,
    resourceType: String,
    resourceId: mongoose.Schema.Types.ObjectId,
    details: mongoose.Schema.Types.Mixed,
    createdAt: { type: Date, default: Date.now }
}, { strict: false });

// ─── Migration Logic ─────────────────────────────────────────────────────────

async function migrateVendorsForTenant(tenantDb, tenantName) {
    // Register models on this tenant connection
    const Vendor = tenantDb.models.Vendor || tenantDb.model('Vendor', VendorSchema);
    const Assessment = tenantDb.models.Assessment || tenantDb.model('Assessment', AssessmentSchema);
    const AuditLog = tenantDb.models.AuditLog || tenantDb.model('AuditLog', AuditLogSchema);

    const vendors = await Vendor.find({});
    console.log(`\n  [${tenantName}] Found ${vendors.length} vendors to process`);

    const report = {
        tenant: tenantName,
        total: vendors.length,
        statusCounts: {},
        pendingApproval: [],
        assessmentsUpdated: 0,
        auditLogsCreated: 0,
        errors: []
    };

    for (const vendor of vendors) {
        try {
            const oldStatus = vendor.vendor_status || '(none)';
            let newStatus = null;
            let reason = '';

            // Step 1: Check for offboarded vendors
            if (vendor.status === 'Offboarded' || vendor.offboardedAt || vendor.offboardingStatus === 'Approved') {
                newStatus = 'Offboarded';
                reason = 'Vendor has offboarding markers (status/offboardedAt/offboardingStatus)';
            }

            // Step 2: If not offboarded, look at assessments
            if (!newStatus) {
                const assessments = await Assessment.find({ vendorId: vendor._id })
                    .sort({ createdAt: -1 });

                if (assessments.length === 0) {
                    // No assessments → Pending Onboarding
                    newStatus = 'Pending Onboarding';
                    reason = 'No assessments found';
                } else {
                    const latest = assessments[0];

                    // Check approval decision first (most definitive)
                    if (latest.approval_decision === 'Approved' || latest.approval_decision === 'Approved with Conditions') {
                        newStatus = 'Approved - Active';
                        reason = `Latest assessment has approval_decision="${latest.approval_decision}"`;
                    } else if (latest.approval_decision === 'Rejected') {
                        newStatus = 'Rejected';
                        reason = `Latest assessment was rejected`;
                    } else if (latest.status === 'Approved') {
                        // Legacy: assessment status is Approved but no approval_decision field
                        newStatus = 'Approved - Active';
                        reason = 'Latest assessment status is "Approved" (legacy)';
                    } else if (latest.status === 'Rejected') {
                        newStatus = 'Rejected';
                        reason = 'Latest assessment status is "Rejected"';
                    } else if (latest.status === 'Completed' || latest.status === 'Complete') {
                        // Completed but no approval decision → Pending Approval
                        newStatus = 'Pending Approval';
                        reason = 'Latest assessment is Complete but has no approval decision';

                        // Also update the assessment status to "Pending Approval"
                        if (!DRY_RUN) {
                            await Assessment.updateOne(
                                { _id: latest._id },
                                { $set: { status: 'Pending Approval' } }
                            );
                        }
                        report.assessmentsUpdated++;

                        report.pendingApproval.push({
                            vendorId: vendor._id.toString(),
                            vendorName: vendor.name,
                            assessmentId: latest._id.toString(),
                            assessmentName: latest.name || '(unnamed)'
                        });
                    } else if (['In Progress', 'Under Review', 'In Review', 'Sent', 'Submitted'].includes(latest.status)) {
                        newStatus = 'In Assessment';
                        reason = `Latest assessment status is "${latest.status}"`;
                    } else if (latest.status === 'Pending Approval') {
                        newStatus = 'Pending Approval';
                        reason = 'Latest assessment already in "Pending Approval"';

                        report.pendingApproval.push({
                            vendorId: vendor._id.toString(),
                            vendorName: vendor.name,
                            assessmentId: latest._id.toString(),
                            assessmentName: latest.name || '(unnamed)'
                        });
                    } else if (latest.status === 'Draft') {
                        newStatus = 'Pending Onboarding';
                        reason = 'Latest assessment is still in Draft';
                    } else {
                        // Fallback: default to Pending Onboarding
                        newStatus = 'Pending Onboarding';
                        reason = `Unrecognized assessment status: "${latest.status}"`;
                    }

                    // Step 3: Also check ALL completed assessments without approval
                    for (const a of assessments) {
                        if ((a.status === 'Completed' || a.status === 'Complete') && !a.approval_decision && a._id.toString() !== (assessments[0]._id.toString())) {
                            if (!DRY_RUN) {
                                await Assessment.updateOne(
                                    { _id: a._id },
                                    { $set: { status: 'Pending Approval' } }
                                );
                            }
                            report.assessmentsUpdated++;
                        }
                    }
                }
            }

            // Apply the new status
            if (newStatus && newStatus !== oldStatus) {
                console.log(`    ✏️  ${vendor.name}: "${oldStatus}" → "${newStatus}" (${reason})`);

                if (!DRY_RUN) {
                    await Vendor.updateOne(
                        { _id: vendor._id },
                        {
                            $set: { vendor_status: newStatus },
                            $push: {
                                statusHistory: {
                                    status: newStatus,
                                    changedAt: new Date(),
                                    reason: `[MIGRATION] ${reason}`
                                }
                            }
                        }
                    );

                    // Create audit log entry
                    await AuditLog.create({
                        action: 'VENDOR_STATUS_MIGRATION',
                        resourceType: 'Vendor',
                        resourceId: vendor._id,
                        details: {
                            previousStatus: oldStatus,
                            newStatus: newStatus,
                            reason: reason,
                            migratedAt: new Date().toISOString()
                        },
                        createdAt: new Date()
                    });
                    report.auditLogsCreated++;
                }

                report.statusCounts[newStatus] = (report.statusCounts[newStatus] || 0) + 1;
            } else if (newStatus === oldStatus) {
                // Already correct
                report.statusCounts[newStatus] = (report.statusCounts[newStatus] || 0) + 1;
                console.log(`    ✅ ${vendor.name}: already "${oldStatus}" — no change`);
            }

        } catch (vendorErr) {
            console.error(`    ❌ Error processing vendor ${vendor.name}:`, vendorErr.message);
            report.errors.push({ vendor: vendor.name, error: vendorErr.message });
        }
    }

    return report;
}

// ─── Main Runner ─────────────────────────────────────────────────────────────

async function main() {
    console.log('='.repeat(70));
    console.log('  VENDOR STATUS MIGRATION SCRIPT');
    console.log(`  Mode: ${DRY_RUN ? '🔍 DRY RUN (no writes)' : '🔧 LIVE — changes will be applied'}`);
    console.log(`  Started: ${new Date().toISOString()}`);
    console.log('='.repeat(70));

    try {
        await mongoose.connect(MONGODB_URI);
        console.log(`\nConnected to: ${MONGODB_URI}`);

        // Get all tenants
        const MasterTenant = mongoose.connection.useDb('tprm_master').model(
            'MasterTenant',
            new mongoose.Schema({ name: String, databaseName: String }),
            'tenants'
        );

        const tenants = await MasterTenant.find({});
        console.log(`Found ${tenants.length} tenant(s)\n`);

        const allReports = [];

        for (const tenant of tenants) {
            console.log(`\n${'─'.repeat(50)}`);
            console.log(`  Processing tenant: ${tenant.name} (${tenant.databaseName})`);
            console.log(`${'─'.repeat(50)}`);

            const tenantDb = mongoose.connection.useDb(tenant.databaseName);
            const report = await migrateVendorsForTenant(tenantDb, tenant.name);
            allReports.push(report);
        }

        // ─── Final Report ────────────────────────────────────────────────
        console.log('\n' + '═'.repeat(70));
        console.log('  MIGRATION REPORT');
        console.log('═'.repeat(70));

        let grandTotal = 0;
        let grandAssessmentsUpdated = 0;
        let grandAuditLogs = 0;
        const grandStatusCounts = {};
        const allPendingApproval = [];

        for (const report of allReports) {
            console.log(`\n  📦 Tenant: ${report.tenant}`);
            console.log(`     Vendors processed: ${report.total}`);
            console.log(`     Assessments updated to "Pending Approval": ${report.assessmentsUpdated}`);
            console.log(`     Audit log entries created: ${report.auditLogsCreated}`);

            if (Object.keys(report.statusCounts).length > 0) {
                console.log('     Status distribution:');
                for (const [status, count] of Object.entries(report.statusCounts)) {
                    console.log(`       • ${status}: ${count}`);
                    grandStatusCounts[status] = (grandStatusCounts[status] || 0) + count;
                }
            }

            if (report.errors.length > 0) {
                console.log(`     ⚠️  Errors: ${report.errors.length}`);
                report.errors.forEach(e => console.log(`       ❌ ${e.vendor}: ${e.error}`));
            }

            grandTotal += report.total;
            grandAssessmentsUpdated += report.assessmentsUpdated;
            grandAuditLogs += report.auditLogsCreated;
            allPendingApproval.push(...report.pendingApproval);
        }

        console.log('\n' + '═'.repeat(70));
        console.log('  GRAND TOTALS');
        console.log('═'.repeat(70));
        console.log(`  Total vendors processed: ${grandTotal}`);
        console.log(`  Total assessments updated: ${grandAssessmentsUpdated}`);
        console.log(`  Total audit logs created: ${grandAuditLogs}`);
        console.log('\n  Overall status distribution:');
        for (const [status, count] of Object.entries(grandStatusCounts)) {
            const pct = grandTotal > 0 ? Math.round((count / grandTotal) * 100) : 0;
            console.log(`    • ${status.padEnd(25)} ${String(count).padStart(4)}  (${pct}%)`);
        }

        if (allPendingApproval.length > 0) {
            console.log(`\n  ⚡ VENDORS NOW "PENDING APPROVAL" — NEED IMMEDIATE ATTENTION (${allPendingApproval.length}):`);
            console.log('  ' + '─'.repeat(60));
            for (const v of allPendingApproval) {
                console.log(`    📋 ${v.vendorName}`);
                console.log(`       Vendor ID:     ${v.vendorId}`);
                console.log(`       Assessment ID: ${v.assessmentId} (${v.assessmentName})`);
            }
        }

        console.log('\n' + '═'.repeat(70));
        console.log(`  Migration ${DRY_RUN ? '(DRY RUN) preview' : 'completed'} at ${new Date().toISOString()}`);
        console.log('═'.repeat(70));

    } catch (err) {
        console.error('\n❌ FATAL ERROR:', err);
    } finally {
        await mongoose.disconnect();
        console.log('\nDisconnected from database.');
    }
}

main();
