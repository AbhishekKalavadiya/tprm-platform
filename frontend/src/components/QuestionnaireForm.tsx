import React from 'react';
import { cn } from '../lib/utils';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Checkbox } from './ui/checkbox';
import { Label } from './ui/label';
import { Card, CardContent } from './ui/card';
import { MessageCircle, File as FileIcon, X, AlertCircle, Save, ShieldAlert } from 'lucide-react';
import { SuggestionChip } from './llm-validation/SuggestionChip';
import { Link } from 'react-router-dom';
import { Questionnaire } from '../types';
import api from '../services/api';
import { useToast } from '../context/ToastContext';

export interface ExistingFindingRisk {
    _id: string;
    riskId: string;
    title: string;
    riskLevel: string;
    currentStatus: string;
}

interface QuestionnaireFormProps {
    questionnaire: Questionnaire | null;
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
    /**
     * Map of questionId → existing open Risk for this vendor. When set, the
     * severity buttons for that question are locked and a link to the
     * existing risk is shown instead, so assessors cannot raise the same
     * finding twice during a reassessment.
     */
    existingFindingRisks?: Record<string, ExistingFindingRisk>;
    llmSuggestions?: Record<string, any>;
    onAcceptSuggestion?: (questionId: string) => void;
    onDismissSuggestion?: (questionId: string, reason: string) => void;
}

export const QuestionnaireForm: React.FC<QuestionnaireFormProps> = ({
    questionnaire,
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
    const { showToast } = useToast();

    if (!questionnaire) return <div>Loading questionnaire...</div>;

    return (
        <Card className="border-0 shadow-none bg-transparent">
            <CardContent className="p-0">
                {/* Question Header Row */}
                <div className="hidden md:flex items-center px-4 py-2 border-b bg-muted/40 text-xs font-semibold text-muted-foreground">
                    <div className="flex-1">Question</div>
                    <div className="w-[45%] pl-4">Response</div>
                </div>

                <div className="border rounded-md bg-white divide-y">
                    {questionnaire.questions.map((q, index) => {
                        // Logic Check
                        let isVisible = true;
                        if (q.conditionalLogic && q.conditionalLogic.triggerQuestionId && q.conditionalLogic.triggerQuestionId !== 'always_show_sentinel') {
                            const { triggerQuestionId, triggerOperator, triggerValue } = q.conditionalLogic;
                            const parentAnswer = answers[triggerQuestionId];

                            if (parentAnswer === undefined || parentAnswer === null || parentAnswer === '') {
                                isVisible = false;
                            } else {
                                const trigStr = (triggerValue || '').toString().toLowerCase();
                                if (Array.isArray(parentAnswer)) {
                                    const answerLower = parentAnswer.map((a: string) => a.toLowerCase());
                                    if (triggerOperator === 'equals' || triggerOperator === 'contains') isVisible = answerLower.includes(trigStr);
                                    else if (triggerOperator === 'not_equals') isVisible = !answerLower.includes(trigStr);
                                } else {
                                    const ansStr = parentAnswer.toString().toLowerCase();
                                    if (triggerOperator === 'equals') isVisible = ansStr === trigStr;
                                    else if (triggerOperator === 'not_equals') isVisible = ansStr !== trigStr;
                                    else if (triggerOperator === 'contains') isVisible = ansStr.includes(trigStr);
                                }
                            }
                        }

                        if (!isVisible) return null;

                        return (
                            <div key={q.questionId} className={cn(
                                "group flex flex-col md:flex-row gap-4 p-4 hover:bg-slate-50 transition-colors",
                                index % 2 === 1 ? "bg-slate-50/50" : ""
                            )}>
                                {/* Left Column: Question Text */}
                                <div className="flex-1 space-y-1.5 md:pr-6">
                                    <div className="flex items-start gap-2">
                                        <span className="text-xs font-mono text-muted-foreground mt-0.5 min-w-[1.5rem]">{index + 1}.</span>
                                        <div className="space-y-1">
                                            <p className="text-sm font-medium leading-relaxed text-foreground">
                                                {q.text}
                                                {q.isRequired && <span className="text-destructive ml-0.5" title="Required">*</span>}
                                            </p>
                                            {q.helpText && <p className="text-xs text-muted-foreground">{q.helpText}</p>}
                                            <div className="flex items-center gap-2 mt-1">
                                                {(q.weight || 0) > 1 && (
                                                    <Badge variant="secondary" className="text-[10px] h-4 px-1.5 font-normal text-muted-foreground bg-muted border-0">
                                                        Weight: {q.weight}
                                                    </Badge>
                                                )}
                                                {/* Messaging Button */}
                                                {!hasRole('Business Owner') && (
                                                    <Button
                                                        variant="ghost" size="sm" className="h-5 w-5 p-0 text-muted-foreground hover:text-primary transition-colors"
                                                        onClick={() => setActiveThread({ questionId: q.questionId, questionText: q.text })}
                                                        title="Discuss this question"
                                                    >
                                                        <MessageCircle className="h-3.5 w-3.5" />
                                                        {messageSummaries[q.questionId]?.count > 0 && <span className="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-red-500" />}
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Right Column: Inputs */}
                                <div className="w-full md:w-[45%] flex flex-col gap-3 md:pl-4 md:border-l border-slate-100">
                                    {/* Read Only View */}
                                    {!isEditable && answers[q.questionId] && (
                                        <div className="text-sm border-l-2 border-primary/20 pl-3 py-1 bg-muted/30">
                                            {typeof answers[q.questionId] === 'object' ? 'File Uploaded' : answers[q.questionId]}
                                        </div>
                                    )}

                                    {/* Input Controls */}
                                    <div className="w-full">
                                        {(q.type === 'Yes/No' || q.type === 'Yes/No/NA') && (
                                            <div className="flex bg-muted/50 p-1 rounded-md w-fit">
                                                <button
                                                    onClick={() => isEditable && handleAnswerChange(q.questionId, 'Yes')}
                                                    disabled={!isEditable}
                                                    className={cn(
                                                        "px-4 py-1.5 rounded text-xs font-medium transition-all w-20",
                                                        answers[q.questionId] === 'Yes'
                                                            ? "bg-white shadow text-primary font-semibold"
                                                            : "text-muted-foreground hover:bg-white/50"
                                                    )}
                                                >
                                                    Yes
                                                </button>
                                                <button
                                                    onClick={() => isEditable && handleAnswerChange(q.questionId, 'No')}
                                                    disabled={!isEditable}
                                                    className={cn(
                                                        "px-4 py-1.5 rounded text-xs font-medium transition-all w-20",
                                                        answers[q.questionId] === 'No'
                                                            ? "bg-white shadow text-destructive/80 font-semibold"
                                                            : "text-muted-foreground hover:bg-white/50"
                                                    )}
                                                >
                                                    No
                                                </button>
                                                {q.type === 'Yes/No/NA' && (
                                                    <button
                                                        onClick={() => isEditable && handleAnswerChange(q.questionId, 'N/A')}
                                                        disabled={!isEditable}
                                                        className={cn(
                                                            "px-4 py-1.5 rounded text-xs font-medium transition-all w-20",
                                                            answers[q.questionId] === 'N/A' || answers[q.questionId] === 'NA'
                                                                ? "bg-white shadow text-slate-800 font-semibold"
                                                                : "text-muted-foreground hover:bg-white/50"
                                                        )}
                                                    >
                                                        N/A
                                                    </button>
                                                )}
                                            </div>
                                        )}

                                        {(q.type === 'Single-Select' || q.type === 'Multiple-Select') && (
                                            <Select
                                                value={answers[q.questionId] || ''}
                                                onValueChange={(val: string) => handleAnswerChange(q.questionId, val)}
                                                disabled={!isEditable}
                                            >
                                                <SelectTrigger className="w-full h-9 text-sm">
                                                    <SelectValue placeholder="Select an option..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {q.options?.map(opt => (
                                                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        )}

                                        {q.type === 'Free Text' && (
                                            <Textarea
                                                rows={2}
                                                value={answers[q.questionId] || ''}
                                                onChange={(e) => handleAnswerChange(q.questionId, e.target.value)}
                                                disabled={!isEditable}
                                                className="w-full text-sm min-h-[60px]"
                                                placeholder="Enter your response..."
                                            />
                                        )}

                                        {(q.type === 'Numeric' || q.type === 'Date') && (
                                            <Input
                                                type={q.type === 'Numeric' ? 'number' : 'date'}
                                                value={answers[q.questionId] || ''}
                                                onChange={(e) => handleAnswerChange(q.questionId, e.target.value)}
                                                disabled={!isEditable}
                                                className="w-full h-9 text-sm"
                                            />
                                        )}

                                        {q.type === 'File Upload' && (
                                            <div className="w-full">
                                                {answers[q.questionId] ? (
                                                    <div className="flex items-center gap-2 p-2 border rounded-md bg-green-50/50 border-green-100 w-full">
                                                        <FileIcon className="text-green-600 h-4 w-4 flex-shrink-0" />
                                                        <a href={`${process.env.REACT_APP_API_URL || 'http://localhost:5001'}${answers[q.questionId].fileUrl}`} target="_blank" rel="noopener noreferrer" className="text-xs font-medium hover:underline truncate flex-1">
                                                            {answers[q.questionId].fileName || 'Attached File'}
                                                        </a>
                                                        {isEditable && (
                                                            <button onClick={() => handleAnswerChange(q.questionId, null)} className="ml-2 text-muted-foreground hover:text-destructive p-1 rounded-full hover:bg-white">
                                                                <X className="h-3 w-3" />
                                                            </button>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div className="relative">
                                                        <Input
                                                            type="file"
                                                            disabled={!isEditable || saving}
                                                            className={cn("cursor-pointer file:text-primary file:font-medium file:text-xs text-xs h-9 pr-24")}
                                                            onChange={async (e: any) => {
                                                                const file = e.target.files[0];
                                                                if (!file) return;
                                                                try {
                                                                    setSaving(true);
                                                                    const formData = new FormData();
                                                                    formData.append('file', file);
                                                                    const res = await api.post('/upload', formData, {
                                                                        headers: { 'Content-Type': 'multipart/form-data' }
                                                                    });
                                                                    if (res.data.success) {
                                                                        handleAnswerChange(q.questionId, res.data.data);
                                                                    }
                                                                } catch (err) {
                                                                    showToast('Upload Failed', 'error');
                                                                } finally {
                                                                    setSaving(false);
                                                                }
                                                            }}
                                                        />
                                                        <span className="absolute right-3 top-2.5 text-[10px] text-muted-foreground pointer-events-none">Max 10MB</span>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    {/* Vendor Comment & Assessor Flags Inline */}
                                    <div className="space-y-3">
                                        {(isEditable || vendorComments[q.questionId]) && (
                                            <div className="w-full">
                                                {isEditable ? (
                                                    <Textarea
                                                        placeholder="Add optional comment..."
                                                        value={vendorComments[q.questionId] || ''}
                                                        onChange={(e) => setVendorComments({ ...vendorComments, [q.questionId]: e.target.value })}
                                                        rows={1}
                                                        className="text-xs resize-none min-h-[36px] bg-slate-50 border-transparent hover:border-input focus:border-primary transition-colors"
                                                    />
                                                ) : (
                                                    vendorComments[q.questionId] && (
                                                        <div className="text-xs text-muted-foreground italic bg-muted/30 p-2 rounded">
                                                            "{vendorComments[q.questionId]}"
                                                        </div>
                                                    )
                                                )}
                                            </div>
                                        )}

                                        {/* LLM Suggestion Chip (shown in assessor review mode) */}
                                        {isAssessorReview && llmSuggestions[q.questionId] && llmSuggestions[q.questionId].findingType !== 'none' && (
                                            <SuggestionChip
                                                suggestion={llmSuggestions[q.questionId]}
                                                onAccept={() => onAcceptSuggestion?.(q.questionId)}
                                                onDismiss={(reason) => onDismissSuggestion?.(q.questionId, reason)}
                                            />
                                        )}

                                        {/* Assessor Review Block (Compact) */}
                                        {(isAssessorReview || ((isCompleted || isAdminReview || !hasRole('Vendor')) && (responseFlags[q.questionId] || responseComments[q.questionId]))) && (
                                            <div className={cn("text-xs p-3 rounded border", isAssessorReview ? "bg-white border-dashed" : "bg-yellow-50 border-yellow-200")}>
                                                {isAssessorReview ? (
                                                    (() => {
                                                        const lockedRisk = existingFindingRisks[q.questionId];
                                                        if (lockedRisk) {
                                                            // This question already has an open risk on the vendor — block re-flagging
                                                            return (
                                                                <div className="space-y-2">
                                                                    <div className="flex items-center justify-between gap-2">
                                                                        <span className="font-semibold text-muted-foreground">Assessor Review</span>
                                                                        <div className="flex items-center gap-2">
                                                                            <Badge
                                                                                variant="outline"
                                                                                className={cn(
                                                                                    "text-[10px] h-5 px-2 border",
                                                                                    lockedRisk.riskLevel === 'Critical' ? "bg-red-50 text-red-700 border-red-200" :
                                                                                        lockedRisk.riskLevel === 'High' ? "bg-orange-50 text-orange-700 border-orange-200" :
                                                                                            lockedRisk.riskLevel === 'Medium' ? "bg-yellow-50 text-yellow-700 border-yellow-200" :
                                                                                                "bg-green-50 text-green-700 border-green-200"
                                                                                )}
                                                                            >
                                                                                <ShieldAlert className="h-3 w-3 mr-1" />
                                                                                {lockedRisk.riskLevel}
                                                                            </Badge>
                                                                            <Link
                                                                                to={`/risks/${lockedRisk._id}`}
                                                                                className="text-[11px] font-semibold text-primary underline hover:no-underline"
                                                                                title={lockedRisk.title}
                                                                            >
                                                                                {lockedRisk.riskId}
                                                                            </Link>
                                                                        </div>
                                                                    </div>
                                                                    <div className="text-[11px] text-muted-foreground italic bg-muted/40 border border-dashed rounded px-2 py-1.5">
                                                                        This finding was already raised as a risk in a previous assessment ({lockedRisk.currentStatus}). It cannot be re-flagged until the existing risk is closed.
                                                                    </div>
                                                                </div>
                                                            );
                                                        }
                                                        return (
                                                            <div className="space-y-2">
                                                                <div className="flex items-center justify-between">
                                                                    <span className="font-semibold text-muted-foreground">Assessor Review</span>
                                                                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                                                                        <span className="text-[10px] text-muted-foreground mr-1 uppercase font-semibold">Mark:</span>
                                                                        {[
                                                                            { id: 'Critical', label: 'C', color: 'bg-red-500 hover:bg-red-600', active: 'bg-red-600 text-white ring-2 ring-red-200 ring-offset-1', inactive: 'bg-red-50 text-red-700 border-red-200' },
                                                                            { id: 'High', label: 'H', color: 'bg-orange-500 hover:bg-orange-600', active: 'bg-orange-600 text-white ring-2 ring-orange-200 ring-offset-1', inactive: 'bg-orange-50 text-orange-700 border-orange-200' },
                                                                            { id: 'Medium', label: 'M', color: 'bg-yellow-500 hover:bg-yellow-600', active: 'bg-yellow-600 text-white ring-2 ring-yellow-200 ring-offset-1', inactive: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
                                                                            { id: 'Low', label: 'L', color: 'bg-green-500 hover:bg-green-600', active: 'bg-green-600 text-white ring-2 ring-green-200 ring-offset-1', inactive: 'bg-green-50 text-green-700 border-green-200' }
                                                                        ].map((sev) => (
                                                                            <button
                                                                                key={sev.id}
                                                                                type="button"
                                                                                onClick={() => setResponseFlags({ ...responseFlags, [q.questionId]: responseFlags[q.questionId] === sev.id ? null : sev.id })}
                                                                                title={`Mark as ${sev.id}`}
                                                                                className={cn(
                                                                                    "flex items-center justify-center w-6 h-6 rounded-md text-[10px] font-bold border transition-all",
                                                                                    responseFlags[q.questionId] === sev.id ? sev.active : sev.inactive
                                                                                )}
                                                                            >
                                                                                {sev.label}
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                                <div className="flex gap-2">
                                                                    <Input
                                                                        className="h-7 text-xs"
                                                                        placeholder="Assessor note/finding details..."
                                                                        value={responseComments[q.questionId] || ''}
                                                                        onChange={(e) => setResponseComments({ ...responseComments, [q.questionId]: e.target.value })}
                                                                    />
                                                                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => {/* Save Single Logic */ }}>
                                                                        <Save className="h-3 w-3" />
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        );
                                                    })()
                                                ) : (
                                                    <div className="space-y-1">
                                                        <div className="flex items-center gap-2 cursor-help" title="Assessor Finding">
                                                            <AlertCircle className="h-3.5 w-3.5 text-yellow-600" />
                                                            <span className="font-semibold text-yellow-800">Review Finding</span>
                                                            {responseFlags[q.questionId] && (
                                                                <Badge 
                                                                    variant="outline" 
                                                                    className={cn(
                                                                        "text-[10px] h-4 px-1.5 border capitalize",
                                                                        responseFlags[q.questionId] === 'Critical' ? "bg-red-50 text-red-700 border-red-200" :
                                                                        responseFlags[q.questionId] === 'High' ? "bg-orange-50 text-orange-700 border-orange-200" :
                                                                        responseFlags[q.questionId] === 'Medium' ? "bg-yellow-50 text-yellow-700 border-yellow-200" :
                                                                        "bg-green-50 text-green-700 border-green-200"
                                                                    )}
                                                                >
                                                                    {responseFlags[q.questionId]}
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        {responseComments[q.questionId] && <p className="text-yellow-700 pl-5">{responseComments[q.questionId]}</p>}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </CardContent>
        </Card>
    );
};
