/**
 * =============================================================================
 * Assessment Detail Page - View, Answer, and Review Assessment
 * =============================================================================
 */

import React, { useState, useEffect, useRef } from 'react';
import { Container, VStack } from '../components/ui/layout';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import {
    Save,
    Send,
    ArrowLeft,
    CheckCircle,
    AlertCircle,
    ChevronDown,
    ChevronUp,
    Download,
    File as FileIcon,
    X,
    MessageCircle
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Assessment, Questionnaire, TenantConfig } from '../types';
import ConfirmationModal from '../components/ConfirmationModal';
import { QuestionMessageThread } from '../components/QuestionMessageThread';

// UI Components
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Progress } from '../components/ui/progress';
import { Separator } from '../components/ui/separator';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '../components/ui/radio-group';
import { Checkbox } from '../components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { cn } from '../lib/utils';
import {
    TypographyH2,
    TypographyH3,
    TypographyH4,
    TypographyP,
    TypographyMuted,
    TypographySmall
} from '../components/ui/typography';

const AssessmentDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    const { user, hasRole } = useAuth();

    const { showToast } = useToast();
    const [assessment, setAssessment] = useState<Assessment | null>(null);
    const [questionnaire, setQuestionnaire] = useState<Questionnaire | null>(null);
    const [tenantConfig, setTenantConfig] = useState<TenantConfig | null>(null);
    const [answers, setAnswers] = useState<Record<string, any>>({});
    const [loading, setLoading] = useState<boolean>(true);
    const [saving, setSaving] = useState<boolean>(false);
    // Removed local error/success state
    const [activeTab, setActiveTab] = useState<string>('questions');
    const [responseFlags, setResponseFlags] = useState<Record<string, boolean>>({}); // Track flagged responses
    const [responseComments, setResponseComments] = useState<Record<string, string>>({}); // Track comments per response
    const [vendorComments, setVendorComments] = useState<Record<string, string>>({}); // Track vendor comments per response (NEW)
    const [showRatingModal, setShowRatingModal] = useState<boolean>(false);
    const [finalRating, setFinalRating] = useState<string>('Medium');
    const [finalNotes, setFinalNotes] = useState<string>('');
    // const [showModal, setShowModal] = useState<boolean>(false); // Replaced by modalConfig
    const [modalConfig, setModalConfig] = useState<any>({ show: false }); // { title, message, variant, onConfirm, showInput... }

    // Messaging State
    const [activeThread, setActiveThread] = useState<{ questionId: string; questionText: string } | null>(null);
    const [messageSummaries, setMessageSummaries] = useState<Record<string, { count: number }>>({});

    useEffect(() => {
        if (id) fetchMessageSummaries();
    }, [id]);

    const fetchMessageSummaries = async () => {
        try {
            const res = await api.get(`/assessment-messages/${id}/summary`);
            if (res.data.success) {
                setMessageSummaries(res.data.data);
            }
        } catch (err) {
            console.error('Failed to fetch message summaries', err);
        }
    };

    // Fetch assessment and related questionnaire
    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);
                // Get Assessment
                const assessRes = await api.get(`/assessments/${id}`);
                const assessData = assessRes.data.data.assessment;
                setAssessment(assessData);

                // Fetch Tenant Config
                try {
                    const conf = await api.get('/tenant-config');
                    if (conf.data.success) setTenantConfig(conf.data.data);
                } catch (e) { console.error("Config fetch failed", e); }

                // Get Questionnaire Details (for full question text/options)
                const questionnaireId = assessData.questionnaireId._id || assessData.questionnaireId;
                const questRes = await api.get(`/questionnaires/${questionnaireId}`);
                setQuestionnaire(questRes.data.data.questionnaire);

                // Initialize answers state from existing assessment responses
                const initialAnswers: Record<string, any> = {};
                const initialFlags: Record<string, boolean> = {};
                const initialComments: Record<string, string> = {};
                const initialVendorComments: Record<string, string> = {}; // Initialize vendor comments
                if (assessData.responses) {
                    assessData.responses.forEach((r: any) => {
                        initialAnswers[r.questionId] = r.answer;
                        // Load vendor comment
                        if (r.comment) initialVendorComments[r.questionId] = r.comment;
                        // Load assessor flags (stored in response status)
                        if (r.status === 'Flagged') initialFlags[r.questionId] = true;
                        // Load assessor comments (stored in internalComments array)
                        if (r.internalComments && r.internalComments.length > 0) {
                            // Get the latest comment
                            const latestComment = r.internalComments[r.internalComments.length - 1];
                            initialComments[r.questionId] = latestComment.comment;
                        }
                    });
                }
                setAnswers(initialAnswers);
                setResponseFlags(initialFlags);
                setResponseComments(initialComments);
                setVendorComments(initialVendorComments);
            } catch (err) {
                showToast('Failed to load assessment details', 'error');
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [id]);

    // Handle answer change
    const handleAnswerChange = (questionId: string, value: any) => {
        setAnswers(prev => ({
            ...prev,
            [questionId]: value
        }));
    };

    // Calculate progress
    const calculateProgress = () => {
        if (!questionnaire?.questions) return 0;
        const total = questionnaire.questions.length;
        const answered = Object.keys(answers).filter(k => answers[k] !== null && answers[k] !== '').length;
        return Math.round((answered / total) * 100);
    };

    // Save Draft
    const handleSave = async () => {
        try {
            setSaving(true);
            const responses = Object.keys(answers).map(qId => ({
                questionId: qId,
                answer: answers[qId],
                comment: vendorComments[qId], // Include vendor comment
                status: 'Answered'
            }));

            await api.put(`/assessments/${id}/responses`, { responses });
            showToast('Progress saved successfully', 'success');
        } catch (err) {
            showToast('Failed to save progress', 'error');
        } finally {
            setSaving(false);
        }
    };

    // Submit Assessment (Vendor)
    const handleSubmit = async () => {
        const confirmSubmission = () => {
            setModalConfig({
                show: true,
                title: 'Confirm Submission',
                message: 'Are you sure you want to submit this assessment? You will not be able to edit answers after submission.',
                variant: 'primary',
                confirmText: 'Submit Assessment',
                onConfirm: async () => {
                    handleModalClose();
                    try {
                        setSaving(true);
                        await handleSave(); // Save pending changes first
                        await api.put(`/assessments/${id}/submit`);
                        showToast('Assessment submitted successfully!', 'success');
                        // Refresh data
                        const res = await api.get(`/assessments/${id}`);
                        setAssessment(res.data.data);
                        window.scrollTo(0, 0);
                    } catch (err) {
                        showToast('Failed to submit assessment', 'error');
                    } finally {
                        setSaving(false);
                    }
                }
            });
        };

        if (calculateProgress() < 100) {
            setModalConfig({
                show: true,
                title: 'Unanswered Questions',
                message: 'You have not answered all questions. Are you sure you want to submit?',
                variant: 'warning',
                confirmText: 'Yes, Submit Anyway',
                onConfirm: () => {
                    handleModalClose();
                    confirmSubmission();
                }
            });
        } else {
            confirmSubmission();
        }
    };

    // Approve/Reject (Admin)
    const handleDecision = async (decision: 'Approve' | 'Reject') => {
        setModalConfig({
            show: true,
            title: `${decision} Assessment`,
            message: `Please provide notes for your ${decision.toLowerCase()} decision.`,
            variant: decision === 'Approve' ? 'success' : 'danger',
            confirmText: decision,
            showInput: true,
            inputLabel: 'Decision Notes (Optional)',
            inputPlaceholder: 'Enter notes here...',
            onConfirm: async (notes: string) => {
                handleModalClose();
                try {
                    setSaving(true);
                    const endpoint = decision === 'Approve' ? 'approve' : 'reject';
                    await api.put(`/assessments/${id}/${endpoint}`, { notes });
                    showToast(`Assessment ${decision}d successfully`, 'success');
                    // Refresh data
                    const res = await api.get(`/assessments/${id}`);
                    setAssessment(res.data.data);
                    window.scrollTo(0, 0);
                } catch (err) {
                    showToast('Failed to record decision', 'error');
                } finally {
                    setSaving(false);
                }
            }
        });
    };

    const handleModalClose = () => {
        setModalConfig({ ...modalConfig, show: false });
    };

    // Generate PDF Report
    const generateReport = () => {
        if (!assessment || !questionnaire) return;
        import('../utils/pdfGenerator').then(({ generateAssessmentReport }) => {
            generateAssessmentReport(assessment, questionnaire, answers, vendorComments, responseFlags, responseComments);
        });
    };

    if (loading) return <div className="text-center p-10">Loading...</div>;
    if (!assessment || !questionnaire) return <div className="p-4 bg-destructive/15 text-destructive rounded-md">Assessment not found</div>;

    const isAdmin = hasRole('Administrator', 'Risk Manager', 'Reviewer');
    const isAssessor = hasRole('Assessor');
    const isVendor = hasRole('Vendor');
    // @ts-ignore
    const isAssigned = assessment.assignedTo && (assessment.assignedTo._id === user?.id || assessment.assignedTo._id === (user as any)?._id);

    // Strict edit permissions:
    // 1. Vendor Assessments: Only 'Vendor' role can edit
    // 2. Inherent Assessments: Only assigned user (Business Owner/Internal) can edit
    const isVendorAssessment = assessment.assessmentType === 'Vendor';
    const isInherentAssessment = assessment.assessmentType === 'Inherent';

    const isEditable = (
        (isVendorAssessment && isVendor && ['Sent', 'In Progress'].includes(assessment.status)) ||
        (isInherentAssessment && isAssigned && ['Sent', 'In Progress'].includes(assessment.status))
    );
    // @ts-ignore
    const isReviewable = !isEditable && isAdmin && ['Submitted', 'Under Review'].includes(assessment.status) && assessment.assessmentType !== 'Inherent';
    // @ts-ignore
    const isAssessorReview = isAssessor && ['Submitted', 'Under Review'].includes(assessment.status) && assessment.assessmentType === 'Vendor';
    const isAdminReview = isAdmin && assessment.status === 'Pending Approval';
    const isCompleted = ['Completed', 'Approved', 'Rejected'].includes(assessment.status);

    // Navigation Handler
    const handleBack = () => {
        const state = location.state as any;

        // 1. Explicit return to Vendor Details
        if (state?.from === 'vendor-detail' && state?.vendorId) {
            navigate(`/vendors/${state.vendorId}`);
            return;
        }

        // 2. Explicit return to Dashboard
        if (state?.from === 'dashboard') {
            navigate('/dashboard');
            return;
        }

        // 3. Vendor Role Default
        if (hasRole('Vendor')) {
            navigate('/dashboard');
            return;
        }

        // 4. Default Fallback (Use history if available, else Assessments list)
        if (window.history.state && window.history.state.idx > 0) {
            navigate(-1);
        } else {
            navigate('/assessments');
        }
    };

    return (
        <div className="h-full flex flex-col bg-slate-50 dark:bg-slate-900/50">
            <Container className="py-6 flex-1 flex flex-col min-h-0">
                <VStack gap={6} className="h-full">
                    {/* Header */}
                    <div className="flex items-center justify-between border-b pb-4 shrink-0">
                        <div className="flex items-center gap-4">
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={handleBack}
                                className="text-muted-foreground hover:text-foreground h-8 w-8 p-0 rounded-full"
                            >
                                <ArrowLeft className="h-4 w-4" />
                            </Button>
                            <div>
                                <div className="flex items-center gap-2">
                                    <h1 className="text-lg font-semibold tracking-tight">{assessment.name}</h1>
                                    <Badge variant="outline" className={cn(
                                        "capitalize text-xs px-2 py-0 h-5",
                                        assessment.status === 'Completed' ? 'bg-green-50 text-green-700 border-green-200' :
                                            assessment.status === 'Approved' ? 'bg-green-50 text-green-700 border-green-200' :
                                                assessment.status === 'Rejected' ? 'bg-red-50 text-red-700 border-red-200' :
                                                    assessment.status === 'Submitted' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                                        assessment.status === 'Pending Approval' ? 'bg-orange-50 text-orange-700 border-orange-200' :
                                                            'bg-secondary text-secondary-foreground'
                                    )}>
                                        {assessment.status}
                                    </Badge>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Vendor: <span className="font-medium text-foreground">{(typeof assessment.vendorId === 'object' ? (assessment.vendorId as any).name : 'Unknown')}</span>
                                    <span className="mx-2">•</span>
                                    Due: {new Date(assessment.dueDate).toLocaleDateString()}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            {/* Progress Indicator */}
                            {isEditable && (
                                <div className="mr-4 flex flex-col items-end w-32">
                                    <span className="text-[10px] text-muted-foreground font-medium mb-1">{calculateProgress()}% Completed</span>
                                    <Progress value={calculateProgress()} className="h-1.5 w-full" />
                                </div>
                            )}

                            {isEditable && (
                                <>
                                    <Button variant="outline" size="sm" onClick={handleSave} disabled={saving}>
                                        <Save className="mr-2 h-3.5 w-3.5" /> Save Draft
                                    </Button>
                                    <Button size="sm" onClick={handleSubmit} disabled={saving}>
                                        <Send className="mr-2 h-3.5 w-3.5" /> Submit
                                    </Button>
                                </>
                            )}

                            {isAssessorReview && (
                                <Button size="sm" onClick={() => setShowRatingModal(true)} disabled={saving}>
                                    <CheckCircle className="mr-2 h-3.5 w-3.5" /> Submit Rating
                                </Button>
                            )}

                            {isAdminReview && (
                                <div className="flex gap-2">
                                    <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => handleDecision('Approve')} disabled={saving}>
                                        <CheckCircle className="mr-2 h-3.5 w-3.5" /> Approve
                                    </Button>
                                    <Button size="sm" variant="destructive" onClick={() => handleDecision('Reject')} disabled={saving}>
                                        <AlertCircle className="mr-2 h-3.5 w-3.5" /> Reject
                                    </Button>
                                </div>
                            )}

                            {isCompleted && (
                                <Button size="sm" variant="outline" onClick={generateReport}>
                                    <Download className="mr-2 h-3.5 w-3.5" /> Report
                                </Button>
                            )}
                        </div>
                    </div>

                    {/* Main Content (Scrollable) */}
                    <div className="flex-1 overflow-y-auto min-h-0 pr-1">
                        {/* Progress Bar for Vendor (Compact) */}
                        {
                            isEditable && (
                                <div className="space-y-2 mb-4">
                                    <div className="flex justify-between">
                                        <TypographySmall className="font-medium">Completion Progress</TypographySmall>
                                        <TypographySmall className="font-medium">{calculateProgress()}%</TypographySmall>
                                    </div>
                                    <Progress value={calculateProgress()} className="h-2" />
                                </div>
                            )
                        }

                        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                            <TabsList className="bg-muted/50 p-1 mb-4">
                                <TabsTrigger value="questions" className="w-[150px]">Questionnaire</TabsTrigger>
                                <TabsTrigger value="details" className="w-[150px]">Details</TabsTrigger>
                            </TabsList>

                            <TabsContent value="questions" className="space-y-0">
                                <Card className="border-0 shadow-none bg-transparent">
                                    <CardContent className="p-0">
                                        {/* Question Header Row (Optional, for column labels) */}
                                        <div className="hidden md:flex items-center px-4 py-2 border-b bg-muted/40 text-xs font-semibold text-muted-foreground">
                                            <div className="flex-1">Question</div>
                                            <div className="w-[45%] pl-4">Response</div>
                                        </div>

                                        <div className="border rounded-md bg-white divide-y">
                                            {questionnaire?.questions.map((q, index) => {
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
                                                                {q.type === 'Yes/No' && (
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
                                                                                        /* Same Upload Logic */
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

                                                                {/* Assessor Review Block (Compact) */}
                                                                {(isAssessorReview || ((isCompleted || isAdminReview) && (responseFlags[q.questionId] || responseComments[q.questionId]))) && (
                                                                    <div className={cn("text-xs p-3 rounded border", isAssessorReview ? "bg-white border-dashed" : "bg-yellow-50 border-yellow-200")}>
                                                                        {isAssessorReview ? (
                                                                            <div className="space-y-2">
                                                                                <div className="flex items-center justify-between">
                                                                                    <span className="font-semibold text-muted-foreground">Assessor Review</span>
                                                                                    <div className="flex items-center gap-1.5">
                                                                                        <Checkbox
                                                                                            id={`flag-${q.questionId}`}
                                                                                            checked={responseFlags[q.questionId] || false}
                                                                                            onCheckedChange={(checked) => setResponseFlags({ ...responseFlags, [q.questionId]: checked as boolean })}
                                                                                            className="h-3.5 w-3.5"
                                                                                        />
                                                                                        <Label htmlFor={`flag-${q.questionId}`} className="font-normal text-xs">Flag</Label>
                                                                                    </div>
                                                                                </div>
                                                                                <div className="flex gap-2">
                                                                                    <Input
                                                                                        className="h-7 text-xs"
                                                                                        placeholder="Finding/Comment..."
                                                                                        value={responseComments[q.questionId] || ''}
                                                                                        onChange={(e) => setResponseComments({ ...responseComments, [q.questionId]: e.target.value })}
                                                                                    />
                                                                                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => {/* Save Single Logic */ }}>
                                                                                        <Save className="h-3 w-3" />
                                                                                    </Button>
                                                                                </div>
                                                                            </div>
                                                                        ) : (
                                                                            <div className="space-y-1">
                                                                                <div className="flex items-center gap-2 cursor-help" title="Assessor Finding">
                                                                                    <AlertCircle className="h-3.5 w-3.5 text-yellow-600" />
                                                                                    <span className="font-semibold text-yellow-800">Review Finding</span>
                                                                                    {responseFlags[q.questionId] && <Badge variant="outline" className="text-[10px] h-4 px-1 border-yellow-300 text-yellow-700 bg-yellow-100">Flagged</Badge>}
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
                            </TabsContent>

                            <TabsContent value="details">
                                <Card>
                                    <CardContent className="p-6">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                            <div className="space-y-4">
                                                <div className="space-y-1">
                                                    <TypographySmall className="font-medium text-muted-foreground uppercase tracking-wider block">Initiated By</TypographySmall>
                                                    <TypographyP className="text-base">{(typeof assessment.initiatedBy === 'object' ? (assessment.initiatedBy as any).name : 'System')}</TypographyP>
                                                </div>
                                                <div className="space-y-1">
                                                    <TypographySmall className="font-medium text-muted-foreground uppercase tracking-wider block">Assigned To</TypographySmall>
                                                    <TypographyP className="text-base">{(typeof assessment.assignedTo === 'object' && assessment.assignedTo ? (assessment.assignedTo as any).name : 'Not assigned')}</TypographyP>
                                                </div>
                                                <Separator />
                                                <div className="space-y-1">
                                                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Sent Date</h4>
                                                    <p className="text-base">{assessment.sentDate ? new Date(assessment.sentDate).toLocaleDateString() : 'Not sent'}</p>
                                                </div>
                                                <Separator />
                                                <div className="space-y-1">
                                                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Started Date</h4>
                                                    <p className="text-base">{assessment.startedDate ? new Date(assessment.startedDate).toLocaleDateString() : 'Not started'}</p>
                                                </div>
                                                <Separator />
                                                <div className="space-y-1">
                                                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Submitted Date</h4>
                                                    <p className="text-base">{assessment.submittedDate ? new Date(assessment.submittedDate).toLocaleDateString() : 'Not submitted'}</p>
                                                </div>
                                                <Separator />
                                                <div className="space-y-1">
                                                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Completed Date</h4>
                                                    <p className="text-base">{assessment.completedDate ? new Date(assessment.completedDate).toLocaleDateString() : 'In Progress'}</p>
                                                </div>
                                                {assessment.invitedVendorEmail && (
                                                    <>
                                                        <Separator />
                                                        <div className="space-y-1">
                                                            <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Sent To</h4>
                                                            <span className="text-primary font-medium">{assessment.invitedVendorEmail}</span>
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                            <div className="space-y-4">
                                                <div className="space-y-1">
                                                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Questionnaire Type</h4>
                                                    <p className="text-base">{questionnaire.type}</p>
                                                </div>
                                                <Separator />
                                                <div className="space-y-1">
                                                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Version</h4>
                                                    <p className="text-base">{questionnaire.version}</p>
                                                </div>
                                                <Separator />
                                                <div className="space-y-1">
                                                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Reviewer</h4>
                                                    <p className="text-base">{(typeof assessment.reviewedBy === 'object' && assessment.reviewedBy ? (assessment.reviewedBy as any).name : 'Pending Review')}</p>
                                                </div>
                                                <Separator />
                                                <div className="space-y-1">
                                                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Approver</h4>
                                                    <p className="text-base">{(typeof assessment.approvedBy === 'object' && assessment.approvedBy ? (assessment.approvedBy as any).name : 'Pending Approval')}</p>
                                                </div>
                                                {assessment.decisionNotes && (
                                                    <div className="mt-6 p-4 bg-muted rounded-md border">
                                                        <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                                                            <AlertCircle className="h-4 w-4" /> Decision Notes
                                                        </h4>
                                                        <p className="text-sm text-muted-foreground">{assessment.decisionNotes}</p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>


                                    </CardContent>
                                </Card>
                            </TabsContent>
                        </Tabs>

                        {/* Assessor Rating Submission Dialog */}
                        <Dialog open={showRatingModal} onOpenChange={setShowRatingModal}>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Submit Assessment Rating</DialogTitle>
                                </DialogHeader>
                                <div className="grid gap-4 py-4">
                                    <div className="grid gap-2">
                                        <Label htmlFor="rating">Final Risk Rating *</Label>
                                        <Select value={finalRating} onValueChange={setFinalRating}>
                                            <SelectTrigger id="rating">
                                                <SelectValue placeholder="Select rating" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="Low">Low Risk</SelectItem>
                                                <SelectItem value="Medium">Medium Risk</SelectItem>
                                                <SelectItem value="High">High Risk</SelectItem>
                                                <SelectItem value="Critical">Critical Risk</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="notes">Assessment Notes</Label>
                                        <Textarea
                                            id="notes"
                                            rows={4}
                                            placeholder="Add your overall assessment notes..."
                                            value={finalNotes}
                                            onChange={(e) => setFinalNotes(e.target.value)}
                                        />
                                    </div>
                                </div>
                                <DialogFooter>
                                    <Button variant="outline" onClick={() => setShowRatingModal(false)}>
                                        Cancel
                                    </Button>
                                    <Button
                                        onClick={async () => {
                                            try {
                                                setSaving(true);
                                                await api.put(`/assessments/${id}/assessor-submit`, {
                                                    rating: finalRating,
                                                    notes: finalNotes,
                                                    decisionNotes: finalNotes
                                                });
                                                showToast('Assessment risk rating submitted successfully', 'success');
                                                setShowRatingModal(false);
                                                // Refresh
                                                const res = await api.get(`/assessments/${id}`);
                                                setAssessment(res.data.data);
                                            } catch (err) {
                                                showToast('Failed to submit rating', 'error');
                                            } finally {
                                                setSaving(false);
                                            }
                                        }}
                                        disabled={saving}
                                    >
                                        Submit Rating
                                    </Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>

                        <ConfirmationModal
                            show={modalConfig.show}
                            onHide={handleModalClose}
                            {...modalConfig}
                        />

                        {/* Messaging Thread Drawer */}
                        {activeThread && (
                            <QuestionMessageThread
                                assessmentId={id || ''}
                                questionId={activeThread.questionId}
                                questionText={activeThread.questionText}
                                onClose={() => {
                                    setActiveThread(null);
                                    fetchMessageSummaries(); // Refresh counts
                                }}
                            />
                        )}
                    </div>
                </VStack>
            </Container>
        </div>
    );
};

export default AssessmentDetail;
