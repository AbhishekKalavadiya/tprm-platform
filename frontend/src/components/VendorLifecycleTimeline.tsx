/**
 * VendorLifecycleTimeline — Interactive horizontal stepper showing vendor lifecycle stages.
 * 
 * Stages: Onboarding → Assessment → Approval → Active → Offboarded
 * 
 * Features:
 * - Visual indicators (green ✓, blue pulse, gray outline, red ✗)
 * - Date and user info below each stage
 */

import React, { useMemo } from 'react';
import { cn } from '../lib/utils';
import {
    CheckCircle2,
    XCircle,
    Clock,
    ClipboardList,
    ShieldCheck,
    Activity,
    Lock,
    User,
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

function getUserName(changedBy: StageHistoryEntry['changedBy']): string | null {
    if (!changedBy) return null;
    if (typeof changedBy === 'object' && changedBy.name) return changedBy.name;
    return null;
}

// ─── Component ───────────────────────────────────────────────────────────────

const VendorLifecycleTimeline: React.FC<VendorLifecycleTimelineProps> = ({ vendor, assessments = [] }) => {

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

    return (
        <div className="w-full">
            {/* ── Horizontal Stepper ── */}
            <div className="flex items-start w-full">
                {STAGES.map((stage, index) => {
                    const isCompleted = index < currentStageIndex;
                    const isCurrent = index === currentStageIndex;
                    const isFuture = index > currentStageIndex;
                    const isRejectedStage = isRejected && stage.id === 'approval';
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
                        <div key={stage.id} className="flex-1 flex flex-col items-center relative">
                            {/* Connector line (before node, except first) */}
                            {index > 0 && (
                                <div className={cn(
                                    "absolute top-[18px] right-1/2 w-full h-0.5 -z-0",
                                    index <= currentStageIndex ? lineColor : 'bg-slate-200'
                                )} />
                            )}

                            {/* Node circle */}
                            <div
                                className={cn(
                                    "relative z-10 w-9 h-9 rounded-full flex items-center justify-center border-2 transition-all duration-300",
                                    nodeClass
                                )}
                            >
                                {isRejectedStage ? (
                                    <XCircle className="h-4 w-4" />
                                ) : isCompleted ? (
                                    <CheckCircle2 className="h-4 w-4" />
                                ) : (
                                    stage.icon
                                )}
                            </div>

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
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default VendorLifecycleTimeline;
