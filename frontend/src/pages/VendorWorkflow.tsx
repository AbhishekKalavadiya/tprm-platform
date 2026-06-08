/**
 * =============================================================================
 * Vendor Workflow — Kanban Pipeline + Configure Workflow
 * =============================================================================
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import { Container } from '../components/ui/layout';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../components/ui/dialog';
import { Label } from '../components/ui/label';
import { Switch } from '../components/ui/switch';
import {
    Loader2, ArrowRight, User2, Settings2, X, Check, ChevronRight
} from 'lucide-react';
import { cn } from '../lib/utils';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

// =============================================================================
// Types
// =============================================================================

interface PipelineVendor {
    _id: string;
    name: string;
    status: string;
    riskTier?: string;
    contactName?: string;
    updatedAt: string;
    createdAt: string;
}

interface PipelineStage {
    stage: string;
    count: number;
    vendors: PipelineVendor[];
}

interface StageSettings {
    sendWelcomeEmail?: boolean;
    autoTriggerInherent?: boolean;
    questionnaireTemplate?: string | null;
    sendEmailOnSent?: boolean;
    sendReminderAfterDays?: number;
    notifyReviewerOnSubmit?: boolean;
    requireRejectionComments?: boolean;
    notifyVendorOnRisk?: boolean;
    autoMoveToLiveOnResolved?: boolean;
    notifyOwnerBeforeReassessment?: boolean;
    reassessmentFrequencyMonths?: number;
}

interface WorkflowStage {
    key: string;
    label: string;
    position: number;
    enabled: boolean;
    settings: StageSettings;
}

interface WorkflowConfig {
    _id: string;
    stages: WorkflowStage[];
}

interface QuestionnaireOption {
    _id: string;
    name: string;
    usageType?: string;
}

// =============================================================================
// Constants
// =============================================================================

const STAGE_LABELS: Record<string, string> = {
    'Onboarding': 'ONBOARDING',
    'Inherent Assessment': 'INHERENT',
    'Vendor In-Progress': 'IN PROGRESS',
    'Under Review': 'UNDER REVIEW',
    'Risk Management': 'RISK MGMT',
    'Reassessment': 'REASSESSMENT',
    'Live': 'LIVE',
    'Other': 'OTHER',
};

const STAGE_COLORS: Record<string, string> = {
    'Onboarding': 'bg-slate-400',
    'Inherent Assessment': 'bg-blue-400',
    'Vendor In-Progress': 'bg-amber-400',
    'Under Review': 'bg-orange-400',
    'Risk Management': 'bg-red-400',
    'Reassessment': 'bg-purple-400',
    'Live': 'bg-emerald-500',
    'Other': 'bg-slate-500',
};

const STAGE_COLOR_BORDER: Record<string, string> = {
    'onboarding': 'border-slate-400',
    'inherent_assessment': 'border-blue-400',
    'vendor_in_progress': 'border-amber-400',
    'under_review': 'border-orange-400',
    'risk_management': 'border-red-400',
    'reassessment': 'border-purple-400',
    'live': 'border-emerald-500',
};

const STAGE_COLOR_BG: Record<string, string> = {
    'onboarding': 'bg-slate-50 dark:bg-slate-800/50',
    'inherent_assessment': 'bg-blue-50 dark:bg-blue-900/20',
    'vendor_in_progress': 'bg-amber-50 dark:bg-amber-900/20',
    'under_review': 'bg-orange-50 dark:bg-orange-900/20',
    'risk_management': 'bg-red-50 dark:bg-red-900/20',
    'reassessment': 'bg-purple-50 dark:bg-purple-900/20',
    'live': 'bg-emerald-50 dark:bg-emerald-900/20',
};

const TIER_DOT: Record<string, string> = {
    'Critical': 'bg-red-500',
    'High': 'bg-orange-500',
    'Medium': 'bg-amber-500',
    'Low': 'bg-green-500',
    'Unassigned': 'bg-slate-400',
};

function timeAgo(dateStr: string): string {
    const now = new Date();
    const date = new Date(dateStr);
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 30) return `${diffDays}d ago`;
    const diffMonths = Math.floor(diffDays / 30);
    return `${diffMonths}mo ago`;
}

// =============================================================================
// Vendor Card
// =============================================================================

const VendorCard: React.FC<{ vendor: PipelineVendor }> = ({ vendor }) => {
    const navigate = useNavigate();
    const tier = vendor.riskTier || 'Unassigned';
    const dotColor = TIER_DOT[tier] || TIER_DOT['Unassigned'];

    return (
        <div
            onClick={() => navigate(`/vendors/${vendor._id}`)}
            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-3 cursor-pointer hover:border-primary/40 hover:shadow-md transition-all group"
        >
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate group-hover:text-primary transition-colors">
                {vendor.name}
            </p>
            <div className="flex items-center gap-2 mt-1.5">
                <span className={cn('w-2 h-2 rounded-full shrink-0', dotColor)} />
                <span className="text-xs text-slate-500 dark:text-slate-400">
                    {timeAgo(vendor.updatedAt)}
                </span>
            </div>
        </div>
    );
};

// =============================================================================
// Pipeline Column
// =============================================================================

const PipelineColumn: React.FC<{ stage: PipelineStage; isLast: boolean }> = ({ stage, isLast }) => {
    const label = STAGE_LABELS[stage.stage] || stage.stage.toUpperCase();
    const barColor = STAGE_COLORS[stage.stage] || 'bg-slate-400';

    return (
        <div className="flex items-start gap-0 flex-1 min-w-0">
            <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-3 px-1">
                    <span className="text-xs font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                        {label}
                    </span>
                    <span className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                        {stage.count}
                    </span>
                </div>
                <div className={cn('h-1 rounded-full mb-4', barColor)} />
                <div className="space-y-2 max-h-[calc(100vh-320px)] overflow-y-auto pr-1 custom-scrollbar">
                    {stage.vendors.length === 0 ? (
                        <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-4 italic">No vendors</p>
                    ) : (
                        stage.vendors.map(vendor => <VendorCard key={vendor._id} vendor={vendor} />)
                    )}
                    {stage.count > stage.vendors.length && (
                        <p className="text-xs text-slate-400 text-center pt-1">+{stage.count - stage.vendors.length} more</p>
                    )}
                </div>
            </div>
            {!isLast && (
                <div className="flex items-start pt-3 px-1 shrink-0">
                    <ArrowRight className="h-3 w-3 text-slate-300 dark:text-slate-600" />
                </div>
            )}
        </div>
    );
};

// =============================================================================
// Stage Settings Panel (right side in configure dialog)
// =============================================================================

const StageSettingsPanel: React.FC<{
    stage: WorkflowStage;
    questionnaires: QuestionnaireOption[];
    onChange: (key: string, settings: Partial<StageSettings>) => void;
}> = ({ stage, questionnaires, onChange }) => {
    const s = stage.settings;

    const toggle = (field: keyof StageSettings) => {
        onChange(stage.key, { [field]: !s[field] });
    };

    const setVal = (field: keyof StageSettings, value: any) => {
        onChange(stage.key, { [field]: value });
    };

    return (
        <div className="space-y-5">
            <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{stage.label}</h3>
                <p className="text-xs text-slate-500 mt-0.5">Configure settings for this stage</p>
            </div>

            <div className="space-y-4">
                {/* Onboarding */}
                {stage.key === 'onboarding' && (
                    <>
                        <ToggleRow label="Send welcome email to vendor" checked={!!s.sendWelcomeEmail} onToggle={() => toggle('sendWelcomeEmail')} />
                        <ToggleRow label="Auto-trigger inherent assessment" checked={!!s.autoTriggerInherent} onToggle={() => toggle('autoTriggerInherent')} />
                    </>
                )}

                {/* Inherent Assessment */}
                {stage.key === 'inherent_assessment' && (
                    <>
                        <SelectRow
                            label="Questionnaire template"
                            value={s.questionnaireTemplate || ''}
                            options={questionnaires.filter(q => q.usageType === 'Inherent' || !q.usageType)}
                            onChange={(v) => setVal('questionnaireTemplate', v || null)}
                        />
                        <ToggleRow label="Send email to vendor when sent" checked={!!s.sendEmailOnSent} onToggle={() => toggle('sendEmailOnSent')} />
                        <NumberRow label="Send reminder after (days)" value={s.sendReminderAfterDays || 0} onChange={(v) => setVal('sendReminderAfterDays', v)} hint="0 = disabled" />
                    </>
                )}

                {/* Vendor In-Progress */}
                {stage.key === 'vendor_in_progress' && (
                    <>
                        <SelectRow
                            label="Questionnaire template"
                            value={s.questionnaireTemplate || ''}
                            options={questionnaires.filter(q => q.usageType === 'Vendor' || !q.usageType)}
                            onChange={(v) => setVal('questionnaireTemplate', v || null)}
                        />
                        <ToggleRow label="Send email to vendor when sent" checked={!!s.sendEmailOnSent} onToggle={() => toggle('sendEmailOnSent')} />
                        <NumberRow label="Send reminder after (days)" value={s.sendReminderAfterDays || 0} onChange={(v) => setVal('sendReminderAfterDays', v)} hint="0 = disabled" />
                    </>
                )}

                {/* Under Review */}
                {stage.key === 'under_review' && (
                    <>
                        <ToggleRow label="Notify reviewer when submitted" checked={!!s.notifyReviewerOnSubmit} onToggle={() => toggle('notifyReviewerOnSubmit')} />
                        <ToggleRow label="Require comments on rejection" checked={!!s.requireRejectionComments} onToggle={() => toggle('requireRejectionComments')} />
                    </>
                )}

                {/* Risk Management */}
                {stage.key === 'risk_management' && (
                    <>
                        <ToggleRow label="Send risk notification to vendor" checked={!!s.notifyVendorOnRisk} onToggle={() => toggle('notifyVendorOnRisk')} />
                        <ToggleRow label="Auto-move to Live when all risks resolved" checked={!!s.autoMoveToLiveOnResolved} onToggle={() => toggle('autoMoveToLiveOnResolved')} />
                    </>
                )}

                {/* Reassessment */}
                {stage.key === 'reassessment' && (
                    <>
                        <ToggleRow label="Notify Business Owner 10 days before reassessment" checked={!!s.notifyOwnerBeforeReassessment} onToggle={() => toggle('notifyOwnerBeforeReassessment')} />
                    </>
                )}

                {/* Live */}
                {stage.key === 'live' && (
                    <>
                        <div className="space-y-1.5">
                            <Label className="text-sm text-slate-700 dark:text-slate-300">Reassessment frequency</Label>
                            <select
                                className="w-full rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                                value={s.reassessmentFrequencyMonths || 12}
                                onChange={(e) => setVal('reassessmentFrequencyMonths', Number(e.target.value))}
                            >
                                <option value={6}>Every 6 months</option>
                                <option value={12}>Every 12 months</option>
                                <option value={18}>Every 18 months</option>
                                <option value={24}>Every 24 months</option>
                            </select>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

// --- Reusable config row components ---

const ToggleRow: React.FC<{ label: string; checked: boolean; onToggle: () => void }> = ({ label, checked, onToggle }) => (
    <div className="flex items-center justify-between gap-3">
        <Label className="text-sm text-slate-700 dark:text-slate-300 flex-1">{label}</Label>
        <Switch checked={checked} onCheckedChange={onToggle} />
    </div>
);

const NumberRow: React.FC<{ label: string; value: number; onChange: (v: number) => void; hint?: string }> = ({ label, value, onChange, hint }) => (
    <div className="space-y-1.5">
        <Label className="text-sm text-slate-700 dark:text-slate-300">{label}</Label>
        <input
            type="number"
            min={0}
            max={90}
            className="w-full rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            value={value}
            onChange={(e) => onChange(Math.max(0, Number(e.target.value)))}
        />
        {hint && <p className="text-xs text-slate-400">{hint}</p>}
    </div>
);

const SelectRow: React.FC<{ label: string; value: string; options: QuestionnaireOption[]; onChange: (v: string) => void }> = ({ label, value, options, onChange }) => (
    <div className="space-y-1.5">
        <Label className="text-sm text-slate-700 dark:text-slate-300">{label}</Label>
        <select
            className="w-full rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            value={value}
            onChange={(e) => onChange(e.target.value)}
        >
            <option value="">— Select template —</option>
            {options.map(q => (
                <option key={q._id} value={q._id}>{q.name}</option>
            ))}
        </select>
    </div>
);

// =============================================================================
// Configure Workflow Dialog
// =============================================================================

const ConfigureWorkflowDialog: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
    const [config, setConfig] = useState<WorkflowConfig | null>(null);
    const [questionnaires, setQuestionnaires] = useState<QuestionnaireOption[]>([]);
    const [selectedStage, setSelectedStage] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const { showToast } = useToast();

    useEffect(() => {
        if (!open) return;
        setLoading(true);
        setSelectedStage(null);
        Promise.all([
            api.get('/workflow-config'),
            api.get('/questionnaires').catch(() => ({ data: { data: [] } })),
        ]).then(([configRes, qRes]) => {
            if (configRes.data.success) setConfig(configRes.data.data);
            const qData = qRes.data.data || qRes.data.questionnaires || [];
            setQuestionnaires(Array.isArray(qData) ? qData : []);
        }).catch(() => {
            showToast('Failed to load workflow config', 'error');
        }).finally(() => setLoading(false));
    }, [open]);

    const handleSettingsChange = (stageKey: string, updates: Partial<StageSettings>) => {
        if (!config) return;
        setConfig({
            ...config,
            stages: config.stages.map(s =>
                s.key === stageKey ? { ...s, settings: { ...s.settings, ...updates } } : s
            ),
        });
    };

    const handleSave = async () => {
        if (!config) return;
        setSaving(true);
        try {
            const res = await api.put('/workflow-config', { stages: config.stages });
            if (res.data.success) {
                showToast('Workflow configuration saved', 'success');
                onClose();
            }
        } catch {
            showToast('Failed to save configuration', 'error');
        } finally {
            setSaving(false);
        }
    };

    const selectedStageObj = config?.stages.find(s => s.key === selectedStage) || null;

    return (
        <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
            <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Settings2 className="h-5 w-5" />
                        Configure Workflow
                    </DialogTitle>
                    <DialogDescription>
                        Click a stage to configure its settings. Changes apply to new vendor actions.
                    </DialogDescription>
                </DialogHeader>

                {loading ? (
                    <div className="flex justify-center py-16">
                        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                    </div>
                ) : config ? (
                    <div className="flex-1 min-h-0 flex gap-0">
                        {/* Left: Flow visualization */}
                        <div className="flex-1 min-w-0 overflow-y-auto pr-4">
                            <div className="space-y-1">
                                {config.stages.map((stage, idx) => (
                                    <React.Fragment key={stage.key}>
                                        <div
                                            onClick={() => setSelectedStage(stage.key)}
                                            className={cn(
                                                'flex items-center justify-between px-4 py-3 rounded-lg border-2 cursor-pointer transition-all',
                                                STAGE_COLOR_BG[stage.key] || 'bg-slate-50 dark:bg-slate-800/50',
                                                selectedStage === stage.key
                                                    ? cn('ring-2 ring-primary', STAGE_COLOR_BORDER[stage.key] || 'border-slate-400')
                                                    : cn('border-transparent hover:border-slate-300 dark:hover:border-slate-600', STAGE_COLOR_BORDER[stage.key] ? `hover:${STAGE_COLOR_BORDER[stage.key]}` : '')
                                            )}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className={cn('w-3 h-3 rounded-full shrink-0',
                                                    STAGE_COLORS[stage.label] || 'bg-slate-400'
                                                )} />
                                                <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                                    {stage.label}
                                                </span>
                                            </div>
                                            <ChevronRight className={cn(
                                                'h-4 w-4 transition-transform',
                                                selectedStage === stage.key ? 'text-primary rotate-0' : 'text-slate-400'
                                            )} />
                                        </div>
                                        {idx < config.stages.length - 1 && (
                                            <div className="flex justify-center py-0.5">
                                                <div className="w-0.5 h-4 bg-slate-300 dark:bg-slate-600 rounded-full" />
                                            </div>
                                        )}
                                    </React.Fragment>
                                ))}
                            </div>
                        </div>

                        {/* Divider */}
                        <div className="w-px bg-slate-200 dark:bg-slate-700 mx-2 shrink-0" />

                        {/* Right: Settings panel */}
                        <div className="w-[320px] shrink-0 overflow-y-auto pl-4">
                            {selectedStageObj ? (
                                <StageSettingsPanel
                                    stage={selectedStageObj}
                                    questionnaires={questionnaires}
                                    onChange={handleSettingsChange}
                                />
                            ) : (
                                <div className="flex flex-col items-center justify-center h-full text-center py-12">
                                    <Settings2 className="h-8 w-8 text-slate-300 dark:text-slate-600 mb-3" />
                                    <p className="text-sm text-slate-500 dark:text-slate-400">
                                        Select a stage to view<br />and edit its settings
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                ) : null}

                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <Button onClick={handleSave} disabled={saving || loading}>
                        {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                        Save Configuration
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

// =============================================================================
// Main Page
// =============================================================================

const VendorWorkflow: React.FC = () => {
    const [pipeline, setPipeline] = useState<PipelineStage[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [configOpen, setConfigOpen] = useState(false);
    const { hasPermission } = useAuth();

    useEffect(() => {
        api.get('/vendors/pipeline')
            .then(res => {
                if (res.data.success) setPipeline(res.data.data);
                else setError(res.data.message || 'Failed to load pipeline');
            })
            .catch(err => setError(err.response?.data?.message || 'Failed to load pipeline'))
            .finally(() => setLoading(false));
    }, []);

    const totalVendors = pipeline.reduce((sum, s) => sum + s.count, 0);
    const canManage = hasPermission('vendors_manage');

    return (
        <div className="flex flex-col h-full">
            <Container className="py-6">
                <PageHeader
                    title="Vendor Workflow"
                    subtitle="Visual pipeline of vendor lifecycle stages"
                    breadcrumbs={[{ label: 'Home', href: '/dashboard' }, { label: 'Vendor Workflow' }]}
                >
                    <Badge variant="outline" className="text-sm">
                        <User2 className="h-3.5 w-3.5 mr-1.5" />
                        {totalVendors} vendors
                    </Badge>
                </PageHeader>
            </Container>

            <div className="flex-1 overflow-auto">
                <Container className="pb-8">
                    {/* Configure Workflow button (hidden for now) */}
                    {/* canManage && (
                        <div className="mb-4">
                            <Button
                                variant="outline"
                                size="sm"
                                className="gap-2"
                                onClick={() => setConfigOpen(true)}
                            >
                                <Settings2 className="h-4 w-4" />
                                Configure Workflow
                            </Button>
                        </div>
                    ) */}

                    {loading && (
                        <div className="flex justify-center py-20">
                            <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
                        </div>
                    )}

                    {error && (
                        <div className="text-center py-20">
                            <p className="text-sm text-red-500">{error}</p>
                        </div>
                    )}

                    {!loading && !error && (
                        <Card className="p-6">
                            <div className="flex gap-0">
                                {pipeline.map((stage, idx) => (
                                    <PipelineColumn
                                        key={stage.stage}
                                        stage={stage}
                                        isLast={idx === pipeline.length - 1}
                                    />
                                ))}
                            </div>

                            {/* Legend */}
                            <div className="flex items-center gap-4 mt-6 pt-4 border-t border-slate-200 dark:border-slate-700 flex-wrap">
                                <span className="text-xs text-slate-500 font-medium">Risk Tier:</span>
                                {Object.entries(TIER_DOT).filter(([k]) => k !== 'Unassigned').map(([tier, color]) => (
                                    <div key={tier} className="flex items-center gap-1.5">
                                        <span className={cn('w-2 h-2 rounded-full', color)} />
                                        <span className="text-xs text-slate-500 dark:text-slate-400">{tier}</span>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    )}
                </Container>
            </div>

            <ConfigureWorkflowDialog open={configOpen} onClose={() => setConfigOpen(false)} />
        </div>
    );
};

export default VendorWorkflow;
