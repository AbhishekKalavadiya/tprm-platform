import React, { useState } from 'react';
import { Assessment } from '../types';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import {
    CheckCircle2,
    Circle,
    Clock,
    ArrowRight,
    ChevronRight,
    ChevronDown,
    FileText,
    RefreshCw,
    History
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Link } from 'react-router-dom';
import { AssessmentStatusBadge } from './StatusBadges';

interface VendorAssessmentHistoryProps {
    assessments: Assessment[];
}

export const VendorAssessmentHistory: React.FC<VendorAssessmentHistoryProps> = ({ assessments }) => {

    const [historyOpen, setHistoryOpen] = useState(false);

    // Helper to calculate progress and stage status
    const getStageStatus = (assessment: Assessment, stage: string) => {
        if (!assessment) return 'future';

        const type = assessment.assessmentType || 'Inherent';
        const current: string = assessment.current_stage || (type === 'Inherent' ? 'Inherent Risk' : 'Vendor Questionnaire');
        const status = assessment.status;

        const INHERENT_STAGES = ['Inherent Risk', 'Complete'];
        const VENDOR_STAGES = ['Vendor Questionnaire', 'Review', 'Pending Approval'];

        const activeStages = type === 'Inherent' ? INHERENT_STAGES : VENDOR_STAGES;
        const stageIndex = activeStages.indexOf(stage);

        let normalizedCurrent: string = current;
        if (current === 'Draft' || current === 'Sent' || current === 'In Progress') normalizedCurrent = activeStages[0];
        if (current === 'Submitted') normalizedCurrent = type === 'Vendor' ? 'Review' : normalizedCurrent;
        if (status === 'Completed') normalizedCurrent = type === 'Inherent' ? 'Complete' : 'Approved';
        if (status === 'Approved' || status === 'Rejected') normalizedCurrent = type === 'Inherent' ? 'Complete' : 'Approved';

        const currentIndex = activeStages.indexOf(normalizedCurrent);

        if (currentIndex === -1) {
            if (status === 'Approved' || status === 'Completed' || status === 'Rejected') return 'completed';
            return 'future';
        }

        if (stageIndex < currentIndex) return 'completed';
        if (stageIndex === currentIndex) return 'current';
        return 'future';
    };

    const getProgress = (assessment: Assessment) => {
        if (!assessment) return 0;

        const type = assessment.assessmentType || 'Inherent';
        const status = assessment.status as string;
        const stage = assessment.current_stage;

        if (['Approved', 'Completed', 'Closed', 'Rejected'].includes(status)) return 100;
        if (status === 'Pending Approval') return 90;
        if (['Under Review', 'Submitted'].includes(status)) return 75;

        if (type === 'Inherent') {
            if (stage === 'Inherent Risk') return 50;
            return 0;
        } else {
            if (stage === 'Vendor Questionnaire') return 30;
            if (stage === 'Review') return 60;
            if (stage === 'Pending Approval') return 85;
            return 10;
        }
    };

    // Sort assessments: newest first
    const sorted = React.useMemo(() =>
        [...assessments].sort((a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ), [assessments]);

    // Split into active (in-progress) and completed (historical)
    const activeStatuses = ['Draft', 'Sent', 'In Progress', 'Under Review', 'Submitted', 'Pending Approval'];
    const activeAssessments = sorted.filter(a => activeStatuses.includes(a.status as string));
    const completedAssessments = sorted.filter(a => !activeStatuses.includes(a.status as string));

    if (sorted.length === 0) {
        return (
            <div className="text-center py-12 border rounded-lg bg-slate-50 border-dashed">
                <FileText className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                <h3 className="text-lg font-medium text-slate-900">No Assessments Yet</h3>
                <p className="text-muted-foreground mb-4">Start an assessment to see history here.</p>
            </div>
        );
    }

    const renderAssessmentCard = (assessment: Assessment, isActive: boolean) => {
        const type = assessment.assessmentType || 'Inherent';
        const isComplete = ['Completed', 'Approved', 'Rejected', 'Closed'].includes(assessment.status as string);
        const isPeriodic = assessment.assessment_type === 'Periodic';
        const stages = type === 'Inherent' ? ['Inherent Risk', 'Complete'] : ['Vendor Questionnaire', 'Review', 'Pending Approval'];

        return (
            <div key={assessment._id} className={cn(
                "border rounded-lg bg-card shadow-sm overflow-hidden",
                isActive && isPeriodic && "ring-2 ring-blue-300 border-blue-200"
            )}>
                {/* Reassessment Banner - big bold for periodic */}
                {isPeriodic && isActive && (
                    <div className="bg-blue-600 text-white px-5 py-3 flex items-center gap-3">
                        <RefreshCw className="h-5 w-5" />
                        <div>
                            <p className="text-lg font-bold tracking-tight">Periodic Reassessment</p>
                            <p className="text-xs text-blue-100">
                                This vendor is undergoing a scheduled reassessment cycle
                            </p>
                        </div>
                        {assessment.assessment_number && (
                            <Badge className="ml-auto bg-white/20 text-white border-white/30 hover:bg-white/30">
                                Cycle #{assessment.assessment_number}
                            </Badge>
                        )}
                    </div>
                )}

                {/* Header */}
                <div className={cn(
                    "p-4 border-b flex flex-col md:flex-row md:items-center justify-between gap-4",
                    isActive ? "bg-white" : "bg-muted/20"
                )}>
                    <div>
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <h3 className={cn(
                                "font-semibold",
                                isActive ? "text-lg" : "text-base"
                            )}>{assessment.name}</h3>
                            <Badge variant="outline" className="text-[10px] h-5 py-0 px-2 bg-slate-100 text-slate-600 border-slate-200">
                                {type}
                            </Badge>
                            {isPeriodic && !isActive && (
                                <Badge variant="outline" className="text-[10px] h-5 py-0 px-2 bg-blue-50 text-blue-600 border-blue-200">
                                    <RefreshCw className="h-2.5 w-2.5 mr-1" />
                                    Periodic
                                </Badge>
                            )}
                            <AssessmentStatusBadge status={assessment.status} />
                        </div>
                        <p className="text-sm text-muted-foreground">
                            Created {new Date(assessment.createdAt).toLocaleDateString()} •
                            Stage: {assessment.current_stage || (type === 'Inherent' ? 'Inherent Risk' : 'Vendor Questionnaire')}
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="text-sm font-medium text-muted-foreground">
                            {getProgress(assessment)}% Complete
                        </span>
                        <Button asChild size="sm" variant={isComplete ? "outline" : "default"}>
                            <Link to={`/assessments/${assessment._id}`}>
                                {isComplete ? 'View Details' : 'Continue'}
                                <ChevronRight className="ml-1 h-4 w-4" />
                            </Link>
                        </Button>
                    </div>
                </div>

                {/* Flow Visualization */}
                <div className={cn(
                    "p-6",
                    isActive ? "bg-white dark:bg-slate-900/50" : "bg-slate-50/50 dark:bg-slate-900/30"
                )}>
                    <div className="flex flex-wrap items-center gap-2 md:gap-4 text-sm mb-4">
                        {stages.map((stage, index, arr) => {
                            const status = getStageStatus(assessment, stage);
                            const isLast = index === arr.length - 1;
                            const displayLabel = stage === 'Vendor Questionnaire' ? 'Vendor Q' : stage;

                            return (
                                <React.Fragment key={stage}>
                                    <div className={cn(
                                        "flex items-center gap-1.5 px-3 py-1 rounded-full border",
                                        status === 'completed' ? "bg-green-50 text-green-700 border-green-200" :
                                            status === 'current' ? "bg-blue-50 text-blue-700 border-blue-200" :
                                                "bg-slate-50 text-slate-400 border-slate-200"
                                    )}>
                                        {status === 'completed' ? <CheckCircle2 className="h-3.5 w-3.5" /> :
                                            status === 'current' ? <Clock className="h-3.5 w-3.5" /> :
                                                <Circle className="h-3.5 w-3.5" />}
                                        <span className="font-medium whitespace-nowrap">{displayLabel}</span>
                                    </div>
                                    {!isLast && <ArrowRight className="h-4 w-4 text-slate-300 hidden sm:block" />}
                                </React.Fragment>
                            );
                        })}
                    </div>

                    {/* Metrics Summary */}
                    {(isComplete || assessment.status === 'Under Review' || assessment.status === 'Pending Approval') && (
                        <div className="mt-4 pt-4 border-t flex flex-wrap gap-8">
                            {assessment.riskLevel && (
                                <div>
                                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">Risk Level</span>
                                    <Badge variant="outline" className={cn(
                                        "font-semibold",
                                        assessment.riskLevel === 'Critical' ? "bg-red-50 text-red-700 border-red-200" :
                                            assessment.riskLevel === 'High' ? "bg-orange-50 text-orange-700 border-orange-200" :
                                                assessment.riskLevel === 'Medium' ? "bg-amber-50 text-amber-700 border-amber-200" :
                                                    "bg-green-50 text-green-700 border-green-200"
                                    )}>
                                        {assessment.riskLevel}
                                    </Badge>
                                </div>
                            )}
                            {assessment.approval_decision && (
                                <div>
                                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">Decision</span>
                                    <Badge variant="outline" className={cn(
                                        "font-semibold",
                                        assessment.approval_decision === 'Approved' ? "bg-green-100 text-green-800 border-green-200" :
                                            assessment.approval_decision === 'Rejected' ? "bg-red-100 text-red-800 border-red-200" :
                                                "bg-orange-100 text-orange-800 border-orange-200"
                                    )}>
                                        {assessment.approval_decision}
                                    </Badge>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-6">
            {/* Active / Current Assessments */}
            {activeAssessments.length > 0 && (
                <div className="space-y-4">
                    <div className="flex items-center gap-2 px-1">
                        <Clock className="h-4 w-4 text-blue-600" />
                        <h3 className="text-sm font-semibold text-slate-900">Active Assessments</h3>
                        <Badge variant="secondary" className="text-xs bg-blue-100 text-blue-700">
                            {activeAssessments.length}
                        </Badge>
                    </div>
                    {activeAssessments.map(a => renderAssessmentCard(a, true))}
                </div>
            )}

            {/* Completed / Historical Assessments - Collapsible */}
            {completedAssessments.length > 0 && (
                <div>
                    <button
                        onClick={() => setHistoryOpen(!historyOpen)}
                        className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 border rounded-lg hover:bg-slate-100 transition-colors group"
                    >
                        <div className="flex items-center gap-2">
                            <History className="h-4 w-4 text-slate-500" />
                            <h3 className="text-sm font-semibold text-slate-700">Assessment History</h3>
                            <Badge variant="secondary" className="text-xs bg-slate-200 text-slate-600">
                                {completedAssessments.length} completed
                            </Badge>
                        </div>
                        <ChevronDown className={cn(
                            "h-4 w-4 text-slate-400 transition-transform duration-200",
                            historyOpen && "rotate-180"
                        )} />
                    </button>

                    {historyOpen && (
                        <div className="mt-3 space-y-3 animate-in fade-in slide-in-from-top-2">
                            {completedAssessments.map(a => renderAssessmentCard(a, false))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
