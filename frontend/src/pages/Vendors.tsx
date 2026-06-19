import React, { useState, useEffect, useMemo } from 'react';
import PageHeader from '../components/PageHeader';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Plus, Edit2, Trash2, Search, Filter, Loader2, ArrowRight, ArrowDownAZ, ArrowUpZA, ArrowUpDown, FilterX, MoreVertical, RefreshCw, Download, Upload, Building2, ShieldAlert, CheckCircle2, Clock } from 'lucide-react';
import { BulkVendorImportDialog } from '../components/BulkVendorImportDialog';
import FilterBuilder, { FilterCondition } from '../components/FilterBuilder';
import ConfirmationModal from '../components/ConfirmationModal';
import { Vendor, User } from '../types';
import { VendorStatusBadge } from '../components/StatusBadges';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "../components/ui/table";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "../components/ui/select";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "../components/ui/dialog";
import { MultiSelect, Option } from '../components/ui/multi-select';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { TagsInput } from '../components/TagsInput';
import CustomAttributeFields from '../components/CustomAttributeFields';
import {
    TypographyH2,
    TypographyP,
    TypographyMuted,
    TypographySmall
} from '../components/ui/typography';
import { Container, Grid, VStack, HStack } from "../components/ui/layout";
import { cn } from '../lib/utils';
import { Combobox, ComboboxOption } from '../components/ui/combobox';

// Risk tier badge colors
const RiskBadge: React.FC<{ tier: string }> = ({ tier }) => {
    const variants: Record<string, "destructive" | "default" | "secondary" | "outline"> = {
        Critical: 'destructive',
        High: 'destructive',
        Medium: 'secondary',
        Low: 'outline',
        Unassigned: 'secondary'
    };

    // Custom styling for Low/Success if needed, or mapping to available variants
    let className = "";
    if (tier === 'Low') className = "bg-green-100 text-green-800 hover:bg-green-200 border-green-200 dark:bg-[#5CF2C2]/10 dark:text-[#5CF2C2] dark:border-[#5CF2C2]/30 dark:hover:bg-[#5CF2C2]/20";
    if (tier === 'High') className = "bg-orange-100 text-orange-800 hover:bg-orange-200 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800";
    if (tier === 'Unassigned') className = "bg-slate-100 text-slate-500 hover:bg-slate-200 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700";

    return <Badge variant={variants[tier] || 'secondary'} className={className}>{tier || 'Unassessed'}</Badge>;
};

// StatusBadge is now imported from ../components/StatusBadges

interface VendorFormData {
    name: string;
    department: string;
    description: string;
    contactName: string;
    contactEmail: string;
    contactPhone: string;
    website: string;
    industry: string;
    riskTier: string;
    internalOwner: string;
    assessorId: string;
    newOwnerEmail: string;
    newAssessorEmail: string;
    dataElements: string[];
    tags: string[];
    customAttributes: Record<string, any>;
    // Contract fields
    contractValue: string;
    contractStartDate: string;
    contractEndDate: string;
    contractRenewalDate: string;
    paymentTerms: string;
}

import { useToast } from '../context/ToastContext';

// ... (existing imports)

const Vendors: React.FC = () => {
    const { hasRole, hasPermission } = useAuth();
    const { showToast } = useToast();
    const [vendors, setVendors] = useState<Vendor[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');
    const [dialogError, setDialogError] = useState<string>('');
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false);
    const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
    const [search, setSearch] = useState<string>('');
    const [filterRisk, setFilterRisk] = useState<string>('all');
    const [filterStatus, setFilterStatus] = useState<string>('all');
    const [internalOwners, setInternalOwners] = useState<User[]>([]);
    const [assessors, setAssessors] = useState<User[]>([]);
    const [dataElementOptions, setDataElementOptions] = useState<Option[]>([]);
    const [contactSuggestions, setContactSuggestions] = useState<ComboboxOption[]>([]);
    const [modalConfig, setModalConfig] = useState<any>({});
    const [bulkImportOpen, setBulkImportOpen] = useState(false);
    const [sortConfig, setSortConfig] = useState<{ key: string | null, direction: 'asc' | 'desc' | 'none' }>({ key: null, direction: 'none' });

    // Advanced filtering state
    const [advancedFilters, setAdvancedFilters] = useState<FilterCondition[]>([]);
    const [isFilterBuilderOpen, setIsFilterBuilderOpen] = useState(false);

    const FILTERABLE_FIELDS = [
        { value: 'vendorCode', label: 'Vendor ID' },
        { value: 'name', label: 'Vendor Name' },
        { value: 'department', label: 'Department' },
        { value: 'internalOwner', label: 'Internal Owner' },
        { value: 'assessor', label: 'Assessor' },
        { value: 'contactName', label: 'Vendor PoC Name' },
        { value: 'contactEmail', label: 'Vendor PoC Email' },
        { value: 'industry', label: 'Industry' },
        { value: 'riskTier', label: 'Risk Tier' },
        { value: 'status', label: 'Status' }
    ];

    // Form state
    const [formData, setFormData] = useState<VendorFormData>({
        name: '', department: '', description: '', contactName: '', contactEmail: '',
        contactPhone: '', website: '', industry: 'Other', riskTier: 'Medium',
        internalOwner: '',
        assessorId: '',
        newOwnerEmail: '',
        newAssessorEmail: '',
        dataElements: [],
        tags: [],
        customAttributes: {},
        contractValue: '',
        contractStartDate: '',
        contractEndDate: '',
        contractRenewalDate: '',
        paymentTerms: ''
    });

    // Fetch vendors
    const fetchVendors = async () => {
        try {
            setLoading(true);
            const params = new URLSearchParams();
            if (search) params.append('search', search);
            if (filterRisk && filterRisk !== 'all') params.append('riskTier', filterRisk);
            if (filterStatus && filterStatus !== 'all') params.append('status', filterStatus);

            const response = await api.get(`/vendors?${params}`);
            setVendors(response.data.data.vendors);
        } catch (err) {
            setError('Failed to load vendors');
        } finally {
            setLoading(false);
        }
    };

    // Fetch potential internal owners and assessors (users)
    const fetchInternalOwners = async () => {
        if (hasPermission('users_manage')) {
            try {
                const response = await api.get('/users?limit=100');
                const owners = response.data.data.users.filter((u: User) => u.role === 'Business Owner');
                setInternalOwners(owners);
                const assessorList = response.data.data.users.filter((u: User) => u.role === 'Assessor');
                setAssessors(assessorList);
            } catch (err) {
                console.error('Failed to load users');
            }
        }
    };

    // Fetch tenant settings for data element options
    const fetchSettings = async () => {
        try {
            const response = await api.get('/tenants/settings');
            if (response.data.success && response.data.data.dataElementOptions) {
                setDataElementOptions(response.data.data.dataElementOptions.map((opt: string) => ({ label: opt, value: opt })));
            }
        } catch (err) {
            console.error('Failed to load settings');
        }
    };

    // Fetch unique vendor contacts for suggestions
    const fetchContacts = async () => {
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

    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();

    useEffect(() => {
        fetchVendors();
        fetchInternalOwners();
        fetchSettings();
        fetchContacts();
    }, [search, filterRisk, filterStatus]);

    // Handle edit query param from VendorDetail page
    useEffect(() => {
        const editId = searchParams.get('edit');
        if (editId && vendors.length > 0) {
            const vendorToEdit = vendors.find(v => v._id === editId);
            if (vendorToEdit) {
                setEditingVendor(vendorToEdit);
                setFormData({
                    name: vendorToEdit.name,
                    department: vendorToEdit.department || '',
                    description: vendorToEdit.description || '',
                    contactName: vendorToEdit.contactName || '',
                    contactEmail: vendorToEdit.contactEmail,
                    contactPhone: vendorToEdit.contactPhone || '',
                    website: vendorToEdit.website || '',
                    industry: vendorToEdit.industry || 'Other',
                    riskTier: vendorToEdit.riskTier || 'Medium',
                    internalOwner: typeof vendorToEdit.internalOwner === 'object' ? vendorToEdit.internalOwner?._id || '' : vendorToEdit.internalOwner || '',
                    assessorId: typeof vendorToEdit.assessorId === 'object' ? vendorToEdit.assessorId?._id || '' : vendorToEdit.assessorId || '',
                    newOwnerEmail: '',
                    newAssessorEmail: '',
                    dataElements: vendorToEdit.dataElements || [],
                    tags: vendorToEdit.tags || [],
                    customAttributes: (vendorToEdit as any).customAttributes || {},
                    contractValue: (vendorToEdit as any).contract?.value?.toString() || '',
                    contractStartDate: (vendorToEdit as any).contract?.startDate ? new Date((vendorToEdit as any).contract.startDate).toISOString().split('T')[0] : '',
                    contractEndDate: (vendorToEdit as any).contract?.endDate ? new Date((vendorToEdit as any).contract.endDate).toISOString().split('T')[0] : '',
                    contractRenewalDate: (vendorToEdit as any).contract?.renewalDate ? new Date((vendorToEdit as any).contract.renewalDate).toISOString().split('T')[0] : '',
                    paymentTerms: (vendorToEdit as any).contract?.paymentTerms || ''
                });
                setIsDialogOpen(true);
                // Clear the query param to prevent re-opening on refresh
                setSearchParams({});
            }
        }
    }, [searchParams, vendors]);

    const sortedVendors = useMemo(() => {
        let result = [...vendors];

        // Apply Advanced Filters first
        if (advancedFilters.length > 0) {
            result = result.filter(vendor => {
                let match = true;

                for (let i = 0; i < advancedFilters.length; i++) {
                    const filter = advancedFilters[i];
                    let vendorValue = '';

                    switch (filter.field) {
                        case 'vendorCode': vendorValue = vendor.vendorCode || ''; break;
                        case 'name': vendorValue = vendor.name; break;
                        case 'department': vendorValue = vendor.department || ''; break;
                        case 'internalOwner':
                            vendorValue = typeof vendor.internalOwner === 'object' ? vendor.internalOwner?.name || '' : '';
                            break;
                        case 'assessor':
                            vendorValue = typeof vendor.assessorId === 'object' ? vendor.assessorId?.name || '' : '';
                            break;
                        case 'contactName': vendorValue = vendor.contactName || ''; break;
                        case 'contactEmail': vendorValue = vendor.contactEmail || ''; break;
                        case 'industry': vendorValue = vendor.industry || ''; break;
                        case 'riskTier': vendorValue = vendor.riskTier || ''; break;
                        case 'status': vendorValue = vendor.status || ''; break;
                        default: vendorValue = (vendor as any)[filter.field] || '';
                    }

                    const valA = vendorValue.toLowerCase();
                    const valB = filter.value.toLowerCase();
                    let conditionResult = false;

                    if (filter.operator === 'contains') conditionResult = valA.includes(valB);
                    else if (filter.operator === 'equals') conditionResult = valA === valB;
                    else if (filter.operator === 'not_equals') conditionResult = valA !== valB;

                    if (i === 0) {
                        match = conditionResult;
                    } else {
                        if (filter.relation === 'AND') match = match && conditionResult;
                        else if (filter.relation === 'OR') match = match || conditionResult;
                    }
                }
                return match;
            });
        }

        if (sortConfig.direction === 'none' || !sortConfig.key) return result;

        return result.sort((a, b) => {
            let valA = '';
            let valB = '';

            switch (sortConfig.key) {
                case 'vendorCode':
                    valA = a.vendorCode || '';
                    valB = b.vendorCode || '';
                    break;
                case 'name':
                    valA = a.name || '';
                    valB = b.name || '';
                    break;
                case 'department':
                    valA = a.department || '';
                    valB = b.department || '';
                    break;
                case 'internalOwner':
                    valA = typeof a.internalOwner === 'object' ? a.internalOwner?.name || '' : '';
                    valB = typeof b.internalOwner === 'object' ? b.internalOwner?.name || '' : '';
                    break;
                case 'assessor':
                    valA = typeof a.assessorId === 'object' ? a.assessorId?.name || '' : '';
                    valB = typeof b.assessorId === 'object' ? b.assessorId?.name || '' : '';
                    break;
                case 'industry':
                    valA = a.industry || '';
                    valB = b.industry || '';
                    break;
                case 'riskTier':
                    valA = a.riskTier || '';
                    valB = b.riskTier || '';
                    break;
                case 'status':
                    valA = a.status || '';
                    valB = b.status || '';
                    break;
                default:
                    return 0;
            }

            if (sortConfig.direction === 'asc') {
                return valA.localeCompare(valB);
            } else {
                return valB.localeCompare(valA);
            }
        });
    }, [vendors, sortConfig, advancedFilters]);

    const handleSort = (key: string) => {
        setSortConfig(prev => {
            if (prev.key !== key) return { key, direction: 'asc' };
            if (prev.direction === 'asc') return { key, direction: 'desc' };
            if (prev.direction === 'desc') return { key, direction: 'none' };
            return { key, direction: 'asc' };
        });
    };

    const SortIcon = ({ columnKey }: { columnKey: string }) => {
        if (sortConfig.key !== columnKey || sortConfig.direction === 'none') {
            return <ArrowUpDown className="h-4 w-4 opacity-30" />;
        }
        return sortConfig.direction === 'asc' ? <ArrowDownAZ className="h-4 w-4 text-primary" /> : <ArrowUpZA className="h-4 w-4 text-primary" />;
    };

    // Handle form change
    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
        if (fieldErrors[e.target.name]) {
            setFieldErrors(prev => {
                const next = { ...prev };
                delete next[e.target.name];
                return next;
            });
        }
    };

    const handleSelectChange = (name: string, value: string) => {
        setFormData({ ...formData, [name]: value });
        if (fieldErrors[name]) {
            setFieldErrors(prev => {
                const next = { ...prev };
                delete next[name];
                return next;
            });
        }
    };

    // Open modal for new vendor
    const handleAdd = () => {
        setEditingVendor(null);
        setDialogError('');
        setFieldErrors({});
        setFormData({
            name: '', department: '', description: '', contactName: '', contactEmail: '',
            contactPhone: '', website: '', industry: 'Other', riskTier: '',
            internalOwner: '',
            assessorId: '',
            newOwnerEmail: '',
            newAssessorEmail: '',
            dataElements: [],
            tags: [],
            customAttributes: {},
            contractValue: '',
            contractStartDate: '',
            contractEndDate: '',
            contractRenewalDate: '',
            paymentTerms: ''
        });
        setIsDialogOpen(true);
    };

    // Open modal for edit
    const handleEdit = (vendor: Vendor) => {
        setEditingVendor(vendor);
        setDialogError('');
        setFieldErrors({});
        const vendorAny = vendor as any;
        setFormData({
            name: vendor.name, department: vendor.department || '', description: vendor.description || '',
            contactName: vendor.contactName, contactEmail: vendor.contactEmail,
            contactPhone: vendor.contactPhone || '', website: vendor.website || '',
            industry: vendor.industry || 'Other', riskTier: vendor.riskTier || 'Medium',
            internalOwner: typeof vendor.internalOwner === 'object' ? vendor.internalOwner?._id : (vendor.internalOwner || ''),
            assessorId: typeof vendor.assessorId === 'object' ? vendor.assessorId?._id : (vendor.assessorId || ''),
            newOwnerEmail: '',
            newAssessorEmail: '',
            dataElements: vendor.dataElements || [],
            tags: vendor.tags || [],
            customAttributes: vendorAny.customAttributes || {},
            contractValue: vendorAny.contract?.value?.toString() || '',
            contractStartDate: vendorAny.contract?.startDate ? new Date(vendorAny.contract.startDate).toISOString().split('T')[0] : '',
            contractEndDate: vendorAny.contract?.endDate ? new Date(vendorAny.contract.endDate).toISOString().split('T')[0] : '',
            contractRenewalDate: vendorAny.contract?.renewalDate ? new Date(vendorAny.contract.renewalDate).toISOString().split('T')[0] : '',
            paymentTerms: vendorAny.contract?.paymentTerms || ''
        });
        setIsDialogOpen(true);
    };

    // Check if a value is a new custom entry (not an existing user ID)
    const isNewOwnerEntry = formData.internalOwner && !internalOwners.some(u => u._id === formData.internalOwner);
    const isNewAssessorEntry = formData.assessorId && !assessors.some(u => u._id === formData.assessorId);

    // Save vendor
    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const payload: any = { ...formData };

            // Handle new Business Owner creation
            if (isNewOwnerEntry && formData.internalOwner && formData.newOwnerEmail) {
                payload.newInternalOwner = { name: formData.internalOwner, email: formData.newOwnerEmail };
                delete payload.internalOwner;
            }
            delete payload.newOwnerEmail;

            // Handle new Assessor creation
            if (isNewAssessorEntry && formData.assessorId && formData.newAssessorEmail) {
                payload.newAssessor = { name: formData.assessorId, email: formData.newAssessorEmail };
                delete payload.assessorId;
            }
            delete payload.newAssessorEmail;

            // Restructure contract fields into contract object
            const contract: any = {};
            if (formData.contractValue) contract.value = parseFloat(formData.contractValue);
            if (formData.contractStartDate) contract.startDate = new Date(formData.contractStartDate);
            if (formData.contractEndDate) contract.endDate = new Date(formData.contractEndDate);
            if (formData.contractRenewalDate) contract.renewalDate = new Date(formData.contractRenewalDate);
            if (formData.paymentTerms) contract.paymentTerms = formData.paymentTerms;

            // Remove flat contract fields and add structured contract object
            delete payload.contractValue;
            delete payload.contractStartDate;
            delete payload.contractEndDate;
            delete payload.contractRenewalDate;
            delete payload.paymentTerms;
            if (Object.keys(contract).length > 0) payload.contract = contract;

            Object.keys(payload).forEach(key => {
                if (payload[key] === '') {
                    delete payload[key];
                }
            });

            if (editingVendor) {
                await api.put(`/vendors/${editingVendor._id}`, payload);
            } else {
                await api.post('/vendors', payload);
            }
            setIsDialogOpen(false);
            fetchVendors();
            fetchInternalOwners(); // Refresh user lists in case new users were created
        } catch (err: any) {
            console.error('Save error:', err);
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
        }
    };

    // Start Onboarding
    const handleStartOnboarding = async (vendor: Vendor) => {
        if (!vendor.internalOwner) {
            setModalConfig({
                show: true,
                title: 'Business Owner Required',
                message: 'Please assign an Internal Business Owner first before starting onboarding.',
                variant: 'warning',
                confirmText: 'Edit Vendor',
                onConfirm: () => {
                    handleModalClose();
                    handleEdit(vendor);
                }
            });
            return;
        }

        setModalConfig({
            show: true,
            title: 'Start Onboarding',
            message: `Start onboarding for ${vendor.name}? This will assign an Inherent Risk Assessment to ${typeof vendor.internalOwner === 'object' ? vendor.internalOwner.name : 'the Business Owner'}.`,
            variant: 'info',
            confirmText: 'Start Onboarding',
            onConfirm: async () => {
                handleModalClose();
                try {
                    await api.post(`/vendors/${vendor._id}/onboarding`);
                    setModalConfig({
                        show: true,
                        title: 'Onboarding Started',
                        message: 'Onboarding has been started successfully! Assessment assigned to Business Owner.',
                        variant: 'success',
                        confirmText: 'OK',
                        onConfirm: handleModalClose
                    });
                    fetchVendors();
                } catch (err: any) {
                    const errMsg = err.response?.data?.message || err.message || 'Failed to start onboarding';
                    const isTemplateError = errMsg.toLowerCase().includes('template') || errMsg.toLowerCase().includes('questionnaire');
                    if (isTemplateError) {
                        setModalConfig({
                            show: true,
                            title: 'Questionnaire Template Required',
                            message: 'No Inherent Risk questionnaire template found. Please create or upload a questionnaire template before starting onboarding.',
                            variant: 'warning',
                            confirmText: 'Go to Questionnaires',
                            onConfirm: () => {
                                handleModalClose();
                                navigate('/questionnaires');
                            }
                        });
                    } else {
                        setModalConfig({
                            show: true,
                            title: 'Onboarding Failed',
                            message: errMsg,
                            variant: 'danger',
                            confirmText: 'OK',
                            onConfirm: handleModalClose
                        });
                    }
                }
            }
        });
    };

    // Delete vendor
    const handleDelete = async (id: string) => {
        setModalConfig({
            show: true,
            title: 'Delete Vendor',
            message: 'Are you sure you want to delete this vendor? This action cannot be undone.',
            variant: 'danger',
            confirmText: 'Delete',
            onConfirm: async () => {
                handleModalClose();
                try {
                    await api.delete(`/vendors/${id}`);
                    fetchVendors();
                } catch (err: any) {
                    setError(err.response?.data?.message || 'Failed to delete vendor');
                }
            }
        });
    };

    const handleModalClose = () => {
        setModalConfig({ ...modalConfig, show: false });
    };

    return (
        <div className="h-full overflow-hidden flex flex-col">
            <Container className="py-6">
                <PageHeader
                    title="Vendor Management"
                    subtitle="Manage your vendor inventory and risk lifecycles."
                    breadcrumbs={[{ label: 'Home' }, { label: 'Vendors' }]}
                    actions={
                        hasPermission('vendors_manage') && (
                            <HStack gap={2}>
                                <Button
                                    variant="outline"
                                    onClick={async () => {
                                        try {
                                            setLoading(true);
                                            await api.post('/vendors/calculate-all-risks');
                                            await fetchVendors(); // Refresh list to show new scores
                                            showToast('Risk scores calculated successfully for all vendors', 'success');
                                        } catch (err: any) {
                                            setError(err.response?.data?.message || 'Failed to calculate risks');
                                            showToast('Failed to calculate risks', 'error');
                                        } finally {
                                            setLoading(false);
                                        }
                                    }}
                                    disabled={loading}
                                    size="sm"
                                >
                                    <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                                    Calculate All Risks
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() => {
                                        import('../utils/pdfGenerator').then(({ generatePortfolioReport }) => {
                                            generatePortfolioReport(vendors);
                                        });
                                    }}
                                    size="sm"
                                >
                                    <Download className="mr-2 h-4 w-4" />
                                    Export Portfolio
                                </Button>
                                <Button variant="outline" size="sm" onClick={() => setBulkImportOpen(true)}>
                                    <Upload className="mr-2 h-4 w-4" /> Import CSV
                                </Button>
                                <Button onClick={handleAdd} className="shadow-sm" size="sm">
                                    <Plus className="mr-2 h-4 w-4" /> Add Vendor
                                </Button>
                            </HStack>
                        )
                    }
                />
            </Container>

            <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                <Container className="pb-8 h-full flex flex-col">
                    <VStack gap={6} className="h-full">
                        {/* Filters */}
                        <Card className="shrink-0 shadow-sm">
                            <CardContent className="p-4">
                                <div className="flex flex-col md:flex-row gap-4 relative">
                                    <div className="flex-1 relative flex items-center border border-input rounded-md bg-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 ring-offset-background h-10 overflow-hidden shadow-sm transition-shadow">
                                        <Search className="ml-3 h-4 w-4 text-muted-foreground shrink-0" />
                                        <input
                                            placeholder="Search vendors..."
                                            className="flex-1 bg-transparent px-3 py-2 text-sm focus:outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
                                            value={search}
                                            onChange={(e) => setSearch(e.target.value)}
                                        />
                                    </div>
                                    <div className="w-full md:w-[160px]">
                                        <Select value={filterRisk} onValueChange={setFilterRisk}>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Risk Tier" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">All Tiers</SelectItem>
                                                <SelectItem value="Critical">Critical</SelectItem>
                                                <SelectItem value="High">High</SelectItem>
                                                <SelectItem value="Medium">Medium</SelectItem>
                                                <SelectItem value="Low">Low</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="w-full md:w-[160px]">
                                        <Select value={filterStatus} onValueChange={setFilterStatus}>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Status" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">All Status</SelectItem>
                                                <SelectItem value="Pending Onboarding">Pending Onboarding</SelectItem>
                                                <SelectItem value="Onboarding">Onboarding</SelectItem>
                                                <SelectItem value="Inherent Assessment">In Assessment</SelectItem>
                                                <SelectItem value="Vendor In-Progress">Vendor In-Progress</SelectItem>
                                                <SelectItem value="Under Review">Under Review</SelectItem>
                                                <SelectItem value="Pending Approval">Pending Approval</SelectItem>
                                                <SelectItem value="Approved - Active">Approved - Active</SelectItem>
                                                <SelectItem value="Completed">Completed</SelectItem>
                                                <SelectItem value="Offboarded">Offboarded</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <Button
                                        variant={isFilterBuilderOpen || advancedFilters.length > 0 ? "secondary" : "outline"}
                                        className="w-full md:w-auto gap-1"
                                        onClick={() => setIsFilterBuilderOpen(!isFilterBuilderOpen)}
                                    >
                                        <Filter className="h-4 w-4" />
                                        {advancedFilters.length > 0 && (
                                            <Badge variant="default" className="ml-1 h-5 w-5 p-0 flex items-center justify-center rounded-full text-[10px]">
                                                {advancedFilters.length}
                                            </Badge>
                                        )}
                                        Filters
                                    </Button>

                                    {isFilterBuilderOpen && (
                                        <div className="absolute top-full right-0 mt-2 z-50 w-full sm:w-[450px] md:w-[500px]">
                                            <FilterBuilder
                                                fields={FILTERABLE_FIELDS}
                                                filters={advancedFilters}
                                                onFiltersChange={setAdvancedFilters}
                                                onClose={() => setIsFilterBuilderOpen(false)}
                                            />
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Summary Stats */}
                        {!loading && vendors.length > 0 && (
                            <div className="shrink-0 grid grid-cols-2 md:grid-cols-4 gap-3">
                                {[
                                    {
                                        label: 'Total Vendors',
                                        value: vendors.length,
                                        icon: Building2,
                                        color: 'text-slate-600 dark:text-slate-300',
                                        bg: 'bg-slate-50 dark:bg-card border-slate-200 dark:border-border'
                                    },
                                    {
                                        label: 'Active',
                                        value: vendors.filter(v => (v as any).vendor_status === 'Approved - Active' || v.status === 'Active').length,
                                        icon: CheckCircle2,
                                        color: 'text-green-600 dark:text-[#5CF2C2]',
                                        bg: 'bg-green-50/50 dark:bg-[#5CF2C2]/10 border-green-200 dark:border-[#5CF2C2]/30'
                                    },
                                    {
                                        label: 'In Assessment',
                                        value: vendors.filter(v => ['Inherent Assessment', 'Vendor In-Progress', 'Under Review', 'In Assessment'].includes((v as any).vendor_status || v.status)).length,
                                        icon: Clock,
                                        color: 'text-blue-600 dark:text-blue-400',
                                        bg: 'bg-blue-50/50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800/50'
                                    },
                                    {
                                        label: 'High/Critical Risk',
                                        value: vendors.filter(v => ['Critical', 'High'].includes((v as any).inherentRiskTier)).length,
                                        icon: ShieldAlert,
                                        color: 'text-red-600 dark:text-red-400',
                                        bg: 'bg-red-50/50 dark:bg-red-900/20 border-red-200 dark:border-red-800/50'
                                    }
                                ].map(stat => (
                                    <div key={stat.label} className={cn("flex items-center gap-3 px-4 py-3 rounded-lg border", stat.bg)}>
                                        <stat.icon className={cn("h-5 w-5 shrink-0", stat.color)} />
                                        <div>
                                            <p className="text-xl font-bold text-slate-900 leading-none">{stat.value}</p>
                                            <p className="text-[11px] text-muted-foreground mt-0.5">{stat.label}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {error && (
                            <div className="shrink-0 bg-destructive/15 text-destructive p-3 rounded-md border border-destructive/20 text-sm font-medium">
                                {error}
                            </div>
                        )}

                        {/* Vendors Table */}
                        <Card className="flex-1 overflow-hidden flex flex-col min-h-0 min-w-0">
                            {/* Result count */}
                            <div className="px-4 py-2 border-b bg-slate-50/50 flex items-center justify-between">
                                <span className="text-xs text-muted-foreground">
                                    {loading ? 'Loading...' : `Showing ${sortedVendors.length} of ${vendors.length} vendors`}
                                </span>
                                {advancedFilters.length > 0 && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 text-xs text-muted-foreground hover:text-foreground gap-1"
                                        onClick={() => setAdvancedFilters([])}
                                    >
                                        <FilterX className="h-3 w-3" />
                                        Clear filters
                                    </Button>
                                )}
                            </div>
                            <CardContent className="p-0 flex-1 overflow-auto relative">
                                <Table>
                                    <TableHeader className="sticky top-0 bg-slate-50 z-10 border-b">
                                        <TableRow>
                                            <TableHead className="p-4 cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('vendorCode')}>
                                                <HStack className="items-center gap-1">Vendor ID {sortConfig.key === 'vendorCode' ? (sortConfig.direction === 'asc' ? <ArrowDownAZ className="h-3.5 w-3.5" /> : sortConfig.direction === 'desc' ? <ArrowUpZA className="h-3.5 w-3.5" /> : <ArrowUpDown className="h-3 w-3 text-muted-foreground" />) : <ArrowUpDown className="h-3 w-3 text-muted-foreground" />}</HStack>
                                            </TableHead>
                                            <TableHead className="p-4 cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('name')}>
                                                <div className="flex items-center gap-1">
                                                    Vendor
                                                    <SortIcon columnKey="name" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="p-4 cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('department')}>
                                                <div className="flex items-center gap-1">
                                                    Dept
                                                    <SortIcon columnKey="department" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="p-4 cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('internalOwner')}>
                                                <div className="flex items-center gap-1">
                                                    Owner
                                                    <SortIcon columnKey="internalOwner" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="p-4">Data Elements</TableHead>
                                            <TableHead className="p-4 cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('assessor')}>
                                                <div className="flex items-center gap-1">
                                                    Assessor
                                                    <SortIcon columnKey="assessor" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="p-4">Contact</TableHead>
                                            <TableHead className="p-4 cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('industry')}>
                                                <div className="flex items-center gap-1">
                                                    Industry
                                                    <SortIcon columnKey="industry" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="p-4 cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('riskTier')}>
                                                <div className="flex items-center gap-1">
                                                    Risk
                                                    <SortIcon columnKey="riskTier" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="p-4 cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('status')}>
                                                <div className="flex items-center gap-1">
                                                    Status
                                                    <SortIcon columnKey="status" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="p-4 text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {loading ? (
                                            <TableRow>
                                                <TableCell colSpan={11} className="h-24 text-center">
                                                    <div className="flex justify-center items-center">
                                                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ) : sortedVendors.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={11} className="h-24 text-center">
                                                    <TypographyMuted>No vendors found matching your criteria.</TypographyMuted>
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            sortedVendors.map(vendor => (
                                                <TableRow
                                                    key={vendor._id}
                                                    className="group cursor-pointer hover:bg-slate-50/80 transition-colors"
                                                    onClick={() => navigate(`/vendors/${vendor._id}`)}
                                                >
                                                    <TableCell className="p-4">
                                                        <span className="font-mono text-xs text-muted-foreground">{vendor.vendorCode || '—'}</span>
                                                    </TableCell>
                                                    <TableCell className="p-4 max-w-[180px]">
                                                        <div className="flex flex-col gap-1">
                                                            <span className="font-medium text-primary group-hover:underline truncate">
                                                                {vendor.name}
                                                            </span>
                                                            {vendor.description && (
                                                                <span className="text-xs text-muted-foreground truncate w-full">
                                                                    {vendor.description}
                                                                </span>
                                                            )}
                                                            {vendor.tags && vendor.tags.length > 0 && (
                                                                <div className="flex flex-wrap gap-1 mt-1">
                                                                    {vendor.tags.slice(0, 2).map(tag => (
                                                                        <Badge key={tag} variant="outline" className="text-[9px] px-1 h-4 font-normal bg-blue-50 text-blue-700 border-blue-200">
                                                                            {tag}
                                                                        </Badge>
                                                                    ))}
                                                                    {vendor.tags.length > 2 && (
                                                                        <Badge variant="outline" className="text-[9px] px-1 h-4 font-normal">
                                                                            +{vendor.tags.length - 2}
                                                                        </Badge>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="p-4">
                                                        {vendor.department ? (
                                                            <Badge variant="outline" className="font-normal text-[10px] px-1.5 h-5">{vendor.department}</Badge>
                                                        ) : (
                                                            <span className="text-muted-foreground italic text-xs">-</span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="p-4 max-w-[140px]">
                                                        {/* @ts-ignore */}
                                                        {typeof vendor.internalOwner === 'object' && vendor.internalOwner ? (
                                                            <div className="flex flex-col">
                                                                {/* @ts-ignore */}
                                                                <span className="text-sm truncate" title={vendor.internalOwner.name}>{vendor.internalOwner.name}</span>
                                                                {/* @ts-ignore */}
                                                                <span className="text-xs text-muted-foreground truncate" title={vendor.internalOwner.email}>{vendor.internalOwner.email}</span>
                                                            </div>
                                                        ) : (
                                                            <span className="text-muted-foreground italic text-xs">Unassigned</span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="p-4 max-w-[150px]">
                                                        {vendor.dataElements && vendor.dataElements.length > 0 ? (
                                                            <div className="flex flex-wrap gap-1">
                                                                {vendor.dataElements.slice(0, 3).map((element: string) => (
                                                                    <Badge key={element} variant="outline" className="font-normal text-[10px] px-1.5 h-5">{element}</Badge>
                                                                ))}
                                                                {vendor.dataElements.length > 3 && (
                                                                    <Badge variant="outline" className="text-[10px] px-1.5 h-5">+{vendor.dataElements.length - 3}</Badge>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span className="text-muted-foreground italic text-xs">None</span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="p-4 max-w-[140px]">
                                                        {/* @ts-ignore */}
                                                        {typeof vendor.assessorId === 'object' && vendor.assessorId ? (
                                                            <div className="flex flex-col">
                                                                {/* @ts-ignore */}
                                                                <span className="text-sm truncate" title={vendor.assessorId.name}>{vendor.assessorId.name}</span>
                                                                {/* @ts-ignore */}
                                                                <span className="text-xs text-muted-foreground truncate" title={vendor.assessorId.email}>{vendor.assessorId.email}</span>
                                                            </div>
                                                        ) : (
                                                            <span className="text-muted-foreground italic text-xs">Unassigned</span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="p-4 max-w-[140px]">
                                                        <div className="flex flex-col">
                                                            <span className="text-sm truncate" title={vendor.contactName}>{vendor.contactName}</span>
                                                            <span className="text-xs text-muted-foreground truncate" title={vendor.contactEmail}>{vendor.contactEmail}</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="p-4 text-xs max-w-[100px] truncate" title={vendor.industry}>{vendor.industry}</TableCell>
                                                    <TableCell className="p-4">
                                                        <div className="flex flex-col gap-1">
                                                            {(() => {
                                                                const tier = (vendor as any).inherentRiskTier;
                                                                const inherentScore = (vendor as any).inherentRiskScore;
                                                                const hasCompletedInherent = tier && tier !== 'Unassigned';
                                                                return (
                                                                    <>
                                                                        <RiskBadge tier={hasCompletedInherent ? tier : 'Unassigned'} />
                                                                        {hasCompletedInherent && typeof inherentScore === 'number' && (
                                                                            <span className="text-xs text-muted-foreground">
                                                                                Inherent: {inherentScore}
                                                                            </span>
                                                                        )}
                                                                    </>
                                                                );
                                                            })()}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="p-4">
                                                        <div className="flex flex-col gap-1">
                                                            <VendorStatusBadge status={(vendor as any).vendor_status || vendor.status} />
                                                            {((vendor as any).vendor_status === 'In Assessment' || (vendor as any).vendor_status === 'Inherent Assessment' || vendor.status === 'Inherent Assessment') && (vendor as any).last_reassessment_date && (
                                                                <Badge variant="outline" className="w-fit text-[10px] bg-blue-50 text-blue-700 border-blue-200 px-1.5 py-0">
                                                                    <RefreshCw className="h-2.5 w-2.5 mr-1" />
                                                                    Reassessment
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="p-4 text-right" onClick={(e) => e.stopPropagation()}>
                                                        <div className="flex justify-end gap-2">
                                                            {(vendor.status === 'Onboarding' || vendor.status === 'Pending Onboarding') && hasPermission('vendors_manage') && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    className="h-8 px-2 text-green-600 hover:text-green-700 hover:bg-green-50 border-green-200"
                                                                    title="Start Onboarding"
                                                                    onClick={() => handleStartOnboarding(vendor)}
                                                                >
                                                                    <Loader2 className="h-3 w-3 mr-1" /> Start
                                                                </Button>
                                                            )}

                                                            {hasPermission('vendors_manage') && (
                                                                <DropdownMenu>
                                                                    <DropdownMenuTrigger asChild>
                                                                        <Button size="icon" variant="ghost" className="h-8 w-8">
                                                                            <MoreVertical className="h-4 w-4" />
                                                                        </Button>
                                                                    </DropdownMenuTrigger>
                                                                    <DropdownMenuContent align="end">
                                                                        <DropdownMenuItem onClick={() => handleEdit(vendor)}>
                                                                            <Edit2 className="h-4 w-4 mr-2" />
                                                                            Edit
                                                                        </DropdownMenuItem>
                                                                        <DropdownMenuItem
                                                                            onClick={() => handleDelete(vendor._id)}
                                                                            className="text-destructive focus:text-destructive"
                                                                        >
                                                                            <Trash2 className="h-4 w-4 mr-2" />
                                                                            Delete
                                                                        </DropdownMenuItem>
                                                                    </DropdownMenuContent>
                                                                </DropdownMenu>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>

                        {/* Add/Edit Dialog */}
                        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto p-0">
                                {/* Header */}
                                <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-5 text-white rounded-t-lg">
                                    <DialogHeader className="space-y-1">
                                        <DialogTitle className="text-lg font-semibold text-white">
                                            {editingVendor ? 'Edit Vendor' : 'Add New Vendor'}
                                        </DialogTitle>
                                        <DialogDescription className="text-blue-100 text-sm">
                                            {editingVendor ? 'Update vendor information below.' : 'Fill in the details to onboard a new vendor.'}
                                        </DialogDescription>
                                    </DialogHeader>
                                </div>

                                <form onSubmit={handleSave} className="px-6 py-5 space-y-6">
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
                                                <Label htmlFor="name" className="text-xs font-medium text-slate-600">Vendor Name <span className="text-red-500">*</span></Label>
                                                <Input id="name" name="name" value={formData.name} onChange={handleChange} required placeholder="Enter vendor name" className={fieldErrors.name ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                                {fieldErrors.name && <p className="text-xs text-red-500 mt-1">{fieldErrors.name}</p>}
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="industry" className="text-xs font-medium text-slate-600">Industry</Label>
                                                <Select value={formData.industry} onValueChange={(val: string) => handleSelectChange('industry', val)}>
                                                    <SelectTrigger className={fieldErrors.industry ? 'border-red-500 focus:ring-red-500' : ''}><SelectValue placeholder="Select Industry" /></SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="IT Services">IT Services</SelectItem>
                                                        <SelectItem value="Cloud Provider">Cloud Provider</SelectItem>
                                                        <SelectItem value="SaaS">SaaS</SelectItem>
                                                        <SelectItem value="Financial Services">Financial Services</SelectItem>
                                                        <SelectItem value="Healthcare">Healthcare</SelectItem>
                                                        <SelectItem value="Other">Other</SelectItem>
                                                    </SelectContent>
                                                 </Select>
                                                 {fieldErrors.industry && <p className="text-xs text-red-500 mt-1">{fieldErrors.industry}</p>}
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="department" className="text-xs font-medium text-slate-600">Department</Label>
                                                <Input id="department" name="department" value={formData.department} onChange={handleChange} placeholder="e.g. IT, Legal, HR" className={fieldErrors.department ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                                {fieldErrors.department && <p className="text-xs text-red-500 mt-1">{fieldErrors.department}</p>}
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label className="text-xs font-medium text-slate-600">Data Elements</Label>
                                                <MultiSelect
                                                    options={dataElementOptions}
                                                    selected={formData.dataElements}
                                                    onChange={(selected) => setFormData({ ...formData, dataElements: selected })}
                                                    placeholder="Select Data Elements"
                                                />
                                            </div>
                                            <div className="space-y-1.5 col-span-2">
                                                <Label htmlFor="description" className="text-xs font-medium text-slate-600">Description</Label>
                                                <textarea
                                                    className={cn(
                                                        "flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                                                        fieldErrors.description ? 'border-red-500 focus-visible:ring-red-500' : ''
                                                    )}
                                                    name="description"
                                                    value={formData.description}
                                                    onChange={handleChange}
                                                    rows={2}
                                                    placeholder="Brief description of the vendor and services provided"
                                                />
                                                {fieldErrors.description && <p className="text-xs text-red-500 mt-1">{fieldErrors.description}</p>}
                                            </div>
                                            <div className="space-y-1.5 col-span-2">
                                                <Label className="text-xs font-medium text-slate-600">Tags</Label>
                                                <TagsInput
                                                    tags={formData.tags}
                                                    onChange={(tags) => setFormData({ ...formData, tags })}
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
                                                    value={formData.internalOwner}
                                                    onChange={(val) => {
                                                        handleSelectChange('internalOwner', val);
                                                        // Clear email if user selected an existing owner
                                                        if (internalOwners.some(u => u._id === val)) {
                                                            setFormData(prev => ({ ...prev, internalOwner: val, newOwnerEmail: '' }));
                                                        }
                                                    }}
                                                    placeholder="Search or enter name"
                                                    allowCustom={true}
                                                    error={!!fieldErrors.internalOwner}
                                                />
                                                {fieldErrors.internalOwner && <p className="text-xs text-red-500 mt-1">{fieldErrors.internalOwner}</p>}
                                                {isNewOwnerEntry && (
                                                    <div className="mt-1">
                                                        <Input
                                                            type="email"
                                                            placeholder="Enter email for new Business Owner"
                                                            value={formData.newOwnerEmail}
                                                            onChange={(e) => setFormData(prev => ({ ...prev, newOwnerEmail: e.target.value }))}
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
                                                    value={formData.assessorId}
                                                    onChange={(val) => {
                                                        handleSelectChange('assessorId', val);
                                                        // Clear email if user selected an existing assessor
                                                        if (assessors.some(u => u._id === val)) {
                                                            setFormData(prev => ({ ...prev, assessorId: val, newAssessorEmail: '' }));
                                                        }
                                                    }}
                                                    placeholder="Search or enter name"
                                                    allowCustom={true}
                                                    error={!!fieldErrors.assessorId}
                                                />
                                                {fieldErrors.assessorId && <p className="text-xs text-red-500 mt-1">{fieldErrors.assessorId}</p>}
                                                {isNewAssessorEntry && (
                                                    <div className="mt-1">
                                                        <Input
                                                            type="email"
                                                            placeholder="Enter email for new Assessor"
                                                            value={formData.newAssessorEmail}
                                                            onChange={(e) => setFormData(prev => ({ ...prev, newAssessorEmail: e.target.value }))}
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
                                                    value={formData.contactName}
                                                    onChange={(val) => handleSelectChange('contactName', val)}
                                                    onSelect={(opt) => {
                                                        if (opt.email) {
                                                            setFormData(prev => ({ ...prev, contactEmail: opt.email || prev.contactEmail }));
                                                        }
                                                    }}
                                                    onPreview={(opt) => {
                                                        setFormData(prev => ({ ...prev, contactEmail: opt.email || "" }));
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
                                                    value={formData.contactEmail}
                                                    onChange={(val) => handleSelectChange('contactEmail', val)}
                                                    onSelect={(opt) => {
                                                        if (opt.name) {
                                                            setFormData(prev => ({ ...prev, contactName: opt.name || prev.contactName }));
                                                        }
                                                    }}
                                                    onPreview={(opt) => {
                                                        setFormData(prev => ({ ...prev, contactName: opt.name || "" }));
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
                                                <Select value={formData.riskTier} onValueChange={(val: string) => handleSelectChange('riskTier', val)}>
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
                                                <Label htmlFor="contractValue" className="text-xs font-medium text-slate-600">Contract Value ($)</Label>
                                                <Input id="contractValue" name="contractValue" type="number" placeholder="e.g. 50000" value={formData.contractValue} onChange={handleChange} className={fieldErrors.contractValue ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                                {fieldErrors.contractValue && <p className="text-xs text-red-500 mt-1">{fieldErrors.contractValue}</p>}
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="paymentTerms" className="text-xs font-medium text-slate-600">Payment Terms</Label>
                                                <Input id="paymentTerms" name="paymentTerms" placeholder="e.g. Net 30, Monthly" value={formData.paymentTerms} onChange={handleChange} className={fieldErrors.paymentTerms ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                                {fieldErrors.paymentTerms && <p className="text-xs text-red-500 mt-1">{fieldErrors.paymentTerms}</p>}
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="contractStartDate" className="text-xs font-medium text-slate-600">Start Date</Label>
                                                <Input id="contractStartDate" name="contractStartDate" type="date" value={formData.contractStartDate} onChange={handleChange} className={fieldErrors.contractStartDate ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                                {fieldErrors.contractStartDate && <p className="text-xs text-red-500 mt-1">{fieldErrors.contractStartDate}</p>}
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="contractEndDate" className="text-xs font-medium text-slate-600">End Date</Label>
                                                <Input id="contractEndDate" name="contractEndDate" type="date" value={formData.contractEndDate} onChange={handleChange} className={fieldErrors.contractEndDate ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                                {fieldErrors.contractEndDate && <p className="text-xs text-red-500 mt-1">{fieldErrors.contractEndDate}</p>}
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="contractRenewalDate" className="text-xs font-medium text-slate-600">Renewal Date</Label>
                                                <Input id="contractRenewalDate" name="contractRenewalDate" type="date" value={formData.contractRenewalDate} onChange={handleChange} className={fieldErrors.contractRenewalDate ? 'border-red-500 focus-visible:ring-red-500' : ''} />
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
                                            values={formData.customAttributes}
                                            onChange={(customAttributes) => setFormData({ ...formData, customAttributes })}
                                        />
                                    </div>

                                    {/* Footer */}
                                    <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                                        <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} className="px-5">Cancel</Button>
                                        <Button type="submit" className="px-5 bg-blue-600 hover:bg-blue-700">{editingVendor ? 'Update Vendor' : 'Create Vendor'}</Button>
                                    </div>
                                </form>
                            </DialogContent>
                        </Dialog>

                    </VStack>
                </Container>
            </div>

            <ConfirmationModal
                show={modalConfig.show}
                onHide={handleModalClose}
                {...modalConfig}
            />

            <BulkVendorImportDialog
                open={bulkImportOpen}
                onClose={() => setBulkImportOpen(false)}
                onImportComplete={fetchVendors}
            />
        </div>
    );
};

export default Vendors;
