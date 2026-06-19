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
    MessageCircle,
    RotateCcw,
    Shield,
    CreditCard,
    Loader2
} from 'lucide-react';
import api from '../services/api';
import { llmValidationApi } from '../services/llmValidationApi';
import { trustCardApi } from '../services/trustCardApi';
import { useAuth } from '../context/AuthContext';
import { Assessment, Questionnaire, TenantConfig } from '../types';
import ConfirmationModal from '../components/ConfirmationModal';
import { QuestionMessageThread } from '../components/QuestionMessageThread';
import { AssessmentApprovalModal } from '../components/AssessmentApprovalModal';
import AssessmentFlowStepper from '../components/AssessmentFlowStepper';
import { AssessmentLifecycleStages } from '../components/AssessmentLifecycleStages';
import { LlmValidationPanel } from '../components/llm-validation/LlmValidationPanel';
// import { EvidenceIntelligencePanel } from '../components/evidence/EvidenceIntelligencePanel';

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
    const { user, hasRole, hasPermission, llmValidationEnabled } = useAuth();

    const { showToast } = useToast();
    const [assessment, setAssessment] = useState<Assessment | null>(null);
    const [questionnaire, setQuestionnaire] = useState<Questionnaire | null>(null);
    const [vendorQuestionnaire, setVendorQuestionnaire] = useState<Questionnaire | null>(null);
    const [tenantConfig, setTenantConfig] = useState<TenantConfig | null>(null);
    const [answers, setAnswers] = useState<Record<string, any>>({});
    const [risks, setRisks] = useState<any[]>([]); // Added risks state
    const [loading, setLoading] = useState<boolean>(true);
    const [saving, setSaving] = useState<boolean>(false);
    const [generatingCard, setGeneratingCard] = useState(false);
    // Removed local error/success state
    const [activeTab, setActiveTab] = useState<string>('questions');
    const [responseFlags, setResponseFlags] = useState<Record<string, any>>({}); // Track flagged responses (Severity levels)
    const [responseComments, setResponseComments] = useState<Record<string, string>>({}); // Track comments per response
    const [vendorComments, setVendorComments] = useState<Record<string, string>>({}); // Track vendor comments per response (NEW)
    const [showRatingModal, setShowRatingModal] = useState<boolean>(false);
    const [finalRating, setFinalRating] = useState<string>('Medium');
    const [finalNotes, setFinalNotes] = useState<string>('');
    const [reassessmentDate, setReassessmentDate] = useState('');
    // const [showModal, setShowModal] = useState<boolean>(false); // Replaced by modalConfig
    const [modalConfig, setModalConfig] = useState<any>({ show: false }); // { title, message, variant, onConfirm, showInput... }
    const [showApprovalModal, setShowApprovalModal] = useState<boolean>(false);

    // Messaging State
    const [activeThread, setActiveThread] = useState<{ questionId: string; questionText: string } | null>(null);
    const [messageSummaries, setMessageSummaries] = useState<Record<string, { count: number }>>({});

    // Existing open risks indexed by questionId (blocks re-flagging during reassessment)
    const [existingFindingRisks, setExistingFindingRisks] = useState<Record<string, any>>({});

    // LLM suggestions indexed by questionId (from assessment.responses[].llmSuggestion)
    const llmSuggestions: Record<string, any> = {};
    if (assessment?.responses) {
        for (const resp of assessment.responses as any[]) {
            if (resp.llmSuggestion && resp.llmSuggestion.findingType) {
                llmSuggestions[resp.questionId] = resp.llmSuggestion;
            }
        }
    }

    const handleAcceptSuggestion = async (questionId: string) => {
        if (!id) return;
        try {
            const res = await llmValidationApi.acceptSuggestion(id, questionId);
            // Update local severity in responseFlags to reflect accepted suggestion
            const suggestion = llmSuggestions[questionId];
            if (suggestion?.severity && suggestion.severity !== 'None') {
                setResponseFlags((prev: Record<string, any>) => ({
                    ...prev,
                    [questionId]: { severity: suggestion.severity, status: 'Flagged' }
                }));
            }
            // Refetch assessment to get updated suggestion status
            const freshRes = await api.get(`/assessments/${id}`);
            if (freshRes.data?.data?.assessment) setAssessment(freshRes.data.data.assessment);
            showToast('AI suggestion accepted', 'success');
        } catch (err: any) {
            showToast(err.response?.data?.message || 'Failed to accept suggestion', 'error');
        }
    };

    const handleDismissSuggestion = async (questionId: string, reason: string) => {
        if (!id) return;
        try {
            await llmValidationApi.dismissSuggestion(id, questionId, reason);
            const freshRes = await api.get(`/assessments/${id}`);
            if (freshRes.data?.data?.assessment) setAssessment(freshRes.data.data.assessment);
            showToast('AI suggestion dismissed', 'success');
        } catch (err: any) {
            showToast(err.response?.data?.message || 'Failed to dismiss suggestion', 'error');
        }
    };

    useEffect(() => {
        if (id) fetchMessageSummaries();
    }, [id]);

    // Load map of already-open risks keyed by questionId so the assessor
    // review UI can lock questions that were already raised as risks
    // (e.g., during a reassessment of the same vendor).
    useEffect(() => {
        if (!id) return;
        api.get(`/assessments/${id}/existing-finding-risks`)
            .then(res => {
                if (res.data?.success) {
                    setExistingFindingRisks(res.data.data?.existingRisks || {});
                }
            })
            .catch(() => { /* non-fatal */ });
    }, [id]);

    // Auto-trigger start-review when assessor/admin opens a Submitted assessment
    useEffect(() => {
        if (assessment && assessment.status === 'Submitted' && user) {
            const userRole = (user as any).role;
            if (['Administrator', 'Risk Manager', 'Assessor'].includes(userRole)) {
                api.put(`/assessments/${id}/start-review`).then(res => {
                    if (res.data.success && res.data.data?.status === 'Under Review') {
                        setAssessment((prev: any) => prev ? { ...prev, status: 'Under Review' } : prev);
                    }
                }).catch(() => { /* silent */ });
            }
        }
    }, [assessment?.status, id]);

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

                // Get Risks
                try {
                    const riskRes = await api.get(`/risks/assessment/${id}`);
                    if (riskRes.data.success) {
                        setRisks(riskRes.data.data);
                    }
                } catch (e) {
                    console.error("Risk fetch failed", e);
                }

                // Get Questionnaire Details (for full question text/options)
                const questionnaireRef = assessData.questionnaireId;
                if (questionnaireRef) {
                    const qId = questionnaireRef._id || questionnaireRef;
                    try {
                        const questRes = await api.get(`/questionnaires/${qId}`);
                        if (questRes.data?.data?.questionnaire) {
                            setQuestionnaire(questRes.data.data.questionnaire);
                        } else {
                            console.warn('Questionnaire data missing in response');
                        }
                    } catch (qErr) {
                        console.error('Failed to load questionnaire details:', qErr);
                        showToast('Failed to load questionnaire details', 'warning');
                    }
                } else {
                    console.warn('Assessment has no questionnaireId');
                }

                // Get Vendor Questionnaire Details if assigned
                const vendorQRef = assessData.vendorQuestionnaireId;
                if (vendorQRef) {
                    const vqId = vendorQRef._id || vendorQRef;
                    try {
                        const vqRes = await api.get(`/questionnaires/${vqId}`);
                        if (vqRes.data?.data?.questionnaire) {
                            setVendorQuestionnaire(vqRes.data.data.questionnaire);
                        }
                    } catch (e) {
                        console.error("Failed to load vendor questionnaire", e);
                    }
                }

                // Initialize answers state from existing assessment responses
                const initialAnswers: Record<string, any> = {};
                const initialFlags: Record<string, any> = {};
                const initialComments: Record<string, string> = {};
                const initialVendorComments: Record<string, string> = {}; // Initialize vendor comments
                if (assessData.responses) {
                    assessData.responses.forEach((r: any) => {
                        initialAnswers[r.questionId] = r.answer;
                        // Load vendor comment
                        if (r.comment) initialVendorComments[r.questionId] = r.comment;
                        // Load finding severity
                        if (r.severity) initialFlags[r.questionId] = r.severity;
                        else if (r.status === 'Flagged') initialFlags[r.questionId] = 'Medium'; // Default legacy
                        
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

    // Helper to determine active questionnaire based on stage
    const getActiveQuestionnaire = () => {
        if (['Vendor Questionnaire', 'Review', 'Pending Approval', 'Approved', 'Completed', 'Rejected'].includes(assessment?.current_stage || '')) {
            return vendorQuestionnaire || questionnaire;
        }
        return questionnaire;
    };

    // Calculate progress
    const calculateProgress = () => {
        // Use helper to get active questionnaire
        const activeQuestionnaire = getActiveQuestionnaire();

        if (!activeQuestionnaire?.questions) return 0;
        const total = activeQuestionnaire.questions.length;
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
                        const aType = assessment?.assessmentType || 'Inherent';
                        if (aType === 'Inherent') {
                            await api.post(`/assessments/${id}/complete-inherent-risk`, {});
                            showToast('Inherent risk completed. Vendor questionnaire triggered.', 'success');
                            setTimeout(() => handleBack(), 2000);
                        } else {
                            await api.put(`/assessments/${id}/submit`);
                            showToast('Assessment submitted successfully!', 'success');
                            // Refresh data
                            const res = await api.get(`/assessments/${id}`);
                            setAssessment(res.data.data.assessment || res.data.data);
                            window.scrollTo(0, 0);
                        }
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

    // Assessor Review Save (Draft)
    const handleSaveReview = async () => {
        try {
            setSaving(true);
            await api.put(`/assessments/${id}/review-save`, {
                responseFlags,
                responseComments
            });
            showToast('Review findings saved successfully', 'success');
        } catch (err: any) {
            console.error(err);
            showToast(err.response?.data?.message || 'Failed to save review findings', 'error');
        } finally {
            setSaving(false);
        }
    };

    // New Approval Workflow (Modal Based)
    const handleFinalDecision = async (decision: 'Approved' | 'Approved with Conditions' | 'Rejected', notes: string, reassessmentDate?: string | null) => {
        try {
            setSaving(true);
            const resp = await api.put(`/assessments/${id}/approve-decision`, { decision, notes, reassessment_date: reassessmentDate || null });

            // Surface auto-promoted findings → risks so the user knows where the new entries came from.
            const promoted = resp.data?.data?.promotedFindings;
            if (promoted && (promoted.created?.length || promoted.skipped?.length)) {
                const createdCount = promoted.created?.length || 0;
                const skippedCount = promoted.skipped?.length || 0;
                let msg = `Assessment marked as ${decision}`;
                if (createdCount > 0) msg += ` — ${createdCount} finding${createdCount === 1 ? '' : 's'} added to Risk Register`;
                if (skippedCount > 0) msg += ` (${skippedCount} already raised)`;
                showToast(msg, 'success');
            } else {
                showToast(`Assessment marked as ${decision}`, 'success');
            }

            // Refresh data
            const res = await api.get(`/assessments/${id}`);
            setAssessment(res.data.data.assessment || res.data.data);
            window.scrollTo(0, 0);
        } catch (err: any) {
            console.error(err);
            showToast(err.response?.data?.message || 'Failed to record decision', 'error');
        } finally {
            setSaving(false);
        }
    };

    // Approve/Reject (Admin) - LEGACY (Kept for reference or cleanup, currently unused if button replaced)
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
                    setAssessment(res.data.data.assessment || res.data.data);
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

    // Generate Trust Card
    const handleGenerateTrustCard = async () => {
        if (!id) return;
        setGeneratingCard(true);
        try {
            const res = await trustCardApi.generate(id);
            showToast('Trust Card generation started', 'success');
            navigate(`/trust-cards/${res.data.data._id}`);
        } catch (err: any) {
            showToast(err.response?.data?.message || 'Failed to generate trust card', 'error');
        } finally {
            setGeneratingCard(false);
        }
    };

    // Return to Vendor
    const handleReturnToVendor = () => {
        setModalConfig({
            show: true,
            title: 'Return to Vendor',
            message: 'Provide notes explaining what the vendor needs to clarify or update.',
            variant: 'warning',
            confirmText: 'Return to Vendor',
            showInput: true,
            inputLabel: 'Return Notes',
            inputPlaceholder: 'Please clarify your response to question X...',
            onConfirm: async (notes: string) => {
                handleModalClose();
                try {
                    setSaving(true);
                    await api.put(`/assessments/${id}/return`, { notes });
                    showToast('Assessment returned to vendor', 'success');
                    const res = await api.get(`/assessments/${id}`);
                    setAssessment(res.data.data.assessment || res.data.data);
                    window.scrollTo(0, 0);
                } catch (err) {
                    showToast('Failed to return assessment', 'error');
                } finally {
                    setSaving(false);
                }
            }
        });
    };

    // Generate PDF Report
    const generateReport = () => {
        if (!assessment) return;

        const activeQuestionnaire = getActiveQuestionnaire();
        if (!activeQuestionnaire) {
            showToast('No questionnaire available', 'warning');
            return;
        }

        import('../utils/pdfGenerator').then(({ generateAssessmentReport }) => {
            generateAssessmentReport(assessment, activeQuestionnaire, answers, vendorComments, responseFlags, responseComments);
        });
    };

    if (loading) return <div className="text-center p-10">Loading...</div>;

    if (!assessment) return (
        <div className="p-4 bg-destructive/15 text-destructive rounded-md">
            <h3 className="font-semibold">Assessment Not Found</h3>
            <p className="text-sm mt-1">Could not retrieve assessment details. It may have been deleted or you do not have permission to view it.</p>
        </div>
    );

    if (!assessment) return (
        <div className="p-4 bg-destructive/15 text-destructive rounded-md">
            <h3 className="font-semibold">Assessment Not Found</h3>
            <p className="text-sm mt-1">Could not retrieve assessment details. It may have been deleted or you do not have permission to view it.</p>
        </div>
    );

    const activeQuestionnaire = getActiveQuestionnaire();
    if (!activeQuestionnaire) {
        return (
            <div className="p-4 bg-yellow-50 text-yellow-800 rounded-md border border-yellow-200">
                <h3 className="font-semibold">Questionnaire Missing</h3>
                <p className="text-sm mt-1">The assessment exists, but the linked questionnaire could not be loaded for the current stage.</p>
            </div>
        );
    }

    const isAdmin = hasRole('Administrator', 'Risk Manager', 'Reviewer');
    const isAssessor = hasRole('Assessor');
    const isVendor = hasRole('Vendor');
    // @ts-ignore
    const isAssigned = assessment.assignedTo && (assessment.assignedTo._id === user?.id || assessment.assignedTo._id === (user as any)?._id);

    // Strict edit permissions:
    // 1. Vendor Assessments: Only 'Vendor' role or authorized internal can edit if In Progress
    // 2. Inherent Assessments: Only assigned user (Business Owner/Internal) can edit if In Progress
    const assessmentType = assessment.assessmentType || 'Inherent';
    const isVendorAssessment = assessmentType === 'Vendor';
    const isInherentAssessment = assessmentType === 'Inherent';
    const isOffboardAssessment = assessmentType === 'Offboard';

    const isEditable = !!(
        (isVendorAssessment && (isVendor || isAdmin) && ['Sent', 'In Progress'].includes(assessment.status)) ||
        (isInherentAssessment && (isAssigned || isAdmin) && ['Sent', 'In Progress'].includes(assessment.status)) ||
        (isOffboardAssessment && ['Sent', 'In Progress'].includes(assessment.status))
    );

    const isReviewable = !isEditable && (isAdmin || isAssessor) && ['Submitted', 'Under Review'].includes(assessment.status);
    const isAssessorReview = !!((isAssessor || isAdmin) && ['Submitted', 'Under Review'].includes(assessment.status) && isVendorAssessment);
    const isAdminReview = !!(hasPermission('approve_risks') && assessment.status === 'Pending Approval');

    const isCompleted = ['Completed', 'Approved', 'Rejected'].includes(assessment.status);
    const canReturnToVendor = (isReviewable || isAssessorReview || isAdminReview) && isVendorAssessment;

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

    // Lifecycle Action Handler
    const handleLifecycleAction = async (action: string, payload?: any) => {
        try {
            setSaving(true);
            switch (action) {
                // --- INHERENT RISK ACTIONS ---
                case 'view_inherent':
                    // If part of questionnaire, go to tab. Or implement inherent view modal.
                    setActiveTab('questions');
                    break;
                case 'complete_inherent': // Triggered by Lifecycle Component
                    // Auto-save responses before transitioning stage
                    {
                        const responses = Object.keys(answers).map(qId => ({
                            questionId: qId,
                            answer: answers[qId],
                            comment: vendorComments[qId],
                            status: 'Answered'
                        }));
                        if (responses.length > 0) {
                            await api.put(`/assessments/${id}/responses`, { responses });
                        }
                    }
                    await api.post(`/assessments/${id}/complete-inherent-risk`, payload || {});
                    showToast('Inherent risk phase completed. Subsequent assessments triggered.', 'success');
                    // For Inherent risk, once complete, we might want to go back to vendor detail 
                    // or show the new assessments
                    setTimeout(() => {
                        handleBack();
                    }, 2000);
                    break;

                // --- VENDOR QUESTIONNAIRE ACTIONS ---
                case 'send_questionnaire':
                case 'resend_reminder':
                    const sendRes = await api.post(`/assessments/${id}/send-vendor-questionnaire`);
                    const sentAssessment = sendRes.data.data;
                    if (sentAssessment && sentAssessment._tempCredentials) {
                        const { email, password } = sentAssessment._tempCredentials;
                        showToast(`Questionnaire sent! Vendor login: ${email} / ${password}`, 'success', 10000);
                    } else {
                        showToast('Questionnaire sent/resent to vendor', 'success');
                    }
                    break;
                case 'view_responses':
                    setActiveTab('questions');
                    break;

                // --- REVIEW ACTIONS ---
                case 'view_comments':
                    setActiveTab('questions');
                    break;
                case 'view_risks':
                case 'create_risk':
                    navigate(`/risks?assessmentId=${id}`);
                    break;
                case 'start_review': // Explicit start review
                    await api.put(`/assessments/${id}/start-review`);
                    break;
                case 'open_rating_modal':
                    setShowRatingModal(true);
                    setSaving(false);
                    return; // Early return completely skips API refresh, preserving unsaved local edits

                case 'save_review_draft':
                    await handleSaveReview();
                    return; // Preserve local state after save


                // --- APPROVAL ACTIONS ---
                case 'submit_approval': // From Lifecycle Component
                    const decision = payload?.decision;
                    await api.put(`/assessments/${id}/approve-decision`, { decision, notes: 'Automated Approval Decision' });
                    showToast(`Assessment ${decision === 'Approved' ? 'Approved' : 'Rejected'}`, 'success');
                    break;
                case 'open_approval_modal':
                    setShowApprovalModal(true);
                    break;

                // --- GENERIC ---
                case 'mark_complete':
                    await api.post(`/assessments/${id}/approve`, { decision: 'Approved', notes: 'Manually marked complete' });
                    showToast('Assessment marked as approved/complete', 'success');
                    break;

                case 'download_report':
                    generateReport();
                    break;

                case 'view_active_vendor':
                    if (typeof assessment.vendorId === 'object') {
                        navigate(`/vendors/${(assessment.vendorId as any)._id}`);
                    }
                    break;
                default:
                    console.warn('Unknown action:', action);
            }

            // Refresh Assessment Data after action
            const res = await api.get(`/assessments/${id}`);
            if (res.data.success) {
                const refreshedAssessment = res.data.data.assessment;
                setAssessment(refreshedAssessment);

                // Re-initialize answers and response state from refreshed data
                if (refreshedAssessment.responses) {
                    const refreshedAnswers: Record<string, any> = {};
                    const refreshedFlags: Record<string, boolean> = {};
                    const refreshedComments: Record<string, string> = {};
                    const refreshedVendorComments: Record<string, string> = {};
                    refreshedAssessment.responses.forEach((r: any) => {
                        refreshedAnswers[r.questionId] = r.answer;
                        if (r.comment) refreshedVendorComments[r.questionId] = r.comment;
                        if (r.status === 'Flagged') refreshedFlags[r.questionId] = true;
                        if (r.internalComments && r.internalComments.length > 0) {
                            refreshedComments[r.questionId] = r.internalComments[r.internalComments.length - 1].comment;
                        }
                    });
                    setAnswers(refreshedAnswers);
                    setResponseFlags(refreshedFlags);
                    setResponseComments(refreshedComments);
                    setVendorComments(refreshedVendorComments);
                }
            }
        } catch (error: any) {
            console.error('Action failed:', error);
            showToast(error.response?.data?.message || 'Failed to perform action', 'error');
        } finally {
            setSaving(false);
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
                                    <Badge variant="outline" className="text-[10px] h-5 py-0 px-2 bg-slate-100 text-slate-600 border-slate-200">
                                        {assessment.assessmentType || 'Assessment'}
                                    </Badge>
                                    <Badge variant="outline" className={cn(
                                        "capitalize text-xs px-2 py-0 h-5",
                                        assessment.status === 'Completed' || assessment.status === 'Approved' ? 'bg-green-50 text-green-700 border-green-200' :
                                            assessment.status === 'Rejected' ? 'bg-red-50 text-red-700 border-red-200' :
                                                assessment.status === 'Submitted' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                                    assessment.status === 'Under Review' ? 'bg-purple-50 text-purple-700 border-purple-200' :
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
                            {/* Progress Indicator — answer-based for editable, status-based for others */}
                            {(() => {
                                const progressValue = isEditable ? calculateProgress() : (() => {
                                    const statusMap: Record<string, number> = {
                                        'Draft': 5, 'Not Started': 10, 'In Progress': 30, 'Sent': 40,
                                        'Submitted': 60, 'Under Review': 75, 'Pending Approval': 90,
                                        'Approved': 100, 'Completed': 100, 'Rejected': 100
                                    };
                                    return statusMap[assessment.status] ?? 0;
                                })();
                                return (
                                    <div className="mr-4 flex flex-col items-end w-32">
                                        <span className="text-[10px] text-muted-foreground font-medium mb-1">{progressValue}% {isEditable ? 'Completed' : assessment.status}</span>
                                        <Progress value={progressValue} className="h-1.5 w-full" />
                                    </div>
                                );
                            })()}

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
                                <>
                                    <Button variant="outline" size="sm" onClick={handleSaveReview} disabled={saving}>
                                        <Save className="mr-2 h-3.5 w-3.5" /> Save Progress
                                    </Button>
                                    <Button size="sm" onClick={() => setShowRatingModal(true)} disabled={saving}>
                                        <CheckCircle className="mr-2 h-3.5 w-3.5" /> Submit Rating
                                    </Button>
                                </>
                            )}

                            {assessment && ['Approved', 'Completed', 'Closed', 'Under Review'].includes(assessment.status) && hasPermission('assessments_review') && (
                                <Button size="sm" variant="outline" onClick={handleGenerateTrustCard} disabled={generatingCard}>
                                    {generatingCard ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <CreditCard className="mr-2 h-3.5 w-3.5" />}
                                    Generate Trust Card
                                </Button>
                            )}

                            {canReturnToVendor && (
                                <Button size="sm" variant="outline" className="text-orange-600 border-orange-200 hover:bg-orange-50" onClick={handleReturnToVendor} disabled={saving}>
                                    <RotateCcw className="mr-2 h-3.5 w-3.5" /> Return to Vendor
                                </Button>
                            )}

                            {isAdminReview && (
                                <Button size="sm" onClick={() => setShowApprovalModal(true)} disabled={saving} className="bg-primary hover:bg-primary/90">
                                    <Shield className="mr-2 h-3.5 w-3.5" /> Review & Approve
                                </Button>
                            )}

                            {/* Approval Modal */}
                            {assessment && (
                                <AssessmentApprovalModal
                                    isOpen={showApprovalModal}
                                    onClose={() => setShowApprovalModal(false)}
                                    assessment={assessment}
                                    onDecision={handleFinalDecision}
                                />
                            )}

                            {isCompleted && (
                                <Button size="sm" variant="outline" onClick={generateReport}>
                                    <Download className="mr-2 h-3.5 w-3.5" /> Report
                                </Button>
                            )}
                        </div>
                    </div>

                    {/* Assessment Flow Stepper Removed - Replaced by Lifecycle Tab */}
                    {/* <div className="shrink-0 bg-white dark:bg-slate-800 rounded-xl border shadow-sm p-4 mb-2">
                        <AssessmentFlowStepper ... />
                    </div> */}

                    {/* Main Content (Scrollable) */}
                    <div className="flex-1 overflow-y-auto min-h-0 pr-1">
                        {/* Progress Bar (Compact) — visible to all users */}
                        {isEditable && (
                            <div className="space-y-2 mb-4">
                                <div className="flex justify-between">
                                    <TypographySmall className="font-medium">Completion Progress</TypographySmall>
                                    <TypographySmall className="font-medium">{calculateProgress()}%</TypographySmall>
                                </div>
                                <Progress value={calculateProgress()} className="h-2" />
                            </div>
                        )}

                        {/* LLM Validation Panel — shown for assessors reviewing active assessments */}
                        {llmValidationEnabled && hasPermission('llm_validation_run') && assessment &&
                         ['Submitted', 'Under Review'].includes(assessment.status) && id && (
                            <div className="mt-4">
                                <LlmValidationPanel
                                    assessmentId={id}
                                    onValidationComplete={() => {
                                        // Refetch assessment to get updated llmSuggestion fields
                                        if (id) {
                                            api.get(`/assessments/${id}`).then(res => {
                                                if (res.data?.data?.assessment) {
                                                    setAssessment(res.data.data.assessment);
                                                }
                                            }).catch(() => {});
                                        }
                                    }}
                                />
                            </div>
                        )}

                        {/* Evidence Intelligence Panel — hidden until rate-limit issues with z.ai are resolved
                        {llmValidationEnabled && hasPermission('llm_validation_run') && assessment && id && (
                            <div className="mt-4">
                                <EvidenceIntelligencePanel
                                    assessmentId={id}
                                    vendorId={typeof assessment.vendorId === 'string' ? assessment.vendorId : (assessment.vendorId as any)?._id || ''}
                                    hasValidationJob={['Submitted', 'Under Review'].includes(assessment.status)}
                                />
                            </div>
                        )} */}

                        {/* Unified Lifecycle View */}
                        <div className="mt-4">
                            <AssessmentLifecycleStages
                                assessment={assessment}
                                questionnaire={activeQuestionnaire}
                                inherentQuestionnaire={questionnaire}
                                vendorQuestionnaire={vendorQuestionnaire}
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
                                hasRole={(role) => !!hasRole(role)}
                                risks={risks}
                                onAction={handleLifecycleAction}
                                existingFindingRisks={existingFindingRisks}
                                llmSuggestions={llmSuggestions}
                                onAcceptSuggestion={handleAcceptSuggestion}
                                onDismissSuggestion={handleDismissSuggestion}
                            />
                        </div>

                        {/* Assessor Rating Submission Dialog */}
                        <Dialog open={showRatingModal} onOpenChange={setShowRatingModal}>
                            <DialogContent className="max-w-xl">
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
                                            rows={3}
                                            placeholder="Add your overall assessment notes..."
                                            value={finalNotes}
                                            onChange={(e) => setFinalNotes(e.target.value)}
                                        />
                                    </div>

                                    {/* Flags Summary */}
                                    {(() => {
                                        const flaggedResponses = Object.entries(responseFlags || {}).filter(([_, v]) => v);
                                        if (flaggedResponses.length === 0) return null;
                                        const counts: Record<string, number> = {};
                                        flaggedResponses.forEach(([_, severity]) => {
                                            const s = severity as string;
                                            counts[s] = (counts[s] || 0) + 1;
                                        });
                                        return (
                                            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                                                <p className="text-xs font-semibold text-amber-800 mb-2">Flagged Findings</p>
                                                <div className="flex gap-3">
                                                    {counts['Critical'] && <Badge variant="outline" className="bg-red-100 text-red-800 border-red-200">Critical: {counts['Critical']}</Badge>}
                                                    {counts['High'] && <Badge variant="outline" className="bg-orange-100 text-orange-800 border-orange-200">High: {counts['High']}</Badge>}
                                                    {counts['Medium'] && <Badge variant="outline" className="bg-yellow-100 text-yellow-800 border-yellow-200">Medium: {counts['Medium']}</Badge>}
                                                    {counts['Low'] && <Badge variant="outline" className="bg-green-100 text-green-800 border-green-200">Low: {counts['Low']}</Badge>}
                                                </div>
                                            </div>
                                        );
                                    })()}

                                    {/* Reassessment Date */}
                                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                                        <Label htmlFor="reassessment-date" className="text-xs font-semibold text-blue-800">
                                            Suggest Reassessment Date (Optional)
                                        </Label>
                                        <p className="text-[11px] text-blue-600 mb-2">
                                            The Admin/Risk Manager can review and modify this during approval.
                                        </p>
                                        <Input
                                            id="reassessment-date"
                                            type="date"
                                            value={reassessmentDate}
                                            onChange={(e) => setReassessmentDate(e.target.value)}
                                            min={new Date().toISOString().split('T')[0]}
                                            className="bg-white"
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
                                                    decisionNotes: finalNotes,
                                                    responseFlags,
                                                    responseComments,
                                                    reassessment_date: reassessmentDate || null
                                                });
                                                showToast('Assessment risk rating submitted successfully', 'success');
                                                setShowRatingModal(false);
                                                setReassessmentDate('');
                                                const res = await api.get(`/assessments/${id}`);
                                                setAssessment(res.data.data.assessment || res.data.data);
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
                        {
                            activeThread && (
                                <QuestionMessageThread
                                    assessmentId={id || ''}
                                    questionId={activeThread.questionId}
                                    questionText={activeThread.questionText}
                                    onClose={() => {
                                        setActiveThread(null);
                                        fetchMessageSummaries(); // Refresh counts
                                    }}
                                />
                            )
                        }
                    </div >
                </VStack >
            </Container >
        </div >
    );
};

export default AssessmentDetail;
