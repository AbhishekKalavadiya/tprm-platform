import React, { useState } from 'react';
import { remediationApi } from '../services/remediationApi';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Label } from './ui/label';

interface Props { open: boolean; onClose: () => void; riskId: string; stage: 'plan' | 'final'; onDone: () => void; }

export default function ApprovalModals({ open, onClose, riskId, stage, onDone }: Props) {
    const [mode, setMode] = useState<'approve' | 'reject' | 'override'>('approve');
    const [text, setText] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const doSubmit = async () => {
        if (mode === 'override' && text.length < 50) {
            alert('Override reason must be at least 50 characters');
            return;
        }
        if (mode === 'reject' && !text.trim()) {
            alert('Rejection reason required');
            return;
        }
        setSubmitting(true);
        try {
            if (stage === 'plan') {
                if (mode === 'approve') await remediationApi.approvePlan(riskId, text);
                else if (mode === 'reject') await remediationApi.rejectPlan(riskId, text);
                else await remediationApi.overridePlan(riskId, text);
            } else {
                if (mode === 'approve') await remediationApi.finalApprove(riskId, text);
                else if (mode === 'override') await remediationApi.finalApproveOverride(riskId, text);
                else await remediationApi.rejectValidation(riskId, text);
            }
            onDone();
            onClose();
            setText('');
        } catch (err: any) {
            alert('Action failed: ' + (err.response?.data?.error?.message || err.message));
        } finally { setSubmitting(false); }
    };

    const title = stage === 'plan' ? 'Remediation Plan Review' : 'Final Approval';

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent>
                <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
                <div className="space-y-3">
                    <div className="flex gap-2">
                        <Button variant={mode === 'approve' ? 'default' : 'outline'} onClick={() => setMode('approve')}>Approve</Button>
                        <Button variant={mode === 'reject' ? 'default' : 'outline'} onClick={() => setMode('reject')}>Reject</Button>
                        <Button variant={mode === 'override' ? 'default' : 'outline'} onClick={() => setMode('override')}>Override</Button>
                    </div>
                    <div>
                        <Label>{mode === 'override' ? 'Override reason (min 50 chars)' : mode === 'reject' ? 'Rejection reason' : 'Comments (optional)'}</Label>
                        <Textarea value={text} onChange={e => setText(e.target.value)} rows={4} />
                        {mode === 'override' && <p className="text-xs text-muted-foreground">{text.length}/50 characters</p>}
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <Button onClick={doSubmit} disabled={submitting}>Submit</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
