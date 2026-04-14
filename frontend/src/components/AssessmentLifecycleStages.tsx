import React, { useState } from 'react';
import { cn } from '../lib/utils';
import { Link } from 'react-router-dom';
import {
    CheckCircle2,
    Circle,
    Clock,
    Shield,
    RotateCcw,
    ShieldCheck,
    AlertCircle,
    Save
} from 'lucide-react';
import { Assessment, Risk, Questionnaire } from '../types';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './ui/accordion';
import { QuestionnaireForm } from './QuestionnaireForm';

interface AssessmentLifecycleStagesProps {
    assessment: Assessment;
    risks: Risk[];
    onAction: (action: string, payload?: any) => void;
    // Form Props
    questionnaire: Questionnaire | null;
    inherentQuestionnaire?: Questionnaire | null;
    vendorQuestionnaire?: Questionnaire | null;
    answers: Record<string, any>;
    handleAnswerChange: (questionId: string, value: any) => void;
    isEditable: boolean;
    saving: boolean;
    setSaving: (saving: boolean) => void;
    vendorComments: Record<string, string>;
    setVendorComments: (comments: Record<string, string>) => void;
    responseFlags: Record<string, any>;
    setResponseFlags: (flags: Record<string, any>) => void;
    responseComments: Record<string, string>;
    setResponseComments: (comments: Record<string, string>) => void;
    isAssessorReview?: boolean;
    isAdminReview?: boolean;
    isCompleted?: boolean;
    messageSummaries: Record<string, { count: number }>;
    setActiveThread: (thread: { questionId: string; questionText: string } | null) => void;
    hasRole: (role: string) => boolean;
    existingFindingRisks?: Record<string, any>;
    llmSuggestions?: Record<string, any>;
    onAcceptSuggestion?: (questionId: string) => void;
    onDismissSuggestion?: (questionId: string, reason: string) => void;
}

export const AssessmentLifecycleStages: React.FC<AssessmentLifecycleStagesProps> = ({
    assessment,
    risks,
    onAction,
    questionnaire,
    inherentQuestionnaire,
    vendorQuestionnaire,
    answers,
    handleAnswerChange,
    isEditable,
    saving,
    setSaving,
    vendorComments,
    setVendorComments,
    responseFlags,
    setResponseFlags,
    responseComments,
    setResponseComments,
    isAssessorReview,
    isAdminReview,
    isCompleted,
    messageSummaries,
    setActiveThread,
    hasRole,
    existingFindingRisks = {},
    llmSuggestions = {},
    onAcceptSuggestion,
    onDismissSuggestion
}) => {
    // Determine the "Current" stage to auto-expand
    const getInitialExpandedStage = () => {
        if (!assessment) return 'Inherent Risk';
        return assessment.current_stage || 'Inherent Risk';
    };

    const assessmentType = assessment.assessmentType || 'Inherent';

    // Define stages based on assessment type
    const INHERENT_STAGES = ['Inherent Risk', 'Complete'];
    const VENDOR_STAGES = ['Vendor Questionnaire', 'Review', 'Pending Approval', 'Approved'];

    const activeStages = assessmentType === 'Inherent' ? INHERENT_STAGES : VENDOR_STAGES;

    // Smart stage derivation: use current_stage, but override with status if status is more advanced
    // This handles cases where backend didn't update current_stage (legacy assessments)
    const deriveCurrentStage = () => {
        const rawStage = assessment.current_stage || activeStages[0];
        const status = assessment.status;

        // If status indicates completion but current_stage is stale, derive from status
        if (['Approved', 'Completed'].includes(status)) return assessmentType === 'Inherent' ? 'Complete' : 'Approved';
        if (status === 'Rejected') return assessmentType === 'Vendor' ? 'Approved' : activeStages[activeStages.length - 1];
        if (status === 'Pending Approval' && rawStage !== 'Pending Approval') return 'Pending Approval';
        if (['Submitted', 'Under Review'].includes(status) && rawStage === 'Vendor Questionnaire') return 'Review';

        return rawStage;
    };
    const currentStage = deriveCurrentStage();

    // --- STAGE STATUS ICON HELPER ---
    const StageStatusIcon = ({ status }: { status: 'Completed' | 'In Progress' | 'Not Started' }) => {
        if (status === 'Completed') return <CheckCircle2 className="h-5 w-5 text-green-500" />;
        if (status === 'In Progress') return <Clock className="h-5 w-5 text-blue-500" />;
        return <Circle className="h-5 w-5 text-slate-300" />;
    };

    // Helper to determine step status
    const getStepStatus = (current: string, step: string) => {
        const stages = activeStages;
        let normalizedCurrent = current;

        // Map legacy/alt statuses to our stage list
        if (current === 'Draft') normalizedCurrent = stages[0];
        else if (current === 'Sent' || current === 'In Progress') normalizedCurrent = stages[0];
        else if (current === 'Submitted') normalizedCurrent = assessmentType === 'Vendor' ? 'Review' : normalizedCurrent;
        else if (current === 'Completed') normalizedCurrent = assessmentType === 'Inherent' ? 'Complete' : 'Approved';

        const currentIndex = stages.indexOf(normalizedCurrent);
        const stepIndex = stages.indexOf(step);

        if (currentIndex === -1) return 'pending';
        if (stepIndex < currentIndex) return 'completed';
        if (stepIndex === currentIndex) return 'active';
        return 'pending';
    };

    // Approval Handler
    const handleApproval = (decision: 'Approved' | 'Rejected') => {
        onAction('submit_approval', { decision });
    };

    return (
        <div className="space-y-6">
            {/* Unified Progress Stepper */}
            <div className="bg-white p-6 rounded-lg border shadow-sm mb-6 overflow-hidden">
                <div className="relative flex justify-between px-4">
                    {/* Progress Bar Background */}
                    <div className="absolute top-1/2 left-0 w-full h-1 bg-gray-200 -z-10 -translate-y-1/2 rounded-full" />

            {/* Active Progress Bar */}
                    {(() => {
                        // Normalize currentStage to match our stage array, same logic as getStepStatus
                        let normalizedStage = currentStage;
                        if (currentStage === 'Draft' || currentStage === 'Sent' || currentStage === 'In Progress') {
                            normalizedStage = activeStages[0];
                        } else if (currentStage === 'Submitted' || currentStage === 'Under Review') {
                            normalizedStage = assessmentType === 'Vendor' ? 'Review' : activeStages[0];
                        } else if (currentStage === 'Completed' || currentStage === 'Approved') {
                            normalizedStage = assessmentType === 'Inherent' ? 'Complete' : 'Approved';
                        } else if (currentStage === 'Rejected') {
                            normalizedStage = assessmentType === 'Vendor' ? 'Pending Approval' : activeStages[activeStages.length - 1];
                        }
                        const stageIndex = Math.max(0, activeStages.indexOf(normalizedStage));
                        const progressWidth = (stageIndex / (activeStages.length - 1)) * 100;
                        return (
                            <div
                                className="absolute top-1/2 left-0 h-1 bg-blue-600 -z-10 -translate-y-1/2 rounded-full transition-all duration-500"
                                style={{ width: `${progressWidth}%` }}
                            />
                        );
                    })()}

                    {activeStages.map((stage) => {
                        const status = getStepStatus(currentStage, stage);
                        const isActive = status === 'active';
                        const isCompleted = status === 'completed';

                        return (
                            <div key={stage} className="flex flex-col items-center gap-2 bg-white px-3 relative">
                                <div className={cn(
                                    "w-8 h-8 rounded-full flex items-center justify-center border-2 transition-colors z-10",
                                    isActive ? "border-blue-600 bg-blue-50 text-blue-600 shadow-sm" :
                                        isCompleted ? "border-green-500 bg-green-500 text-white" :
                                            "border-gray-300 bg-white text-gray-400"
                                )}>
                                    {isCompleted ? <CheckCircle2 className="w-5 h-5" /> :
                                        isActive ? <div className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse" /> :
                                            <Circle className="w-5 h-5" />}
                                </div>
                                <span className={cn(
                                    "text-[10px] md:text-xs font-semibold whitespace-nowrap transition-colors",
                                    isActive ? "text-blue-700" :
                                        isCompleted ? "text-green-700" :
                                            "text-gray-500"
                                )}>
                                    {stage}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>

            <Accordion type="single" collapsible className="w-full space-y-4" defaultValue={getInitialExpandedStage()}>
                {/* Stage: Inherent Risk (Only for Inherent type) */}
                {assessmentType === 'Inherent' && (
                    <AccordionItem value="Inherent Risk" className="border rounded-lg bg-white shadow-sm px-4">
                        <AccordionTrigger className="hover:no-underline py-4">
                            <div className="flex items-center gap-4 w-full">
                                <StageStatusIcon status={getStepStatus(currentStage, "Inherent Risk") === 'completed' ? "Completed" : getStepStatus(currentStage, "Inherent Risk") === 'active' ? "In Progress" : "Not Started"} />
                                <div className="text-left">
                                    <h3 className="font-semibold text-slate-900">Inherent Risk Assessment</h3>
                                    <p className="text-sm text-slate-500">Initial risk profiling</p>
                                </div>
                                <div className="ml-auto mr-4">
                                    {assessment.status === 'Completed' && <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Completed</Badge>}
                                </div>
                            </div>
                        </AccordionTrigger>
                        <AccordionContent className="pt-2 pb-6">
                            <div className="pl-0 md:pl-4">
                                <QuestionnaireForm
                                    questionnaire={questionnaire}
                                    answers={answers}
                                    handleAnswerChange={handleAnswerChange}
                                    isEditable={isEditable && assessment.status !== 'Completed'}
                                    saving={saving}
                                    setSaving={setSaving}
                                    vendorComments={vendorComments}
                                    setVendorComments={setVendorComments}
                                    responseFlags={responseFlags}
                                    setResponseFlags={setResponseFlags}
                                    responseComments={responseComments}
                                    setResponseComments={setResponseComments}
                                    isAssessorReview={isAssessorReview}
                                    isAdminReview={isAdminReview}
                                    isCompleted={isCompleted}
                                    messageSummaries={messageSummaries}
                                    setActiveThread={setActiveThread}
                                    hasRole={hasRole}
                                    existingFindingRisks={existingFindingRisks}
                                    llmSuggestions={llmSuggestions}
                                    onAcceptSuggestion={onAcceptSuggestion}
                                    onDismissSuggestion={onDismissSuggestion}
                                />

                                {isEditable && assessment.status !== 'Completed' && (
                                    <div className="mt-6 flex justify-end gap-3 border-t pt-4">
                                        <Button onClick={() => onAction('complete_inherent', { tier: 'Medium', justification: 'Completed Inherent Risk' })}>
                                            Complete & Trigger Vendor Assessments
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </AccordionContent>
                    </AccordionItem>
                )}

                {/* Stage: Vendor Questionnaire (Only for Vendor type) */}
                {assessmentType === 'Vendor' && (
                    <AccordionItem value="Vendor Questionnaire" className="border rounded-lg bg-white shadow-sm px-4">
                        <AccordionTrigger className="hover:no-underline py-4">
                            <div className="flex items-center gap-4 w-full">
                                <StageStatusIcon status={getStepStatus(currentStage, "Vendor Questionnaire") === 'completed' ? "Completed" : getStepStatus(currentStage, "Vendor Questionnaire") === 'active' ? "In Progress" : "Not Started"} />
                                <div className="text-left">
                                    <h3 className="font-semibold text-slate-900">{questionnaire?.title || 'Vendor Questionnaire'}</h3>
                                    <p className="text-sm text-slate-500">Vendor responses and evidence</p>
                                </div>
                                <div className="ml-auto mr-4">
                                    <Badge variant={assessment.status === 'Submitted' ? 'default' : 'secondary'}>
                                        {assessment.status}
                                    </Badge>
                                </div>
                            </div>
                        </AccordionTrigger>
                        <AccordionContent className="pt-2 pb-6">
                            <div className="pl-0 md:pl-4">
                                {hasRole('Vendor') ? (
                                    <QuestionnaireForm
                                        questionnaire={questionnaire}
                                        answers={answers}
                                        handleAnswerChange={handleAnswerChange}
                                        isEditable={isEditable}
                                        saving={saving}
                                        setSaving={setSaving}
                                        vendorComments={vendorComments}
                                        setVendorComments={setVendorComments}
                                        responseFlags={responseFlags}
                                        setResponseFlags={setResponseFlags}
                                        responseComments={responseComments}
                                        setResponseComments={setResponseComments}
                                        isAssessorReview={isAssessorReview}
                                        isAdminReview={isAdminReview}
                                        isCompleted={isCompleted}
                                        messageSummaries={messageSummaries}
                                        setActiveThread={setActiveThread}
                                        hasRole={hasRole}
                                        existingFindingRisks={existingFindingRisks}
                                    />
                                ) : (
                                    <div>
                                        {/* Show appropriate context banner */}
                                        {['Submitted', 'Under Review'].includes(assessment.status) ? (
                                            <div className="flex items-center gap-3 mb-4 p-3 bg-purple-50 rounded-lg border border-purple-200">
                                                <Shield className="h-5 w-5 text-purple-500" />
                                                <div>
                                                    <p className="text-sm font-medium text-purple-800">Review Mode</p>
                                                    <p className="text-xs text-purple-600">You can flag responses and add review comments below each question.</p>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-3 mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
                                                <Clock className="h-5 w-5 text-blue-500" />
                                                <div>
                                                    <p className="text-sm font-medium text-blue-800">Awaiting Vendor Response</p>
                                                    <p className="text-xs text-blue-600">You are viewing vendor progress in read-only mode.</p>
                                                </div>
                                            </div>
                                        )}
                                        <QuestionnaireForm
                                            questionnaire={questionnaire}
                                            answers={answers}
                                            handleAnswerChange={handleAnswerChange}
                                            isEditable={false}
                                            saving={saving}
                                            setSaving={setSaving}
                                            vendorComments={vendorComments}
                                            setVendorComments={setVendorComments}
                                            responseFlags={responseFlags}
                                            setResponseFlags={setResponseFlags}
                                            responseComments={responseComments}
                                            setResponseComments={setResponseComments}
                                            isAssessorReview={isAssessorReview}
                                            isAdminReview={isAdminReview}
                                            isCompleted={isCompleted}
                                            messageSummaries={messageSummaries}
                                            setActiveThread={setActiveThread}
                                            hasRole={hasRole}
                                            existingFindingRisks={existingFindingRisks}
                                            llmSuggestions={llmSuggestions}
                                            onAcceptSuggestion={onAcceptSuggestion}
                                            onDismissSuggestion={onDismissSuggestion}
                                        />

                                        {isAssessorReview && (
                                            <div className="mt-8 pt-6 border-t flex justify-end gap-3">
                                                <Button 
                                                    variant="outline"
                                                    size="lg" 
                                                    onClick={() => onAction('save_review_draft')} 
                                                    className="border-primary text-primary hover:bg-primary/5 shadow-sm font-semibold"
                                                >
                                                    <Save className="mr-2 h-4 w-4" />
                                                    Save Progress
                                                </Button>
                                                <Button 
                                                    size="lg" 
                                                    onClick={() => onAction('open_rating_modal')} 
                                                    className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-md font-semibold"
                                                >
                                                    <CheckCircle2 className="mr-2 h-4 w-4" />
                                                    Submit Rating
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </AccordionContent>
                    </AccordionItem>
                )}

                {/* Shared Stage: Review (Only for Vendor type) */}
                {assessmentType === 'Vendor' && (
                    <AccordionItem value="Review" className="border rounded-lg bg-white shadow-sm px-4">
                        <AccordionTrigger className="hover:no-underline py-4">
                            <div className="flex items-center gap-4 w-full">
                                <StageStatusIcon status={getStepStatus(currentStage, "Review") === 'completed' ? "Completed" : getStepStatus(currentStage, "Review") === 'active' ? "In Progress" : "Not Started"} />
                                <div className="text-left">
                                    <h3 className="font-semibold text-slate-900">Review & Findings</h3>
                                    <p className="text-sm text-slate-500">Validation and risk identification</p>
                                </div>
                            </div>
                        </AccordionTrigger>
                        <AccordionContent className="pt-2 pb-6">
                            <div className="pl-11 pr-4">
                                <div className="flex items-center justify-between bg-slate-50 p-4 rounded-lg border mb-4">
                                    <div className="flex items-center gap-3">
                                        <ShieldCheck className="h-5 w-5 text-orange-500" />
                                        <div>
                                            <p className="font-semibold text-slate-800">
                                                {(() => {
                                                    const flaggedCount = Object.values(responseFlags).filter(f => f).length;
                                                    return (risks.length + flaggedCount);
                                                })()} Findings Identified
                                            </p>
                                            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                                                {['Critical', 'High', 'Medium', 'Low'].map(level => {
                                                    const count = 
                                                        risks.filter(r => r.riskLevel === level).length + 
                                                        Object.values(responseFlags).filter(f => f === level).length;
                                                    
                                                    if (count === 0) return null;
                                                    
                                                    return (
                                                        <div key={level} className="flex items-center gap-1.5 min-w-max">
                                                            <div className={cn(
                                                                "h-1.5 w-1.5 rounded-full",
                                                                level === 'Critical' ? "bg-red-500" :
                                                                level === 'High' ? "bg-orange-500" :
                                                                level === 'Medium' ? "bg-yellow-500" : "bg-green-500"
                                                            )} />
                                                            <span className="text-[11px] font-medium text-slate-500">
                                                                {level}: <span className="text-slate-900">{count}</span>
                                                            </span>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                    <Button variant="outline" size="sm" onClick={() => onAction('view_risks')}>Manage Findings</Button>
                                </div>
                            </div>
                        </AccordionContent>
                    </AccordionItem>
                )}

                {/* Shared Stage: Approval (Only for Vendor type) */}
                {assessmentType === 'Vendor' && (
                    <AccordionItem value="Pending Approval" className="border rounded-lg bg-white shadow-sm px-4">
                        <AccordionTrigger className="hover:no-underline py-4">
                            <div className="flex items-center gap-4 w-full">
                                <StageStatusIcon status={getStepStatus(currentStage, "Pending Approval") === 'completed' ? "Completed" : getStepStatus(currentStage, "Pending Approval") === 'active' ? "In Progress" : "Not Started"} />
                                <div className="text-left">
                                    <h3 className="font-semibold text-slate-900">Final Approval</h3>
                                    <p className="text-sm text-slate-500">Executive sign-off</p>
                                </div>
                            </div>
                        </AccordionTrigger>
                        <AccordionContent className="pt-2 pb-6">
                            <div className="pl-11 pr-4 space-y-4">
                                <div className="bg-slate-50 p-4 rounded-lg border">
                                    <p className="text-sm font-medium mb-1">Decision Status</p>
                                    <p className="text-xs text-muted-foreground">{assessment.approval_decision || 'Awaiting executive approval'}</p>
                                </div>
                                {isAdminReview && (
                                    <div className="flex gap-2 justify-end">
                                        <Button 
                                            onClick={() => onAction('open_approval_modal')} 
                                            className="bg-primary hover:bg-primary/90"
                                        >
                                            <Shield className="mr-2 h-4 w-4" /> Review & Approve
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </AccordionContent>
                    </AccordionItem>
                )}

                {/* Final Stage: Complete (Only for Inherent) */}
                {assessmentType === 'Inherent' && (
                    <AccordionItem value="Complete" className="border rounded-lg bg-white shadow-sm px-4">
                        <AccordionTrigger className="hover:no-underline py-4">
                            <div className="flex items-center gap-4 w-full">
                                <StageStatusIcon status={assessment.status === 'Completed' ? "Completed" : "Not Started"} />
                                <div className="text-left">
                                    <h3 className="font-semibold text-slate-900">Phase Complete</h3>
                                    <p className="text-sm text-slate-500">Inherent risk profile finalized</p>
                                </div>
                            </div>
                        </AccordionTrigger>
                        <AccordionContent className="pt-2 pb-6">
                            <div className="pl-11 pr-4">
                                <div className="bg-green-50 p-4 rounded-lg border border-green-100 flex items-center gap-3">
                                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                                    <p className="text-sm text-green-800 font-medium">Inherent Risk phase is complete. Check the Vendor History for triggered assessments.</p>
                                </div>
                            </div>
                        </AccordionContent>
                    </AccordionItem>
                )}
            </Accordion>
        </div>
    );
};

