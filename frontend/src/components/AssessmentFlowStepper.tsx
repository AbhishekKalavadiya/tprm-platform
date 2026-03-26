/**
 * =============================================================================
 * Assessment Flow Stepper - Interactive progress indicator for assessment lifecycle
 * =============================================================================
 * 
 * Stages: Inherent Risk → Vendor Questionnaire → Review → Complete → Findings
 * 
 * Visual indicators:
 *   ✅ Completed (green checkmark)
 *   🔵 Current (blue with pulse animation)
 *   ⚪ Future (gray outline, locked)
 *   ❌ Rejected (red X)
 */

import React, { useState } from 'react';
import { cn } from '../lib/utils';
import { CheckCircle2, Circle, XCircle, Clock, FileSearch, ClipboardCheck, ShieldCheck, BarChart3, ChevronDown, ChevronUp, Lock, User as UserIcon } from 'lucide-react';
import { Assessment } from '../types';

interface AssessmentFlowStepperProps {
    assessment: Assessment;
    onStageClick?: (stageKey: string) => void;
}

type StageStatus = 'completed' | 'current' | 'future' | 'rejected';

interface StageInfo {
    key: string;
    label: string;
    icon: React.ReactNode;
    status: StageStatus;
    date?: string;
    user?: string;
    detail?: React.ReactNode;
}

/**
 * Map assessment status to the 5-stage flow
 */
function getStages(assessment: Assessment): StageInfo[] {
    const status = assessment.status as string;
    const assessmentType = assessment.assessmentType || 'Vendor';
    const approvalDecision = (assessment as any).approval_decision;

    // Determine which stage is current based on assessment status
    let currentStageIndex: number;
    let isRejected = false;

    switch (status) {
        case 'Draft':
        case 'Not Started':
            currentStageIndex = assessmentType === 'Inherent' ? 0 : 1;
            break;
        case 'Sent':
        case 'In Progress':
            currentStageIndex = assessmentType === 'Inherent' ? 0 : 1;
            break;
        case 'Submitted':
        case 'Under Review':
            currentStageIndex = 2;
            break;
        case 'Pending Approval':
            currentStageIndex = 2;
            break;
        case 'Rejected':
            currentStageIndex = 2;
            isRejected = true;
            break;
        case 'Approved':
        case 'Completed':
            currentStageIndex = 3;
            break;
        case 'Closed':
            currentStageIndex = 4;
            break;
        default:
            currentStageIndex = 0;
    }

    // If completed/approved, bump Findings to current if there's risk data
    const hasFindings = (assessment as any).riskScore != null || (assessment as any).inherentRisk?.tier;
    if (['Approved', 'Completed', 'Closed'].includes(status)) {
        if (hasFindings) {
            currentStageIndex = 4; // everything done
        } else {
            currentStageIndex = 3; // complete stage is current, findings pending
        }
    }

    const getStatus = (index: number): StageStatus => {
        if (isRejected && index === 2) return 'rejected';
        if (index < currentStageIndex) return 'completed';
        if (index === currentStageIndex) return 'current';
        return 'future';
    };

    // Helper to format dates
    const formatDate = (dateStr?: string) => {
        if (!dateStr) return undefined;
        return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    const getUserName = (userObj: any): string | undefined => {
        if (!userObj) return undefined;
        if (typeof userObj === 'object' && userObj.name) return userObj.name;
        if (typeof userObj === 'string') return undefined; // just an ID
        return undefined;
    };

    const stages: StageInfo[] = [
        {
            key: 'inherent',
            label: 'Inherent Risk',
            icon: <FileSearch className="h-4 w-4" />,
            status: getStatus(0),
            date: assessmentType === 'Inherent'
                ? formatDate(assessment.sentDate || assessment.startedDate || assessment.createdAt)
                : (getStatus(0) !== 'future' ? formatDate(assessment.createdAt) : undefined),
            user: getUserName((assessment as any).initiatedBy),
            detail: (
                <div className="text-xs space-y-1">
                    <p><span className="text-muted-foreground">Type:</span> <span className="font-medium">{assessmentType}</span></p>
                    {(assessment as any).inherentRisk?.tier && (
                        <p><span className="text-muted-foreground">Risk Tier:</span> <span className={cn("font-semibold",
                            (assessment as any).inherentRisk.tier === 'Critical' ? 'text-red-600' :
                                (assessment as any).inherentRisk.tier === 'High' ? 'text-orange-600' :
                                    (assessment as any).inherentRisk.tier === 'Medium' ? 'text-yellow-600' : 'text-green-600'
                        )}>{(assessment as any).inherentRisk.tier}</span></p>
                    )}
                    {(assessment as any).assessment_type && (
                        <p><span className="text-muted-foreground">Classification:</span> <span className="font-medium">{(assessment as any).assessment_type}</span></p>
                    )}
                </div>
            )
        },
        {
            key: 'questionnaire',
            label: 'Vendor Questionnaire',
            icon: <ClipboardCheck className="h-4 w-4" />,
            status: getStatus(1),
            date: getStatus(1) === 'completed'
                ? formatDate(assessment.submittedDate || assessment.completedDate)
                : (getStatus(1) === 'current' ? formatDate(assessment.sentDate || assessment.startedDate) : undefined),
            user: getUserName(assessment.assignedTo),
            detail: (
                <div className="text-xs space-y-1">
                    {assessment.dueDate && (
                        <p><span className="text-muted-foreground">Due:</span> <span className="font-medium">{formatDate(assessment.dueDate)}</span></p>
                    )}
                    {assessment.submittedDate && (
                        <p><span className="text-muted-foreground">Submitted:</span> <span className="font-medium">{formatDate(assessment.submittedDate)}</span></p>
                    )}
                    {assessment.responses && (
                        <p><span className="text-muted-foreground">Responses:</span> <span className="font-medium">{assessment.responses.length} answers</span></p>
                    )}
                </div>
            )
        },
        {
            key: 'review',
            label: 'Review',
            icon: <ShieldCheck className="h-4 w-4" />,
            status: getStatus(2),
            date: getStatus(2) === 'completed'
                ? formatDate((assessment as any).approved_at || assessment.completedDate)
                : (getStatus(2) === 'current' ? formatDate(assessment.reviewStartedDate) : undefined),
            user: getUserName(assessment.reviewedBy) || getUserName(assessment.approvedBy),
            detail: (
                <div className="text-xs space-y-1">
                    {assessment.status === 'Under Review' && (
                        <p className="text-purple-600 font-medium">Under assessor review</p>
                    )}
                    {assessment.status === 'Pending Approval' && (
                        <p className="text-orange-600 font-medium">Awaiting admin approval</p>
                    )}
                    {approvalDecision && (
                        <p><span className="text-muted-foreground">Decision:</span> <span className={cn("font-semibold",
                            approvalDecision === 'Approved' ? 'text-green-600' :
                                approvalDecision === 'Approved with Conditions' ? 'text-amber-600' : 'text-red-600'
                        )}>{approvalDecision}</span></p>
                    )}
                    {(assessment as any).approval_notes && (
                        <p><span className="text-muted-foreground">Notes:</span> <span className="font-medium">{(assessment as any).approval_notes}</span></p>
                    )}
                </div>
            )
        },
        {
            key: 'complete',
            label: 'Complete',
            icon: <CheckCircle2 className="h-4 w-4" />,
            status: getStatus(3),
            date: getStatus(3) !== 'future' ? formatDate(assessment.completedDate || (assessment as any).approved_at) : undefined,
            user: getUserName(assessment.approvedBy),
            detail: (
                <div className="text-xs space-y-1">
                    {assessment.riskScore != null && (
                        <p><span className="text-muted-foreground">Risk Score:</span> <span className="font-semibold">{assessment.riskScore}/100</span></p>
                    )}
                    {assessment.riskLevel && (
                        <p><span className="text-muted-foreground">Risk Level:</span> <span className={cn("font-semibold",
                            assessment.riskLevel === 'Critical' ? 'text-red-600' :
                                assessment.riskLevel === 'High' ? 'text-orange-600' :
                                    assessment.riskLevel === 'Medium' ? 'text-yellow-600' : 'text-green-600'
                        )}>{assessment.riskLevel}</span></p>
                    )}
                </div>
            )
        },
        {
            key: 'findings',
            label: 'Findings',
            icon: <BarChart3 className="h-4 w-4" />,
            status: getStatus(4),
            date: getStatus(4) === 'completed' ? formatDate(assessment.completedDate) : undefined,
            detail: (
                <div className="text-xs space-y-1">
                    <p className="text-muted-foreground">
                        {getStatus(4) === 'future'
                            ? 'Risk findings generated after completion'
                            : 'Assessment findings and risk items recorded'}
                    </p>
                </div>
            )
        }
    ];

    return stages;
}

const AssessmentFlowStepper: React.FC<AssessmentFlowStepperProps> = ({ assessment, onStageClick }) => {
    const [expandedStage, setExpandedStage] = useState<string | null>(null);
    const stages = getStages(assessment);

    const handleStageClick = (stage: StageInfo) => {
        if (stage.status === 'future') return; // locked

        // Toggle expand
        setExpandedStage(prev => prev === stage.key ? null : stage.key);

        // Notify parent for scroll-to behavior
        if (onStageClick) {
            onStageClick(stage.key);
        }
    };

    return (
        <div className="w-full">
            {/* Horizontal Stepper */}
            <div className="flex items-center justify-between relative px-2">
                {stages.map((stage, index) => (
                    <React.Fragment key={stage.key}>
                        {/* Stage Node */}
                        <div
                            className={cn(
                                "flex flex-col items-center relative z-10 group",
                                stage.status !== 'future' ? 'cursor-pointer' : 'cursor-not-allowed'
                            )}
                            onClick={() => handleStageClick(stage)}
                        >
                            {/* Circle */}
                            <div className={cn(
                                "w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300",
                                stage.status === 'completed' && "bg-emerald-500 border-emerald-500 text-white shadow-sm shadow-emerald-200",
                                stage.status === 'current' && "bg-blue-500 border-blue-500 text-white shadow-md shadow-blue-200",
                                stage.status === 'future' && "bg-white border-gray-300 text-gray-400",
                                stage.status === 'rejected' && "bg-red-500 border-red-500 text-white shadow-sm shadow-red-200"
                            )}>
                                {stage.status === 'completed' && <CheckCircle2 className="h-5 w-5" />}
                                {stage.status === 'current' && stage.icon}
                                {stage.status === 'future' && (
                                    <div className="relative">
                                        {stage.icon}
                                        <Lock className="h-2.5 w-2.5 absolute -bottom-0.5 -right-0.5 text-gray-400" />
                                    </div>
                                )}
                                {stage.status === 'rejected' && <XCircle className="h-5 w-5" />}
                            </div>

                            {/* Label & Meta */}
                            <div className="mt-2 text-center min-w-[90px] max-w-[120px]">
                                <p className={cn(
                                    "text-[11px] font-semibold leading-tight",
                                    stage.status === 'completed' && "text-emerald-700",
                                    stage.status === 'current' && "text-blue-700",
                                    stage.status === 'future' && "text-gray-400",
                                    stage.status === 'rejected' && "text-red-700"
                                )}>
                                    {stage.label}
                                </p>
                                {stage.date && (
                                    <p className="text-[9px] text-muted-foreground mt-0.5 flex items-center justify-center gap-0.5">
                                        <Clock className="h-2.5 w-2.5" />
                                        {stage.date}
                                    </p>
                                )}
                                {stage.user && (
                                    <p className="text-[9px] text-muted-foreground flex items-center justify-center gap-0.5 truncate">
                                        <UserIcon className="h-2.5 w-2.5 shrink-0" />
                                        <span className="truncate">{stage.user}</span>
                                    </p>
                                )}
                            </div>

                            {/* Expand indicator */}
                            {stage.status !== 'future' && (
                                <div className={cn(
                                    "mt-1 transition-opacity",
                                    expandedStage === stage.key ? "opacity-100" : "opacity-0 group-hover:opacity-60"
                                )}>
                                    {expandedStage === stage.key
                                        ? <ChevronUp className="h-3 w-3 text-muted-foreground" />
                                        : <ChevronDown className="h-3 w-3 text-muted-foreground" />
                                    }
                                </div>
                            )}
                        </div>

                        {/* Connector Line */}
                        {index < stages.length - 1 && (
                            <div className={cn(
                                "flex-1 h-0.5 mx-1 mt-[-36px] rounded-full transition-colors",
                                stages[index + 1].status !== 'future'
                                    ? "bg-emerald-400"
                                    : stage.status === 'current'
                                        ? "bg-gradient-to-r from-blue-400 to-gray-200"
                                        : stage.status === 'rejected'
                                            ? "bg-gradient-to-r from-red-400 to-gray-200"
                                            : "bg-gray-200"
                            )} />
                        )}
                    </React.Fragment>
                ))}
            </div>

            {/* Expanded Detail Panel */}
            {expandedStage && (
                <div className="mt-3 mx-auto max-w-md">
                    {stages.filter(s => s.key === expandedStage).map(stage => (
                        <div
                            key={stage.key}
                            className={cn(
                                "rounded-lg border p-3 shadow-sm animate-in slide-in-from-top-2 duration-200",
                                stage.status === 'completed' && "bg-emerald-50/50 border-emerald-200",
                                stage.status === 'current' && "bg-blue-50/50 border-blue-200",
                                stage.status === 'rejected' && "bg-red-50/50 border-red-200"
                            )}
                        >
                            <div className="flex items-center gap-2 mb-2">
                                <div className={cn(
                                    "p-1 rounded",
                                    stage.status === 'completed' && "text-emerald-600",
                                    stage.status === 'current' && "text-blue-600",
                                    stage.status === 'rejected' && "text-red-600"
                                )}>
                                    {stage.status === 'rejected' ? <XCircle className="h-4 w-4" /> : stage.icon}
                                </div>
                                <span className="text-xs font-semibold">{stage.label}</span>
                                {stage.status === 'completed' && (
                                    <span className="ml-auto text-[10px] text-emerald-600 font-medium bg-emerald-100 px-1.5 py-0.5 rounded">Completed</span>
                                )}
                                {stage.status === 'current' && (
                                    <span className="ml-auto text-[10px] text-blue-600 font-medium bg-blue-100 px-1.5 py-0.5 rounded">In Progress</span>
                                )}
                                {stage.status === 'rejected' && (
                                    <span className="ml-auto text-[10px] text-red-600 font-medium bg-red-100 px-1.5 py-0.5 rounded">Rejected</span>
                                )}
                            </div>
                            {stage.detail}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default AssessmentFlowStepper;
