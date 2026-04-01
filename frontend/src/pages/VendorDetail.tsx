/**
 * =============================================================================
 * Vendor Detail Page - Enhanced with Tabs & Collapsible Attribute Groups
 * =============================================================================
 */

import React, { useState, useEffect } from 'react';
import { VendorStatusBadge, AssessmentStatusBadge } from '../components/StatusBadges';
import VendorLifecycleTimeline from '../components/VendorLifecycleTimeline';
import { Container, VStack } from '../components/ui/layout';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
    ArrowLeft,
    User,
    Mail,
    Phone,
    Globe,
    CheckCircle,
    Clock,
    Circle,
    ClipboardList,
    AlertCircle,
    Archive,
    Building2,
    Shield,
    ShieldAlert,
    FileText,
    Calendar,
    DollarSign,
    Database,
    Users,
    Edit,
    LayoutDashboard,
    ChevronRight,
    CheckCircle2,
    Download,
    Upload,
    Plus,
    Loader2,
    RefreshCw
} from 'lucide-react';
import api, { API_BASE_URL } from '../services/api';
import { Vendor, Assessment, TenantConfig, Risk } from '../types';
import { cn } from '../lib/utils';
import VendorStatusTimeline from '../components/VendorStatusTimeline';
import { VendorAssessmentHistory } from '../components/VendorAssessmentHistory';

// UI Components
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { VendorRiskCard } from '../components/VendorRiskCard';
import { VendorAttributeGroup, AttributeRow, AttributeGrid } from '../components/VendorAttributeGroup';
import { TypographyH1, TypographyMuted } from '../components/ui/typography';
import { OffboardVendorDialog } from '../components/OffboardVendorDialog';
import { Alert, AlertDescription, AlertTitle } from '../components/ui/Alert';
import CustomAttributeDisplay from '../components/CustomAttributeDisplay';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogDescription,
} from "../components/ui/dialog";
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Grid } from '../components/ui/layout';

// Risk tier badge
const RiskBadge: React.FC<{ tier: string }> = ({ tier }) => {
    const styles: Record<string, string> = {
        'Critical': 'bg-red-100 text-red-800 border-red-200',
        'High': 'bg-orange-100 text-orange-800 border-orange-200',
        'Medium': 'bg-blue-100 text-blue-800 border-blue-200',
        'Low': 'bg-green-100 text-green-800 border-green-200',
        'Unassigned': 'bg-slate-100 text-slate-500 border-slate-200'
    };
    return <Badge variant="outline" className={cn("px-2 py-0.5 text-xs font-medium border", styles[tier] || 'bg-secondary')}>{tier || 'Unassessed'}</Badge>;
};

// VendorStatusBadge and AssessmentStatusBadge imported from ../components/StatusBadges

// VendorLifecycle replaced by VendorLifecycleTimeline imported from ../components/VendorLifecycleTimeline

const VendorDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [vendor, setVendor] = useState<Vendor | null>(null);
    const [assessments, setAssessments] = useState<Assessment[]>([]);
    const [risks, setRisks] = useState<Risk[]>([]);
    const [tenantConfig, setTenantConfig] = useState<TenantConfig | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [offboardDialogOpen, setOffboardDialogOpen] = useState(false);
    const [historyOpen, setHistoryOpen] = useState(false);

    // Upload states
    const [uploading, setUploading] = useState<'contract' | 'certification' | null>(null);
    const [certName, setCertName] = useState('');
    const [showCertDialog, setShowCertDialog] = useState(false);
    const contractInputRef = React.useRef<HTMLInputElement>(null);
    const certInputRef = React.useRef<HTMLInputElement>(null);

    // Edit dialog state
    const [editDialogOpen, setEditDialogOpen] = useState(false);
    const [editFormData, setEditFormData] = useState({
        name: '',
        department: '',
        description: '',
        contactName: '',
        contactEmail: '',
        contactPhone: '',
        website: '',
        industry: 'Other',
        riskTier: 'Medium',
        contractValue: '',
        contractStartDate: '',
        contractEndDate: '',
        contractRenewalDate: '',
        paymentTerms: ''
    });
    const [saving, setSaving] = useState(false);

    // Risk Filters
    const [riskFilter, setRiskFilter] = useState({
        openOnly: true,
        severity: 'All',
        assessmentId: 'All'
    });
    const handleOpenEditDialog = () => {
        if (!vendor) return;
        const v = vendor as any;
        setEditFormData({
            name: vendor.name || '',
            department: vendor.department || '',
            description: vendor.description || '',
            contactName: vendor.contactName || '',
            contactEmail: vendor.contactEmail || '',
            contactPhone: vendor.contactPhone || '',
            website: vendor.website || '',
            industry: vendor.industry || 'Other',
            riskTier: vendor.riskTier || 'Medium',
            contractValue: v.contract?.value?.toString() || '',
            contractStartDate: v.contract?.startDate ? new Date(v.contract.startDate).toISOString().split('T')[0] : '',
            contractEndDate: v.contract?.endDate ? new Date(v.contract.endDate).toISOString().split('T')[0] : '',
            contractRenewalDate: v.contract?.renewalDate ? new Date(v.contract.renewalDate).toISOString().split('T')[0] : '',
            paymentTerms: v.contract?.paymentTerms || ''
        });
        setEditDialogOpen(true);
    };

    // Save vendor edits
    const handleSaveEdit = async () => {
        if (!vendor) return;
        try {
            setSaving(true);

            // Build contract object
            const contract: any = {};
            if (editFormData.contractValue) contract.value = parseFloat(editFormData.contractValue);
            if (editFormData.contractStartDate) contract.startDate = new Date(editFormData.contractStartDate);
            if (editFormData.contractEndDate) contract.endDate = new Date(editFormData.contractEndDate);
            if (editFormData.contractRenewalDate) contract.renewalDate = new Date(editFormData.contractRenewalDate);
            if (editFormData.paymentTerms) contract.paymentTerms = editFormData.paymentTerms;

            // Build payload
            const payload: any = {
                name: editFormData.name,
                department: editFormData.department,
                description: editFormData.description,
                contactName: editFormData.contactName,
                contactEmail: editFormData.contactEmail,
                contactPhone: editFormData.contactPhone,
                website: editFormData.website,
                industry: editFormData.industry,
                riskTier: editFormData.riskTier
            };

            // Preserve existing contract fields (like documentUrl)
            if (Object.keys(contract).length > 0 || (vendor as any).contract) {
                payload.contract = { ...(vendor as any).contract, ...contract };
            }

            await api.put(`/vendors/${vendor._id}`, payload);

            // Refresh vendor data
            const res = await api.get(`/vendors/${vendor._id}`);
            setVendor(res.data.data.vendor);
            setEditDialogOpen(false);
        } catch (err) {
            console.error('Failed to save vendor:', err);
        } finally {
            setSaving(false);
        }
    };

    // Approve offboarding (after questionnaire is completed)
    const [approvingOffboard, setApprovingOffboard] = useState(false);

    const handleApproveOffboarding = async () => {
        if (!vendor) return;
        try {
            setApprovingOffboard(true);
            await api.post(`/automation/approve-offboard/${vendor._id}`);
            // Refresh vendor data
            const res = await api.get(`/vendors/${vendor._id}`);
            setVendor(res.data.data.vendor);
        } catch (err: any) {
            console.error('Failed to approve offboarding:', err);
            setError(err.response?.data?.message || 'Failed to approve offboarding');
        } finally {
            setApprovingOffboard(false);
        }
    };

    // Upload contract document
    const handleContractUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !vendor) return;

        try {
            setUploading('contract');
            const formData = new FormData();
            formData.append('file', file);

            const uploadRes = await api.post('/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            const fileUrl = uploadRes.data.data.fileUrl;

            // Update vendor with contract document
            await api.put(`/vendors/${vendor._id}`, {
                contract: {
                    ...(vendor as any).contract,
                    documentUrl: fileUrl
                }
            });

            // Refresh vendor data
            const vendorRes = await api.get(`/vendors/${vendor._id}`);
            setVendor(vendorRes.data.data.vendor);
        } catch (err) {
            console.error('Failed to upload contract:', err);
        } finally {
            setUploading(null);
            if (contractInputRef.current) contractInputRef.current.value = '';
        }
    };

    // Upload certification
    const handleCertUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !vendor || !certName.trim()) return;

        try {
            setUploading('certification');
            const formData = new FormData();
            formData.append('file', file);

            const uploadRes = await api.post('/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            const fileUrl = uploadRes.data.data.fileUrl;

            // Add new certification
            const currentCerts = (vendor as any).certifications || [];
            await api.put(`/vendors/${vendor._id}`, {
                certifications: [...currentCerts, {
                    name: certName.trim(),
                    documentUrl: fileUrl,
                    issueDate: new Date()
                }]
            });

            // Refresh vendor data
            const vendorRes = await api.get(`/vendors/${vendor._id}`);
            setVendor(vendorRes.data.data.vendor);
            setCertName('');
            setShowCertDialog(false);
        } catch (err) {
            console.error('Failed to upload certification:', err);
        } finally {
            setUploading(null);
            if (certInputRef.current) certInputRef.current.value = '';
        }
    };

    const fetchData = async () => {
        try {
            setLoading(true);
            const [vendorRes, assessmentsRes, risksRes] = await Promise.all([
                api.get(`/vendors/${id}`),
                api.get(`/assessments?vendorId=${id}`),
                api.get(`/risks?vendorId=${id}`)
            ]);
            setVendor(vendorRes.data.data.vendor);
            setAssessments(assessmentsRes.data.data.assessments || []);
            setRisks(risksRes.data.risks || risksRes.data.data?.risks || []);

            // Optional: Fetch Tenant Config (Non-blocking)
            try {
                const configRes = await api.get('/tenant-config');
                if (configRes.data.success) setTenantConfig(configRes.data.data);
            } catch (cfgErr) {
                console.warn('Could not load tenant config (likely insufficient permissions)', cfgErr);
            }
        } catch (err) {
            setError('Failed to load vendor details');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [id]);

    const handleRecalculateRisk = async () => {
        try {
            await api.post(`/vendors/${id}/calculate-risk`);
            fetchData();
        } catch (err) {
            console.error('Failed to recalculate risk:', err);
        }
    };

    if (loading) {
        return <div className="p-10 text-center text-muted-foreground">Loading vendor details...</div>;
    }

    if (error || !vendor) {
        return (
            <div className="p-4 bg-destructive/15 text-destructive rounded-md border flex flex-col gap-2">
                <div className="flex items-center gap-2 font-medium"><AlertCircle className="h-4 w-4" /> Error</div>
                <p>{error || 'Vendor not found'}</p>
                <Button variant="link" className="p-0 h-auto w-fit" onClick={() => navigate('/vendors')}>Back to Vendors</Button>
            </div>
        );
    }

    // Type-safe accessor for populated objects
    const getUser = (field: any) => typeof field === 'object' && field ? field : null;

    // Format currency
    const formatCurrency = (value?: number) => {
        if (!value) return null;
        return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
    };

    // Format date
    const formatDate = (date?: string | Date) => {
        if (!date) return null;
        return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    return (
        <div className="h-full flex flex-col bg-slate-50 dark:bg-slate-900/50">
            <Container className="py-6 flex-1 flex flex-col min-h-0">
                <VStack gap={6} className="h-full">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                        <div className="flex flex-col gap-1">
                            {/* Breadcrumbs & Back Button Row */}
                            <div className="flex items-center gap-2 mb-1">
                                <Button variant="ghost" size="sm" onClick={() => navigate('/vendors')} className="h-6 w-6 p-0 hover:bg-slate-100 rounded-full">
                                    <ArrowLeft className="h-4 w-4 text-slate-500" />
                                </Button>
                                <div className="flex items-center text-xs text-muted-foreground">
                                    <Link to="/dashboard" className="hover:text-slate-900 transition-colors">Vendor Management</Link>
                                    <ChevronRight className="h-3 w-3 mx-1" />
                                    <Link to="/vendors" className="hover:text-slate-900 transition-colors">Vendors</Link>
                                    <ChevronRight className="h-3 w-3 mx-1" />
                                    <span className="font-medium text-foreground">{vendor.name}</span>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 scale-90 origin-left">
                                <h1 className="text-xl font-bold text-slate-900 tracking-tight">{vendor.name}</h1>
                                <VendorStatusBadge status={(vendor as any).vendor_status || vendor.status} />
                                <RiskBadge tier={(vendor as any).inherentRiskTier && (vendor as any).inherentRiskTier !== 'Unassigned' ? (vendor as any).inherentRiskTier : 'Unassigned'} />
                                {assessments.some(a => a.assessment_type === 'Periodic') && (
                                    <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-xs">
                                        <RefreshCw className="h-3 w-3 mr-1" />
                                        Reassessment
                                    </Badge>
                                )}
                            </div>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                                <div className="flex items-center gap-1">
                                    <Shield className="h-3 w-3" />
                                    {vendor.industry}
                                </div>
                                <div className="flex items-center gap-1">
                                    <Globe className="h-3 w-3" />
                                    {vendor.website || 'No website'}
                                </div>
                                <div className="flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    Last Activity: {formatDate(vendor.lastActivityDate) || 'Never'}
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            {/* Last Activity Button */}
                            {vendor.lastActivityDate && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="flex items-center gap-1.5 h-8 bg-slate-50 border-slate-200 text-slate-600 mr-2 shadow-sm hover:bg-slate-100 hover:text-slate-900"
                                    onClick={() => setHistoryOpen(true)}
                                >
                                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                                    <span className="text-xs font-medium">
                                        Last Activity: {new Date(vendor.lastActivityDate).toLocaleDateString()}
                                    </span>
                                </Button>
                            )}

                            {((vendor as any).vendor_status || vendor.status) !== 'Offboarded' && !(vendor as any).offboardingStatus && (
                                <>
                                    <Button variant="outline" size="sm" className="h-8" onClick={handleOpenEditDialog}>
                                        <Edit className="h-3.5 w-3.5 mr-1" /> Edit
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="h-8 text-red-600 border-red-200 hover:bg-red-50"
                                        onClick={() => setOffboardDialogOpen(true)}
                                    >
                                        <Archive className="h-3.5 w-3.5 mr-1" /> Offboard
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Content Area */}
                    <div className="flex-1 flex flex-col min-h-0 space-y-4 pt-1">
                        {/* Offboarded Banner */}
                        {(((vendor as any).vendor_status || vendor.status) === 'Offboarded') && (
                            <Alert variant="destructive" className="bg-red-50 border-red-200">
                                <Archive className="h-4 w-4" />
                                <AlertTitle className="text-red-800">Vendor Offboarded</AlertTitle>
                                <AlertDescription className="text-red-700 text-sm">
                                    Offboarded on {formatDate(vendor.offboardedAt)}. Reason: {vendor.offboardingReason || 'Not specified'}
                                </AlertDescription>
                            </Alert>
                        )}

                        {/* Pending Offboarding Banner */}
                        {(vendor as any).offboardingStatus && (vendor as any).offboardingStatus !== 'Approved' && (
                            <Alert className="bg-amber-50 border-amber-200">
                                <AlertCircle className="h-4 w-4 text-amber-600" />
                                <AlertTitle className="text-amber-800 flex items-center gap-2">
                                    Offboarding In Progress
                                    <Badge variant="outline" className="bg-amber-100 text-amber-800 border-amber-300 text-xs">
                                        {(vendor as any).offboardingStatus}
                                    </Badge>
                                </AlertTitle>
                                <AlertDescription className="text-amber-700 text-sm flex items-center justify-between">
                                    <span>
                                        {(vendor as any).offboardingStatus === 'Pending Questionnaire'
                                            ? 'Waiting for vendor to complete the offboarding questionnaire.'
                                            : 'Questionnaire completed. Awaiting admin approval to finalize offboarding.'
                                        }
                                    </span>
                                    {(vendor as any).offboardingStatus === 'Pending Approval' && (
                                        <Button
                                            size="sm"
                                            variant="destructive"
                                            className="ml-4"
                                            onClick={handleApproveOffboarding}
                                            disabled={approvingOffboard}
                                        >
                                            {approvingOffboard ? (
                                                <><Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> Approving...</>
                                            ) : (
                                                <><CheckCircle className="h-3.5 w-3.5 mr-1" /> Approve Offboarding</>
                                            )}
                                        </Button>
                                    )}
                                    {(vendor as any).offboardingAssessmentId && (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            className="ml-2"
                                            onClick={() => navigate(`/assessments/${(vendor as any).offboardingAssessmentId}`)}
                                        >
                                            View Assessment
                                        </Button>
                                    )}
                                </AlertDescription>
                            </Alert>
                        )}

                        {/* Lifecycle Progress Timeline */}
                        <VendorLifecycleTimeline vendor={vendor} assessments={assessments} />

                        {/* Main Tabs */}
                        <Tabs defaultValue="overview" className="flex-1 flex flex-col min-h-0 space-y-4">
                            <TabsList className="w-full justify-start rounded-none border-b bg-transparent p-0 h-auto shrink-0">
                                <TabsTrigger
                                    value="overview"
                                    className="relative h-12 rounded-none border-b-2 border-b-transparent bg-transparent px-4 pb-3 pt-3 font-medium text-muted-foreground shadow-none transition-none data-[state=active]:border-b-blue-600 data-[state=active]:bg-blue-50 data-[state=active]:text-blue-600 data-[state=active]:shadow-none"
                                >
                                    <LayoutDashboard className="mr-2 h-4 w-4" />
                                    Overview
                                </TabsTrigger>
                                <TabsTrigger
                                    value="assessments"
                                    className="relative h-12 rounded-none border-b-2 border-b-transparent bg-transparent px-4 pb-3 pt-3 font-medium text-muted-foreground shadow-none transition-none data-[state=active]:border-b-blue-600 data-[state=active]:bg-blue-50 data-[state=active]:text-blue-600 data-[state=active]:shadow-none"
                                >
                                    <ClipboardList className="mr-2 h-4 w-4" />
                                    Assessments
                                    {assessments.length > 0 && (
                                        <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                                            {assessments.length}
                                        </span>
                                    )}
                                </TabsTrigger>
                                <TabsTrigger
                                    value="risks"
                                    className="relative h-12 rounded-none border-b-2 border-b-transparent bg-transparent px-4 pb-3 pt-3 font-medium text-muted-foreground shadow-none transition-none data-[state=active]:border-b-blue-600 data-[state=active]:bg-blue-50 data-[state=active]:text-blue-600 data-[state=active]:shadow-none"
                                >
                                    <ShieldAlert className="mr-2 h-4 w-4" />
                                    Risks
                                    {((vendor as any).openRisksCount || 0) > 0 && (
                                        <span className="ml-2 rounded-full bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-700">
                                            {(vendor as any).openRisksCount}
                                        </span>
                                    )}
                                </TabsTrigger>
                            </TabsList>

                            {/* Overview Tab */}
                            <TabsContent value="overview" className="flex-1 min-h-0 mt-4">
                                <div className="flex gap-6 h-full">
                                    {/* LEFT PANEL - 70% - Main Attributes (scrollable) */}
                                    <div className="flex-1 min-w-0 space-y-4 h-full overflow-y-auto pr-2 pb-10">
                                        {/* 2-Column Grid for Overview Sections */}
                                        <div className="grid grid-cols-2 gap-4">
                                            {/* General Information */}
                                            <VendorAttributeGroup title="General Information" icon={<Building2 className="h-4 w-4" />}>
                                                <AttributeGrid>
                                                    <AttributeRow label="Industry" value={vendor.industry} />
                                                    <AttributeRow label="Department" value={vendor.department} />
                                                    <AttributeRow label="Website" value={
                                                        vendor.website ? (
                                                            <a href={vendor.website} target="_blank" rel="noreferrer" className="text-primary hover:underline text-sm">
                                                                {vendor.website.replace(/^https?:\/\//, '')}
                                                            </a>
                                                        ) : null
                                                    } />
                                                    {(() => {
                                                        const inherentAssessments = assessments.filter(a => a.assessmentType === 'Inherent');
                                                        const latestInherent = inherentAssessments.sort((a, b) => new Date(b.createdAt as string).getTime() - new Date(a.createdAt as string).getTime())[0];
                                                        const isComplete = latestInherent && ['Completed', 'Approved', 'Closed'].includes(latestInherent.status);

                                                        return (
                                                            <AttributeRow
                                                                label="Inherent Risk Score"
                                                                value={
                                                                    isComplete && latestInherent.riskScore != null ? (
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="font-semibold text-slate-800">{latestInherent.riskScore}</span>
                                                                            <RiskBadge tier={latestInherent.riskLevel || 'Unknown'} />
                                                                        </div>
                                                                    ) : (
                                                                        <Badge variant="outline" className="bg-slate-100 text-slate-500 border-slate-200">
                                                                            Unassigned
                                                                        </Badge>
                                                                    )
                                                                }
                                                            />
                                                        );
                                                    })()}
                                                </AttributeGrid>
                                                {vendor.description && (
                                                    <p className="text-sm text-muted-foreground mt-2 pt-2 border-t">{vendor.description}</p>
                                                )}
                                                {vendor.tags && vendor.tags.length > 0 && (
                                                    <div className="flex flex-wrap gap-1.5 mt-2 pt-2 border-t">
                                                        {vendor.tags.map(tag => (
                                                            <Badge key={tag} variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                                                                {tag}
                                                            </Badge>
                                                        ))}
                                                    </div>
                                                )}
                                            </VendorAttributeGroup>

                                            {/* Contact Details */}
                                            <VendorAttributeGroup title="Contact Details" icon={<User className="h-4 w-4" />}>
                                                <div className="space-y-2">
                                                    <div className="flex items-center gap-2 text-sm">
                                                        <User className="h-3.5 w-3.5 text-muted-foreground" />
                                                        <span className="font-medium">{vendor.contactName}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 text-sm">
                                                        <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                                                        <a href={`mailto:${vendor.contactEmail}`} className="text-primary hover:underline">{vendor.contactEmail}</a>
                                                    </div>
                                                    {vendor.contactPhone && (
                                                        <div className="flex items-center gap-2 text-sm">
                                                            <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                                                            <span>{vendor.contactPhone}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </VendorAttributeGroup>

                                            {/* Data Handling */}
                                            {vendor.dataElements && vendor.dataElements.length > 0 && (
                                                <VendorAttributeGroup title="Data Handling" icon={<Database className="h-4 w-4" />}>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {vendor.dataElements.map(element => (
                                                            <Badge key={element} variant="outline" className="text-xs bg-purple-50 text-purple-700 border-purple-200">
                                                                {element}
                                                            </Badge>
                                                        ))}
                                                    </div>
                                                </VendorAttributeGroup>
                                            )}

                                            {/* Internal Assignments */}
                                            <VendorAttributeGroup title="Internal Assignments" icon={<Users className="h-4 w-4" />}>
                                                <AttributeGrid>
                                                    <div className="space-y-0.5">
                                                        <span className="text-xs text-muted-foreground">Internal Owner</span>
                                                        {getUser(vendor.internalOwner) ? (
                                                            <div className="text-sm">
                                                                <div className="font-medium">{getUser(vendor.internalOwner).name}</div>
                                                                <div className="text-xs text-muted-foreground">{getUser(vendor.internalOwner).email}</div>
                                                            </div>
                                                        ) : (
                                                            <span className="text-sm text-muted-foreground italic">Not assigned</span>
                                                        )}
                                                    </div>
                                                    <div className="space-y-0.5">
                                                        <span className="text-xs text-muted-foreground">Assessor</span>
                                                        {getUser(vendor.assessorId) ? (
                                                            <div className="text-sm">
                                                                <div className="font-medium">{getUser(vendor.assessorId).name}</div>
                                                                <div className="text-xs text-muted-foreground">{getUser(vendor.assessorId).email}</div>
                                                            </div>
                                                        ) : (
                                                            <span className="text-sm text-muted-foreground italic">Not assigned</span>
                                                        )}
                                                    </div>
                                                </AttributeGrid>
                                            </VendorAttributeGroup>
                                        </div>

                                        {/* Risk Scoring Formulas */}
                                        {tenantConfig?.riskFormulas && tenantConfig.riskFormulas.some(f => f.isActive !== false) && (
                                            <VendorAttributeGroup
                                                title="Risk Scoring"
                                                icon={<LayoutDashboard className="h-4 w-4" />}
                                                defaultOpen={true}
                                            >
                                                <div className="space-y-4">
                                                    {tenantConfig.riskFormulas
                                                        .filter(f => f.isActive !== false)
                                                        .map(formula => {
                                                            const formulaId = formula._id;
                                                            const results = (vendor as any).scoringResults || {};
                                                            const result = results[formulaId];

                                                            const hasResult = result && typeof result.score === 'number';

                                                            return (
                                                                <div key={formula._id} className="border rounded-md p-3 bg-white shadow-sm">
                                                                    <div className="flex items-center justify-between">
                                                                        <div>
                                                                            <div className="flex items-center gap-2">
                                                                                <span className="font-semibold text-sm">{formula.name}</span>
                                                                                {formula.isDefault && <Badge variant="outline" className="text-[10px]">Default</Badge>}
                                                                            </div>
                                                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                                                {hasResult ? 'Calculated Value' : 'Pending Calculation...'}
                                                                            </p>
                                                                        </div>
                                                                        <div className="text-right">
                                                                            {hasResult ? (
                                                                                <div className="text-2xl font-bold tracking-tight">
                                                                                    {result.score.toFixed(1)}
                                                                                </div>
                                                                            ) : (
                                                                                <div className="text-lg font-medium text-muted-foreground italic">
                                                                                    -
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </div>

                                                                    {hasResult && result.label && (
                                                                        <div className="mt-3 flex items-center gap-2 pt-2 border-t">
                                                                            <span className="text-xs font-medium text-muted-foreground">Risk Level:</span>
                                                                            <div
                                                                                className="px-2 py-0.5 rounded text-xs font-medium border flex items-center gap-1.5"
                                                                                style={{
                                                                                    backgroundColor: (result.color || '#808080') + '20',
                                                                                    color: result.color || '#808080',
                                                                                    borderColor: (result.color || '#808080') + '40'
                                                                                }}
                                                                            >
                                                                                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: result.color || '#808080' }} />
                                                                                {result.label}
                                                                            </div>
                                                                        </div>
                                                                    )}

                                                                    {!hasResult && (
                                                                        <div className="mt-3 text-xs text-muted-foreground pt-2 border-t italic">
                                                                            Waiting for system update
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        })
                                                    }
                                                </div>
                                            </VendorAttributeGroup>
                                        )}

                                        {/* Custom Attributes */}
                                        <VendorAttributeGroup
                                            title="Custom Attributes"
                                            icon={<Database className="h-4 w-4" />}
                                            defaultOpen={true}
                                        >
                                            <CustomAttributeDisplay
                                                values={(vendor as any).customAttributes || {}}
                                            />
                                        </VendorAttributeGroup>
                                    </div>

                                    {/* RIGHT SIDEBAR - 30% - Summary Cards (scrollable) */}
                                    <div className="w-[30%] min-w-[280px] max-w-[360px] space-y-4 h-full overflow-y-auto pl-2 pb-10">

                                        {/* Risk Score Card */}
                                        <VendorRiskCard
                                            vendorId={vendor._id}
                                            initialScore={vendor.riskScore}
                                            initialTier={vendor.riskTier}
                                        />

                                        {/* Contract Information */}
                                        <VendorAttributeGroup
                                            title="Contract Information"
                                            icon={<FileText className="h-4 w-4" />}
                                            defaultOpen={false}
                                        >
                                            <div className="space-y-3">
                                                {(vendor as any).contract?.value && (
                                                    <div className="flex items-center justify-between text-sm">
                                                        <span className="text-muted-foreground">Value</span>
                                                        <span className="font-semibold text-green-700">{formatCurrency((vendor as any).contract.value)}</span>
                                                    </div>
                                                )}
                                                {(vendor as any).contract?.startDate && (
                                                    <div className="flex items-center justify-between text-sm">
                                                        <span className="text-muted-foreground">Start Date</span>
                                                        <span>{formatDate((vendor as any).contract.startDate)}</span>
                                                    </div>
                                                )}
                                                {(vendor as any).contract?.endDate && (
                                                    <div className="flex items-center justify-between text-sm">
                                                        <span className="text-muted-foreground">End Date</span>
                                                        <span className={cn(
                                                            new Date((vendor as any).contract.endDate) < new Date() && "text-red-600 font-medium"
                                                        )}>{formatDate((vendor as any).contract.endDate)}</span>
                                                    </div>
                                                )}
                                                {(vendor as any).contract?.renewalDate && (
                                                    <div className="flex items-center justify-between text-sm">
                                                        <span className="text-muted-foreground">Renewal Date</span>
                                                        <span>{formatDate((vendor as any).contract.renewalDate)}</span>
                                                    </div>
                                                )}
                                                {(vendor as any).contract?.paymentTerms && (
                                                    <div className="flex items-center justify-between text-sm">
                                                        <span className="text-muted-foreground">Payment Terms</span>
                                                        <span>{(vendor as any).contract.paymentTerms}</span>
                                                    </div>
                                                )}

                                                {/* Contract Document */}
                                                <div className="pt-2 border-t space-y-2">
                                                    {(vendor as any).contract?.documentUrl ? (
                                                        <a
                                                            href={`${API_BASE_URL}${(vendor as any).contract.documentUrl}`}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-800 hover:underline"
                                                        >
                                                            <FileText className="h-3.5 w-3.5" />
                                                            <span>View Contract Document</span>
                                                            <Download className="h-3 w-3" />
                                                        </a>
                                                    ) : (
                                                        <p className="text-xs text-muted-foreground italic">No contract document uploaded</p>
                                                    )}

                                                    {/* Upload Button */}
                                                    <input
                                                        type="file"
                                                        ref={contractInputRef}
                                                        onChange={handleContractUpload}
                                                        accept=".pdf,.doc,.docx"
                                                        className="hidden"
                                                    />
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="w-full h-7 text-xs"
                                                        onClick={() => contractInputRef.current?.click()}
                                                        disabled={uploading === 'contract'}
                                                    >
                                                        {uploading === 'contract' ? (
                                                            <>
                                                                <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                                                                Uploading...
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Upload className="h-3 w-3 mr-1" />
                                                                {(vendor as any).contract?.documentUrl ? 'Replace Document' : 'Upload Contract'}
                                                            </>
                                                        )}
                                                    </Button>
                                                </div>

                                                {!((vendor as any).contract?.value || (vendor as any).contract?.startDate) && (
                                                    <p className="text-sm text-muted-foreground italic">No contract information available</p>
                                                )}
                                            </div>
                                        </VendorAttributeGroup>

                                        {/* Certifications */}
                                        <VendorAttributeGroup
                                            title="Certifications"
                                            icon={<Shield className="h-4 w-4" />}
                                            defaultOpen={false}
                                        >
                                            <div className="space-y-3">
                                                {(vendor as any).certifications && (vendor as any).certifications.length > 0 ? (
                                                    <div className="space-y-2">
                                                        {(vendor as any).certifications.map((cert: any, i: number) => (
                                                            <div key={i} className="flex items-center justify-between text-sm py-2 border-b last:border-0">
                                                                <div className="flex items-center gap-2 flex-1">
                                                                    <CheckCircle className="h-3.5 w-3.5 text-green-600 shrink-0" />
                                                                    <div className="flex flex-col">
                                                                        <span className="font-medium">{cert.name}</span>
                                                                        {cert.expiryDate && (
                                                                            <span className={cn(
                                                                                "text-xs",
                                                                                new Date(cert.expiryDate) < new Date() ? "text-red-600" : "text-muted-foreground"
                                                                            )}>
                                                                                {new Date(cert.expiryDate) < new Date() ? 'Expired' : `Expires: ${formatDate(cert.expiryDate)}`}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                                {cert.documentUrl && (
                                                                    <a
                                                                        href={`${API_BASE_URL}${cert.documentUrl}`}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className="text-blue-600 hover:text-blue-800"
                                                                        title="View Certificate"
                                                                    >
                                                                        <Download className="h-3.5 w-3.5" />
                                                                    </a>
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <p className="text-sm text-muted-foreground italic">No certifications on file</p>
                                                )}

                                                {/* Add Certification */}
                                                {showCertDialog ? (
                                                    <div className="border rounded-md p-2 bg-slate-50 space-y-2">
                                                        <input
                                                            type="text"
                                                            placeholder="Certification name (e.g. SOC 2, ISO 27001)"
                                                            value={certName}
                                                            onChange={(e) => setCertName(e.target.value)}
                                                            className="w-full text-sm px-2 py-1.5 border rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
                                                        />
                                                        <div className="flex gap-2">
                                                            <input
                                                                type="file"
                                                                ref={certInputRef}
                                                                onChange={handleCertUpload}
                                                                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                                                                className="hidden"
                                                            />
                                                            <Button
                                                                variant="default"
                                                                size="sm"
                                                                className="flex-1 h-7 text-xs"
                                                                onClick={() => certName.trim() && certInputRef.current?.click()}
                                                                disabled={!certName.trim() || uploading === 'certification'}
                                                            >
                                                                {uploading === 'certification' ? (
                                                                    <>
                                                                        <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                                                                        Uploading...
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <Upload className="h-3 w-3 mr-1" />
                                                                        Upload Certificate
                                                                    </>
                                                                )}
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                className="h-7 text-xs"
                                                                onClick={() => { setShowCertDialog(false); setCertName(''); }}
                                                            >
                                                                Cancel
                                                            </Button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="w-full h-7 text-xs"
                                                        onClick={() => setShowCertDialog(true)}
                                                    >
                                                        <Plus className="h-3 w-3 mr-1" />
                                                        Add Certification
                                                    </Button>
                                                )}
                                            </div>
                                        </VendorAttributeGroup>
                                    </div>
                                </div>
                            </TabsContent>

                            {/* Assessments Tab */}
                            <TabsContent value="assessments" className="flex-1 overflow-y-auto mt-4 pb-10">
                                <VendorAssessmentHistory assessments={assessments} />
                            </TabsContent>

                            {/* Risks Tab */}
                            <TabsContent value="risks" className="flex-1 min-h-0 mt-0 overflow-y-auto pb-10">
                                {/* Active Vendor Monitoring Section */}
                                {(vendor.status === 'Active' || vendor.vendor_status === 'Approved - Active') && (
                                    <Alert className="mb-6 border-blue-200 bg-blue-50">
                                        <Shield className="h-5 w-5 text-blue-600" />
                                        <AlertTitle className="text-blue-800 font-semibold flex items-center gap-2">
                                            Active Vendor - Risk Monitoring
                                            <Badge variant="outline" className="bg-blue-100 text-blue-700 border-blue-200">Live Monitoring</Badge>
                                        </AlertTitle>
                                        <AlertDescription className="mt-2">
                                            <div className="flex flex-wrap gap-6 items-center">
                                                <div className="flex flex-col">
                                                    <span className="text-xs text-blue-600 font-medium uppercase tracking-wider">Open Risks</span>
                                                    <span className="text-2xl font-bold text-blue-900">{(vendor as any).openRisksCount || 0}</span>
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="text-xs text-blue-600 font-medium uppercase tracking-wider">Pending Remediation</span>
                                                    <span className="text-2xl font-bold text-blue-900">
                                                        {risks.filter(r => r.currentStatus === 'Open' && r.riskTreatment === 'Mitigate').length}
                                                    </span>
                                                </div>
                                                <div className="flex-1 min-w-[200px] flex justify-end gap-2">
                                                    <Button variant="outline" className="bg-white border-blue-200 text-blue-700 hover:bg-blue-100" asChild>
                                                        <Link to={`/risks?vendorId=${vendor._id}`}>View Risk Register</Link>
                                                    </Button>
                                                </div>
                                            </div>
                                        </AlertDescription>
                                    </Alert>
                                )}

                                <Card>
                                    <CardHeader className="pb-3">
                                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                            <CardTitle className="text-base flex items-center gap-2">
                                                <ShieldAlert className="h-5 w-5" />
                                                Risks & Remediation
                                            </CardTitle>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Select
                                                    value={riskFilter.assessmentId}
                                                    onValueChange={(val) => setRiskFilter({ ...riskFilter, assessmentId: val })}
                                                >
                                                    <SelectTrigger className="w-[180px] h-8 text-xs">
                                                        <SelectValue placeholder="Filter by Assessment" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="All">All Assessments</SelectItem>
                                                        {assessments.map(a => (
                                                            <SelectItem key={a._id} value={a._id}>
                                                                {typeof a.questionnaireId === 'object' && a.questionnaireId
                                                                    ? (a.questionnaireId.title || a.questionnaireId.name || 'Assessment')
                                                                    : 'Assessment'}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>

                                                <Select
                                                    value={riskFilter.severity}
                                                    onValueChange={(val) => setRiskFilter({ ...riskFilter, severity: val })}
                                                >
                                                    <SelectTrigger className="w-[130px] h-8 text-xs">
                                                        <SelectValue placeholder="Severity" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="All">All Severities</SelectItem>
                                                        <SelectItem value="Critical">Critical</SelectItem>
                                                        <SelectItem value="High">High</SelectItem>
                                                        <SelectItem value="Medium">Medium</SelectItem>
                                                        <SelectItem value="Low">Low</SelectItem>
                                                    </SelectContent>
                                                </Select>

                                                <Button
                                                    variant={riskFilter.openOnly ? "secondary" : "outline"}
                                                    size="sm"
                                                    className="h-8 text-xs"
                                                    onClick={() => setRiskFilter({ ...riskFilter, openOnly: !riskFilter.openOnly })}
                                                >
                                                    {riskFilter.openOnly ? "Open Risks Only" : "All Statuses"}
                                                </Button>
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        {risks.length === 0 ? (
                                            <div className="text-center py-10 text-muted-foreground">
                                                <p>No risks found for this vendor.</p>
                                            </div>
                                        ) : (
                                            <div className="space-y-6">
                                                {/* Group by Assessment */}
                                                {Object.entries(risks.filter(r => {
                                                    if (riskFilter.openOnly && r.currentStatus !== 'Open') return false;
                                                    if (riskFilter.severity !== 'All' && r.riskLevel !== riskFilter.severity) return false;
                                                    if (riskFilter.assessmentId !== 'All') {
                                                        const rAssessmentId = typeof r.assessmentId === 'object' && r.assessmentId ? r.assessmentId._id : r.assessmentId;
                                                        if (rAssessmentId !== riskFilter.assessmentId) return false;
                                                    }
                                                    return true;
                                                }).reduce((groups, risk) => {
                                                    let assessmentName = 'Ad-hoc / Continuous Monitoring';
                                                    if (risk.assessmentId && typeof risk.assessmentId === 'object' && 'name' in risk.assessmentId) {
                                                        assessmentName = risk.assessmentId.name || 'Unknown Assessment';
                                                    }

                                                    if (!groups[assessmentName]) groups[assessmentName] = [];
                                                    groups[assessmentName].push(risk);
                                                    return groups;
                                                }, {} as Record<string, Risk[]>)).map(([groupName, groupRisks]) => (
                                                    <div key={groupName} className="border rounded-md overflow-hidden">
                                                        <div className="bg-slate-50 px-4 py-2 border-b font-medium text-sm flex justify-between items-center">
                                                            <span>{groupName}</span>
                                                            <Badge variant="secondary" className="text-xs">{groupRisks.length} Risks</Badge>
                                                        </div>
                                                        <Table>
                                                            <TableHeader>
                                                                <TableRow>
                                                                    <TableHead className="w-[30%]">Risk</TableHead>
                                                                    <TableHead>Severity</TableHead>
                                                                    <TableHead>Treatment</TableHead>
                                                                    <TableHead>Status</TableHead>
                                                                    <TableHead>Remediation</TableHead>
                                                                    <TableHead className="text-right">Action</TableHead>
                                                                </TableRow>
                                                            </TableHeader>
                                                            <TableBody>
                                                                {groupRisks.map(risk => (
                                                                    <TableRow key={risk._id}>
                                                                        <TableCell className="font-medium">
                                                                            <Link to={`/risks/${risk._id}`} className="hover:underline text-primary block truncate max-w-[250px]" title={risk.riskId}>
                                                                                <div className="text-xs text-muted-foreground mb-0.5">{risk.riskId}</div>
                                                                                {risk.title}
                                                                            </Link>
                                                                        </TableCell>
                                                                        <TableCell>
                                                                            <RiskBadge tier={risk.riskLevel} />
                                                                        </TableCell>
                                                                        <TableCell>
                                                                            <Badge variant="outline">{risk.riskTreatment}</Badge>
                                                                        </TableCell>
                                                                        <TableCell>
                                                                            <Badge variant={risk.currentStatus === 'Open' ? 'destructive' : 'secondary'} className="font-normal">
                                                                                {risk.currentStatus}
                                                                            </Badge>
                                                                        </TableCell>
                                                                        <TableCell>
                                                                            {risk.riskTreatment === 'Mitigate' ? (
                                                                                <div className="flex flex-col gap-1">
                                                                                    <span className="text-xs text-muted-foreground">Due: {formatDate(risk.remediationPlan?.dueDate)}</span>
                                                                                    {risk.remediationPlan?.status && (
                                                                                        <Badge variant="outline" className="w-fit text-[10px]">{risk.remediationPlan.status}</Badge>
                                                                                    )}
                                                                                </div>
                                                                            ) : (
                                                                                <span className="text-muted-foreground text-xs">-</span>
                                                                            )}
                                                                        </TableCell>
                                                                        <TableCell className="text-right">
                                                                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" asChild>
                                                                                <Link to={`/risks/${risk._id}`}>
                                                                                    <ChevronRight className="h-4 w-4" />
                                                                                </Link>
                                                                            </Button>
                                                                        </TableCell>
                                                                    </TableRow>
                                                                ))}
                                                            </TableBody>
                                                        </Table>
                                                    </div>
                                                ))}
                                                {risks.filter(r => {
                                                    if (riskFilter.openOnly && r.currentStatus !== 'Open') return false;
                                                    if (riskFilter.severity !== 'All' && r.riskLevel !== riskFilter.severity) return false;
                                                    if (riskFilter.assessmentId !== 'All') {
                                                        const rAssessmentId = typeof r.assessmentId === 'object' && r.assessmentId ? r.assessmentId._id : r.assessmentId;
                                                        if (rAssessmentId !== riskFilter.assessmentId) return false;
                                                    }
                                                    return true;
                                                }).length === 0 && (
                                                        <div className="text-center py-8 text-muted-foreground italic bg-slate-50 rounded border border-dashed">
                                                            No risks match the selected filters.
                                                        </div>
                                                    )}
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            </TabsContent>
                        </Tabs>
                    </div>
                </VStack>
            </Container>

            {/* Dialogs */}
            <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Clock className="h-5 w-5 text-slate-500" />
                            Status History
                        </DialogTitle>
                    </DialogHeader>
                    <VendorStatusTimeline history={vendor.statusHistory} currentStatus={vendor.status} />
                </DialogContent>
            </Dialog>

            <OffboardVendorDialog
                vendorId={vendor._id}
                vendorName={vendor.name}
                isOpen={offboardDialogOpen}
                onClose={() => setOffboardDialogOpen(false)}
                onSuccess={fetchData}
            />

            {/* Edit Vendor Dialog */}
            <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
                <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Edit Vendor</DialogTitle>
                        <DialogDescription>Update vendor information and contract details.</DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 py-4">
                        {/* Basic Info */}
                        <div className="space-y-3">
                            <h4 className="text-sm font-semibold text-slate-700">Basic Information</h4>
                            <Grid cols={2} gap={4}>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-name">Vendor Name *</Label>
                                    <Input
                                        id="edit-name"
                                        value={editFormData.name}
                                        onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-department">Department</Label>
                                    <Input
                                        id="edit-department"
                                        value={editFormData.department}
                                        onChange={(e) => setEditFormData({ ...editFormData, department: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-industry">Industry</Label>
                                    <Select value={editFormData.industry} onValueChange={(val) => setEditFormData({ ...editFormData, industry: val })}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select Industry" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="IT Services">IT Services</SelectItem>
                                            <SelectItem value="Cloud Provider">Cloud Provider</SelectItem>
                                            <SelectItem value="SaaS">SaaS</SelectItem>
                                            <SelectItem value="Consulting">Consulting</SelectItem>
                                            <SelectItem value="Financial Services">Financial Services</SelectItem>
                                            <SelectItem value="Healthcare">Healthcare</SelectItem>
                                            <SelectItem value="Manufacturing">Manufacturing</SelectItem>
                                            <SelectItem value="Marketing">Marketing</SelectItem>
                                            <SelectItem value="Legal">Legal</SelectItem>
                                            <SelectItem value="HR Services">HR Services</SelectItem>
                                            <SelectItem value="Other">Other</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-riskTier">Risk Tier</Label>
                                    <Select value={editFormData.riskTier} onValueChange={(val) => setEditFormData({ ...editFormData, riskTier: val })}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select Risk Tier" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Critical">Critical</SelectItem>
                                            <SelectItem value="High">High</SelectItem>
                                            <SelectItem value="Medium">Medium</SelectItem>
                                            <SelectItem value="Low">Low</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-website">Website</Label>
                                    <Input
                                        id="edit-website"
                                        value={editFormData.website}
                                        onChange={(e) => setEditFormData({ ...editFormData, website: e.target.value })}
                                    />
                                </div>
                            </Grid>
                        </div>

                        {/* Contact Info */}
                        <div className="space-y-3 pt-3 border-t">
                            <h4 className="text-sm font-semibold text-slate-700">Contact Information</h4>
                            <Grid cols={2} gap={4}>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-contactName">Contact Name *</Label>
                                    <Input
                                        id="edit-contactName"
                                        value={editFormData.contactName}
                                        onChange={(e) => setEditFormData({ ...editFormData, contactName: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-contactEmail">Contact Email *</Label>
                                    <Input
                                        id="edit-contactEmail"
                                        type="email"
                                        value={editFormData.contactEmail}
                                        onChange={(e) => setEditFormData({ ...editFormData, contactEmail: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-contactPhone">Contact Phone</Label>
                                    <Input
                                        id="edit-contactPhone"
                                        value={editFormData.contactPhone}
                                        onChange={(e) => setEditFormData({ ...editFormData, contactPhone: e.target.value })}
                                    />
                                </div>
                            </Grid>
                        </div>

                        {/* Contract Info */}
                        <div className="space-y-3 pt-3 border-t">
                            <h4 className="text-sm font-semibold text-slate-700">Contract Information</h4>
                            <Grid cols={2} gap={4}>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-contractValue">Contract Value ($)</Label>
                                    <Input
                                        id="edit-contractValue"
                                        type="number"
                                        placeholder="e.g. 50000"
                                        value={editFormData.contractValue}
                                        onChange={(e) => setEditFormData({ ...editFormData, contractValue: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-paymentTerms">Payment Terms</Label>
                                    <Input
                                        id="edit-paymentTerms"
                                        placeholder="e.g. Net 30"
                                        value={editFormData.paymentTerms}
                                        onChange={(e) => setEditFormData({ ...editFormData, paymentTerms: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-contractStartDate">Start Date</Label>
                                    <Input
                                        id="edit-contractStartDate"
                                        type="date"
                                        value={editFormData.contractStartDate}
                                        onChange={(e) => setEditFormData({ ...editFormData, contractStartDate: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-contractEndDate">End Date</Label>
                                    <Input
                                        id="edit-contractEndDate"
                                        type="date"
                                        value={editFormData.contractEndDate}
                                        onChange={(e) => setEditFormData({ ...editFormData, contractEndDate: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1.5 md:col-span-2">
                                    <Label htmlFor="edit-contractRenewalDate">Renewal Date</Label>
                                    <Input
                                        id="edit-contractRenewalDate"
                                        type="date"
                                        value={editFormData.contractRenewalDate}
                                        onChange={(e) => setEditFormData({ ...editFormData, contractRenewalDate: e.target.value })}
                                    />
                                </div>
                            </Grid>
                        </div>

                        {/* Description */}
                        <div className="space-y-1.5 pt-3 border-t">
                            <Label htmlFor="edit-description">Description</Label>
                            <textarea
                                id="edit-description"
                                className="flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                value={editFormData.description}
                                onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                                rows={2}
                            />
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setEditDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleSaveEdit} disabled={saving}>
                            {saving ? (
                                <>
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    Saving...
                                </>
                            ) : 'Save Changes'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default VendorDetail;
