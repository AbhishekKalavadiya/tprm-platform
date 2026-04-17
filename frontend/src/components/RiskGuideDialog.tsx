/**
 * =============================================================================
 * Risk Guide Dialog
 * =============================================================================
 * 
 * A lightweight "How it works" popup that walks users through the risk
 * register lifecycle. Triggered from the Risk Register or Risk Detail page.
 */

import React, { useState } from 'react';
import { cn } from '../lib/utils';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from './ui/dialog';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import {
    HelpCircle,
    Circle,
    Clock,
    AlertCircle,
    CheckCircle2,
    CheckCircle,
    ThumbsUp,
    ArrowRight,
    ShieldAlert,
    UserCircle,
    Send,
    FileCheck,
    Shield,
    ChevronLeft,
    ChevronRight,
    Lightbulb,
    Info,
} from 'lucide-react';

// ── Lifecycle stages data ────────────────────────────────────────────────────
const LIFECYCLE_STEPS = [
    {
        icon: Circle,
        title: 'Risk Identified',
        color: 'bg-slate-500',
        textColor: 'text-slate-700',
        bgLight: 'bg-slate-50 border-slate-200',
        who: 'Assessor / Risk Manager',
        description:
            'A risk is raised against a vendor — either manually by an assessor, from an assessment finding, or from a security scan. It starts as a Draft.',
        tips: [
            'Every risk needs a title, description, vendor, impact & likelihood scores.',
            'The system auto-calculates a risk level (Critical / High / Medium / Low) from the scores.',
        ],
    },
    {
        icon: Shield,
        title: 'Admin Approval',
        color: 'bg-amber-500',
        textColor: 'text-amber-700',
        bgLight: 'bg-amber-50 border-amber-200',
        who: 'Administrator / Risk Manager',
        description:
            'Before a risk becomes visible to the vendor, it must be approved by an admin. This prevents premature or inaccurate risks from reaching vendors.',
        tips: [
            'Admins can Approve (makes it visible to vendor) or Reject (sends it back to the assessor).',
            'Rejected risks include a reason so the assessor knows what to fix.',
        ],
    },
    {
        icon: Clock,
        title: 'Awaiting Vendor Response',
        color: 'bg-blue-500',
        textColor: 'text-blue-700',
        bgLight: 'bg-blue-50 border-blue-200',
        who: 'Vendor',
        description:
            'Once approved, the vendor is notified and must respond. They acknowledge the risk and propose a remediation plan with a target completion date.',
        tips: [
            'Vendors can see approved risks in their portal.',
            'Email notifications are sent automatically when a risk is shared.',
        ],
    },
    {
        icon: AlertCircle,
        title: 'In Remediation',
        color: 'bg-purple-500',
        textColor: 'text-purple-700',
        bgLight: 'bg-purple-50 border-purple-200',
        who: 'Vendor',
        description:
            'The vendor works on fixing the identified risk. They may upload evidence, update their remediation plan, and mark the risk as ready for review when done.',
        tips: [
            'Vendors can upload evidence documents to prove remediation.',
            'An SLA countdown tracks the remediation deadline.',
        ],
    },
    {
        icon: CheckCircle2,
        title: 'Pending Validation',
        color: 'bg-pink-500',
        textColor: 'text-pink-700',
        bgLight: 'bg-pink-50 border-pink-200',
        who: 'Assessor / Risk Manager',
        description:
            'After the vendor marks the risk as remediated, the assessor validates the fix. They review the evidence and confirm the risk has been properly addressed.',
        tips: [
            'Assessors can accept the validation (resolves the risk) or reject it (sends it back to remediation).',
        ],
    },
    {
        icon: CheckCircle,
        title: 'Resolved / Accepted',
        color: 'bg-green-500',
        textColor: 'text-green-700',
        bgLight: 'bg-green-50 border-green-200',
        who: 'System',
        description:
            'The risk reaches its final state. "Resolved" means the vendor successfully fixed it. "Accepted" means leadership formally accepted the risk without remediation, with documented justification.',
        tips: [
            'Accepted risks require a written justification and optional review date.',
            'Resolved risks reduce the vendor\'s overall risk score.',
        ],
    },
];

// ── Component ────────────────────────────────────────────────────────────────

interface RiskGuideDialogProps {
    trigger?: React.ReactNode; // custom trigger element; falls back to a default button
}

const RiskGuideDialog: React.FC<RiskGuideDialogProps> = ({ trigger }) => {
    const [open, setOpen] = useState(false);
    const [activeStep, setActiveStep] = useState(0);

    const step = LIFECYCLE_STEPS[activeStep];
    const Icon = step.icon;

    const prev = () => setActiveStep((s) => Math.max(0, s - 1));
    const next = () => setActiveStep((s) => Math.min(LIFECYCLE_STEPS.length - 1, s + 1));

    return (
        <>
            {/* Trigger */}
            {trigger ? (
                <span onClick={() => setOpen(true)} className="cursor-pointer">
                    {trigger}
                </span>
            ) : (
                <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 text-muted-foreground hover:text-blue-700 hover:border-blue-200 hover:bg-blue-50 transition-colors"
                    onClick={() => { setActiveStep(0); setOpen(true); }}
                >
                    <HelpCircle className="h-3.5 w-3.5" />
                    How it works
                </Button>
            )}

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-w-2xl p-0 gap-0 overflow-hidden">
                    {/* ── Header ──────────────────────────────────── */}
                    <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-5 text-white">
                        <DialogHeader>
                            <DialogTitle className="text-white text-lg flex items-center gap-2">
                                <Lightbulb className="h-5 w-5" />
                                Risk Register — How It Works
                            </DialogTitle>
                            <DialogDescription className="text-blue-100 text-sm mt-1">
                                Every risk follows a structured lifecycle from identification to resolution.
                            </DialogDescription>
                        </DialogHeader>

                        {/* ── Mini stepper ─────────────────────────── */}
                        <div className="flex items-center gap-1 mt-4">
                            {LIFECYCLE_STEPS.map((s, i) => {
                                const StepIcon = s.icon;
                                const isActive = i === activeStep;
                                const isPast = i < activeStep;
                                return (
                                    <React.Fragment key={i}>
                                        <button
                                            onClick={() => setActiveStep(i)}
                                            className={cn(
                                                'w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 border-2 shrink-0',
                                                isActive && 'bg-white text-blue-700 border-white scale-110 shadow-lg',
                                                isPast && !isActive && 'bg-blue-400/40 border-blue-300/50 text-white',
                                                !isActive && !isPast && 'border-blue-400/30 text-blue-200/60'
                                            )}
                                            title={s.title}
                                        >
                                            <StepIcon className="w-4 h-4" />
                                        </button>
                                        {i < LIFECYCLE_STEPS.length - 1 && (
                                            <div
                                                className={cn(
                                                    'flex-1 h-0.5 rounded-full transition-colors',
                                                    i < activeStep ? 'bg-blue-300/60' : 'bg-blue-400/20'
                                                )}
                                            />
                                        )}
                                    </React.Fragment>
                                );
                            })}
                        </div>
                    </div>

                    {/* ── Body ────────────────────────────────────── */}
                    <div className="px-6 py-5 space-y-4">
                        {/* Step title row */}
                        <div className="flex items-center gap-3">
                            <div
                                className={cn(
                                    'w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0',
                                    step.color
                                )}
                            >
                                <Icon className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="font-semibold text-slate-900 text-base">
                                    Step {activeStep + 1}: {step.title}
                                </h3>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                    <UserCircle className="w-3.5 h-3.5 text-slate-400" />
                                    <span className="text-xs text-muted-foreground">
                                        Performed by: <span className="font-medium text-slate-600">{step.who}</span>
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Description */}
                        <p className="text-sm text-slate-600 leading-relaxed pl-[52px]">
                            {step.description}
                        </p>

                        {/* Tips */}
                        <div className={cn('rounded-lg p-4 border ml-[52px]', step.bgLight)}>
                            <p className={cn('text-xs font-semibold uppercase tracking-wider mb-2', step.textColor)}>
                                <Info className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
                                Good to know
                            </p>
                            <ul className="space-y-1.5">
                                {step.tips.map((tip, idx) => (
                                    <li key={idx} className="text-sm text-slate-600 flex items-start gap-2">
                                        <span className={cn('w-1 h-1 rounded-full mt-2 shrink-0', step.color)} />
                                        {tip}
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* Visual flow hint on last step */}
                        {activeStep === LIFECYCLE_STEPS.length - 1 && (
                            <div className="ml-[52px] bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex items-start gap-2">
                                <CheckCircle className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                                <p className="text-sm text-emerald-800">
                                    That's the full lifecycle! You can track each risk's current stage in
                                    the <strong>Risk Lifecycle</strong> stepper at the top of every risk detail page.
                                </p>
                            </div>
                        )}
                    </div>

                    {/* ── Footer nav ──────────────────────────────── */}
                    <div className="border-t px-6 py-3 flex items-center justify-between bg-slate-50/50">
                        <span className="text-xs text-muted-foreground">
                            {activeStep + 1} of {LIFECYCLE_STEPS.length}
                        </span>

                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-8"
                                disabled={activeStep === 0}
                                onClick={prev}
                            >
                                <ChevronLeft className="w-4 h-4 mr-1" />
                                Back
                            </Button>

                            {activeStep < LIFECYCLE_STEPS.length - 1 ? (
                                <Button size="sm" className="h-8" onClick={next}>
                                    Next
                                    <ChevronRight className="w-4 h-4 ml-1" />
                                </Button>
                            ) : (
                                <Button
                                    size="sm"
                                    className="h-8 bg-green-600 hover:bg-green-700"
                                    onClick={() => setOpen(false)}
                                >
                                    <CheckCircle className="w-3.5 h-3.5 mr-1.5" />
                                    Got it!
                                </Button>
                            )}
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
};

export default RiskGuideDialog;
