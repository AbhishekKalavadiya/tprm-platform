import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CMVendor, CMFinding, Assessment, Questionnaire, Vendor } from '../types';

// =============================================================================
// Helper Functions
// =============================================================================

const addHeader = (doc: jsPDF, title: string) => {
    doc.setFontSize(22);
    doc.setTextColor(40, 40, 40);
    doc.text(title, 14, 22);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Generated on: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`, 14, 30);
    doc.text(`TPRM Platform`, 14, 35);

    doc.setDrawColor(200);
    doc.line(14, 40, 196, 40);
};

// =============================================================================
// Vendor Risk Profile Report
// =============================================================================

export const generateVendorReport = (vendor: Vendor | CMVendor, findings: CMFinding[] = [], history: any[] = []) => {
    const doc = new jsPDF();

    // -- Header --
    addHeader(doc, 'Vendor Risk Assessment Report');

    // -- Vendor Overview --
    doc.setFontSize(16);
    doc.setTextColor(0);
    doc.text(vendor.name, 14, 50);

    doc.setFontSize(12);
    const riskScore = (vendor as any).currentRiskScore ?? (vendor as any).riskScore ?? 'N/A';
    doc.text(`Risk Score: ${riskScore}`, 14, 60);

    doc.setFontSize(10);
    const domain = (vendor as any).primaryDomain || (vendor as any).website || 'N/A';
    doc.text(`Domain/Website: ${domain}`, 14, 68);

    const status = (vendor as any).monitoringStatus || (vendor as any).status || 'N/A';
    doc.text(`Status: ${status}`, 14, 74);

    if ((vendor as any).stats?.assetsDiscovered) {
        doc.text(`Assets Discovered: ${(vendor as any).stats.assetsDiscovered}`, 14, 80);
    }

    let startY = 85;

    // -- Findings Summary (If Findings Exist) --
    if (findings && findings.length > 0) {
        const counts = {
            CRITICAL: findings.filter(f => f.severity === 'CRITICAL').length,
            HIGH: findings.filter(f => f.severity === 'HIGH').length,
            MEDIUM: findings.filter(f => f.severity === 'MEDIUM').length,
            LOW: findings.filter(f => f.severity === 'LOW').length,
        };

        doc.setFontSize(14);
        doc.text('Security Findings Summary', 14, startY);

        autoTable(doc, {
            startY: startY + 5,
            head: [['Severity', 'Count', 'Description']],
            body: [
                ['CRITICAL', counts.CRITICAL, 'Immediate action required'],
                ['HIGH', counts.HIGH, 'Significant risk to organization'],
                ['MEDIUM', counts.MEDIUM, 'Address in next maintenance window'],
                ['LOW', counts.LOW, 'Monitor for changes'],
            ],
            theme: 'striped',
            headStyles: { fillColor: [66, 66, 66] }
        });

        // -- Detailed Findings (Top 20) --
        const topFindings = findings
            .filter(f => f.status === 'OPEN')
            .sort((a, b) => {
                const severityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3, INFO: 4 };
                return (severityOrder[a.severity as keyof typeof severityOrder] || 5) - (severityOrder[b.severity as keyof typeof severityOrder] || 5);
            })
            .slice(0, 20);

        if (topFindings.length > 0) {
            doc.setFontSize(14);
            doc.text('Open Security Findings (Top Priority)', 14, (doc as any).lastAutoTable.finalY + 15);

            autoTable(doc, {
                startY: (doc as any).lastAutoTable.finalY + 20,
                head: [['Severity', 'Type', 'Description', 'Detected']],
                body: topFindings.map(f => [
                    f.severity,
                    f.type,
                    f.title || (f.description ? f.description.substring(0, 50) : ''),
                    new Date(f.observedAt || f.createdAt).toLocaleDateString()
                ]),
                styles: { fontSize: 8 },
                columnStyles: {
                    2: { cellWidth: 80 } // Wider description
                }
            });
        }

        startY = (doc as any).lastAutoTable.finalY + 10;
    } else {
        doc.text('No security findings recorded.', 14, startY);
        startY += 20;
    }

    // -- Score History (Recent) --
    if (history && history.length > 0) {
        doc.addPage();
        doc.setFontSize(14);
        doc.text('Risk Score Trend (Last 30 entries)', 14, 20);

        autoTable(doc, {
            startY: 25,
            head: [['Date', 'Score']],
            body: history.map(h => [
                new Date(h.recordedAt).toLocaleDateString() + ' ' + new Date(h.recordedAt).toLocaleTimeString(),
                h.score
            ])
        });
    }

    // Save
    doc.save(`${vendor.name.replace(/\s+/g, '_')}_Risk_Report.pdf`);
};

// =============================================================================
// Assessment Report
// =============================================================================

export const generateAssessmentReport = (assessment: Assessment, questionnaire: Questionnaire, answers: Record<string, any>, vendorComments: Record<string, string> = {}, responseFlags: Record<string, boolean> = {}, responseComments: Record<string, string> = {}) => {
    const doc = new jsPDF();
    const vendor = assessment.vendorId as any;

    if (!vendor) {
        console.error("Vendor details missing for report");
        return;
    }

    // Title
    addHeader(doc, 'Assessment Report');

    // Assessment Details
    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.text(`Assessment Name: ${assessment.name}`, 14, 50);
    doc.text(`Status: ${assessment.status}`, 14, 58);

    // Vendor Details
    doc.setFontSize(14);
    doc.text('Vendor Details', 14, 70);
    doc.setFontSize(10);
    doc.text(`Name: ${vendor.name}`, 14, 78);
    doc.text(`Department: ${vendor.department || 'N/A'}`, 14, 84);
    if (vendor.contactName) {
        doc.text(`Vendor PoC: ${vendor.contactName} (${vendor.contactEmail || ''})`, 14, 90);
    }

    // Risk Score
    if (assessment.riskScore) {
        doc.text(`Assessment Risk Score: ${assessment.riskScore} (${assessment.riskLevel || 'N/A'})`, 14, 100);
    }

    // Questions Table
    const tableBody = questionnaire.questions.map((q, index) => {
        const answer = answers[q.questionId];
        let answerText = '';

        if (q.type === 'Yes/No' || q.type === 'Free Text' || q.type === 'Numeric' || q.type === 'Date') {
            answerText = answer ? answer.toString() : 'Not Answered';
        } else if (q.type === 'Single-Select' || q.type === 'Multiple-Select') {
            if (Array.isArray(answer)) {
                answerText = answer.join(', ');
            } else {
                answerText = answer || 'Not Answered';
            }
        } else if (q.type === 'File Upload') {
            answerText = answer ? `File Uploaded: ${answer.fileName}` : 'No File';
        }

        const vendorComment = vendorComments[q.questionId] || '';
        const assessorFlag = responseFlags[q.questionId] ? 'FLAGGED: ' : '';
        const assessorComment = responseComments[q.questionId] || '';

        return [
            `${index + 1}. ${q.text}`,
            answerText,
            vendorComment,
            `${assessorFlag}${assessorComment}`
        ];
    });

    // @ts-ignore
    autoTable(doc, {
        startY: 110,
        head: [['Question', 'Answer', 'Vendor Comment', 'Assessor Review']],
        body: tableBody,
        headStyles: { fillColor: [41, 128, 185] },
        columnStyles: {
            0: { cellWidth: 60 },
            1: { cellWidth: 50 },
            2: { cellWidth: 40 },
            3: { cellWidth: 40 }
        }
    });

    doc.save(`Assessment_Report_${vendor.name.replace(/\s+/g, '_')}.pdf`);
};

// =============================================================================
// Portfolio Report
// =============================================================================

export const generatePortfolioReport = (vendors: Vendor[]) => {
    const doc = new jsPDF();

    addHeader(doc, 'Vendor Portfolio Summary');

    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.text(`Total Vendors: ${vendors.length}`, 14, 50);

    // Risk Distribution
    const riskCounts = {
        Critical: vendors.filter(v => v.riskTier === 'Critical').length,
        High: vendors.filter(v => v.riskTier === 'High').length,
        Medium: vendors.filter(v => v.riskTier === 'Medium').length,
        Low: vendors.filter(v => v.riskTier === 'Low').length,
        Unassessed: vendors.filter(v => !v.riskTier).length
    };

    doc.setFontSize(12);
    doc.text('Risk Distribution:', 14, 60);
    doc.setFontSize(10);
    doc.text(`Critical: ${riskCounts.Critical}`, 20, 68);
    doc.text(`High: ${riskCounts.High}`, 20, 74);
    doc.text(`Medium: ${riskCounts.Medium}`, 20, 80);
    doc.text(`Low: ${riskCounts.Low}`, 20, 86);
    doc.text(`Unassessed: ${riskCounts.Unassessed}`, 20, 92);

    // Vendor List Table
    const tableData = vendors.map(v => [
        v.name,
        v.industry || 'N/A',
        v.riskTier || 'Unassessed',
        v.riskScore?.toString() || '-',
        v.status || 'Active'
    ]);

    autoTable(doc, {
        startY: 100,
        head: [['Vendor Name', 'Industry', 'Risk Tier', 'Score', 'Status']],
        body: tableData,
        headStyles: { fillColor: [52, 152, 219] }
    });

    doc.save('Vendor_Portfolio_Summary.pdf');
};
