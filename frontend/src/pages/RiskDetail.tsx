/**
 * =============================================================================
 * Risk Detail Page
 * =============================================================================
 * 
 * Full risk detail view with:
 * - Premium header with risk accent bar (matching VendorDetail pattern)
 * - Risk flow visualization (lifecycle stepper)
 * - Status history timeline
 * - Complete risk information in split-panel layout
 * - Role-based action buttons
 * - Comments section
 */

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import RiskRemediationTab from '../components/RiskRemediationTab';
import RiskGuideDialog from '../components/RiskGuideDialog';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Container, VStack, HStack } from '../components/ui/layout';
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Textarea } from "../components/ui/textarea";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Separator } from "../components/ui/separator";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "../components/ui/dialog";
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from "../components/ui/tabs";
import {
    ArrowLeft,
    CheckCircle,
    XCircle,
    Clock,
    AlertTriangle,
    Send,
    MessageSquare,
    History,
    FileText,
    User,
    Calendar,
    Target,
    Shield,
    ThumbsUp,
    RotateCcw,
    Edit,
    Loader2,
    CheckCircle2,
    Circle,
    AlertCircle,
    ExternalLink,
    ChevronRight,
    Building2,
    LayoutDashboard,
    ShieldAlert,
    Gauge,
    Tag,
    UserCircle,
    CalendarDays,
    ArrowRight,
    Eye,
    EyeOff,
    HelpCircle
} from 'lucide-react';

// Types
interface Risk {
    _id: string;
    riskId: string;
    title: string;
    description: string;
    sourceType: string;
    vendorId: { _id: string; name: string; contactEmail: string; vendor_status?: string } | null;
    assessmentId?: { _id: string; name: string; assessmentType?: string } | null;
    riskTypeId: { _id: string; name: string; colorCode: string; icon: string } | null;
    riskCategoryId: { _id: string; name: string } | null;
    impact: number;
    likelihood: number;
    inherentRiskScore: number;
    riskLevel: string;
    residualImpact?: number;
    residualLikelihood?: number;
    residualRiskScore?: number;
    residualRiskLevel?: string;
    riskTreatment: string;
    recommendedRemediation: string;
    priority: string;
    targetDate: string | null;
    currentStatus: string;
    adminApprovalStatus: string;
    visibleToVendor: boolean;
    raisedBy: { _id: string; name: string; email: string } | null;
    riskOwnerId: { _id: string; name: string; email: string } | null;
    identifiedDate: string;
    closedDate: string | null;
    daysOpen: number;
    isOverdue: boolean;
    vendorResponse?: {
        responseMessage: string;
        remediationPlan: string;
        targetCompletionDate: string;
        respondedAt: string;
        respondedBy: { name: string } | null;
    };
    validation?: {
        isValidated: boolean;
        validationNotes: string;
        validatedAt: string;
        validatedBy: { name: string } | null;
    };
    acceptance?: {
        isAccepted: boolean;
        justification: string;
        conditions: string;
        reviewDate: string;
        acceptedAt: string;
        acceptedBy: { name: string } | null;
    };
    approvalDetails?: {
        approvedAt: string;
        approvedBy: { name: string } | null;
        rejectedAt: string;
        rejectedBy: { name: string } | null;
        rejectionReason: string;
    };
}

interface StatusHistoryItem {
    _id: string;
    fromStatus: string;
    toStatus: string;
    fromApprovalStatus?: string;
    toApprovalStatus?: string;
    changedBy: { _id: string; name: string } | null;
    reason?: string;
    changeType: string;
    createdAt: string;
}

interface Comment {
    _id: string;
    comment: string;
    isInternal: boolean;
    createdBy: { _id: string; name: string; role: string } | null;
    createdAt: string;
}

// Risk Flow Stages — the main visual stages shown in the stepper.
// Some backend statuses are sub-states within a broader stage.
const RISK_STAGES = [
    { key: 'Identified', label: 'Identified', icon: Circle },
    { key: 'Awaiting Vendor Response', label: 'Awaiting Response', icon: Clock },
    { key: 'In Remediation', label: 'In Remediation', icon: AlertCircle },
    { key: 'Pending Validation', label: 'Pending Validation', icon: CheckCircle2 },
    { key: 'Resolved', label: 'Resolved', icon: CheckCircle, terminal: true },
    { key: 'Accepted', label: 'Accepted', icon: ThumbsUp, terminal: true }
];

// Map every possible backend status to the stage it belongs to in the stepper.
// Sub-states within remediation (Awaiting Remediation Plan, Remediation Plan Review,
// Remediation In Progress, Escalated) all map to "In Remediation".
// "Awaiting Validation" maps to "Pending Validation".
const STATUS_TO_STAGE: Record<string, string> = {
    'Identified': 'Identified',
    'Under Assessment': 'Identified',
    'Awaiting Vendor Response': 'Awaiting Vendor Response',
    'Awaiting Remediation Plan': 'In Remediation',
    'Remediation Plan Review': 'In Remediation',
    'In Remediation': 'In Remediation',
    'Remediation In Progress': 'In Remediation',
    'Escalated': 'In Remediation',
    'Pending Validation': 'Pending Validation',
    'Awaiting Validation': 'Pending Validation',
    'Resolved': 'Resolved',
    'Accepted': 'Accepted',
    'Closed': 'Resolved',
    'Reopened': 'Identified'
};

// Helper to get stage index from current status
const getStageIndex = (status: string) => {
    const mappedStage = STATUS_TO_STAGE[status] || 'Identified';
    const idx = RISK_STAGES.findIndex(s => s.key === mappedStage);
    return idx >= 0 ? idx : 0;
};

// Badge components
const RiskLevelBadge: React.FC<{ level: string; large?: boolean }> = ({ level, large }) => {
    const colorMap: Record<string, string> = {
        'Critical': 'bg-red-500 text-white',
        'High': 'bg-orange-500 text-white',
        'Medium': 'bg-amber-500 text-black',
        'Low': 'bg-emerald-500 text-white'
    };
    return (
        <Badge className={cn(colorMap[level] || 'bg-gray-500', large && 'text-sm px-3 py-0.5')}>
            {level}
        </Badge>
    );
};

const PriorityBadge: React.FC<{ priority: string }> = ({ priority }) => {
    const map: Record<string, { label: string; color: string }> = {
        'P0': { label: 'P0 · Critical', color: 'bg-red-100 text-red-800 border-red-200' },
        'P1': { label: 'P1 · High', color: 'bg-orange-100 text-orange-800 border-orange-200' },
        'P2': { label: 'P2 · Medium', color: 'bg-blue-100 text-blue-800 border-blue-200' },
        'P3': { label: 'P3 · Low', color: 'bg-slate-100 text-slate-600 border-slate-200' }
    };
    const entry = map[priority] || { label: priority, color: '' };
    return <Badge variant="outline" className={cn("text-xs border", entry.color)}>{entry.label}</Badge>;
};

// Format date
const formatDate = (date?: string | null) => {
    if (!date) return '-';
    return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const RiskDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { user, hasPermission } = useAuth();
    const { showToast } = useToast();

    const [risk, setRisk] = useState<Risk | null>(null);
    const [history, setHistory] = useState<StatusHistoryItem[]>([]);
    const [comments, setComments] = useState<Comment[]>([]);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);

    // Dialog states
    const [approveDialog, setApproveDialog] = useState(false);
    const [rejectDialog, setRejectDialog] = useState(false);
    const [acceptDialog, setAcceptDialog] = useState(false);
    const [respondDialog, setRespondDialog] = useState(false);
    const [validateDialog, setValidateDialog] = useState(false);

    // Form states
    const [rejectReason, setRejectReason] = useState('');
    const [acceptJustification, setAcceptJustification] = useState('');
    const [acceptConditions, setAcceptConditions] = useState('');
    const [acceptReviewDate, setAcceptReviewDate] = useState('');
    const [vendorResponseMessage, setVendorResponseMessage] = useState('');
    const [vendorRemediationPlan, setVendorRemediationPlan] = useState('');
    const [vendorTargetDate, setVendorTargetDate] = useState('');
    const [validationNotes, setValidationNotes] = useState('');
    const [newComment, setNewComment] = useState('');
    const [commentIsInternal, setCommentIsInternal] = useState(true);

    const canManageRisks = hasPermission('risks_manage');
    const canApproveRisks = hasPermission('risks_approve');
    const canRespondRisks = hasPermission('risks_respond');
    const isVendor = user?.role === 'Vendor';

    // Fetch risk details
    const fetchRisk = async () => {
        setLoading(true);
        try {
            const [riskRes, historyRes, commentsRes] = await Promise.all([
                api.get(`/risks/${id}`),
                api.get(`/risks/${id}/history`),
                api.get(`/risks/${id}/comments`)
            ]);
            setRisk(riskRes.data.data?.risk);
            setHistory(historyRes.data.data?.history || []);
            setComments(commentsRes.data.data?.comments || []);
        } catch (error: any) {
            showToast(error.response?.data?.message || 'Failed to load risk', 'error');
            navigate('/risks');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (id) fetchRisk();
    }, [id]);

    // Actions
    const handleApprove = async () => {
        setActionLoading(true);
        try {
            await api.post(`/risks/${id}/approve`);
            showToast('Risk approved and now visible to vendor', 'success');
            setApproveDialog(false);
            fetchRisk();
        } catch (error: any) {
            showToast(error.response?.data?.message || 'Failed to approve', 'error');
        } finally {
            setActionLoading(false);
        }
    };

    const handleReject = async () => {
        if (!rejectReason.trim()) {
            showToast('Rejection reason is required', 'error');
            return;
        }
        setActionLoading(true);
        try {
            await api.post(`/risks/${id}/reject`, { reason: rejectReason });
            showToast('Risk rejected', 'success');
            setRejectDialog(false);
            setRejectReason('');
            fetchRisk();
        } catch (error: any) {
            showToast(error.response?.data?.message || 'Failed to reject', 'error');
        } finally {
            setActionLoading(false);
        }
    };

    const handleAccept = async () => {
        if (acceptJustification.length < 50) {
            showToast('Justification must be at least 50 characters', 'error');
            return;
        }
        setActionLoading(true);
        try {
            await api.post(`/risks/${id}/accept`, {
                justification: acceptJustification,
                conditions: acceptConditions,
                reviewDate: acceptReviewDate || null
            });
            showToast('Risk formally accepted', 'success');
            setAcceptDialog(false);
            fetchRisk();
        } catch (error: any) {
            showToast(error.response?.data?.message || 'Failed to accept', 'error');
        } finally {
            setActionLoading(false);
        }
    };

    const handleVendorRespond = async () => {
        if (!vendorResponseMessage.trim()) {
            showToast('Response message is required', 'error');
            return;
        }
        setActionLoading(true);
        try {
            await api.post(`/risks/${id}/respond`, {
                responseMessage: vendorResponseMessage,
                remediationPlan: vendorRemediationPlan,
                targetCompletionDate: vendorTargetDate || null
            });
            showToast('Response submitted', 'success');
            setRespondDialog(false);
            fetchRisk();
        } catch (error: any) {
            showToast(error.response?.data?.message || 'Failed to submit response', 'error');
        } finally {
            setActionLoading(false);
        }
    };

    const handleMarkReadyForValidation = async () => {
        setActionLoading(true);
        try {
            await api.post(`/risks/${id}/ready-for-validation`);
            showToast('Marked as ready for validation', 'success');
            fetchRisk();
        } catch (error: any) {
            showToast(error.response?.data?.message || 'Failed to update', 'error');
        } finally {
            setActionLoading(false);
        }
    };

    const handleValidate = async () => {
        setActionLoading(true);
        try {
            await api.post(`/risks/${id}/validate`, { validationNotes });
            showToast('Risk validated and resolved', 'success');
            setValidateDialog(false);
            fetchRisk();
        } catch (error: any) {
            showToast(error.response?.data?.message || 'Failed to validate', 'error');
        } finally {
            setActionLoading(false);
        }
    };

    const handleAddComment = async () => {
        if (!newComment.trim()) return;
        try {
            await api.post(`/risks/${id}/comments`, {
                comment: newComment,
                isInternal: commentIsInternal
            });
            setNewComment('');
            fetchRisk();
        } catch (error: any) {
            showToast('Failed to add comment', 'error');
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">Loading risk details...</span>
                </div>
            </div>
        );
    }

    if (!risk) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="flex flex-col items-center gap-3">
                    <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center">
                        <AlertTriangle className="w-8 h-8 text-slate-400" />
                    </div>
                    <p className="font-medium text-slate-600">Risk not found</p>
                    <Button variant="outline" onClick={() => navigate('/risks')}>
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back to Risk Register
                    </Button>
                </div>
            </div>
        );
    }

    const currentStageIndex = getStageIndex(risk.currentStatus);

    // Risk level accent color
    const riskAccent = (() => {
        if (risk.riskLevel === 'Critical') return 'from-red-500 to-red-400';
        if (risk.riskLevel === 'High') return 'from-orange-500 to-orange-400';
        if (risk.riskLevel === 'Medium') return 'from-amber-500 to-amber-400';
        if (risk.riskLevel === 'Low') return 'from-emerald-500 to-emerald-400';
        return 'from-slate-400 to-slate-300';
    })();

    const tabStyle = "relative h-9 rounded-none border-b-2 border-b-transparent bg-transparent px-3 pb-2 pt-2 text-sm font-medium text-muted-foreground shadow-none transition-all duration-150 data-[state=active]:border-b-blue-600 data-[state=active]:bg-blue-50/60 data-[state=active]:text-blue-700 data-[state=active]:shadow-none hover:text-slate-600 hover:bg-slate-50";

    return (
        <div className="h-full flex flex-col bg-slate-50/70 dark:bg-slate-900/50">
            {/* Header Card */}
            <div className="bg-white border-b shadow-sm">
                {/* Risk Level Accent Bar */}
                <div className={cn("h-1 w-full bg-gradient-to-r", riskAccent)} />

                <Container className="py-4">
                    {/* Breadcrumbs */}
                    <div className="flex items-center gap-2 mb-3">
                        <Button variant="ghost" size="sm" onClick={() => navigate('/risks')} className="h-6 w-6 p-0 hover:bg-slate-100 rounded-full">
                            <ArrowLeft className="h-4 w-4 text-slate-500" />
                        </Button>
                        <div className="flex items-center text-xs text-muted-foreground">
                            <Link to="/risks" className="hover:text-slate-900 transition-colors">Risk Register</Link>
                            <ChevronRight className="h-3 w-3 mx-1" />
                            <span className="font-medium text-foreground">{risk.riskId}</span>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                        <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-2.5 flex-wrap">
                                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{risk.riskId}</h1>
                                <RiskLevelBadge level={risk.riskLevel} large />
                                {risk.isOverdue && (
                                    <Badge variant="destructive" className="text-xs animate-pulse">
                                        <Clock className="w-3 h-3 mr-1" />
                                        Overdue
                                    </Badge>
                                )}
                            </div>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                <div className="flex items-center gap-1.5" title="Vendor">
                                    <Building2 className="h-3.5 w-3.5" />
                                    {risk.vendorId?.name || 'Unassigned'}
                                </div>
                                {risk.riskTypeId && (
                                    <div className="flex items-center gap-1.5" title="Risk Type">
                                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: risk.riskTypeId.colorCode }} />
                                        <span style={{ color: risk.riskTypeId.colorCode }}>{risk.riskTypeId.name}</span>
                                    </div>
                                )}
                                <div className="flex items-center gap-1.5" title="Priority">
                                    <Tag className="h-3.5 w-3.5" />
                                    {risk.priority}
                                </div>
                            </div>
                        </div>

                        {/* Quick Stats + Action Buttons */}
                        <div className="flex items-center gap-2">
                            {/* Quick Stats */}
                            <div className="flex items-center gap-3 mr-3">
                                <div className="text-center px-3">
                                    <p className={cn("text-lg font-bold leading-none",
                                        risk.riskLevel === 'Critical' ? "text-red-600" :
                                        risk.riskLevel === 'High' ? "text-orange-600" :
                                        risk.riskLevel === 'Medium' ? "text-amber-600" : "text-green-600"
                                    )}>
                                        {risk.inherentRiskScore}
                                    </p>
                                    <p className="text-[10px] text-muted-foreground mt-0.5">Risk Score</p>
                                </div>
                                <div className="w-px h-8 bg-slate-200" />
                                <div className="text-center px-3">
                                    <p className={cn("text-lg font-bold leading-none",
                                        risk.isOverdue ? "text-red-600" : risk.daysOpen > 30 ? "text-orange-600" : "text-slate-900"
                                    )}>
                                        {risk.daysOpen}
                                    </p>
                                    <p className="text-[10px] text-muted-foreground mt-0.5">Days Open</p>
                                </div>
                            </div>

                            {/* Action Buttons */}
                            {canManageRisks && risk.adminApprovalStatus === 'Draft' && (
                                <Button size="sm" className="h-8 bg-blue-600 hover:bg-blue-700" onClick={async () => {
                                    setActionLoading(true);
                                    try {
                                        await api.post(`/risks/${id}/submit`);
                                        showToast('Risk submitted for admin approval', 'success');
                                        fetchRisk();
                                    } catch (error: any) {
                                        showToast(error.response?.data?.message || 'Failed to submit', 'error');
                                    } finally {
                                        setActionLoading(false);
                                    }
                                }} disabled={actionLoading}>
                                    {actionLoading ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Send className="w-3.5 h-3.5 mr-1.5" />}
                                    Submit for Approval
                                </Button>
                            )}
                            {canApproveRisks && risk.adminApprovalStatus === 'Pending Admin Review' && (
                                <>
                                    <Button variant="outline" size="sm" className="h-8 text-red-600 border-red-200 hover:bg-red-50" onClick={() => setRejectDialog(true)}>
                                        <XCircle className="w-3.5 h-3.5 mr-1.5" />
                                        Reject
                                    </Button>
                                    <Button size="sm" className="h-8 bg-green-600 hover:bg-green-700" onClick={() => setApproveDialog(true)}>
                                        <CheckCircle className="w-3.5 h-3.5 mr-1.5" />
                                        Approve
                                    </Button>
                                </>
                            )}
                            {canApproveRisks && risk.adminApprovalStatus === 'Approved' &&
                                !['Resolved', 'Accepted', 'Closed'].includes(risk.currentStatus) && (
                                    <Button variant="outline" size="sm" className="h-8" onClick={() => setAcceptDialog(true)}>
                                        <ThumbsUp className="w-3.5 h-3.5 mr-1.5" />
                                        Accept Risk
                                    </Button>
                                )}
                            {isVendor && risk.currentStatus === 'Awaiting Vendor Response' && (
                                <Button size="sm" className="h-8" onClick={() => setRespondDialog(true)}>
                                    <Send className="w-3.5 h-3.5 mr-1.5" />
                                    Respond
                                </Button>
                            )}
                            {isVendor && risk.currentStatus === 'In Remediation' && (
                                <Button size="sm" className="h-8" onClick={handleMarkReadyForValidation} disabled={actionLoading}>
                                    <CheckCircle className="w-3.5 h-3.5 mr-1.5" />
                                    Ready for Validation
                                </Button>
                            )}
                            {canManageRisks && risk.currentStatus === 'Pending Validation' && (
                                <Button size="sm" className="h-8 bg-green-600 hover:bg-green-700" onClick={() => setValidateDialog(true)}>
                                    <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                                    Validate & Resolve
                                </Button>
                            )}
                            {canManageRisks && !isVendor && (
                                <Button variant="outline" size="sm" className="h-8 bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200" onClick={() => navigate(`/risks/${id}/edit`)}>
                                    <Edit className="h-3.5 w-3.5 mr-1.5" />
                                    Edit
                                </Button>
                            )}
                            <RiskGuideDialog
                                trigger={
                                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-blue-600 hover:bg-blue-50 transition-colors" title="How Risk Register works">
                                        <HelpCircle className="h-4 w-4" />
                                    </Button>
                                }
                            />
                        </div>
                    </div>
                </Container>
            </div>

            {/* Main Content */}
            <Container className="py-3 flex-1 flex flex-col min-h-0">
                <VStack gap={3} className="h-full">

                    {/* Risk Flow Visualization */}
                    <Card className="shrink-0 shadow-sm">
                        <CardContent className="py-4">
                            <div className="flex items-center justify-between px-4">
                                {RISK_STAGES.map((stage, index) => {
                                    const Icon = stage.icon;
                                    const mappedStage = STATUS_TO_STAGE[risk.currentStatus] || 'Identified';
                                    const isActive = stage.key === mappedStage;
                                    const isPast = index < currentStageIndex ||
                                        (stage.terminal && ['Resolved', 'Accepted', 'Closed'].includes(risk.currentStatus));
                                    const isFuture = index > currentStageIndex && !isPast;
                                    // Show sub-status when the actual status differs from the stage key
                                    const showSubStatus = isActive && risk.currentStatus !== stage.key;

                                    return (
                                        <React.Fragment key={stage.key}>
                                            <div className="flex flex-col items-center">
                                                <div className={cn(
                                                    "w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300",
                                                    isActive && "bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-200",
                                                    isPast && !isActive && "bg-green-500 border-green-500 text-white",
                                                    isFuture && "border-slate-200 text-slate-300 bg-white"
                                                )}>
                                                    <Icon className="w-5 h-5" />
                                                </div>
                                                <span className={cn(
                                                    "text-[11px] mt-2 text-center max-w-[90px] leading-tight",
                                                    isActive && "font-semibold text-blue-700",
                                                    isPast && !isActive && "font-medium text-green-700",
                                                    isFuture && "text-slate-400"
                                                )}>
                                                    {stage.label}
                                                </span>
                                                {showSubStatus && (
                                                    <span className="text-[9px] text-blue-500 font-medium mt-0.5 text-center max-w-[90px] leading-tight">
                                                        ({risk.currentStatus})
                                                    </span>
                                                )}
                                            </div>
                                            {index < RISK_STAGES.length - 1 && !stage.terminal && (
                                                <div className={cn(
                                                    "flex-1 h-0.5 mx-3 rounded-full transition-colors",
                                                    index < currentStageIndex ? "bg-green-400" : "bg-slate-200"
                                                )} />
                                            )}
                                        </React.Fragment>
                                    );
                                })}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Approval Status Banner */}
                    {!isVendor && (
                        <div className={cn(
                            "flex items-center justify-between px-4 py-2.5 rounded-lg border-l-4 bg-white border shadow-sm shrink-0",
                            risk.adminApprovalStatus === 'Draft' && "border-l-gray-400",
                            risk.adminApprovalStatus === 'Pending Admin Review' && "border-l-amber-500",
                            risk.adminApprovalStatus === 'Approved' && "border-l-green-500",
                            risk.adminApprovalStatus === 'Rejected' && "border-l-red-500"
                        )}>
                            <div className="flex items-center gap-3">
                                <Shield className="w-4 h-4 text-muted-foreground" />
                                <div>
                                    <p className="text-sm font-medium">Approval: {risk.adminApprovalStatus}</p>
                                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                                        {risk.visibleToVendor ? <><Eye className="w-3 h-3" /> Visible to vendor</> : <><EyeOff className="w-3 h-3" /> Not visible to vendor</>}
                                    </p>
                                </div>
                            </div>
                            {risk.approvalDetails?.rejectionReason && (
                                <div className="text-xs text-red-600 bg-red-50 px-3 py-1 rounded-md border border-red-200 max-w-[300px] truncate">
                                    Reason: {risk.approvalDetails.rejectionReason}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Main Content Tabs */}
                    <Tabs defaultValue="details" className="flex-1 flex flex-col min-h-0 space-y-2">
                        <TabsList className="w-full justify-start rounded-none border-b bg-transparent p-0 h-auto shrink-0">
                            <TabsTrigger value="details" className={tabStyle}>
                                <LayoutDashboard className="w-4 h-4 mr-2" />
                                Details
                            </TabsTrigger>
                            <TabsTrigger value="history" className={tabStyle}>
                                <History className="w-4 h-4 mr-2" />
                                History
                                {history.length > 0 && (
                                    <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">
                                        {history.length}
                                    </span>
                                )}
                            </TabsTrigger>
                            <TabsTrigger value="comments" className={tabStyle}>
                                <MessageSquare className="w-4 h-4 mr-2" />
                                Comments
                                {comments.length > 0 && (
                                    <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">
                                        {comments.length}
                                    </span>
                                )}
                            </TabsTrigger>
                            <TabsTrigger value="remediation" className={tabStyle}>
                                <ShieldAlert className="w-4 h-4 mr-2" />
                                Remediation
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="details" className="flex-1 min-h-0 mt-2 overflow-y-auto pb-10">
                            <div className="flex gap-5 h-full">
                                {/* LEFT PANEL - Main Content */}
                                <div className="flex-1 min-w-0 space-y-4">
                                    {/* Description */}
                                    <Card className="shadow-sm">
                                        <CardHeader className="pb-2">
                                            <CardTitle className="text-sm flex items-center gap-2 text-slate-700">
                                                <FileText className="h-4 w-4 text-blue-500" />
                                                Description
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent>
                                            <p className="text-sm text-slate-600 whitespace-pre-wrap leading-relaxed">{risk.description}</p>
                                        </CardContent>
                                    </Card>

                                    {/* Risk Assessment Grid */}
                                    <Card className="shadow-sm">
                                        <CardHeader className="pb-2">
                                            <CardTitle className="text-sm flex items-center gap-2 text-slate-700">
                                                <Gauge className="h-4 w-4 text-orange-500" />
                                                Risk Assessment
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent>
                                            <div className="grid grid-cols-3 gap-3">
                                                <div className={cn(
                                                    "p-4 rounded-lg text-center border",
                                                    risk.impact >= 4 ? "bg-red-50/50 border-red-200" :
                                                    risk.impact >= 3 ? "bg-amber-50/50 border-amber-200" : "bg-slate-50 border-slate-200"
                                                )}>
                                                    <div className="text-3xl font-bold text-slate-900">{risk.impact}</div>
                                                    <div className="text-[11px] text-muted-foreground mt-1 font-medium uppercase tracking-wider">Impact</div>
                                                </div>
                                                <div className={cn(
                                                    "p-4 rounded-lg text-center border",
                                                    risk.likelihood >= 4 ? "bg-red-50/50 border-red-200" :
                                                    risk.likelihood >= 3 ? "bg-amber-50/50 border-amber-200" : "bg-slate-50 border-slate-200"
                                                )}>
                                                    <div className="text-3xl font-bold text-slate-900">{risk.likelihood}</div>
                                                    <div className="text-[11px] text-muted-foreground mt-1 font-medium uppercase tracking-wider">Likelihood</div>
                                                </div>
                                                <div className={cn(
                                                    "p-4 rounded-lg text-center border",
                                                    risk.riskLevel === 'Critical' ? "bg-red-50 border-red-300" :
                                                    risk.riskLevel === 'High' ? "bg-orange-50 border-orange-300" :
                                                    risk.riskLevel === 'Medium' ? "bg-amber-50 border-amber-300" : "bg-emerald-50 border-emerald-300"
                                                )}>
                                                    <div className={cn("text-3xl font-bold",
                                                        risk.riskLevel === 'Critical' ? "text-red-600" :
                                                        risk.riskLevel === 'High' ? "text-orange-600" :
                                                        risk.riskLevel === 'Medium' ? "text-amber-600" : "text-emerald-600"
                                                    )}>{risk.inherentRiskScore}</div>
                                                    <div className="text-[11px] text-muted-foreground mt-1 font-medium uppercase tracking-wider">Score</div>
                                                </div>
                                            </div>
                                            {risk.residualRiskScore != null && risk.residualRiskScore > 0 && (
                                                <div className="mt-3 pt-3 border-t flex items-center justify-between">
                                                    <span className="text-sm text-muted-foreground">Residual Risk</span>
                                                    <div className="flex items-center gap-2">
                                                        <RiskLevelBadge level={risk.residualRiskLevel || 'Low'} />
                                                        <span className="text-sm font-semibold">{risk.residualRiskScore}</span>
                                                    </div>
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>

                                    {/* Recommended Remediation */}
                                    {risk.recommendedRemediation && (
                                        <Card className="shadow-sm">
                                            <CardHeader className="pb-2">
                                                <CardTitle className="text-sm flex items-center gap-2 text-slate-700">
                                                    <Target className="h-4 w-4 text-purple-500" />
                                                    Recommended Remediation
                                                </CardTitle>
                                            </CardHeader>
                                            <CardContent>
                                                <p className="text-sm text-slate-600 whitespace-pre-wrap">{risk.recommendedRemediation}</p>
                                            </CardContent>
                                        </Card>
                                    )}

                                    {/* Vendor Response */}
                                    {risk.vendorResponse?.responseMessage && (
                                        <Card className="shadow-sm border-l-4 border-l-blue-400">
                                            <CardHeader className="pb-2">
                                                <CardTitle className="text-sm flex items-center gap-2 text-slate-700">
                                                    <Send className="h-4 w-4 text-blue-500" />
                                                    Vendor Response
                                                </CardTitle>
                                                <CardDescription className="text-xs">
                                                    By {risk.vendorResponse.respondedBy?.name} on {formatDate(risk.vendorResponse.respondedAt)}
                                                </CardDescription>
                                            </CardHeader>
                                            <CardContent className="space-y-3">
                                                <div>
                                                    <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-1">Response</p>
                                                    <p className="text-sm text-slate-600">{risk.vendorResponse.responseMessage}</p>
                                                </div>
                                                {risk.vendorResponse.remediationPlan && (
                                                    <div>
                                                        <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-1">Plan</p>
                                                        <p className="text-sm text-slate-600 whitespace-pre-wrap">{risk.vendorResponse.remediationPlan}</p>
                                                    </div>
                                                )}
                                            </CardContent>
                                        </Card>
                                    )}

                                    {/* Acceptance Details */}
                                    {risk.acceptance?.isAccepted && (
                                        <Card className="shadow-sm border-l-4 border-l-indigo-400">
                                            <CardHeader className="pb-2">
                                                <CardTitle className="text-sm flex items-center gap-2 text-slate-700">
                                                    <ThumbsUp className="h-4 w-4 text-indigo-500" />
                                                    Risk Acceptance
                                                </CardTitle>
                                                <CardDescription className="text-xs">
                                                    By {risk.acceptance.acceptedBy?.name} on {formatDate(risk.acceptance.acceptedAt)}
                                                </CardDescription>
                                            </CardHeader>
                                            <CardContent className="space-y-3">
                                                <div>
                                                    <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-1">Justification</p>
                                                    <p className="text-sm text-slate-600 whitespace-pre-wrap">{risk.acceptance.justification}</p>
                                                </div>
                                                {risk.acceptance.conditions && (
                                                    <div>
                                                        <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-1">Conditions</p>
                                                        <p className="text-sm text-slate-600">{risk.acceptance.conditions}</p>
                                                    </div>
                                                )}
                                                {risk.acceptance.reviewDate && (
                                                    <div className="flex items-center gap-2 text-sm">
                                                        <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                                                        <span className="text-muted-foreground">Review by:</span>
                                                        <span className="font-medium">{formatDate(risk.acceptance.reviewDate)}</span>
                                                    </div>
                                                )}
                                            </CardContent>
                                        </Card>
                                    )}
                                </div>

                                {/* RIGHT SIDEBAR */}
                                <div className="w-[300px] min-w-[280px] max-w-[320px] space-y-4 shrink-0">
                                    {/* Classification */}
                                    <Card className="shadow-sm">
                                        <CardHeader className="pb-2">
                                            <CardTitle className="text-sm flex items-center gap-2 text-slate-700">
                                                <Tag className="h-4 w-4 text-blue-500" />
                                                Classification
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="space-y-2.5">
                                            <div className="flex justify-between items-center text-sm">
                                                <span className="text-muted-foreground">Type</span>
                                                <span className="font-medium" style={{ color: risk.riskTypeId?.colorCode }}>{risk.riskTypeId?.name || '-'}</span>
                                            </div>
                                            <Separator />
                                            <div className="flex justify-between items-center text-sm">
                                                <span className="text-muted-foreground">Category</span>
                                                <span className="text-right max-w-[150px] truncate">{risk.riskCategoryId?.name || 'Uncategorized'}</span>
                                            </div>
                                            <Separator />
                                            <div className="flex justify-between items-center text-sm">
                                                <span className="text-muted-foreground">Source</span>
                                                <span>{risk.sourceType}</span>
                                            </div>
                                            <Separator />
                                            <div className="flex justify-between items-center text-sm">
                                                <span className="text-muted-foreground">Treatment</span>
                                                <Badge variant="outline" className="text-xs">{risk.riskTreatment}</Badge>
                                            </div>
                                            <Separator />
                                            <div className="flex justify-between items-center text-sm">
                                                <span className="text-muted-foreground">Priority</span>
                                                <PriorityBadge priority={risk.priority} />
                                            </div>
                                            {risk.assessmentId && (
                                                <>
                                                    <Separator />
                                                    <div className="flex justify-between items-center text-sm">
                                                        <span className="text-muted-foreground">Assessment</span>
                                                        <Link to={`/assessments/${risk.assessmentId._id}`} className="text-blue-600 hover:underline flex items-center gap-1 text-xs truncate max-w-[140px]">
                                                            {risk.assessmentId.name}
                                                            <ExternalLink className="w-3 h-3 shrink-0" />
                                                        </Link>
                                                    </div>
                                                </>
                                            )}
                                        </CardContent>
                                    </Card>

                                    {/* People */}
                                    <Card className="shadow-sm">
                                        <CardHeader className="pb-2">
                                            <CardTitle className="text-sm flex items-center gap-2 text-slate-700">
                                                <UserCircle className="h-4 w-4 text-green-500" />
                                                People
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="space-y-3">
                                            <div className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50/50 border border-slate-100">
                                                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-700">
                                                    {risk.vendorId?.name?.[0] || 'V'}
                                                </div>
                                                <div>
                                                    <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">Vendor</p>
                                                    <p className="text-sm font-medium text-slate-700">{risk.vendorId?.name || '-'}</p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50/50 border border-slate-100">
                                                <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-xs font-bold text-emerald-700">
                                                    {risk.raisedBy?.name?.[0] || 'R'}
                                                </div>
                                                <div>
                                                    <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">Raised By</p>
                                                    <p className="text-sm font-medium text-slate-700">{risk.raisedBy?.name || '-'}</p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50/50 border border-slate-100">
                                                <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center text-xs font-bold text-purple-700">
                                                    {risk.riskOwnerId?.name?.[0] || '-'}
                                                </div>
                                                <div>
                                                    <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">Risk Owner</p>
                                                    <p className="text-sm font-medium text-slate-700">{risk.riskOwnerId?.name || 'Not assigned'}</p>
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>

                                    {/* Timeline */}
                                    <Card className="shadow-sm">
                                        <CardHeader className="pb-2">
                                            <CardTitle className="text-sm flex items-center gap-2 text-slate-700">
                                                <CalendarDays className="h-4 w-4 text-amber-500" />
                                                Timeline
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="space-y-2.5">
                                            <div className="flex justify-between items-center text-sm">
                                                <span className="text-muted-foreground">Identified</span>
                                                <span className="font-medium">{formatDate(risk.identifiedDate)}</span>
                                            </div>
                                            <Separator />
                                            <div className="flex justify-between items-center text-sm">
                                                <span className="text-muted-foreground">Target Date</span>
                                                <span className={cn("font-medium", risk.isOverdue && "text-red-600")}>
                                                    {formatDate(risk.targetDate)}
                                                </span>
                                            </div>
                                            <Separator />
                                            <div className="flex justify-between items-center text-sm">
                                                <span className="text-muted-foreground">Days Open</span>
                                                <span className={cn("font-bold tabular-nums", risk.isOverdue && "text-red-600")}>
                                                    {risk.daysOpen}
                                                </span>
                                            </div>
                                            {risk.closedDate && (
                                                <>
                                                    <Separator />
                                                    <div className="flex justify-between items-center text-sm">
                                                        <span className="text-muted-foreground">Closed</span>
                                                        <span className="font-medium text-green-700">{formatDate(risk.closedDate)}</span>
                                                    </div>
                                                </>
                                            )}
                                        </CardContent>
                                    </Card>
                                </div>
                            </div>
                        </TabsContent>

                        {/* History Tab */}
                        <TabsContent value="history" className="mt-2 overflow-y-auto pb-10">
                            <Card className="shadow-sm">
                                <CardContent className="pt-6">
                                    {history.length === 0 ? (
                                        <div className="flex flex-col items-center gap-3 py-12">
                                            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center">
                                                <History className="w-6 h-6 text-slate-400" />
                                            </div>
                                            <p className="text-sm text-muted-foreground">No history available</p>
                                        </div>
                                    ) : (
                                        <div className="relative">
                                            <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gradient-to-b from-blue-200 to-slate-100" />
                                            <div className="space-y-4">
                                                {history.map((item, i) => (
                                                    <div key={item._id} className="relative pl-10">
                                                        <div className={cn(
                                                            "absolute left-2.5 w-3.5 h-3.5 rounded-full border-2 border-white",
                                                            i === 0 ? "bg-blue-500" : "bg-slate-300"
                                                        )} />
                                                        <div className="bg-white rounded-lg p-4 border shadow-sm hover:shadow transition-shadow">
                                                            <div className="flex items-center justify-between mb-2">
                                                                <div className="flex items-center gap-2">
                                                                    <Badge variant="outline" className="text-xs">{item.fromStatus}</Badge>
                                                                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                                                                    <Badge variant="outline" className="text-xs font-semibold">{item.toStatus}</Badge>
                                                                </div>
                                                                <span className="text-[11px] text-muted-foreground">
                                                                    {new Date(item.createdAt).toLocaleString()}
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                                                <User className="w-3 h-3" />
                                                                {item.changedBy?.name || 'System'}
                                                            </div>
                                                            {item.reason && (
                                                                <p className="text-sm mt-2 text-slate-600 bg-slate-50 rounded px-3 py-2">{item.reason}</p>
                                                            )}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </TabsContent>

                        {/* Comments Tab */}
                        <TabsContent value="comments" className="mt-2 overflow-y-auto pb-10">
                            <Card className="shadow-sm">
                                <CardContent className="pt-6 space-y-4">
                                    {/* Add Comment */}
                                    <div className="bg-slate-50 rounded-lg p-4 border border-slate-100">
                                        <Textarea
                                            placeholder="Add a comment..."
                                            value={newComment}
                                            onChange={(e) => setNewComment(e.target.value)}
                                            className="bg-white min-h-[80px] mb-3"
                                        />
                                        <div className="flex items-center justify-between">
                                            {!isVendor && (
                                                <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer hover:text-slate-600 transition-colors">
                                                    <input
                                                        type="checkbox"
                                                        checked={commentIsInternal}
                                                        onChange={(e) => setCommentIsInternal(e.target.checked)}
                                                        className="rounded"
                                                    />
                                                    <EyeOff className="w-3.5 h-3.5" />
                                                    Internal Only
                                                </label>
                                            )}
                                            <Button size="sm" onClick={handleAddComment} disabled={!newComment.trim()} className="h-8">
                                                <Send className="w-3.5 h-3.5 mr-1.5" />
                                                Post Comment
                                            </Button>
                                        </div>
                                    </div>

                                    <Separator />

                                    {/* Comments List */}
                                    {comments.length === 0 ? (
                                        <div className="flex flex-col items-center gap-3 py-12">
                                            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center">
                                                <MessageSquare className="w-6 h-6 text-slate-400" />
                                            </div>
                                            <p className="text-sm text-muted-foreground">No comments yet. Start the conversation.</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            {comments.map((comment) => (
                                                <div key={comment._id} className={cn(
                                                    "p-4 rounded-lg border transition-shadow hover:shadow-sm",
                                                    comment.isInternal
                                                        ? "bg-amber-50/50 border-amber-200"
                                                        : "bg-white border-slate-200"
                                                )}>
                                                    <div className="flex items-center justify-between mb-2">
                                                        <div className="flex items-center gap-2">
                                                            <div className={cn(
                                                                "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold",
                                                                comment.isInternal ? "bg-amber-200 text-amber-800" : "bg-blue-100 text-blue-700"
                                                            )}>
                                                                {comment.createdBy?.name?.[0] || 'U'}
                                                            </div>
                                                            <span className="font-medium text-sm">{comment.createdBy?.name}</span>
                                                            <span className="text-[10px] text-muted-foreground">{comment.createdBy?.role}</span>
                                                            {comment.isInternal && (
                                                                <Badge variant="outline" className="text-[10px] bg-amber-100 text-amber-700 border-amber-200">
                                                                    <EyeOff className="w-2.5 h-2.5 mr-1" />
                                                                    Internal
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <span className="text-[11px] text-muted-foreground">
                                                            {new Date(comment.createdAt).toLocaleString()}
                                                        </span>
                                                    </div>
                                                    <p className="text-sm text-slate-600 leading-relaxed">{comment.comment}</p>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </TabsContent>

                        <TabsContent value="remediation" className="mt-2 overflow-y-auto pb-10">
                            <RiskRemediationTab risk={risk} onRefresh={fetchRisk} />
                        </TabsContent>
                    </Tabs>
                </VStack>
            </Container>

            {/* Approve Dialog */}
            <Dialog open={approveDialog} onOpenChange={setApproveDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Approve Risk</DialogTitle>
                        <DialogDescription>
                            This will make the risk visible to the vendor. They will be notified.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setApproveDialog(false)}>Cancel</Button>
                        <Button className="bg-green-600 hover:bg-green-700" onClick={handleApprove} disabled={actionLoading}>
                            {actionLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Approve
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Reject Dialog */}
            <Dialog open={rejectDialog} onOpenChange={setRejectDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Reject Risk</DialogTitle>
                        <DialogDescription>
                            Provide a reason for rejection. The assessor will be notified.
                        </DialogDescription>
                    </DialogHeader>
                    <Textarea
                        placeholder="Rejection reason..."
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        className="min-h-[100px]"
                    />
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setRejectDialog(false)}>Cancel</Button>
                        <Button variant="destructive" onClick={handleReject} disabled={actionLoading}>
                            {actionLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Reject
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Accept Dialog */}
            <Dialog open={acceptDialog} onOpenChange={setAcceptDialog}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Accept Risk</DialogTitle>
                        <DialogDescription>
                            Formally accept this risk without remediation. Justification is required.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div>
                            <Label>Justification (min 50 characters) *</Label>
                            <Textarea
                                placeholder="Provide detailed justification for accepting this risk..."
                                value={acceptJustification}
                                onChange={(e) => setAcceptJustification(e.target.value)}
                                className="min-h-[100px] mt-1"
                            />
                            <p className="text-xs text-muted-foreground mt-1">
                                {acceptJustification.length}/50 characters
                            </p>
                        </div>
                        <div>
                            <Label>Conditions (optional)</Label>
                            <Textarea
                                placeholder="Any conditions for this acceptance..."
                                value={acceptConditions}
                                onChange={(e) => setAcceptConditions(e.target.value)}
                                className="mt-1"
                            />
                        </div>
                        <div>
                            <Label>Review Date (optional)</Label>
                            <Input
                                type="date"
                                value={acceptReviewDate}
                                onChange={(e) => setAcceptReviewDate(e.target.value)}
                                className="mt-1"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setAcceptDialog(false)}>Cancel</Button>
                        <Button onClick={handleAccept} disabled={actionLoading || acceptJustification.length < 50}>
                            {actionLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Accept Risk
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Vendor Respond Dialog */}
            <Dialog open={respondDialog} onOpenChange={setRespondDialog}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Respond to Risk</DialogTitle>
                        <DialogDescription>
                            Provide your response and remediation plan.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div>
                            <Label>Response Message *</Label>
                            <Textarea
                                placeholder="Your response to this risk..."
                                value={vendorResponseMessage}
                                onChange={(e) => setVendorResponseMessage(e.target.value)}
                                className="min-h-[80px] mt-1"
                            />
                        </div>
                        <div>
                            <Label>Remediation Plan</Label>
                            <Textarea
                                placeholder="Describe your plan to address this risk..."
                                value={vendorRemediationPlan}
                                onChange={(e) => setVendorRemediationPlan(e.target.value)}
                                className="min-h-[100px] mt-1"
                            />
                        </div>
                        <div>
                            <Label>Target Completion Date</Label>
                            <Input
                                type="date"
                                value={vendorTargetDate}
                                onChange={(e) => setVendorTargetDate(e.target.value)}
                                className="mt-1"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setRespondDialog(false)}>Cancel</Button>
                        <Button onClick={handleVendorRespond} disabled={actionLoading || !vendorResponseMessage.trim()}>
                            {actionLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Submit Response
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Validate Dialog */}
            <Dialog open={validateDialog} onOpenChange={setValidateDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Validate & Resolve Risk</DialogTitle>
                        <DialogDescription>
                            Confirm that the vendor's fix is adequate and resolve this risk.
                        </DialogDescription>
                    </DialogHeader>
                    <Textarea
                        placeholder="Validation notes..."
                        value={validationNotes}
                        onChange={(e) => setValidationNotes(e.target.value)}
                        className="min-h-[100px]"
                    />
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setValidateDialog(false)}>Cancel</Button>
                        <Button className="bg-green-600 hover:bg-green-700" onClick={handleValidate} disabled={actionLoading}>
                            {actionLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Validate & Resolve
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default RiskDetail;
