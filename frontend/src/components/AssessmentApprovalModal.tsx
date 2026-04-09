
import React, { useState, useEffect } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogDescription
} from './ui/dialog';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Label } from './ui/label';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';
import { AlertCircle, CheckCircle, XCircle, AlertTriangle, Shield, FileText, Activity, RefreshCw } from 'lucide-react';
import { Assessment } from '../types';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';
import {
    TypographyH4,
    TypographyP,
    TypographySmall,
    TypographyMuted
} from './ui/typography';
import { ScrollArea } from './ui/scroll-area';

interface AssessmentApprovalModalProps {
    isOpen: boolean;
    onClose: () => void;
    assessment: Assessment;
    onDecision: (decision: 'Approved' | 'Approved with Conditions' | 'Rejected', notes: string, reassessmentDate?: string | null) => Promise<void>;
}

export const AssessmentApprovalModal: React.FC<AssessmentApprovalModalProps> = ({
    isOpen,
    onClose,
    assessment,
    onDecision
}) => {
    const { showToast } = useToast();
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [notes, setNotes] = useState('');
    const [riskStats, setRiskStats] = useState<any>(null);
    const [action, setAction] = useState<'Approve' | 'Condition' | 'Reject' | null>(null);
    const [reassessmentDate, setReassessmentDate] = useState('');

    // Fetch Risk Stats and vendor reassessment date on open
    useEffect(() => {
        if (isOpen && assessment?._id) {
            fetchRiskStats();
            // Fetch existing reassessment date from vendor
            const vendorId = typeof assessment.vendorId === 'object'
                ? (assessment.vendorId as any)._id
                : assessment.vendorId;
            if (vendorId) {
                api.get(`/vendors/${vendorId}`).then(res => {
                    const v = res.data?.data?.vendor;
                    if (v?.next_reassessment_due) {
                        setReassessmentDate(new Date(v.next_reassessment_due).toISOString().split('T')[0]);
                    }
                }).catch(() => {});
            }
        } else {
            setNotes('');
            setAction(null);
            setRiskStats(null);
            setReassessmentDate('');
        }
    }, [isOpen, assessment]);

    const fetchRiskStats = async () => {
        try {
            setLoading(true);
            const res = await api.get(`/risks/stats?assessmentId=${assessment._id}`);
            if (res.data.success) {
                setRiskStats(res.data.data);
            }
        } catch (err) {
            console.error('Failed to fetch risk stats', err);
            showToast('Failed to load risk summary', 'warning');
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async () => {
        if (!action) return;

        // Validation
        if (action === 'Condition' && !notes.trim()) {
            showToast('Please provide conditions for approval.', 'error');
            return;
        }
        if (action === 'Reject' && !notes.trim()) {
            showToast('Please provide a reason for rejection.', 'error');
            return;
        }

        try {
            setSubmitting(true);
            let decision: 'Approved' | 'Approved with Conditions' | 'Rejected';

            switch (action) {
                case 'Approve': decision = 'Approved'; break;
                case 'Condition': decision = 'Approved with Conditions'; break;
                case 'Reject': decision = 'Rejected'; break;
            }

            // @ts-ignore
            await onDecision(decision, notes, reassessmentDate || null);
            onClose();
        } catch (err) {
            // Error handling done in parent usually, but just in case
            console.error(err);
        } finally {
            setSubmitting(false);
        }
    };

    const getRiskBadge = (level: string, count: number) => {
        const colors: Record<string, string> = {
            'Critical': 'bg-red-100 text-red-800 border-red-200',
            'High': 'bg-orange-100 text-orange-800 border-orange-200',
            'Medium': 'bg-yellow-100 text-yellow-800 border-yellow-200',
            'Low': 'bg-green-100 text-green-800 border-green-200'
        };
        return (
            <div className={cn("flex items-center justify-between p-2 rounded border mb-2", colors[level] || 'bg-slate-100')}>
                <span className="text-xs font-semibold">{level}</span>
                <span className="text-xs font-bold">{count}</span>
            </div>
        );
    };

    if (!assessment) return null;

    // Calculate response flags directly from assessment responses
    const responseFlagsCounts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
    if (assessment.responses) {
        assessment.responses.forEach((r: any) => {
            if (r.severity && responseFlagsCounts[r.severity as keyof typeof responseFlagsCounts] !== undefined) {
                responseFlagsCounts[r.severity as keyof typeof responseFlagsCounts]++;
            } else if (r.status === 'Flagged') {
                responseFlagsCounts.Medium++;
            }
        });
    }

    // Vendor Name safe access
    const vendorName = assessment.vendorId && typeof assessment.vendorId === 'object'
        ? (assessment.vendorId as any).name
        : 'Unknown Vendor';

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-0 gap-0">
                <DialogHeader className="p-6 pb-2">
                    <DialogTitle className="flex items-center gap-2 text-xl">
                        <Shield className="h-5 w-5 text-primary" />
                        Vendor Approval Decision
                    </DialogTitle>
                    <DialogDescription>
                        Review the assessment results and make a final determination on the vendor relationship.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto px-6 py-2">
                    <div className="grid gap-6">
                        {/* 1. Assessment Summary */}
                        <div className="bg-slate-50 p-4 rounded-lg border">
                            <TypographyH4 className="mb-3 text-base flex items-center gap-2">
                                <FileText className="h-4 w-4" /> Assessment Summary
                            </TypographyH4>
                            <div className="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                    <p className="text-muted-foreground text-xs">Vendor</p>
                                    <p className="font-medium">{vendorName}</p>
                                </div>
                                <div>
                                    <p className="text-muted-foreground text-xs">Type</p>
                                    <p className="font-medium">{assessment.assessmentType || 'Standard'}</p>
                                </div>
                                <div>
                                    <p className="text-muted-foreground text-xs">Completion Date</p>
                                    <p className="font-medium">{assessment.submittedDate ? new Date(assessment.submittedDate).toLocaleDateString() : 'N/A'}</p>
                                </div>
                                <div>
                                    <p className="text-muted-foreground text-xs">Overall Score</p>
                                    <div className="flex items-center gap-2">
                                        <span className={cn(
                                            "text-lg font-bold",
                                            (assessment.riskScore ?? assessment.score ?? 0) >= 80 ? "text-green-600" :
                                            (assessment.riskScore ?? assessment.score ?? 0) >= 60 ? "text-yellow-600" : "text-red-600"
                                        )}>
                                            {assessment.riskScore ?? assessment.score ?? '0'}%
                                        </span>
                                        <div className="flex-1 max-w-[100px] h-2 bg-slate-200 rounded-full overflow-hidden">
                                            <div 
                                                className={cn(
                                                    "h-full transition-all",
                                                    (assessment.riskScore ?? assessment.score ?? 0) >= 80 ? "bg-green-500" :
                                                    (assessment.riskScore ?? assessment.score ?? 0) >= 60 ? "bg-yellow-500" : "bg-red-500"
                                                )}
                                                style={{ width: `${assessment.riskScore ?? assessment.score ?? 0}%` }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 2. Risk Summary */}
                        <div>
                            <TypographyH4 className="mb-3 text-base flex items-center gap-2">
                                <Activity className="h-4 w-4" /> Risk Analysis
                            </TypographyH4>
                            {loading ? (
                                <div className="text-center py-4 text-sm text-muted-foreground">Loading risk data...</div>
                            ) : riskStats ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="p-4 border rounded-lg bg-white">
                                        <p className="text-sm font-medium mb-3 text-muted-foreground">Risk Severity Breakdown</p>
                                        <div className="grid grid-cols-2 gap-2">
                                            {/*
                                             * Count flagged findings in this assessment only.
                                             * Do NOT add riskStats.byLevel — with auto-promotion
                                             * of findings to risks, the same item is counted on
                                             * both sides and the breakdown double-reports.
                                             */}
                                            {getRiskBadge('Critical', responseFlagsCounts.Critical)}
                                            {getRiskBadge('High', responseFlagsCounts.High)}
                                            {getRiskBadge('Medium', responseFlagsCounts.Medium)}
                                            {getRiskBadge('Low', responseFlagsCounts.Low)}
                                        </div>
                                    </div>
                                    <div className="p-4 border rounded-lg bg-white">
                                        <div className="flex items-center justify-between mb-3 ">
                                            <p className="text-sm font-medium text-muted-foreground">Internal Findings</p>
                                            <Badge variant="secondary" className="bg-slate-100 text-slate-700">{riskStats.questionnaireFlags || Object.values(responseFlagsCounts).reduce((a, b) => a + b, 0)} Flags</Badge>
                                        </div>
                                        <div className="space-y-2">
                                            <div className="flex justify-between text-sm">
                                                <span>Risks Pending Approval</span>
                                                <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">{riskStats.pendingApproval || 0}</Badge>
                                            </div>
                                            <div className="flex justify-between text-sm">
                                                <span>Active Remediation</span>
                                                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">{riskStats.byStatus?.['In Remediation'] || 0}</Badge>
                                            </div>
                                            {/* Warning if draft/pending risks or flags exist */}
                                            {((riskStats.pendingApproval || 0) > 0 || (riskStats.questionnaireFlags || Object.values(responseFlagsCounts).reduce((a, b) => a + b, 0)) > 0) && (
                                                <div className="mt-3 p-2 bg-yellow-50 text-yellow-800 text-[10px] leading-tight rounded border border-yellow-100 flex items-start gap-2">
                                                    <AlertCircle className="h-3 w-3 mt-0.5 shrink-0" />
                                                    <span>Found {riskStats.questionnaireFlags || Object.values(responseFlagsCounts).reduce((a, b) => a + b, 0)} flagged concern(s) in the questionnaire.</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">No risk data available.</p>
                            )}
                        </div>

                        <Separator />

                        {/* Reassessment Scheduling */}
                        <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                            <TypographyH4 className="mb-2 text-base flex items-center gap-2 text-blue-900">
                                <RefreshCw className="h-4 w-4" /> Reassessment Schedule
                            </TypographyH4>
                            <TypographyMuted className="text-xs mb-3">
                                Set a future date for vendor reassessment. If the assessor already suggested a date, it is pre-filled below.
                            </TypographyMuted>
                            <div className="flex items-center gap-3">
                                <input
                                    type="date"
                                    value={reassessmentDate}
                                    onChange={(e) => setReassessmentDate(e.target.value)}
                                    min={new Date().toISOString().split('T')[0]}
                                    className="flex h-9 w-full max-w-[220px] rounded-md border border-input bg-white px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                />
                                {reassessmentDate && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setReassessmentDate('')}
                                        className="text-xs text-muted-foreground"
                                    >
                                        Clear
                                    </Button>
                                )}
                            </div>
                        </div>

                        <Separator />

                        {/* 3. Decision Actions */}
                        <div>
                            <TypographyH4 className="mb-4 text-base">Make Decision</TypographyH4>

                            {!action ? (
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <Button
                                        variant="outline"
                                        className="h-auto min-h-[140px] py-6 flex flex-col items-center justify-start gap-3 hover:bg-green-50 hover:border-green-200 hover:text-green-700 group transition-all whitespace-normal"
                                        onClick={() => setAction('Approve')}
                                    >
                                        <CheckCircle className="h-7 w-7 text-green-600 transition-transform group-hover:scale-110" />
                                        <div className="flex flex-col gap-1 items-center">
                                            <span className="font-bold text-sm text-center">Approve</span>
                                            <span className="text-[11px] text-muted-foreground text-center px-2 leading-normal">Fully approve vendor. Status becomes Active.</span>
                                        </div>
                                    </Button>

                                    <Button
                                        variant="outline"
                                        className="h-auto min-h-[140px] py-6 flex flex-col items-center justify-start gap-3 hover:bg-orange-50 hover:border-orange-200 hover:text-orange-700 group transition-all whitespace-normal"
                                        onClick={() => setAction('Condition')}
                                    >
                                        <AlertTriangle className="h-7 w-7 text-orange-600 transition-transform group-hover:scale-110" />
                                        <div className="flex flex-col gap-1 items-center">
                                            <span className="font-bold text-sm text-center">Approve with Conditions</span>
                                            <span className="text-[11px] text-muted-foreground text-center px-2 leading-normal">Approve with mandatory remediation.</span>
                                        </div>
                                    </Button>

                                    <Button
                                        variant="outline"
                                        className="h-auto min-h-[140px] py-6 flex flex-col items-center justify-start gap-3 hover:bg-red-50 hover:border-red-200 hover:text-red-700 group transition-all whitespace-normal"
                                        onClick={() => setAction('Reject')}
                                    >
                                        <XCircle className="h-7 w-7 text-red-600 transition-transform group-hover:scale-110" />
                                        <div className="flex flex-col gap-1 items-center">
                                            <span className="font-bold text-sm text-center">Reject Vendor</span>
                                            <span className="text-[11px] text-muted-foreground text-center px-2 leading-normal">Deny vendor relationship. Status becomes Rejected.</span>
                                        </div>
                                    </Button>
                                </div>
                            ) : (
                                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
                                    <div className="flex items-center justify-between">
                                        <Badge className={cn(
                                            "text-sm px-3 py-1",
                                            action === 'Approve' ? "bg-green-100 text-green-800 hover:bg-green-100" :
                                                action === 'Condition' ? "bg-orange-100 text-orange-800 hover:bg-orange-100" :
                                                    "bg-red-100 text-red-800 hover:bg-red-100"
                                        )}>
                                            Selected: {action === 'Approve' ? 'Approve - No Conditions' : action === 'Condition' ? 'Approve with Conditions' : 'Reject Vendor'}
                                        </Badge>
                                        <Button variant="ghost" size="sm" onClick={() => setAction(null)}>Change Decision</Button>
                                    </div>

                                    <div className="space-y-2">
                                        <Label>
                                            {action === 'Approve' ? 'Approval Notes (Optional)' :
                                                action === 'Condition' ? 'Conditions & Remediation Requirements (Required)' :
                                                    'Rejection Reason (Required)'}
                                        </Label>
                                        <Textarea
                                            value={notes}
                                            onChange={(e) => setNotes(e.target.value)}
                                            placeholder={
                                                action === 'Approve' ? 'Enter any internal notes regarding this approval...' :
                                                    action === 'Condition' ? 'List specific conditions, controls, or remediation steps required...' :
                                                        'Explain why this vendor is being rejected...'
                                            }
                                            className="min-h-[100px]"
                                        />
                                    </div>

                                    {action === 'Approve' && (
                                        <div className="bg-green-50 p-3 rounded text-xs text-green-800 border border-green-100">
                                            <p className="font-semibold mb-1">Effect:</p>
                                            <ul className="list-disc pl-4 space-y-1">
                                                <li>Assessment status will be set to <strong>Approved</strong>.</li>
                                                <li>Vendor status will be set to <strong>Approved - Active</strong>.</li>
                                                <li>Vendor will be notified.</li>
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <DialogFooter className="p-6 pt-2 border-t mt-4 flex justify-between sm:justify-between items-center bg-slate-50/50">
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    {action && (
                        <Button
                            onClick={handleSubmit}
                            disabled={submitting}
                            variant={action === 'Reject' ? 'destructive' : 'default'}
                            className={cn(
                                action === 'Condition' ? 'bg-orange-600 hover:bg-orange-700' :
                                    action === 'Approve' ? 'bg-green-600 hover:bg-green-700' : ''
                            )}
                        >
                            {submitting ? 'Processing...' : `Confirm ${action}`}
                        </Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
