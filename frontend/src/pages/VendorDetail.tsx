/**
 * =============================================================================
 * Vendor Detail Page - Enhanced with Tabs & Collapsible Attribute Groups
 * =============================================================================
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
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
// import { EvidenceScoreBadge } from '../components/evidence/EvidenceScoreBadge';
import { Vendor, Assessment, TenantConfig, Risk, User as UserType } from '../types';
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
import CustomAttributeFields from '../components/CustomAttributeFields';
import { MultiSelect, Option } from '../components/ui/multi-select';
import { TagsInput } from '../components/TagsInput';
import { Combobox, ComboboxOption } from '../components/ui/combobox';
import { Textarea } from '../components/ui/textarea';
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
    const { hasRole, hasPermission } = useAuth();
    const [vendor, setVendor] = useState<Vendor | null>(null);
    const [assessments, setAssessments] = useState<Assessment[]>([]);
    const [risks, setRisks] = useState<Risk[]>([]);
    const [findings, setFindings] = useState<any[]>([]);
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
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [dialogError, setDialogError] = useState<string>('');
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
        internalOwner: '',
        assessorId: '',
        newOwnerEmail: '',
        newAssessorEmail: '',
        dataElements: [] as string[],
        tags: [] as string[],
        customAttributes: {} as Record<string, any>,
        contractValue: '',
        contractStartDate: '',
        contractEndDate: '',
        contractRenewalDate: '',
        paymentTerms: ''
    });
    const [saving, setSaving] = useState(false);

    // Edit dialog lookup data (same as Vendors.tsx)
    const [internalOwners, setInternalOwners] = useState<UserType[]>([]);
    const [assessors, setAssessors] = useState<UserType[]>([]);
    const [dataElementOptions, setDataElementOptions] = useState<Option[]>([]);
    const [contactSuggestions, setContactSuggestions] = useState<ComboboxOption[]>([]);

    // Risk Filters
    const [riskFilter, setRiskFilter] = useState({
        openOnly: true,
        severity: 'All',
        assessmentId: 'All'
    });
    // Fetch edit dialog lookup data
    const fetchEditLookupData = async () => {
        try {
            const response = await api.get('/users?limit=100');
            const owners = response.data.data.users.filter((u: UserType) => u.role === 'Business Owner');
            setInternalOwners(owners);
            const assessorList = response.data.data.users.filter((u: UserType) => u.role === 'Assessor');
            setAssessors(assessorList);
        } catch (err) {
            console.error('Failed to load users for edit dialog');
        }
        try {
            const response = await api.get('/tenants/settings');
            if (response.data.success && response.data.data.dataElementOptions) {
                setDataElementOptions(response.data.data.dataElementOptions.map((opt: string) => ({ label: opt, value: opt })));
            }
        } catch (err) {
            console.error('Failed to load tenant settings');
        }
        try {
            const response = await api.get('/vendors/contacts');
            const suggestions = response.data.data.map((c: any) => ({
                value: c.name,
                label: c.name,
                email: c.email
            }));
            setContactSuggestions(suggestions);
        } catch (err) {
            console.error('Failed to load contacts');
        }
    };

    const handleOpenEditDialog = () => {
        if (!vendor) return;
        const v = vendor as any;
        // Fetch lookup data for the edit dialog
        fetchEditLookupData();
        setFieldErrors({});
        setDialogError('');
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
            internalOwner: typeof vendor.internalOwner === 'object' ? vendor.internalOwner?._id || '' : (vendor.internalOwner || ''),
            assessorId: typeof vendor.assessorId === 'object' ? vendor.assessorId?._id || '' : (vendor.assessorId || ''),
            newOwnerEmail: '',
            newAssessorEmail: '',
            dataElements: vendor.dataElements || [],
            tags: vendor.tags || [],
            customAttributes: v.customAttributes || {},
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
            setFieldErrors({});
            setDialogError('');

            // Build contract object
            const contract: any = {};
            if (editFormData.contractValue) contract.value = parseFloat(editFormData.contractValue);
            if (editFormData.contractStartDate) contract.startDate = new Date(editFormData.contractStartDate);
            if (editFormData.contractEndDate) contract.endDate = new Date(editFormData.contractEndDate);
            if (editFormData.contractRenewalDate) contract.renewalDate = new Date(editFormData.contractRenewalDate);
            if (editFormData.paymentTerms) contract.paymentTerms = editFormData.paymentTerms;

            // Build payload — includes all fields the Admin edit dialog has
            const payload: any = {
                name: editFormData.name,
                department: editFormData.department,
                description: editFormData.description,
                contactName: editFormData.contactName,
                contactEmail: editFormData.contactEmail,
                contactPhone: editFormData.contactPhone,
                website: editFormData.website,
                industry: editFormData.industry,
                riskTier: editFormData.riskTier,
                dataElements: editFormData.dataElements,
                tags: editFormData.tags,
                customAttributes: editFormData.customAttributes
            };

            // Handle new Business Owner creation
            const isNewOwner = editFormData.internalOwner && !internalOwners.some(u => u._id === editFormData.internalOwner);
            if (isNewOwner && editFormData.newOwnerEmail) {
                payload.newInternalOwner = { name: editFormData.internalOwner, email: editFormData.newOwnerEmail };
            } else if (editFormData.internalOwner) {
                payload.internalOwner = editFormData.internalOwner;
            }

            // Handle new Assessor creation
            const isNewAssessor = editFormData.assessorId && !assessors.some(u => u._id === editFormData.assessorId);
            if (isNewAssessor && editFormData.newAssessorEmail) {
                payload.newAssessor = { name: editFormData.assessorId, email: editFormData.newAssessorEmail };
            } else if (editFormData.assessorId) {
                payload.assessorId = editFormData.assessorId;
            }

            // Remove empty string values
            Object.keys(payload).forEach(key => {
                if (payload[key] === '') {
                    delete payload[key];
                }
            });

            // Preserve existing contract fields (like documentUrl)
            if (Object.keys(contract).length > 0 || (vendor as any).contract) {
                payload.contract = { ...(vendor as any).contract, ...contract };
            }

            await api.put(`/vendors/${vendor._id}`, payload);

            // Refresh vendor data
            const res = await api.get(`/vendors/${vendor._id}`);
            setVendor(res.data.data.vendor);
            setEditDialogOpen(false);
        } catch (err: any) {
            console.error('Failed to save vendor:', err);
            const responseData = err.response?.data;
            if (responseData?.errors && Array.isArray(responseData.errors)) {
                const errorsMap: Record<string, string> = {};
                responseData.errors.forEach((e: any) => {
                    let field = e.field;
                    if (field === 'contract.value') field = 'contractValue';
                    else if (field === 'contract.startDate') field = 'contractStartDate';
                    else if (field === 'contract.endDate') field = 'contractEndDate';
                    else if (field === 'contract.renewalDate') field = 'contractRenewalDate';
                    else if (field === 'contract.paymentTerms') field = 'paymentTerms';
                    else if (field === 'newInternalOwner.name') field = 'internalOwner';
                    else if (field === 'newInternalOwner.email') field = 'newOwnerEmail';
                    else if (field === 'newAssessor.name') field = 'assessorId';
                    else if (field === 'newAssessor.email') field = 'newAssessorEmail';
                    errorsMap[field] = e.message;
                });
                setFieldErrors(errorsMap);
                setDialogError(responseData.message || 'Validation Error');
            } else {
                setDialogError(responseData?.message || 'Failed to save vendor');
            }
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
            const [vendorRes, assessmentsRes, risksRes, findingsRes] = await Promise.all([
                api.get(`/vendors/${id}`),
                api.get(`/assessments?vendorId=${id}`),
                api.get(`/risks?vendorId=${id}`),
                api.get(`/assessments/vendor/${id}/findings`).catch(() => ({ data: { data: { findings: [] } } }))
            ]);
            setVendor(vendorRes.data.data.vendor);
            setAssessments(assessmentsRes.data.data.assessments || []);
            setRisks(risksRes.data.risks || risksRes.data.data?.risks || []);
            setFindings(findingsRes.data.data?.findings || []);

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

    // Determine risk tier accent color for the page
    const riskTierAccent = (() => {
        const tier = (vendor as any).inherentRiskTier;
        if (tier === 'Critical') return 'from-red-500 to-red-400';
        if (tier === 'High') return 'from-orange-500 to-orange-400';
        if (tier === 'Medium') return 'from-amber-500 to-amber-400';
        if (tier === 'Low') return 'from-emerald-500 to-emerald-400';
        return 'from-slate-400 to-slate-300';
    })();

    return (
        <div className="h-full flex flex-col bg-slate-50/70 dark:bg-slate-900/50">
            {/* Header Card */}
            <div className={cn("bg-white border-b shadow-sm")}>
                {/* Risk Tier Accent Bar */}
                <div className={cn("h-1 w-full bg-gradient-to-r", riskTierAccent)} />

                <Container className="py-4">
                    {/* Breadcrumbs */}
                    <div className="flex items-center gap-2 mb-3">
                        <Button variant="ghost" size="sm" onClick={() => navigate('/vendors')} className="h-6 w-6 p-0 hover:bg-slate-100 rounded-full">
                            <ArrowLeft className="h-4 w-4 text-slate-500" />
                        </Button>
                        <div className="flex items-center text-xs text-muted-foreground">
                            <Link to="/vendors" className="hover:text-slate-900 transition-colors">Vendors</Link>
                            <ChevronRight className="h-3 w-3 mx-1" />
                            <span className="font-medium text-foreground">{vendor.name}</span>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                        <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-2.5 flex-wrap">
                                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{vendor.name}</h1>
                                {vendor.vendorCode && (
                                    <Badge variant="outline" className="font-mono text-xs bg-slate-50 text-slate-600 border-slate-300">
                                        {vendor.vendorCode}
                                    </Badge>
                                )}
                                <VendorStatusBadge status={(vendor as any).vendor_status || vendor.status} />
                                {assessments.some(a => a.assessment_type === 'Periodic') && (
                                    <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-xs">
                                        <RefreshCw className="h-3 w-3 mr-1" />
                                        Reassessment
                                    </Badge>
                                )}
                                {/* Evidence score badge — hidden until feature is ready
                                {(vendor as any).evidenceScore != null && (
                                    <div className="flex items-center gap-1.5">
                                        <EvidenceScoreBadge score={(vendor as any).evidenceScore} size="sm" showLabel={false} />
                                        <span className="text-xs text-gray-400">Evidence</span>
                                    </div>
                                )} */}
                            </div>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                <div className="flex items-center gap-1.5">
                                    <Building2 className="h-3.5 w-3.5" />
                                    {vendor.industry}
                                </div>
                                {vendor.department && (
                                    <div className="flex items-center gap-1.5">
                                        <Users className="h-3.5 w-3.5" />
                                        {vendor.department}
                                    </div>
                                )}
                                {vendor.website && (
                                    <a href={vendor.website} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 hover:text-blue-600 transition-colors">
                                        <Globe className="h-3.5 w-3.5" />
                                        {vendor.website.replace(/^https?:\/\//, '')}
                                    </a>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            {/* Quick Stats */}
                            <div className="flex items-center gap-3 mr-3">
                                {(() => {
                                    const tier = (vendor as any).inherentRiskTier;
                                    const score = (vendor as any).inherentRiskScore;
                                    const hasRisk = tier && tier !== 'Unassigned';
                                    const riskColor = tier === 'Critical' ? 'text-red-600' : tier === 'High' ? 'text-orange-600' : tier === 'Medium' ? 'text-amber-600' : tier === 'Low' ? 'text-green-600' : 'text-slate-400';
                                    return (
                                        <div className="text-center px-3">
                                            <p className={cn("text-lg font-bold leading-none", riskColor)}>
                                                {hasRisk ? tier : '-'}
                                            </p>
                                            <p className="text-[10px] text-muted-foreground mt-0.5">
                                                Inherent Risk{typeof score === 'number' ? ` · ${score}` : ''}
                                            </p>
                                        </div>
                                    );
                                })()}
                                <div className="w-px h-8 bg-slate-200" />
                                <div className="text-center px-3">
                                    <p className="text-lg font-bold leading-none text-slate-900">{assessments.length}</p>
                                    <p className="text-[10px] text-muted-foreground mt-0.5">Assessments</p>
                                </div>
                                <div className="w-px h-8 bg-slate-200" />
                                <div className="text-center px-3">
                                    <p className="text-lg font-bold leading-none text-slate-900">{risks.length}</p>
                                    <p className="text-[10px] text-muted-foreground mt-0.5">Open Issues</p>
                                </div>
                            </div>

                            <Button
                                variant="outline"
                                size="sm"
                                className="h-8 bg-white hover:bg-slate-100 transition-colors"
                                onClick={() => setHistoryOpen(true)}
                            >
                                <Clock className="h-3.5 w-3.5 mr-1.5" /> History
                            </Button>

                            {((vendor as any).vendor_status || vendor.status) !== 'Offboarded' && !(vendor as any).offboardingStatus && hasPermission('vendors_manage') && (
                                <>
                                    <Button variant="outline" size="sm" className="h-8 bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 transition-colors" onClick={handleOpenEditDialog}>
                                        <Edit className="h-3.5 w-3.5 mr-1.5" /> Edit
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="h-8 text-red-600 border-red-200 hover:bg-red-50"
                                        onClick={() => setOffboardDialogOpen(true)}
                                    >
                                        <Archive className="h-3.5 w-3.5 mr-1.5" /> Offboard
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                </Container>
            </div>

            <Container className="py-3 flex-1 flex flex-col min-h-0">
                <VStack gap={3} className="h-full">

                    {/* Content Area */}
                    <div className="flex-1 flex flex-col min-h-0 space-y-3">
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
                                    {(vendor as any).offboardingStatus === 'Pending Approval' && hasPermission('vendors_manage') && (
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
                        <Tabs defaultValue="overview" className="flex-1 flex flex-col min-h-0 space-y-2">
                            <TabsList className="w-full justify-start rounded-none border-b bg-transparent p-0 h-auto shrink-0">
                                <TabsTrigger
                                    value="overview"
                                    className="relative h-9 rounded-none border-b-2 border-b-transparent bg-transparent px-3 pb-2 pt-2 text-sm font-medium text-muted-foreground shadow-none transition-all duration-150 data-[state=active]:border-b-blue-600 data-[state=active]:bg-blue-50/60 data-[state=active]:text-blue-700 data-[state=active]:shadow-none hover:text-slate-600 hover:bg-slate-50"
                                >
                                    <LayoutDashboard className="mr-2 h-4 w-4" />
                                    Overview
                                </TabsTrigger>
                                <TabsTrigger
                                    value="assessments"
                                    className="relative h-9 rounded-none border-b-2 border-b-transparent bg-transparent px-3 pb-2 pt-2 text-sm font-medium text-muted-foreground shadow-none transition-all duration-150 data-[state=active]:border-b-blue-600 data-[state=active]:bg-blue-50/60 data-[state=active]:text-blue-700 data-[state=active]:shadow-none hover:text-slate-600 hover:bg-slate-50"
                                >
                                    <ClipboardList className="mr-2 h-4 w-4" />
                                    Assessments
                                    {assessments.length > 0 && (
                                        <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">
                                            {assessments.length}
                                        </span>
                                    )}
                                </TabsTrigger>
                                <TabsTrigger
                                    value="risks"
                                    className="relative h-9 rounded-none border-b-2 border-b-transparent bg-transparent px-3 pb-2 pt-2 text-sm font-medium text-muted-foreground shadow-none transition-all duration-150 data-[state=active]:border-b-blue-600 data-[state=active]:bg-blue-50/60 data-[state=active]:text-blue-700 data-[state=active]:shadow-none hover:text-slate-600 hover:bg-slate-50"
                                >
                                    <ShieldAlert className="mr-2 h-4 w-4" />
                                    Risks
                                    {((vendor as any).openRisksCount || 0) > 0 && (
                                        <span className="ml-2 rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-700">
                                            {(vendor as any).openRisksCount}
                                        </span>
                                    )}
                                </TabsTrigger>
                            </TabsList>

                            {/* Overview Tab */}
                            <TabsContent value="overview" className="flex-1 min-h-0 mt-4">
                                <div className="flex gap-5 h-full">
                                    {/* LEFT PANEL - Main Attributes (scrollable) */}
                                    <div className="flex-1 min-w-0 space-y-4 h-full overflow-y-auto pr-2 pb-10">

                                        {/* General Information */}
                                        <VendorAttributeGroup title="General Information" icon={<Building2 className="h-4 w-4" />} accentColor="blue">
                                            {vendor.description && (
                                                <p className="text-sm text-slate-600 leading-relaxed">{vendor.description}</p>
                                            )}
                                            {vendor.tags && vendor.tags.length > 0 && (
                                                <div className="flex flex-wrap gap-1.5 mt-3">
                                                    {vendor.tags.map(tag => (
                                                        <Badge key={tag} variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                                                            {tag}
                                                        </Badge>
                                                    ))}
                                                </div>
                                            )}
                                            {vendor.dataElements && vendor.dataElements.length > 0 && (
                                                <div className="mt-3 pt-3 border-t border-slate-100">
                                                    <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-2">Data Elements Handled</div>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {vendor.dataElements.map(element => (
                                                            <Badge key={element} variant="outline" className="text-xs bg-purple-50 text-purple-700 border-purple-200 px-2.5 py-1">
                                                                <Database className="h-3 w-3 mr-1" />
                                                                {element}
                                                            </Badge>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </VendorAttributeGroup>

                                        {/* Contact & Assignments - Merged into single card */}
                                        <VendorAttributeGroup title="People & Contact" icon={<Users className="h-4 w-4" />} accentColor="green">
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                {/* Vendor Contact */}
                                                <div className="space-y-2 p-3 rounded-lg bg-slate-50/50 border border-slate-100">
                                                    <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-2">Vendor Contact</div>
                                                    <div className="flex items-center gap-2 text-sm">
                                                        <User className="h-3.5 w-3.5 text-emerald-500" />
                                                        <span className="font-medium text-slate-700">{vendor.contactName}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 text-sm">
                                                        <Mail className="h-3.5 w-3.5 text-emerald-500" />
                                                        <a href={`mailto:${vendor.contactEmail}`} className="text-blue-600 hover:underline text-xs">{vendor.contactEmail}</a>
                                                    </div>
                                                    {vendor.contactPhone && (
                                                        <div className="flex items-center gap-2 text-sm">
                                                            <Phone className="h-3.5 w-3.5 text-emerald-500" />
                                                            <span className="text-slate-600 text-xs">{vendor.contactPhone}</span>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Internal Owner */}
                                                <div className="space-y-2 p-3 rounded-lg bg-slate-50/50 border border-slate-100">
                                                    <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-2">Business Owner</div>
                                                    {getUser(vendor.internalOwner) ? (
                                                        <>
                                                            <div className="flex items-center gap-2 text-sm">
                                                                <User className="h-3.5 w-3.5 text-blue-500" />
                                                                <span className="font-medium text-slate-700">{getUser(vendor.internalOwner).name}</span>
                                                            </div>
                                                            <div className="flex items-center gap-2 text-sm">
                                                                <Mail className="h-3.5 w-3.5 text-blue-500" />
                                                                <span className="text-xs text-slate-500">{getUser(vendor.internalOwner).email}</span>
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <span className="text-sm text-slate-400 italic">Not assigned</span>
                                                    )}
                                                </div>

                                                {/* Assessor */}
                                                <div className="space-y-2 p-3 rounded-lg bg-slate-50/50 border border-slate-100">
                                                    <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-2">Assessor</div>
                                                    {getUser(vendor.assessorId) ? (
                                                        <>
                                                            <div className="flex items-center gap-2 text-sm">
                                                                <User className="h-3.5 w-3.5 text-purple-500" />
                                                                <span className="font-medium text-slate-700">{getUser(vendor.assessorId).name}</span>
                                                            </div>
                                                            <div className="flex items-center gap-2 text-sm">
                                                                <Mail className="h-3.5 w-3.5 text-purple-500" />
                                                                <span className="text-xs text-slate-500">{getUser(vendor.assessorId).email}</span>
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <span className="text-sm text-slate-400 italic">Not assigned</span>
                                                    )}
                                                </div>
                                            </div>
                                        </VendorAttributeGroup>

                                        {/* Data Handling - merged into General Information above */}

                                        {/* Risk Scoring Formulas */}
                                        {tenantConfig?.riskFormulas && tenantConfig.riskFormulas.some(f => f.isActive !== false) && (
                                            <VendorAttributeGroup
                                                title="Risk Scoring"
                                                icon={<LayoutDashboard className="h-4 w-4" />}
                                                defaultOpen={true}
                                                accentColor="amber"
                                            >
                                                <div className="space-y-3">
                                                    {tenantConfig.riskFormulas
                                                        .filter(f => f.isActive !== false)
                                                        .map(formula => {
                                                            const formulaId = formula._id;
                                                            const results = (vendor as any).scoringResults || {};
                                                            const result = results[formulaId];
                                                            const hasResult = result && typeof result.score === 'number';

                                                            return (
                                                                <div key={formula._id} className="border rounded-lg p-3 bg-white shadow-sm hover:shadow transition-shadow">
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
                                            accentColor="slate"
                                        >
                                            <CustomAttributeDisplay
                                                values={(vendor as any).customAttributes || {}}
                                            />
                                        </VendorAttributeGroup>
                                    </div>

                                    {/* RIGHT SIDEBAR - Summary Cards (scrollable) */}
                                    <div className="w-[30%] min-w-[280px] max-w-[360px] space-y-4 h-full overflow-y-auto pl-2 pb-10">

                                        {/* Risk Score Card */}
                                        <VendorRiskCard
                                            vendorId={vendor._id}
                                            initialScore={vendor.riskScore}
                                            initialTier={vendor.riskTier}
                                        />

                                        {/* Contract Information - auto-open when data exists */}
                                        <VendorAttributeGroup
                                            title="Contract Information"
                                            icon={<FileText className="h-4 w-4" />}
                                            defaultOpen={!!((vendor as any).contract?.value || (vendor as any).contract?.startDate)}
                                            accentColor="blue"
                                        >
                                            <div className="space-y-3">
                                                {(vendor as any).contract?.value && (
                                                    <div className="flex items-center justify-between text-sm">
                                                        <span className="text-muted-foreground">Value</span>
                                                        <span className="font-semibold text-emerald-700">{formatCurrency((vendor as any).contract.value)}</span>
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
                                                            className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-800 hover:underline transition-colors"
                                                        >
                                                            <FileText className="h-3.5 w-3.5" />
                                                            <span>View Contract Document</span>
                                                            <Download className="h-3 w-3" />
                                                        </a>
                                                    ) : (
                                                        <p className="text-xs text-muted-foreground italic">No contract document uploaded</p>
                                                    )}

                                                    {/* Upload Button */}
                                                    {hasPermission('vendors_manage') && (
                                                        <>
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
                                                        </>
                                                    )}
                                                </div>

                                                {!((vendor as any).contract?.value || (vendor as any).contract?.startDate) && (
                                                    <p className="text-sm text-muted-foreground italic">No contract information available</p>
                                                )}
                                            </div>
                                        </VendorAttributeGroup>

                                        {/* Certifications - auto-open when data exists */}
                                        <VendorAttributeGroup
                                            title="Certifications"
                                            icon={<Shield className="h-4 w-4" />}
                                            defaultOpen={!!((vendor as any).certifications && (vendor as any).certifications.length > 0)}
                                            accentColor="green"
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
                                                {hasPermission('vendors_manage') && (
                                                    showCertDialog ? (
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
                                                    )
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

                                {/* Assessment Findings Section */}
                                {findings.length > 0 && (
                                    <Card className="mb-6">
                                        <CardHeader className="pb-3">
                                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                                <CardTitle className="text-base flex items-center gap-2">
                                                    <AlertCircle className="h-5 w-5 text-amber-600" />
                                                    Assessment Findings
                                                    <Badge variant="secondary" className="bg-amber-100 text-amber-800 text-xs">{findings.length} identified</Badge>
                                                </CardTitle>
                                            </div>
                                            <p className="text-xs text-muted-foreground mt-1">
                                                Flagged questions and concerns identified during assessment reviews.
                                            </p>
                                        </CardHeader>
                                        <CardContent>
                                            {/* Group findings by assessment */}
                                            {Object.entries(
                                                findings.reduce((groups: Record<string, any[]>, finding: any) => {
                                                    const key = finding.assessmentName || 'Unknown Assessment';
                                                    if (!groups[key]) groups[key] = [];
                                                    groups[key].push(finding);
                                                    return groups;
                                                }, {} as Record<string, any[]>)
                                            ).map(([assessmentName, assessmentFindings]: [string, any[]]) => (
                                                <div key={assessmentName} className="border rounded-md overflow-hidden mb-4 last:mb-0">
                                                    <div className="bg-amber-50 px-4 py-2 border-b font-medium text-sm flex justify-between items-center">
                                                        <div className="flex items-center gap-2">
                                                            <span>{assessmentName}</span>
                                                            <Badge variant="outline" className="text-[10px] bg-white">
                                                                {(assessmentFindings[0] as any)?.assessmentType}
                                                            </Badge>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            {assessmentFindings.some((f: any) => f.severity === 'Critical') && (
                                                                <Badge variant="outline" className="bg-red-100 text-red-800 border-red-200 text-[10px]">
                                                                    {assessmentFindings.filter((f: any) => f.severity === 'Critical').length} Critical
                                                                </Badge>
                                                            )}
                                                            {assessmentFindings.some((f: any) => f.severity === 'High') && (
                                                                <Badge variant="outline" className="bg-orange-100 text-orange-800 border-orange-200 text-[10px]">
                                                                    {assessmentFindings.filter((f: any) => f.severity === 'High').length} High
                                                                </Badge>
                                                            )}
                                                            <Badge variant="secondary" className="text-xs">{assessmentFindings.length} findings</Badge>
                                                        </div>
                                                    </div>
                                                    <Table>
                                                        <TableHeader>
                                                            <TableRow>
                                                                <TableHead className="w-[35%]">Question</TableHead>
                                                                <TableHead className="w-[25%]">Response</TableHead>
                                                                <TableHead>Severity</TableHead>
                                                                <TableHead>Date Identified</TableHead>
                                                                <TableHead className="text-right">Assessment</TableHead>
                                                            </TableRow>
                                                        </TableHeader>
                                                        <TableBody>
                                                            {assessmentFindings.map((finding: any) => (
                                                                <TableRow key={finding._id}>
                                                                    <TableCell className="font-medium">
                                                                        <p className="text-sm truncate max-w-[300px]" title={finding.questionText}>
                                                                            {finding.questionText}
                                                                        </p>
                                                                    </TableCell>
                                                                    <TableCell>
                                                                        <p className="text-sm text-muted-foreground truncate max-w-[200px]" title={typeof finding.answer === 'string' ? finding.answer : JSON.stringify(finding.answer)}>
                                                                            {typeof finding.answer === 'string' ? finding.answer : (finding.answer != null ? JSON.stringify(finding.answer) : '-')}
                                                                        </p>
                                                                    </TableCell>
                                                                    <TableCell>
                                                                        <Badge variant="outline" className={cn(
                                                                            "font-semibold text-[11px]",
                                                                            finding.severity === 'Critical' ? "bg-red-50 text-red-700 border-red-200" :
                                                                                finding.severity === 'High' ? "bg-orange-50 text-orange-700 border-orange-200" :
                                                                                    finding.severity === 'Medium' ? "bg-amber-50 text-amber-700 border-amber-200" :
                                                                                        "bg-green-50 text-green-700 border-green-200"
                                                                        )}>
                                                                            {finding.severity}
                                                                        </Badge>
                                                                    </TableCell>
                                                                    <TableCell className="text-xs text-muted-foreground">
                                                                        {finding.identifiedDate ? new Date(finding.identifiedDate).toLocaleDateString() : '-'}
                                                                    </TableCell>
                                                                    <TableCell className="text-right">
                                                                        <Button variant="ghost" size="sm" className="h-7 text-xs" asChild>
                                                                            <Link to={`/assessments/${finding.assessmentId}`}>
                                                                                View <ChevronRight className="ml-1 h-3 w-3" />
                                                                            </Link>
                                                                        </Button>
                                                                    </TableCell>
                                                                </TableRow>
                                                            ))}
                                                        </TableBody>
                                                    </Table>
                                                </div>
                                            ))}
                                        </CardContent>
                                    </Card>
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

            {/* Edit Vendor Dialog — Full-Featured (matches Vendors.tsx Admin dialog) */}
            <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
                <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto p-0">
                    {/* Premium Gradient Header */}
                    <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-5 text-white rounded-t-lg">
                        <DialogHeader className="space-y-1">
                            <DialogTitle className="text-lg font-semibold text-white">
                                Edit Vendor
                            </DialogTitle>
                            <DialogDescription className="text-blue-100 text-sm">
                                Update vendor information below.
                            </DialogDescription>
                        </DialogHeader>
                    </div>

                    <div className="px-6 py-5 space-y-6">
                        {dialogError && (
                            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm flex items-center gap-2">
                                <ShieldAlert className="w-5 h-5 shrink-0 text-red-600" />
                                <span>{dialogError}</span>
                            </div>
                        )}

                        {/* ── Section: Vendor Details ── */}
                        <div>
                            <div className="flex items-center gap-2 mb-4">
                                <div className="h-5 w-1 rounded-full bg-blue-500" />
                                <h3 className="text-sm font-semibold text-slate-800">Vendor Details</h3>
                            </div>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-name" className="text-xs font-medium text-slate-600">Vendor Name <span className="text-red-500">*</span></Label>
                                    <Input id="edit-name" value={editFormData.name} onChange={(e) => {
                                        setEditFormData({ ...editFormData, name: e.target.value });
                                        if (fieldErrors.name) setFieldErrors(prev => { const n = { ...prev }; delete n.name; return n; });
                                    }} placeholder="Enter vendor name" className={fieldErrors.name ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                    {fieldErrors.name && <p className="text-xs text-red-500 mt-1">{fieldErrors.name}</p>}
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-industry" className="text-xs font-medium text-slate-600">Industry</Label>
                                    <Select value={editFormData.industry} onValueChange={(val) => {
                                        setEditFormData({ ...editFormData, industry: val });
                                        if (fieldErrors.industry) setFieldErrors(prev => { const n = { ...prev }; delete n.industry; return n; });
                                    }}>
                                        <SelectTrigger className={fieldErrors.industry ? 'border-red-500 focus:ring-red-500' : ''}><SelectValue placeholder="Select Industry" /></SelectTrigger>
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
                                    {fieldErrors.industry && <p className="text-xs text-red-500 mt-1">{fieldErrors.industry}</p>}
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-department" className="text-xs font-medium text-slate-600">Department</Label>
                                    <Input id="edit-department" value={editFormData.department} onChange={(e) => {
                                        setEditFormData({ ...editFormData, department: e.target.value });
                                        if (fieldErrors.department) setFieldErrors(prev => { const n = { ...prev }; delete n.department; return n; });
                                    }} placeholder="e.g. IT, Legal, HR" className={fieldErrors.department ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                    {fieldErrors.department && <p className="text-xs text-red-500 mt-1">{fieldErrors.department}</p>}
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-medium text-slate-600">Data Elements</Label>
                                    <MultiSelect
                                        options={dataElementOptions}
                                        selected={editFormData.dataElements}
                                        onChange={(selected) => setEditFormData({ ...editFormData, dataElements: selected })}
                                        placeholder="Select Data Elements"
                                    />
                                </div>
                                <div className="space-y-1.5 col-span-2">
                                    <Label htmlFor="edit-description" className="text-xs font-medium text-slate-600">Description</Label>
                                    <textarea
                                        className={cn("flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                                            fieldErrors.description ? 'border-red-500 focus-visible:ring-red-500' : ''
                                        )}
                                        value={editFormData.description}
                                        onChange={(e) => {
                                            setEditFormData({ ...editFormData, description: e.target.value });
                                            if (fieldErrors.description) setFieldErrors(prev => { const n = { ...prev }; delete n.description; return n; });
                                        }}
                                        rows={2}
                                        placeholder="Brief description of the vendor and services provided"
                                    />
                                    {fieldErrors.description && <p className="text-xs text-red-500 mt-1">{fieldErrors.description}</p>}
                                </div>
                                <div className="space-y-1.5 col-span-2">
                                    <Label className="text-xs font-medium text-slate-600">Tags</Label>
                                    <TagsInput
                                        tags={editFormData.tags}
                                        onChange={(tags) => setEditFormData({ ...editFormData, tags })}
                                        placeholder="Add tag (e.g., Critical, Cloud Provider, GDPR)"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* ── Section: People ── */}
                        <div>
                            <div className="flex items-center gap-2 mb-4">
                                <div className="h-5 w-1 rounded-full bg-emerald-500" />
                                <h3 className="text-sm font-semibold text-slate-800">People</h3>
                            </div>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-medium text-slate-600">Internal Business Owner</Label>
                                    <Combobox
                                        options={internalOwners.map(u => ({ value: u._id, label: u.name, email: u.email }))}
                                        value={editFormData.internalOwner}
                                        onChange={(val) => {
                                            const isExisting = internalOwners.some(u => u._id === val);
                                            setEditFormData(prev => ({ ...prev, internalOwner: val, newOwnerEmail: isExisting ? '' : prev.newOwnerEmail }));
                                            if (fieldErrors.internalOwner) setFieldErrors(prev => { const n = { ...prev }; delete n.internalOwner; return n; });
                                        }}
                                        placeholder="Search or enter name"
                                        allowCustom={true}
                                        error={!!fieldErrors.internalOwner}
                                    />
                                    {fieldErrors.internalOwner && <p className="text-xs text-red-500 mt-1">{fieldErrors.internalOwner}</p>}
                                    {editFormData.internalOwner && !internalOwners.some(u => u._id === editFormData.internalOwner) && (
                                        <div className="mt-1">
                                            <Input
                                                type="email"
                                                placeholder="Enter email for new Business Owner"
                                                value={editFormData.newOwnerEmail}
                                                onChange={(e) => {
                                                    setEditFormData(prev => ({ ...prev, newOwnerEmail: e.target.value }));
                                                    if (fieldErrors.newOwnerEmail) setFieldErrors(prev => { const n = { ...prev }; delete n.newOwnerEmail; return n; });
                                                }}
                                                className={cn("text-xs", fieldErrors.newOwnerEmail ? 'border-red-500 focus-visible:ring-red-500' : '')}
                                            />
                                            {fieldErrors.newOwnerEmail && <p className="text-xs text-red-500 mt-1">{fieldErrors.newOwnerEmail}</p>}
                                            <p className="text-[10px] text-emerald-600 mt-0.5">New user will be created with "Business Owner" role</p>
                                        </div>
                                    )}
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-medium text-slate-600">Assessor (Optional)</Label>
                                    <Combobox
                                        options={assessors.map(u => ({ value: u._id, label: u.name, email: u.email }))}
                                        value={editFormData.assessorId}
                                        onChange={(val) => {
                                            const isExisting = assessors.some(u => u._id === val);
                                            setEditFormData(prev => ({ ...prev, assessorId: val, newAssessorEmail: isExisting ? '' : prev.newAssessorEmail }));
                                            if (fieldErrors.assessorId) setFieldErrors(prev => { const n = { ...prev }; delete n.assessorId; return n; });
                                        }}
                                        placeholder="Search or enter name"
                                        allowCustom={true}
                                        error={!!fieldErrors.assessorId}
                                    />
                                    {fieldErrors.assessorId && <p className="text-xs text-red-500 mt-1">{fieldErrors.assessorId}</p>}
                                    {editFormData.assessorId && !assessors.some(u => u._id === editFormData.assessorId) && (
                                        <div className="mt-1">
                                            <Input
                                                type="email"
                                                placeholder="Enter email for new Assessor"
                                                value={editFormData.newAssessorEmail}
                                                onChange={(e) => {
                                                    setEditFormData(prev => ({ ...prev, newAssessorEmail: e.target.value }));
                                                    if (fieldErrors.newAssessorEmail) setFieldErrors(prev => { const n = { ...prev }; delete n.newAssessorEmail; return n; });
                                                }}
                                                className={cn("text-xs", fieldErrors.newAssessorEmail ? 'border-red-500 focus-visible:ring-red-500' : '')}
                                            />
                                            {fieldErrors.newAssessorEmail && <p className="text-xs text-red-500 mt-1">{fieldErrors.newAssessorEmail}</p>}
                                            <p className="text-[10px] text-emerald-600 mt-0.5">New user will be created with "Assessor" role</p>
                                        </div>
                                    )}
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-medium text-slate-600">Vendor PoC Name <span className="text-red-500">*</span></Label>
                                    <Combobox
                                        options={contactSuggestions}
                                        value={editFormData.contactName}
                                        onChange={(val) => {
                                            setEditFormData({ ...editFormData, contactName: val });
                                            if (fieldErrors.contactName) setFieldErrors(prev => { const n = { ...prev }; delete n.contactName; return n; });
                                        }}
                                        onSelect={(opt) => {
                                            if (opt.email) {
                                                setEditFormData(prev => ({ ...prev, contactEmail: opt.email || prev.contactEmail }));
                                            }
                                        }}
                                        onPreview={(opt) => {
                                            setEditFormData(prev => ({ ...prev, contactEmail: opt.email || "" }));
                                        }}
                                        placeholder="Search or enter name"
                                        allowCustom={true}
                                        error={!!fieldErrors.contactName}
                                    />
                                    {fieldErrors.contactName && <p className="text-xs text-red-500 mt-1">{fieldErrors.contactName}</p>}
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-medium text-slate-600">Vendor PoC Email <span className="text-red-500">*</span></Label>
                                    <Combobox
                                        options={contactSuggestions.map(c => ({ value: c.email || '', label: c.email || '', name: c.label }))}
                                        value={editFormData.contactEmail}
                                        onChange={(val) => {
                                            setEditFormData({ ...editFormData, contactEmail: val });
                                            if (fieldErrors.contactEmail) setFieldErrors(prev => { const n = { ...prev }; delete n.contactEmail; return n; });
                                        }}
                                        onSelect={(opt) => {
                                            if (opt.name) {
                                                setEditFormData(prev => ({ ...prev, contactName: opt.name || prev.contactName }));
                                            }
                                        }}
                                        onPreview={(opt) => {
                                            setEditFormData(prev => ({ ...prev, contactName: opt.name || "" }));
                                        }}
                                        placeholder="Search or enter email"
                                        allowCustom={true}
                                        error={!!fieldErrors.contactEmail}
                                    />
                                    {fieldErrors.contactEmail && <p className="text-xs text-red-500 mt-1">{fieldErrors.contactEmail}</p>}
                                </div>
                            </div>
                        </div>

                        {/* ── Section: Risk & Compliance ── */}
                        <div>
                            <div className="flex items-center gap-2 mb-4">
                                <div className="h-5 w-1 rounded-full bg-amber-500" />
                                <h3 className="text-sm font-semibold text-slate-800">Risk & Compliance</h3>
                            </div>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-medium text-slate-600">Initial Risk Tier</Label>
                                    <Select value={editFormData.riskTier} onValueChange={(val) => {
                                        setEditFormData({ ...editFormData, riskTier: val });
                                        if (fieldErrors.riskTier) setFieldErrors(prev => { const n = { ...prev }; delete n.riskTier; return n; });
                                    }}>
                                        <SelectTrigger className={fieldErrors.riskTier ? 'border-red-500 focus:ring-red-500' : ''}><SelectValue placeholder="Select Risk Tier" /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Critical">Critical</SelectItem>
                                            <SelectItem value="High">High</SelectItem>
                                            <SelectItem value="Medium">Medium</SelectItem>
                                            <SelectItem value="Low">Low</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    {fieldErrors.riskTier && <p className="text-xs text-red-500 mt-1">{fieldErrors.riskTier}</p>}
                                </div>
                                <div className="flex items-end pb-0.5">
                                    <p className="text-[11px] text-slate-400 italic">Auto-updated after inherent risk assessment</p>
                                </div>
                            </div>
                        </div>

                        {/* ── Section: Contract Information ── */}
                        <div>
                            <div className="flex items-center gap-2 mb-4">
                                <div className="h-5 w-1 rounded-full bg-violet-500" />
                                <h3 className="text-sm font-semibold text-slate-800">Contract Information</h3>
                            </div>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-contractValue" className="text-xs font-medium text-slate-600">Contract Value ($)</Label>
                                    <Input id="edit-contractValue" type="number" placeholder="e.g. 50000" value={editFormData.contractValue} onChange={(e) => {
                                        setEditFormData({ ...editFormData, contractValue: e.target.value });
                                        if (fieldErrors.contractValue) setFieldErrors(prev => { const n = { ...prev }; delete n.contractValue; return n; });
                                    }} className={fieldErrors.contractValue ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                    {fieldErrors.contractValue && <p className="text-xs text-red-500 mt-1">{fieldErrors.contractValue}</p>}
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-paymentTerms" className="text-xs font-medium text-slate-600">Payment Terms</Label>
                                    <Input id="edit-paymentTerms" placeholder="e.g. Net 30, Monthly" value={editFormData.paymentTerms} onChange={(e) => {
                                        setEditFormData({ ...editFormData, paymentTerms: e.target.value });
                                        if (fieldErrors.paymentTerms) setFieldErrors(prev => { const n = { ...prev }; delete n.paymentTerms; return n; });
                                    }} className={fieldErrors.paymentTerms ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                    {fieldErrors.paymentTerms && <p className="text-xs text-red-500 mt-1">{fieldErrors.paymentTerms}</p>}
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-contractStartDate" className="text-xs font-medium text-slate-600">Start Date</Label>
                                    <Input id="edit-contractStartDate" type="date" value={editFormData.contractStartDate} onChange={(e) => {
                                        setEditFormData({ ...editFormData, contractStartDate: e.target.value });
                                        if (fieldErrors.contractStartDate) setFieldErrors(prev => { const n = { ...prev }; delete n.contractStartDate; return n; });
                                    }} className={fieldErrors.contractStartDate ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                    {fieldErrors.contractStartDate && <p className="text-xs text-red-500 mt-1">{fieldErrors.contractStartDate}</p>}
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-contractEndDate" className="text-xs font-medium text-slate-600">End Date</Label>
                                    <Input id="edit-contractEndDate" type="date" value={editFormData.contractEndDate} onChange={(e) => {
                                        setEditFormData({ ...editFormData, contractEndDate: e.target.value });
                                        if (fieldErrors.contractEndDate) setFieldErrors(prev => { const n = { ...prev }; delete n.contractEndDate; return n; });
                                    }} className={fieldErrors.contractEndDate ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                    {fieldErrors.contractEndDate && <p className="text-xs text-red-500 mt-1">{fieldErrors.contractEndDate}</p>}
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-contractRenewalDate" className="text-xs font-medium text-slate-600">Renewal Date</Label>
                                    <Input id="edit-contractRenewalDate" type="date" value={editFormData.contractRenewalDate} onChange={(e) => {
                                        setEditFormData({ ...editFormData, contractRenewalDate: e.target.value });
                                        if (fieldErrors.contractRenewalDate) setFieldErrors(prev => { const n = { ...prev }; delete n.contractRenewalDate; return n; });
                                    }} className={fieldErrors.contractRenewalDate ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                    {fieldErrors.contractRenewalDate && <p className="text-xs text-red-500 mt-1">{fieldErrors.contractRenewalDate}</p>}
                                </div>
                            </div>
                        </div>

                        {/* ── Section: Custom Attributes ── */}
                        <div>
                            <div className="flex items-center gap-2 mb-4">
                                <div className="h-5 w-1 rounded-full bg-slate-400" />
                                <h3 className="text-sm font-semibold text-slate-800">Custom Attributes</h3>
                            </div>
                            <CustomAttributeFields
                                entityType="Vendor"
                                values={editFormData.customAttributes}
                                onChange={(customAttributes) => setEditFormData({ ...editFormData, customAttributes })}
                            />
                        </div>

                        {/* Footer */}
                        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                            <Button type="button" variant="outline" onClick={() => setEditDialogOpen(false)} className="px-5">Cancel</Button>
                            <Button onClick={handleSaveEdit} disabled={saving} className="px-5 bg-blue-600 hover:bg-blue-700">
                                {saving ? (
                                    <>
                                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                        Saving...
                                    </>
                                ) : 'Update Vendor'}
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default VendorDetail;
