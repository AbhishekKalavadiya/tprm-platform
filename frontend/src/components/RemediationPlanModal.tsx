import React, { useEffect, useState } from 'react';
import { remediationApi, RemediationTemplate, RemediationStep } from '../services/remediationApi';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Label } from './ui/label';

interface Props {
    open: boolean;
    onClose: () => void;
    riskId: string;
    riskTypeId?: string;
    riskCategoryId?: string;
    riskLevel?: string;
    onSubmitted: () => void;
}

export default function RemediationPlanModal({ open, onClose, riskId, riskTypeId, riskCategoryId, riskLevel, onSubmitted }: Props) {
    const [templates, setTemplates] = useState<RemediationTemplate[]>([]);
    const [selectedTemplate, setSelectedTemplate] = useState<string>('');
    const [steps, setSteps] = useState<RemediationStep[]>([{ stepNumber: 1, title: '', description: '' }]);
    const [businessManagerId, setBusinessManagerId] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!open) return;
        if (riskTypeId && riskCategoryId && riskLevel) {
            remediationApi.suggestTemplates(riskTypeId, riskCategoryId, riskLevel).then(r => setTemplates(r.data || []));
        } else {
            remediationApi.listTemplates().then(r => setTemplates(r.data || []));
        }
    }, [open, riskTypeId, riskCategoryId, riskLevel]);

    const applyTemplate = (id: string) => {
        setSelectedTemplate(id);
        const t = templates.find(x => x._id === id);
        if (t) setSteps(t.remediationSteps.map((s, i) => ({ ...s, stepNumber: i + 1 })));
    };

    const updateStep = (idx: number, field: keyof RemediationStep, val: string) => {
        setSteps(prev => prev.map((s, i) => i === idx ? { ...s, [field]: val } : s));
    };

    const addStep = () => setSteps(prev => [...prev, { stepNumber: prev.length + 1, title: '', description: '' }]);
    const removeStep = (idx: number) => setSteps(prev => prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, stepNumber: i + 1 })));

    const submit = async () => {
        if (steps.some(s => !s.title || !s.description)) {
            alert('All steps need a title and description');
            return;
        }
        setSubmitting(true);
        try {
            await remediationApi.submitPlan(riskId, {
                steps,
                templateId: selectedTemplate || undefined,
                businessManagerId: businessManagerId || undefined
            });
            onSubmitted();
            onClose();
        } catch (err: any) {
            alert('Submit failed: ' + (err.response?.data?.error?.message || err.message));
        } finally { setSubmitting(false); }
    };

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader><DialogTitle>Create Remediation Plan</DialogTitle></DialogHeader>
                <div className="space-y-4">
                    <div>
                        <Label>Template (optional)</Label>
                        <select className="w-full border rounded p-2" value={selectedTemplate} onChange={e => applyTemplate(e.target.value)}>
                            <option value="">-- Start from scratch --</option>
                            {templates.map(t => <option key={t._id} value={t._id}>{t.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <Label>Business Manager (optional, for escalation)</Label>
                        <Input value={businessManagerId} onChange={e => setBusinessManagerId(e.target.value)} placeholder="User ID" />
                    </div>
                    <div className="space-y-3">
                        <Label>Remediation Steps</Label>
                        {steps.map((s, idx) => (
                            <div key={idx} className="border rounded p-3 space-y-2">
                                <div className="flex gap-2 items-center">
                                    <span className="font-bold">#{s.stepNumber}</span>
                                    <Input placeholder="Title" value={s.title} onChange={e => updateStep(idx, 'title', e.target.value)} />
                                    <Button variant="ghost" onClick={() => removeStep(idx)}>×</Button>
                                </div>
                                <Textarea placeholder="Description" value={s.description} onChange={e => updateStep(idx, 'description', e.target.value)} />
                                <Input placeholder="Estimated effort (e.g., 2 hours)" value={s.estimatedEffort || ''} onChange={e => updateStep(idx, 'estimatedEffort', e.target.value)} />
                            </div>
                        ))}
                        <Button variant="outline" onClick={addStep}>+ Add step</Button>
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <Button onClick={submit} disabled={submitting}>{submitting ? 'Submitting...' : 'Submit Plan'}</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
