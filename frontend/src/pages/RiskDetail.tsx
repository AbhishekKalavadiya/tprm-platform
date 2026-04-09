/**
 * =============================================================================
 * Risk Detail Page
 * =============================================================================
 * 
 * Full risk detail view with:
 * - Risk flow visualization (lifecycle stepper)
 * - Status history timeline
 * - Complete risk information
 * - Role-based action buttons
 * - Comments section
 */

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import RiskRemediationTab from '../components/RiskRemediationTab';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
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
    ExternalLink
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

// Risk Flow Stages
const RISK_STAGES = [
    { key: 'Identified', label: 'Identified', icon: Circle },
    { key: 'Awaiting Vendor Response', label: 'Awaiting Response', icon: Clock },
    { key: 'In Remediation', label: 'In Remediation', icon: AlertCircle },
    { key: 'Pending Validation', label: 'Pending Validation', icon: CheckCircle2 },
    { key: 'Resolved', label: 'Resolved', icon: CheckCircle, terminal: true },
    { key: 'Accepted', label: 'Accepted', icon: ThumbsUp, terminal: true }
];

// Helper to get stage index
const getStageIndex = (status: string) => {
    const idx = RISK_STAGES.findIndex(s => s.key === status);
    return idx >= 0 ? idx : 0;
};

// Risk Level Badge
const RiskLevelBadge: React.FC<{ level: string; large?: boolean }> = ({ level, large }) => {
    const colorMap: Record<string, string> = {
        'Critical': 'bg-red-500 text-white',
        'High': 'bg-orange-500 text-white',
        'Medium': 'bg-yellow-500 text-black',
        'Low': 'bg-green-500 text-white'
    };
    return (
        <Badge className={cn(colorMap[level] || 'bg-gray-500', large && 'text-lg px-4 py-1')}>
            {level}
        </Badge>
    );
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
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    if (!risk) {
        return (
            <div className="text-center py-10">
                <AlertTriangle className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">Risk not found</p>
                <Button variant="outline" className="mt-4" onClick={() => navigate('/risks')}>
                    Back to Risk Register
                </Button>
            </div>
        );
    }

    const currentStageIndex = getStageIndex(risk.currentStatus);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-start justify-between">
                <div className="space-y-1">
                    <Button variant="ghost" size="sm" onClick={() => navigate('/risks')} className="mb-2">
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back to Register
                    </Button>
                    <div className="flex items-center gap-3">
                        <h1 className="text-2xl font-bold">{risk.riskId}</h1>
                        <RiskLevelBadge level={risk.riskLevel} large />
                        {risk.isOverdue && (
                            <Badge variant="destructive">Overdue</Badge>
                        )}
                    </div>
                    <h2 className="text-xl text-muted-foreground">{risk.title}</h2>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2">
                    {canApproveRisks && risk.adminApprovalStatus === 'Pending Admin Review' && (
                        <>
                            <Button variant="outline" onClick={() => setRejectDialog(true)}>
                                <XCircle className="w-4 h-4 mr-2" />
                                Reject
                            </Button>
                            <Button onClick={() => setApproveDialog(true)}>
                                <CheckCircle className="w-4 h-4 mr-2" />
                                Approve
                            </Button>
                        </>
                    )}
                    {canApproveRisks && risk.adminApprovalStatus === 'Approved' &&
                        !['Resolved', 'Accepted', 'Closed'].includes(risk.currentStatus) && (
                            <Button variant="outline" onClick={() => setAcceptDialog(true)}>
                                <ThumbsUp className="w-4 h-4 mr-2" />
                                Accept Risk
                            </Button>
                        )}
                    {isVendor && risk.currentStatus === 'Awaiting Vendor Response' && (
                        <Button onClick={() => setRespondDialog(true)}>
                            <Send className="w-4 h-4 mr-2" />
                            Respond
                        </Button>
                    )}
                    {isVendor && risk.currentStatus === 'In Remediation' && (
                        <Button onClick={handleMarkReadyForValidation} disabled={actionLoading}>
                            <CheckCircle className="w-4 h-4 mr-2" />
                            Mark Ready for Validation
                        </Button>
                    )}
                    {canManageRisks && risk.currentStatus === 'Pending Validation' && (
                        <Button onClick={() => setValidateDialog(true)}>
                            <CheckCircle2 className="w-4 h-4 mr-2" />
                            Validate & Resolve
                        </Button>
                    )}
                    {canManageRisks && !isVendor && (
                        <Button variant="outline" onClick={() => navigate(`/risks/${id}/edit`)}>
                            <Edit className="w-4 h-4 mr-2" />
                            Edit
                        </Button>
                    )}
                </div>
            </div>

            {/* Risk Flow Visualization */}
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="text-lg">Risk Lifecycle</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center justify-between">
                        {RISK_STAGES.map((stage, index) => {
                            const Icon = stage.icon;
                            const isActive = stage.key === risk.currentStatus;
                            const isPast = index < currentStageIndex ||
                                (stage.terminal && ['Resolved', 'Accepted'].includes(risk.currentStatus));
                            const isFuture = index > currentStageIndex && !isPast;

                            return (
                                <React.Fragment key={stage.key}>
                                    <div className="flex flex-col items-center">
                                        <div className={cn(
                                            "w-10 h-10 rounded-full flex items-center justify-center border-2 transition-colors",
                                            isActive && "bg-primary border-primary text-white",
                                            isPast && !isActive && "bg-green-500 border-green-500 text-white",
                                            isFuture && "border-muted-foreground/30 text-muted-foreground/30"
                                        )}>
                                            <Icon className="w-5 h-5" />
                                        </div>
                                        <span className={cn(
                                            "text-xs mt-2 text-center max-w-[80px]",
                                            isActive && "font-semibold text-primary",
                                            isFuture && "text-muted-foreground/50"
                                        )}>
                                            {stage.label}
                                        </span>
                                    </div>
                                    {index < RISK_STAGES.length - 1 && !stage.terminal && (
                                        <div className={cn(
                                            "flex-1 h-0.5 mx-2",
                                            index < currentStageIndex ? "bg-green-500" : "bg-muted-foreground/20"
                                        )} />
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </div>
                </CardContent>
            </Card>

            {/* Approval Status */}
            {!isVendor && (
                <Card className={cn(
                    "border-l-4",
                    risk.adminApprovalStatus === 'Draft' && "border-l-gray-500",
                    risk.adminApprovalStatus === 'Pending Admin Review' && "border-l-amber-500",
                    risk.adminApprovalStatus === 'Approved' && "border-l-green-500",
                    risk.adminApprovalStatus === 'Rejected' && "border-l-red-500"
                )}>
                    <CardContent className="py-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <Shield className="w-5 h-5 text-muted-foreground" />
                                <div>
                                    <p className="font-medium">Approval Status: {risk.adminApprovalStatus}</p>
                                    <p className="text-sm text-muted-foreground">
                                        {risk.visibleToVendor ? 'Visible to vendor' : 'Not visible to vendor'}
                                    </p>
                                </div>
                            </div>
                            {risk.approvalDetails?.rejectionReason && (
                                <div className="text-sm text-red-500">
                                    Rejection reason: {risk.approvalDetails.rejectionReason}
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Main Content Tabs */}
            <Tabs defaultValue="details">
                <TabsList>
                    <TabsTrigger value="details">
                        <FileText className="w-4 h-4 mr-2" />
                        Details
                    </TabsTrigger>
                    <TabsTrigger value="history">
                        <History className="w-4 h-4 mr-2" />
                        History ({history.length})
                    </TabsTrigger>
                    <TabsTrigger value="comments">
                        <MessageSquare className="w-4 h-4 mr-2" />
                        Comments ({comments.length})
                    </TabsTrigger>
                    <TabsTrigger value="remediation">
                        <AlertTriangle className="w-4 h-4 mr-2" />
                        Remediation
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="details" className="space-y-4 mt-4">
                    {/* Risk Information Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Left Column */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Classification</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Type</span>
                                    <span style={{ color: risk.riskTypeId?.colorCode }}>
                                        {risk.riskTypeId?.name || '-'}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Category</span>
                                    <span>{risk.riskCategoryId?.name || '-'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Source</span>
                                    <span>{risk.sourceType}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Treatment</span>
                                    <Badge variant="outline">{risk.riskTreatment}</Badge>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Priority</span>
                                    <Badge variant="outline">{risk.priority}</Badge>
                                </div>
                                {risk.assessmentId && (
                                    <div className="flex justify-between items-center">
                                        <span className="text-muted-foreground">Assessment</span>
                                        <Link to={`/assessments/${risk.assessmentId._id}`} className="text-primary hover:underline flex items-center gap-1 text-right truncate max-w-[150px]">
                                            {risk.assessmentId.name}
                                            <ExternalLink className="w-3 h-3" />
                                        </Link>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Right Column - Assessment */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Risk Assessment</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div className="grid grid-cols-3 gap-2 text-center">
                                    <div className="p-3 rounded bg-muted">
                                        <div className="text-2xl font-bold">{risk.impact}</div>
                                        <div className="text-xs text-muted-foreground">Impact</div>
                                    </div>
                                    <div className="p-3 rounded bg-muted">
                                        <div className="text-2xl font-bold">{risk.likelihood}</div>
                                        <div className="text-xs text-muted-foreground">Likelihood</div>
                                    </div>
                                    <div className="p-3 rounded bg-muted">
                                        <div className="text-2xl font-bold">{risk.inherentRiskScore}</div>
                                        <div className="text-xs text-muted-foreground">Score</div>
                                    </div>
                                </div>
                                {risk.residualRiskScore && (
                                    <>
                                        <Separator />
                                        <div className="text-sm">
                                            <span className="text-muted-foreground">Residual Risk: </span>
                                            <RiskLevelBadge level={risk.residualRiskLevel || 'Low'} />
                                            <span className="ml-2">({risk.residualRiskScore})</span>
                                        </div>
                                    </>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Vendor & Dates */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Vendor & Ownership</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Vendor</span>
                                    <span className="font-medium">{risk.vendorId?.name || '-'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Raised By</span>
                                    <span>{risk.raisedBy?.name || '-'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Risk Owner</span>
                                    <span>{risk.riskOwnerId?.name || '-'}</span>
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Dates & Timeline</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Identified</span>
                                    <span>{new Date(risk.identifiedDate).toLocaleDateString()}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Target Date</span>
                                    <span className={cn(risk.isOverdue && "text-red-500 font-medium")}>
                                        {risk.targetDate ? new Date(risk.targetDate).toLocaleDateString() : '-'}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Days Open</span>
                                    <span className={cn(risk.isOverdue && "text-red-500 font-medium")}>
                                        {risk.daysOpen}
                                    </span>
                                </div>
                                {risk.closedDate && (
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Closed</span>
                                        <span>{new Date(risk.closedDate).toLocaleDateString()}</span>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Description */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Description</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="whitespace-pre-wrap">{risk.description}</p>
                        </CardContent>
                    </Card>

                    {/* Recommended Remediation */}
                    {risk.recommendedRemediation && (
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Recommended Remediation</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <p className="whitespace-pre-wrap">{risk.recommendedRemediation}</p>
                            </CardContent>
                        </Card>
                    )}

                    {/* Vendor Response */}
                    {risk.vendorResponse?.responseMessage && (
                        <Card className="border-l-4 border-l-blue-500">
                            <CardHeader>
                                <CardTitle className="text-base">Vendor Response</CardTitle>
                                <CardDescription>
                                    Responded by {risk.vendorResponse.respondedBy?.name} on{' '}
                                    {new Date(risk.vendorResponse.respondedAt).toLocaleDateString()}
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div>
                                    <Label className="text-muted-foreground">Response</Label>
                                    <p className="mt-1">{risk.vendorResponse.responseMessage}</p>
                                </div>
                                {risk.vendorResponse.remediationPlan && (
                                    <div>
                                        <Label className="text-muted-foreground">Remediation Plan</Label>
                                        <p className="mt-1 whitespace-pre-wrap">{risk.vendorResponse.remediationPlan}</p>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    )}

                    {/* Acceptance Details */}
                    {risk.acceptance?.isAccepted && (
                        <Card className="border-l-4 border-l-indigo-500">
                            <CardHeader>
                                <CardTitle className="text-base">Risk Acceptance</CardTitle>
                                <CardDescription>
                                    Accepted by {risk.acceptance.acceptedBy?.name} on{' '}
                                    {new Date(risk.acceptance.acceptedAt).toLocaleDateString()}
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div>
                                    <Label className="text-muted-foreground">Justification</Label>
                                    <p className="mt-1 whitespace-pre-wrap">{risk.acceptance.justification}</p>
                                </div>
                                {risk.acceptance.conditions && (
                                    <div>
                                        <Label className="text-muted-foreground">Conditions</Label>
                                        <p className="mt-1">{risk.acceptance.conditions}</p>
                                    </div>
                                )}
                                {risk.acceptance.reviewDate && (
                                    <div>
                                        <Label className="text-muted-foreground">Review Date</Label>
                                        <p className="mt-1">{new Date(risk.acceptance.reviewDate).toLocaleDateString()}</p>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    )}
                </TabsContent>

                {/* History Tab */}
                <TabsContent value="history" className="mt-4">
                    <Card>
                        <CardContent className="pt-6">
                            {history.length === 0 ? (
                                <p className="text-center text-muted-foreground py-8">No history available</p>
                            ) : (
                                <div className="relative">
                                    <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-muted" />
                                    <div className="space-y-6">
                                        {history.map((item, i) => (
                                            <div key={item._id} className="relative pl-10">
                                                <div className="absolute left-2.5 w-3 h-3 rounded-full bg-primary" />
                                                <div className="bg-muted/50 rounded-lg p-4">
                                                    <div className="flex items-center justify-between mb-2">
                                                        <div className="font-medium">
                                                            {item.fromStatus} → {item.toStatus}
                                                        </div>
                                                        <span className="text-xs text-muted-foreground">
                                                            {new Date(item.createdAt).toLocaleString()}
                                                        </span>
                                                    </div>
                                                    <div className="text-sm text-muted-foreground">
                                                        By {item.changedBy?.name || 'System'}
                                                    </div>
                                                    {item.reason && (
                                                        <p className="text-sm mt-2">{item.reason}</p>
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
                <TabsContent value="comments" className="mt-4">
                    <Card>
                        <CardContent className="pt-6 space-y-4">
                            {/* Add Comment */}
                            <div className="flex gap-3">
                                <Textarea
                                    placeholder="Add a comment..."
                                    value={newComment}
                                    onChange={(e) => setNewComment(e.target.value)}
                                    className="flex-1"
                                />
                                <div className="space-y-2">
                                    {!isVendor && (
                                        <label className="flex items-center gap-2 text-sm">
                                            <input
                                                type="checkbox"
                                                checked={commentIsInternal}
                                                onChange={(e) => setCommentIsInternal(e.target.checked)}
                                            />
                                            Internal Only
                                        </label>
                                    )}
                                    <Button onClick={handleAddComment} disabled={!newComment.trim()}>
                                        <Send className="w-4 h-4" />
                                    </Button>
                                </div>
                            </div>

                            <Separator />

                            {/* Comments List */}
                            {comments.length === 0 ? (
                                <p className="text-center text-muted-foreground py-8">No comments yet</p>
                            ) : (
                                <div className="space-y-3">
                                    {comments.map((comment) => (
                                        <div key={comment._id} className={cn(
                                            "p-4 rounded-lg",
                                            comment.isInternal ? "bg-amber-500/10 border border-amber-500/20" : "bg-muted"
                                        )}>
                                            <div className="flex items-center justify-between mb-2">
                                                <div className="flex items-center gap-2">
                                                    <User className="w-4 h-4" />
                                                    <span className="font-medium">{comment.createdBy?.name}</span>
                                                    {comment.isInternal && (
                                                        <Badge variant="outline" className="text-xs">Internal</Badge>
                                                    )}
                                                </div>
                                                <span className="text-xs text-muted-foreground">
                                                    {new Date(comment.createdAt).toLocaleString()}
                                                </span>
                                            </div>
                                            <p className="text-sm">{comment.comment}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="remediation" className="mt-4">
                    <RiskRemediationTab risk={risk} onRefresh={fetchRisk} />
                </TabsContent>
            </Tabs>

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
                        <Button onClick={handleApprove} disabled={actionLoading}>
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
                        <Button onClick={handleValidate} disabled={actionLoading}>
                            {actionLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Validate & Resolve
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div >
    );
};

export default RiskDetail;
