import React from 'react';
import { Assessment } from '../types';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import {
    CheckCircle2,
    Circle,
    Clock,
    ArrowRight,
    ChevronRight,
    FileText
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Link } from 'react-router-dom';
import { AssessmentStatusBadge } from './StatusBadges';

interface VendorAssessmentHistoryProps {
    assessments: Assessment[];
}

export const VendorAssessmentHistory: React.FC<VendorAssessmentHistoryProps> = ({ assessments }) => {

    // Helper to calculate progress and stage status
    const getStageStatus = (assessment: Assessment, stage: string) => {
        if (!assessment) return 'future';

        const type = assessment.assessmentType || 'Inherent';
        const current: string = assessment.current_stage || (type === 'Inherent' ? 'Inherent Risk' : 'Vendor Questionnaire');
        const status = assessment.status;

        // Stage definitions for display logic
        const INHERENT_STAGES = ['Inherent Risk', 'Complete'];
        const VENDOR_STAGES = ['Vendor Questionnaire', 'Review', 'Pending Approval'];

        const activeStages = type === 'Inherent' ? INHERENT_STAGES : VENDOR_STAGES;
        const stageIndex = activeStages.indexOf(stage);

        // Normalize current stage for comparison
        let normalizedCurrent: string = current;
        if (current === 'Draft' || current === 'Sent' || current === 'In Progress') normalizedCurrent = activeStages[0];
        if (current === 'Submitted') normalizedCurrent = type === 'Vendor' ? 'Review' : normalizedCurrent;
        if (status === 'Completed') normalizedCurrent = type === 'Inherent' ? 'Complete' : 'Approved';
        if (status === 'Approved' || status === 'Rejected') normalizedCurrent = type === 'Inherent' ? 'Complete' : 'Approved';

        const currentIndex = activeStages.indexOf(normalizedCurrent);

        if (currentIndex === -1) {
            // Check terminal states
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

    // Group assessments by year
    const yearGroups = React.useMemo(() => {
        const sorted = [...assessments].sort((a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        const groups: Record<string, Assessment[]> = {};
        for (const a of sorted) {
            const year = a.createdAt ? new Date(a.createdAt).getFullYear().toString() : 'Unknown';
            if (!groups[year]) groups[year] = [];
            groups[year].push(a);
        }
        return groups;
    }, [assessments]);

    // Flat list for empty check
    const groupedAssessments = Object.values(yearGroups).flat();

    if (groupedAssessments.length === 0) {
        return (
            <div className="text-center py-12 border rounded-lg bg-slate-50 border-dashed">
                <FileText className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                <h3 className="text-lg font-medium text-slate-900">No Assessments Yet</h3>
                <p className="text-muted-foreground mb-4">Start an assessment to see history here.</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {Object.entries(yearGroups).map(([year, yearAssessments]) => {
                const oldest = yearAssessments[yearAssessments.length - 1];
                const newest = yearAssessments[0];
                const startDate = oldest?.createdAt ? new Date(oldest.createdAt).toLocaleDateString() : '';
                const endDate = newest?.completedDate
                    ? new Date(newest.completedDate).toLocaleDateString()
                    : newest?.createdAt ? new Date(newest.createdAt).toLocaleDateString() : '';
                return (
                    <div key={year}>
                        <div className="flex items-center gap-2 mb-3 px-1">
                            <Badge variant="outline" className="bg-slate-100 text-slate-700 border-slate-200 text-xs font-semibold">
                                {year}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                                {startDate} — {endDate}
                            </span>
                            <span className="text-xs text-muted-foreground">
                                ({yearAssessments.length} assessment{yearAssessments.length !== 1 ? 's' : ''})
                            </span>
                        </div>
                        <div className="space-y-4">
            {yearAssessments.map((assessment) => {
                const type = assessment.assessmentType || 'Inherent';
                const isComplete = ['Completed', 'Approved', 'Rejected', 'Closed'].includes(assessment.status as string);

                // Stages to display
                const stages = type === 'Inherent' ? ['Inherent Risk', 'Complete'] : ['Vendor Questionnaire', 'Review', 'Pending Approval'];

                return (
                    <div key={assessment._id} className="border rounded-lg bg-card shadow-sm overflow-hidden">
                        {/* Header */}
                        <div className="p-4 border-b bg-muted/20 flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <h3 className="font-semibold text-lg">{assessment.name}</h3>
                                    <Badge variant="outline" className="text-[10px] h-5 py-0 px-2 bg-slate-100 text-slate-600 border-slate-200">
                                        {type}
                                    </Badge>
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
                        <div className="p-6 bg-white dark:bg-slate-900/50">
                            <div className="flex flex-wrap items-center gap-2 md:gap-4 text-sm mb-4">
                                {stages.map((stage, index, arr) => {
                                    const status = getStageStatus(assessment, stage);
                                    const isLast = index === arr.length - 1;

                                    // Display labels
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
            })}
                        </div>
                    </div>
                );
            })}
        </div>
    );
};
