/**
 * =============================================================================
 * Assessment Detail Page - View, Answer, and Review Assessment
 * =============================================================================
 */

import React, { useState, useEffect } from 'react';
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
    X
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Assessment, Questionnaire } from '../types';
import ConfirmationModal from '../components/ConfirmationModal';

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

    // Fetch assessment and related questionnaire
    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);
                // Get Assessment
                const assessRes = await api.get(`/assessments/${id}`);
                const assessData = assessRes.data.data.assessment;
                setAssessment(assessData);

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

        const doc = new jsPDF();
        const vendor = assessment.vendorId as any;

        // Title
        doc.setFontSize(20);
        doc.text('Assessment Report', 14, 20);

        // Assessment Details
        doc.setFontSize(12);
        doc.text(`Assessment Name: ${assessment.name}`, 14, 30);
        doc.text(`Status: ${assessment.status}`, 14, 38);
        doc.text(`Date: ${new Date().toLocaleDateString()}`, 14, 46);

        // Vendor Details
        doc.setFontSize(14);
        doc.text('Vendor Details', 14, 58);
        doc.setFontSize(10);
        doc.text(`Name: ${vendor.name}`, 14, 66);
        doc.text(`Department: ${vendor.department || 'N/A'}`, 14, 72);
        doc.text(`Vendor PoC: ${vendor.contactName} (${vendor.contactEmail})`, 14, 78);

        // Data Elements
        const dataElements = vendor.dataElements && vendor.dataElements.length > 0
            ? vendor.dataElements.join(', ')
            : 'None';
        doc.text(`Data Elements: ${dataElements}`, 14, 86);

        // Risk Score
        if (assessment.riskScore) {
            doc.text(`Risk Score: ${assessment.riskScore} (${assessment.riskLevel || 'N/A'})`, 14, 94);
        }

        // Questions Table
        const tableBody = questionnaire.questions.map((q, index) => {
            const answer = answers[q.questionId];
            let answerText = '';

            if (q.type === 'Yes/No' || q.type === 'Free Text' || q.type === 'Numeric' || q.type === 'Date') {
                answerText = answer ? answer.toString() : 'Not Answered';
            } else if (q.type === 'Single-Select' || q.type === 'Multiple-Select') {
                answerText = answer || 'Not Answered';
            } else if (q.type === 'File Upload') {
                answerText = answer ? `File Uploaded: ${answer.fileName}` : 'No File';
            }

            const vendorComment = vendorComments[q.questionId] || '';
            const assessorFlag = responseFlags[q.questionId] ? 'FLAGGED: ' : '';
            const assessorComment = responseComments[q.questionId] || '';

            return [
                `${index + 1}. ${q.text}`,
                answerText,
                vendorComment,
                `${assessorFlag}${assessorComment}`
            ];
        });

        // @ts-ignore
        autoTable(doc, {
            startY: 105,
            head: [['Question', 'Answer', 'Vendor Comment', 'Assessor Review']],
            body: tableBody,
            headStyles: { fillColor: [41, 128, 185] },
            columnStyles: {
                0: { cellWidth: 60 },
                1: { cellWidth: 50 },
                2: { cellWidth: 40 },
                3: { cellWidth: 40 }
            }
        });

        doc.save(`Assessment_Report_${vendor.name.replace(/\s+/g, '_')}.pdf`);
    };

    if (loading) return <div className="text-center p-10">Loading...</div>;
    if (!assessment || !questionnaire) return <div className="p-4 bg-destructive/15 text-destructive rounded-md">Assessment not found</div>;

    const isAdmin = hasRole('Administrator', 'Risk Manager', 'Reviewer');
    const isAssessor = hasRole('Assessor');
    const isVendor = hasRole('Vendor');
    // @ts-ignore
    const isAssigned = assessment.assignedTo && assessment.assignedTo._id === user?.id;

    // Strict edit permissions:
    // 1. Vendor Assessments: Only 'Vendor' role can edit
    // 2. Inherent Assessments: Only assigned user (Business Owner/Internal) can edit
    const isVendorAssessment = assessment.assessmentType === 'Vendor';
    const isInherentAssessment = assessment.assessmentType === 'Inherent';

    console.log('DEBUG PERMISSIONS:', {
        userRole: user?.role,
        assessmentType: assessment.assessmentType,
        status: assessment.status,
        isVendor,
        isAssigned,
        isVendorAssessment,
        isInherentAssessment
    });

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

    return (
        <div className="h-full overflow-auto pb-10 space-y-6 px-1">
            <Button
                variant="ghost"
                onClick={() => {
                    const state = location.state as any;
                    if (state?.from === 'vendor-detail' && state?.vendorId) {
                        navigate(`/vendors/${state.vendorId}`);
                    } else if (state?.from === 'dashboard' || hasRole('Vendor')) {
                        navigate('/dashboard');
                    } else {
                        navigate('/assessments');
                    }
                }}
                className="pl-0 text-muted-foreground hover:text-foreground"
            >
                <ArrowLeft className="mr-2 h-4 w-4" />
                {
                    (location.state as any)?.from === 'vendor-detail' ? 'Back to Vendor Details' :
                        ((location.state as any)?.from === 'dashboard' || hasRole('Vendor')) ? 'Back to Dashboard' :
                            'Back to Assessments'
                }
            </Button>

            {/* Header Card */}
            <Card className="border shadow-sm">
                <CardContent className="p-6">
                    <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                        <div>
                            <TypographyH2 className="border-none pb-0 mb-1">{assessment.name}</TypographyH2>
                            <TypographyMuted className="mb-3 leading-relaxed">
                                Vendor: <strong className="text-foreground">{(typeof assessment.vendorId === 'object' ? (assessment.vendorId as any).name : 'Unknown')}</strong> <span className="mx-2">|</span>
                                Due: {new Date(assessment.dueDate).toLocaleDateString()}
                            </TypographyMuted>
                            <div className="flex gap-2">
                                <Badge variant="outline" className={cn(
                                    "capitalize",
                                    assessment.status === 'Completed' ? 'bg-green-50 text-green-700 border-green-200' :
                                        assessment.status === 'Approved' ? 'bg-green-50 text-green-700 border-green-200' :
                                            assessment.status === 'Rejected' ? 'bg-red-50 text-red-700 border-red-200' :
                                                assessment.status === 'Submitted' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                                    assessment.status === 'Pending Approval' ? 'bg-orange-50 text-orange-700 border-orange-200' :
                                                        'bg-secondary text-secondary-foreground'
                                )}>
                                    {assessment.status}
                                </Badge>
                                {assessment.riskScore && <Badge variant="secondary">Risk Score: {assessment.riskScore}</Badge>}
                            </div>
                        </div>
                        <div className="flex flex-col gap-2 min-w-[150px]">
                            {isEditable && (
                                <div className="flex gap-2">
                                    <Button variant="outline" onClick={handleSave} disabled={saving}>
                                        <Save className="mr-2 h-4 w-4" /> Save Draft
                                    </Button>
                                    <Button onClick={handleSubmit} disabled={saving}>
                                        <Send className="mr-2 h-4 w-4" /> Submit
                                    </Button>
                                </div>
                            )}
                            {isAssessorReview && (
                                <Button onClick={() => setShowRatingModal(true)} disabled={saving}>
                                    <CheckCircle className="mr-2 h-4 w-4" /> Submit Rating
                                </Button>
                            )}
                            {isAdminReview && (
                                <div className="flex gap-2">
                                    <Button className="bg-green-600 hover:bg-green-700" onClick={() => handleDecision('Approve')} disabled={saving}>
                                        <CheckCircle className="mr-2 h-4 w-4" /> Approve
                                    </Button>
                                    <Button variant="destructive" onClick={() => handleDecision('Reject')} disabled={saving}>
                                        <AlertCircle className="mr-2 h-4 w-4" /> Reject
                                    </Button>
                                </div>
                            )}
                            {isCompleted && (
                                <Button variant="outline" onClick={generateReport}>
                                    <Download className="mr-2 h-4 w-4" /> Report
                                </Button>
                            )}
                        </div>
                    </div>
                </CardContent>
            </Card>



            {/* Progress Bar for Vendor */}
            {isEditable && (
                <div className="space-y-2">
                    <div className="flex justify-between">
                        <TypographySmall className="font-medium">Completion Progress</TypographySmall>
                        <TypographySmall className="font-medium">{calculateProgress()}%</TypographySmall>
                    </div>
                    <Progress value={calculateProgress()} className="h-2" />
                </div>
            )}

            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="bg-muted/50 p-1 mb-4">
                    <TabsTrigger value="questions" className="w-[150px]">Questionnaire</TabsTrigger>
                    <TabsTrigger value="details" className="w-[150px]">Details</TabsTrigger>
                </TabsList>

                <TabsContent value="questions">
                    <Card>
                        <CardContent className="p-6 space-y-8">
                            {questionnaire?.questions.map((q, index) => {
                                // Logic Check
                                let isVisible = true;
                                if (q.conditionalLogic && q.conditionalLogic.triggerQuestionId) {
                                    const { triggerQuestionId, triggerOperator, triggerValue } = q.conditionalLogic;
                                    const parentAnswer = answers[triggerQuestionId];

                                    if (parentAnswer === undefined || parentAnswer === null || parentAnswer === '') {
                                        isVisible = false;
                                    } else {
                                        const ansStr = parentAnswer.toString();
                                        const trigStr = triggerValue.toString();
                                        if (triggerOperator === 'equals' && ansStr !== trigStr) isVisible = false;
                                        if (triggerOperator === 'not_equals' && ansStr === trigStr) isVisible = false;
                                    }
                                }

                                if (!isVisible) return null;

                                return (
                                    <div key={q.questionId} className="space-y-4 pb-6 border-b last:border-0 last:pb-0">
                                        <div className="flex justify-between items-start">
                                            <div className="space-y-1">
                                                <TypographyH3 className="text-base font-medium leading-none">
                                                    <span className="text-muted-foreground mr-2">{index + 1}.</span>
                                                    {q.text}
                                                    {q.isRequired && <span className="text-destructive ml-1">*</span>}
                                                </TypographyH3>
                                                {q.helpText && <TypographyMuted className="text-sm">{q.helpText}</TypographyMuted>}
                                            </div>
                                            {(q.weight || 0) > 1 && <Badge variant="secondary">Weight: {q.weight}</Badge>}
                                        </div>

                                        {/* Show current answer in read-only mode */}
                                        {!isEditable && answers[q.questionId] && (
                                            <div className="bg-muted p-3 rounded-md text-sm">
                                                <span className="font-semibold mr-2">Answer:</span>
                                                {typeof answers[q.questionId] === 'object' ? 'File Uploaded' : answers[q.questionId]}
                                            </div>
                                        )}

                                        <div className="pt-2">
                                            {/* Render Input based on Type */}
                                            {q.type === 'Yes/No' && (
                                                <RadioGroup
                                                    value={answers[q.questionId]}
                                                    onValueChange={(val) => handleAnswerChange(q.questionId, val)}
                                                    disabled={!isEditable}
                                                    className="flex flex-row gap-6"
                                                >
                                                    <div className="flex items-center space-x-2">
                                                        <RadioGroupItem value="Yes" id={`q-${q.questionId}-yes`} />
                                                        <Label htmlFor={`q-${q.questionId}-yes`} className="font-normal">Yes</Label>
                                                    </div>
                                                    <div className="flex items-center space-x-2">
                                                        <RadioGroupItem value="No" id={`q-${q.questionId}-no`} />
                                                        <Label htmlFor={`q-${q.questionId}-no`} className="font-normal">No</Label>
                                                    </div>
                                                </RadioGroup>
                                            )}

                                            {(q.type === 'Single-Select' || q.type === 'Multiple-Select') && (
                                                <Select
                                                    value={answers[q.questionId] || ''}
                                                    onValueChange={(val: string) => handleAnswerChange(q.questionId, val)}
                                                    disabled={!isEditable}
                                                >
                                                    <SelectTrigger className="w-full md:w-[50%]">
                                                        <SelectValue placeholder="Select..." />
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
                                                    rows={3}
                                                    value={answers[q.questionId] || ''}
                                                    onChange={(e) => handleAnswerChange(q.questionId, e.target.value)}
                                                    disabled={!isEditable}
                                                    className="w-full md:w-[75%]"
                                                />
                                            )}

                                            {(q.type === 'Numeric' || q.type === 'Date') && (
                                                <Input
                                                    type={q.type === 'Numeric' ? 'number' : 'date'}
                                                    value={answers[q.questionId] || ''}
                                                    onChange={(e) => handleAnswerChange(q.questionId, e.target.value)}
                                                    disabled={!isEditable}
                                                    className="w-full md:w-[50%]"
                                                />
                                            )}

                                            {q.type === 'File Upload' && (
                                                <div>
                                                    {answers[q.questionId] ? (
                                                        <div className="flex items-center gap-2 p-2 px-3 border rounded-md bg-muted/20 w-fit">
                                                            <FileIcon className="text-primary h-4 w-4" />
                                                            <a href={`${process.env.REACT_APP_API_URL || 'http://localhost:5000'}${answers[q.questionId].fileUrl}`} target="_blank" rel="noopener noreferrer" className="text-sm font-medium hover:underline">
                                                                {answers[q.questionId].fileName || 'View File'}
                                                            </a>
                                                            {isEditable && (
                                                                <button onClick={() => handleAnswerChange(q.questionId, null)} className="ml-2 text-muted-foreground hover:text-destructive">
                                                                    <X className="h-4 w-4" />
                                                                </button>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="flex flex-col gap-1 w-full md:w-[50%]">
                                                            <Input
                                                                type="file"
                                                                disabled={!isEditable || saving}
                                                                className="cursor-pointer file:text-primary file:font-semibold"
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
                                                                        console.error(err);
                                                                        setModalConfig({
                                                                            show: true,
                                                                            title: 'Upload Failed',
                                                                            message: 'File upload failed. Please try again.',
                                                                            variant: 'danger',
                                                                            confirmText: 'OK',
                                                                            cancelText: 'Close',
                                                                            onConfirm: handleModalClose
                                                                        });
                                                                    } finally {
                                                                        setSaving(false);
                                                                    }
                                                                }}
                                                            />
                                                            <p className="text-xs text-muted-foreground">Supported formats: PDF, DOC, IMG (Max 10MB)</p>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        {/* Vendor Comment Section (New) */}
                                        {(isEditable || vendorComments[q.questionId]) && (
                                            <div className="mt-3 w-full md:w-[75%]">
                                                {isEditable ? (
                                                    <div className="space-y-1.5">
                                                        <Label className="text-xs text-muted-foreground font-normal">Additional Comments (Optional)</Label>
                                                        <Textarea
                                                            placeholder="Add details, context, or explanations for your answer..."
                                                            value={vendorComments[q.questionId] || ''}
                                                            onChange={(e) => setVendorComments({ ...vendorComments, [q.questionId]: e.target.value })}
                                                            rows={2}
                                                            className="text-sm resize-none"
                                                        />
                                                    </div>
                                                ) : (
                                                    vendorComments[q.questionId] && (
                                                        <div className="bg-muted/40 p-3 rounded-md border border-dashed text-sm">
                                                            <span className="font-bold text-xs text-muted-foreground uppercase tracking-wide block mb-1">Vendor Comment</span>
                                                            <p className="whitespace-pre-wrap text-foreground/80">{vendorComments[q.questionId]}</p>
                                                        </div>
                                                    )
                                                )}
                                            </div>
                                        )}

                                        {/* Assessor Review Controls */}
                                        {isAssessorReview && (
                                            <div className="mt-4 p-4 bg-muted/40 rounded-lg border">
                                                <TypographyH4 className="mb-3 text-sm font-semibold flex items-center text-primary border-none pb-0">
                                                    <AlertCircle className="mr-2 h-4 w-4" />
                                                    Assessor Review
                                                </TypographyH4>
                                                <div className="flex items-center space-x-2 mb-3">
                                                    <Checkbox
                                                        id={`flag-${q.questionId}`}
                                                        checked={responseFlags[q.questionId] || false}
                                                        onCheckedChange={(checked) => setResponseFlags({ ...responseFlags, [q.questionId]: checked as boolean })}
                                                    />
                                                    <Label htmlFor={`flag-${q.questionId}`} className="font-normal">Flag as Insufficient Data</Label>
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-xs font-semibold">Comment/Finding:</Label>
                                                    <Textarea
                                                        rows={2}
                                                        placeholder="Add your comment or reason for flagging..."
                                                        value={responseComments[q.questionId] || ''}
                                                        onChange={(e) => setResponseComments({ ...responseComments, [q.questionId]: e.target.value })}
                                                    />
                                                </div>
                                                {(responseFlags[q.questionId] || responseComments[q.questionId]) && (
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        className="mt-3"
                                                        onClick={async () => {
                                                            try {
                                                                // @ts-ignore
                                                                const resp = assessment.responses.find(r => r.questionId === q.questionId);
                                                                if (resp) {
                                                                    await api.put(`/assessments/${id}/responses/${resp._id}/flag`, {
                                                                        finding: responseFlags[q.questionId],
                                                                        comment: responseComments[q.questionId]
                                                                    });
                                                                    showToast('Response updated successfully', 'success');
                                                                }
                                                            } catch (err) {
                                                                showToast('Failed to update response', 'error');
                                                            }
                                                        }}
                                                    >
                                                        <Save className="mr-1 h-3 w-3" /> Save Review
                                                    </Button>
                                                )}
                                            </div>
                                        )}

                                        {/* Display Assessor Review in Completed/Pending Assessment */}
                                        {(isCompleted || isAdminReview) && (responseFlags[q.questionId] || responseComments[q.questionId]) && (
                                            <div className="mt-4 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                                                <TypographyH4 className="mb-2 text-sm font-semibold flex items-center text-yellow-800 border-none pb-0">
                                                    <AlertCircle className="mr-2 h-4 w-4" />
                                                    Assessor Review Findings
                                                </TypographyH4>
                                                {responseFlags[q.questionId] && (
                                                    <div className="mb-2">
                                                        <Badge variant="destructive">🚩 Flagged as Insufficient Data</Badge>
                                                    </div>
                                                )}
                                                {responseComments[q.questionId] && (
                                                    <div className="p-3 bg-white/50 rounded-md border border-yellow-100">
                                                        <small className="text-muted-foreground block mb-1 uppercase text-[10px] tracking-wide font-bold">Assessor Comment:</small>
                                                        <p className="text-sm text-yellow-900">{responseComments[q.questionId]}</p>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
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
                                    <Separator />
                                    <div className="space-y-1">
                                        <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Sent Date</h4>
                                        <p className="text-base">{assessment.sentDate ? new Date(assessment.sentDate).toLocaleDateString() : 'Not sent'}</p>
                                    </div>
                                    <Separator />
                                    <div className="space-y-1">
                                        <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Submitted Date</h4>
                                        <p className="text-base">{assessment.submittedDate ? new Date(assessment.submittedDate).toLocaleDateString() : 'Not submitted'}</p>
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
        </div>
    );
};

export default AssessmentDetail;
