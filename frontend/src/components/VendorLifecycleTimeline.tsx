/**
 * VendorLifecycleTimeline — Interactive horizontal stepper showing vendor lifecycle stages.
 * 
 * Stages: Onboarding → Assessment → Approval → Active → Offboarded
 * 
 * Features:
 * - Visual indicators (green ✓, blue pulse, gray outline, red ✗)
 * - Date and user info below each stage
 * - Clickable stages to expand detail panels
 */

import React, { useState, useMemo } from 'react';
import { cn } from '../lib/utils';
import { Badge } from './ui/badge';
import {
    CheckCircle2,
    XCircle,
    Circle,
    Clock,
    ClipboardList,
    ShieldCheck,
    Activity,
    Lock,
    User,
    ChevronDown,
    AlertTriangle,
    FileText
} from 'lucide-react';
import { Vendor, Assessment } from '../types';

// ─── Types ───────────────────────────────────────────────────────────────────

interface StageInfo {
    id: string;
    label: string;
    icon: React.ReactNode;
    matchStatuses: string[];   // statuses that map to this stage
}

interface StageHistoryEntry {
    status: string;
    changedBy: string | { _id?: string; name?: string; email?: string };
    changedAt: string;
    reason?: string;
}

interface VendorLifecycleTimelineProps {
    vendor: Vendor;
    assessments?: Assessment[];
}

// ─── Stage definitions ───────────────────────────────────────────────────────

const STAGES: StageInfo[] = [
    {
        id: 'onboarding',
        label: 'Onboarding',
        icon: <Clock className="h-4 w-4" />,
        matchStatuses: ['Onboarding', 'Pending Onboarding'],
    },
    {
        id: 'assessment',
        label: 'Assessment',
        icon: <ClipboardList className="h-4 w-4" />,
        matchStatuses: ['Inherent Assessment', 'Vendor In-Progress', 'Under Review', 'In Assessment', 'Risk Management'],
    },
    {
        id: 'approval',
        label: 'Approval',
        icon: <ShieldCheck className="h-4 w-4" />,
        matchStatuses: ['Pending Approval', 'Completed'],
    },
    {
        id: 'active',
        label: 'Active',
        icon: <Activity className="h-4 w-4" />,
        matchStatuses: ['Active', 'Approved - Active'],
    },
    {
        id: 'offboarded',
        label: 'Offboarded',
        icon: <Lock className="h-4 w-4" />,
        matchStatuses: ['Offboarded'],
    },
];

// ─── Helper ──────────────────────────────────────────────────────────────────

function formatDate(dateString: string) {
    return new Date(dateString).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

function formatDateTime(dateString: string) {
    return new Date(dateString).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
}

function getUserName(changedBy: StageHistoryEntry['changedBy']): string | null {
    if (!changedBy) return null;
    if (typeof changedBy === 'object' && changedBy.name) return changedBy.name;
    return null;
}

// ─── Component ───────────────────────────────────────────────────────────────

const VendorLifecycleTimeline: React.FC<VendorLifecycleTimelineProps> = ({ vendor, assessments = [] }) => {
    const [expandedStage, setExpandedStage] = useState<string | null>(null);

    const vendorAny = vendor as any;
    const currentStatus = vendorAny.vendor_status || vendor.status;
    const isRejected = currentStatus === 'Rejected' || vendorAny.approval_decision === 'Rejected';
    const history: StageHistoryEntry[] = vendor.statusHistory || [];

    // Compute which stage index the vendor is currently in
    const currentStageIndex = useMemo(() => {
        if (isRejected) return 2; // Stuck at Approval
        for (let i = STAGES.length - 1; i >= 0; i--) {
            if (STAGES[i].matchStatuses.includes(currentStatus)) return i;
        }
        return 0;
    }, [currentStatus, isRejected]);

    // Find the first history event that matches a given stage
    const getStageEvents = (stage: StageInfo): StageHistoryEntry[] => {
        return history.filter(h => stage.matchStatuses.includes(h.status))
            .sort((a, b) => new Date(a.changedAt).getTime() - new Date(b.changedAt).getTime());
    };

    // Get the latest assessment for the Assessment stage detail
    const latestAssessment = assessments.length > 0
        ? [...assessments].sort((a, b) => new Date(b.createdAt || '').getTime() - new Date(a.createdAt || '').getTime())[0]
        : null;

    const toggleStage = (stageId: string) => {
        setExpandedStage(prev => prev === stageId ? null : stageId);
    };

    return (
        <div className="w-full space-y-0">
            {/* ── Horizontal Stepper ── */}
            <div className="flex items-start w-full">
                {STAGES.map((stage, index) => {
                    const isCompleted = index < currentStageIndex;
                    const isCurrent = index === currentStageIndex;
                    const isFuture = index > currentStageIndex;
                    const isRejectedStage = isRejected && stage.id === 'approval';
                    const isExpanded = expandedStage === stage.id;
                    const events = getStageEvents(stage);
                    const firstEvent = events[0];

                    // Node colors
                    let nodeClass = 'bg-slate-100 border-slate-300 text-slate-400'; // future
                    let lineColor = 'bg-slate-200';
                    if (isCompleted) {
                        nodeClass = 'bg-emerald-500 border-emerald-500 text-white';
                        lineColor = 'bg-emerald-400';
                    }
                    if (isCurrent && !isRejectedStage) {
                        nodeClass = 'bg-blue-500 border-blue-500 text-white shadow-lg shadow-blue-200';
                    }
                    if (isRejectedStage) {
                        nodeClass = 'bg-red-500 border-red-500 text-white';
                        lineColor = 'bg-red-300';
                    }

                    return (
                        <div key={stage.id} className="flex-1 flex flex-col items-center relative group">
                            {/* Connector line (before node, except first) */}
                            {index > 0 && (
                                <div className={cn(
                                    "absolute top-[18px] right-1/2 w-full h-0.5 -z-0",
                                    index <= currentStageIndex ? lineColor : 'bg-slate-200'
                                )} />
                            )}

                            {/* Node circle */}
                            <button
                                onClick={() => (isCompleted || isCurrent || isRejectedStage) && toggleStage(stage.id)}
                                className={cn(
                                    "relative z-10 w-9 h-9 rounded-full flex items-center justify-center border-2 transition-all duration-300",
                                    nodeClass,
                                    (isCompleted || isCurrent || isRejectedStage)
                                        ? 'cursor-pointer hover:scale-110 hover:ring-4 hover:ring-blue-100'
                                        : 'cursor-default'
                                )}
                                title={isCompleted || isCurrent || isRejectedStage ? `Click to view ${stage.label} details` : ''}
                            >
                                {isRejectedStage ? (
                                    <XCircle className="h-4 w-4" />
                                ) : isCompleted ? (
                                    <CheckCircle2 className="h-4 w-4" />
                                ) : (
                                    stage.icon
                                )}
                            </button>

                            {/* Label */}
                            <span className={cn(
                                "mt-2 text-xs font-semibold text-center leading-tight",
                                isCompleted && 'text-emerald-700',
                                isCurrent && !isRejectedStage && 'text-blue-700',
                                isRejectedStage && 'text-red-700',
                                isFuture && !isRejectedStage && 'text-slate-400'
                            )}>
                                {isRejectedStage ? 'Rejected' : stage.label}
                            </span>

                            {/* Date & user info below */}
                            {firstEvent && (isCompleted || isCurrent || isRejectedStage) ? (
                                <div className="mt-1 flex flex-col items-center gap-0">
                                    <span className="text-[10px] text-muted-foreground">
                                        {formatDate(firstEvent.changedAt)}
                                    </span>
                                    {getUserName(firstEvent.changedBy) && (
                                        <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                                            <User className="h-2.5 w-2.5" />
                                            {getUserName(firstEvent.changedBy)}
                                        </span>
                                    )}
                                </div>
                            ) : (
                                <div className="mt-1 h-6" />
                            )}

                            {/* Expand indicator */}
                            {(isCompleted || isCurrent || isRejectedStage) && (
                                <ChevronDown className={cn(
                                    "h-3 w-3 mt-0.5 transition-transform duration-200 text-muted-foreground",
                                    isExpanded && 'rotate-180'
                                )} />
                            )}
                        </div>
                    );
                })}
            </div>

            {/* ── Expanded Detail Panel ── */}
            {expandedStage && (
                <div className="mt-3 rounded-lg border bg-slate-50/80 p-4 animate-in slide-in-from-top-2 duration-200">
                    {expandedStage === 'onboarding' && (
                        <StageDetailPanel
                            title="Onboarding"
                            events={getStageEvents(STAGES[0])}
                            extra={
                                <p className="text-sm text-muted-foreground">
                                    Vendor was registered and initial setup was completed.
                                </p>
                            }
                        />
                    )}

                    {expandedStage === 'assessment' && (
                        <StageDetailPanel
                            title="Assessment"
                            events={getStageEvents(STAGES[1])}
                            extra={
                                latestAssessment ? (
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2">
                                            <FileText className="h-4 w-4 text-blue-600" />
                                            <span className="text-sm font-medium">{(latestAssessment as any).name || 'Assessment'}</span>
                                            <Badge variant="outline" className="text-[10px] h-5">{latestAssessment.status}</Badge>
                                        </div>
                                        {latestAssessment.dueDate && (
                                            <p className="text-xs text-muted-foreground">
                                                Due: {formatDate(latestAssessment.dueDate)}
                                            </p>
                                        )}
                                        {assessments.length > 1 && (
                                            <p className="text-xs text-muted-foreground">
                                                + {assessments.length - 1} additional assessment{assessments.length > 2 ? 's' : ''} in history
                                            </p>
                                        )}
                                    </div>
                                ) : (
                                    <p className="text-sm text-muted-foreground italic">No assessment data available.</p>
                                )
                            }
                        />
                    )}

                    {expandedStage === 'approval' && (
                        <StageDetailPanel
                            title={isRejected ? 'Rejected' : 'Approval'}
                            events={getStageEvents(STAGES[2])}
                            extra={
                                <div className="space-y-2">
                                    {vendorAny.approval_decision || isRejected ? (
                                        <>
                                            <div className="flex items-center gap-2">
                                                {isRejected ? (
                                                    <Badge className="bg-red-100 text-red-800 border-red-300 gap-1">
                                                        <XCircle className="h-3 w-3" /> Rejected
                                                    </Badge>
                                                ) : vendorAny.approval_decision === 'Approved with Conditions' ? (
                                                    <Badge className="bg-orange-100 text-orange-800 border-orange-300 gap-1">
                                                        <AlertTriangle className="h-3 w-3" /> Approved with Conditions
                                                    </Badge>
                                                ) : (
                                                    <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 gap-1">
                                                        <CheckCircle2 className="h-3 w-3" /> Approved
                                                    </Badge>
                                                )}
                                            </div>
                                            {vendorAny.approval_notes && (
                                                <div className="text-xs bg-white border rounded-md p-2 mt-1">
                                                    <span className="font-medium text-slate-600">Notes: </span>
                                                    {vendorAny.approval_notes}
                                                </div>
                                            )}
                                        </>
                                    ) : (
                                        <div className="flex items-center gap-2">
                                            <Badge className="bg-amber-100 text-amber-800 border-amber-200">
                                                Awaiting Decision
                                            </Badge>
                                        </div>
                                    )}
                                </div>
                            }
                        />
                    )}

                    {expandedStage === 'active' && (
                        <StageDetailPanel
                            title="Active"
                            events={getStageEvents(STAGES[3])}
                            extra={
                                <p className="text-sm text-muted-foreground">
                                    Vendor is approved and actively operating. Continuous monitoring is in effect.
                                </p>
                            }
                        />
                    )}

                    {expandedStage === 'offboarded' && (
                        <StageDetailPanel
                            title="Offboarded"
                            events={getStageEvents(STAGES[4])}
                            extra={
                                <div className="space-y-1">
                                    {vendorAny.offboardingReason && (
                                        <p className="text-xs"><span className="font-medium">Reason:</span> {vendorAny.offboardingReason}</p>
                                    )}
                                    {vendorAny.offboardingNotes && (
                                        <p className="text-xs"><span className="font-medium">Notes:</span> {vendorAny.offboardingNotes}</p>
                                    )}
                                    {!vendorAny.offboardingReason && !vendorAny.offboardingNotes && (
                                        <p className="text-sm text-muted-foreground">Vendor has been offboarded and is no longer active.</p>
                                    )}
                                </div>
                            }
                        />
                    )}
                </div>
            )}
        </div>
    );
};

// ─── Detail Panel Sub-component ──────────────────────────────────────────────

const StageDetailPanel: React.FC<{
    title: string;
    events: StageHistoryEntry[];
    extra?: React.ReactNode;
}> = ({ title, events, extra }) => (
    <div className="space-y-3">
        <h4 className="text-sm font-semibold text-slate-800">{title} Details</h4>
        {extra}
        {events.length > 0 && (
            <div className="space-y-2 mt-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">History</p>
                {events.map((event, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs bg-white border rounded-md px-3 py-2">
                        <Circle className="h-2 w-2 mt-1 fill-slate-400 text-slate-400 shrink-0" />
                        <div className="flex-1 min-w-0">
                            <span className="font-medium text-slate-700">{event.status}</span>
                            <div className="flex items-center gap-2 text-muted-foreground mt-0.5">
                                <span>{formatDateTime(event.changedAt)}</span>
                                {getUserName(event.changedBy) && (
                                    <>
                                        <span>•</span>
                                        <span className="flex items-center gap-0.5">
                                            <User className="h-2.5 w-2.5" />
                                            {getUserName(event.changedBy)}
                                        </span>
                                    </>
                                )}
                            </div>
                            {event.reason && (
                                <p className="mt-1 text-muted-foreground italic">"{event.reason}"</p>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        )}
        {events.length === 0 && (
            <p className="text-xs text-muted-foreground italic">No recorded history for this stage.</p>
        )}
    </div>
);

export default VendorLifecycleTimeline;
