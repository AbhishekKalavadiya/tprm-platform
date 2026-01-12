import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Plus, Edit2, Trash2, Search, Filter, Loader2, ArrowRight, ArrowDownAZ, ArrowUpZA, ArrowUpDown, FilterX, MoreVertical } from 'lucide-react';
import FilterBuilder, { FilterCondition } from '../components/FilterBuilder';
import ConfirmationModal from '../components/ConfirmationModal';
import { Vendor, User } from '../types';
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
import {
    TypographyH2,
    TypographyP,
    TypographyMuted,
    TypographySmall
} from '../components/ui/typography';

// Risk tier badge colors
const RiskBadge: React.FC<{ tier: string }> = ({ tier }) => {
    const variants: Record<string, "destructive" | "default" | "secondary" | "outline"> = {
        Critical: 'destructive',
        High: 'destructive',
        Medium: 'secondary',
        Low: 'outline' // "success" isn't a default variant, outline works or custom class
    };

    // Custom styling for Low/Success if needed, or mapping to available variants
    let className = "";
    if (tier === 'Low') className = "bg-green-100 text-green-800 hover:bg-green-200 border-green-200";
    if (tier === 'High') className = "bg-orange-100 text-orange-800 hover:bg-orange-200 border-orange-200";

    return <Badge variant={variants[tier] || 'secondary'} className={className}>{tier || 'Unassessed'}</Badge>;
};

// Status badge colors
const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
    // Map status to visual styles
    let className = "bg-slate-100 text-slate-800 border-slate-200";

    if (status === 'Completed') className = "bg-green-100 text-green-800 border-green-200";
    if (status === 'Vendor In-Progress') className = "bg-blue-100 text-blue-800 border-blue-200";
    if (status === 'Inherent Assessment') className = "bg-sky-100 text-sky-800 border-sky-200";
    if (status === 'Rejected') className = "bg-red-100 text-red-800 border-red-200";
    if (status === 'Under Review') className = "bg-yellow-100 text-yellow-800 border-yellow-200";

    return <Badge variant="outline" className={`font-normal ${className}`}>{status}</Badge>;
};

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
    dataElements: string[];
}

const Vendors: React.FC = () => {
    const { hasRole } = useAuth();
    const [vendors, setVendors] = useState<Vendor[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');
    const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false);
    const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
    const [search, setSearch] = useState<string>('');
    const [filterRisk, setFilterRisk] = useState<string>('all');
    const [filterStatus, setFilterStatus] = useState<string>('all');
    const [internalOwners, setInternalOwners] = useState<User[]>([]);
    const [assessors, setAssessors] = useState<User[]>([]);
    const [dataElementOptions, setDataElementOptions] = useState<Option[]>([]);
    const [modalConfig, setModalConfig] = useState<any>({});
    const [sortConfig, setSortConfig] = useState<{ key: string | null, direction: 'asc' | 'desc' | 'none' }>({ key: null, direction: 'none' });

    // Advanced filtering state
    const [advancedFilters, setAdvancedFilters] = useState<FilterCondition[]>([]);
    const [isFilterBuilderOpen, setIsFilterBuilderOpen] = useState(false);

    const FILTERABLE_FIELDS = [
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
        dataElements: []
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
        if (hasRole('Administrator', 'Risk Manager')) {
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

    useEffect(() => {
        fetchVendors();
        fetchInternalOwners();
        fetchSettings();
    }, [search, filterRisk, filterStatus]);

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
    };

    const handleSelectChange = (name: string, value: string) => {
        setFormData({ ...formData, [name]: value });
    };

    // Open modal for new vendor
    const handleAdd = () => {
        setEditingVendor(null);
        setFormData({
            name: '', department: '', description: '', contactName: '', contactEmail: '',
            contactPhone: '', website: '', industry: 'Other', riskTier: '',
            internalOwner: '',
            assessorId: '',
            dataElements: []
        });
        setIsDialogOpen(true);
    };

    // Open modal for edit
    const handleEdit = (vendor: Vendor) => {
        setEditingVendor(vendor);
        setFormData({
            name: vendor.name, department: vendor.department || '', description: vendor.description || '',
            contactName: vendor.contactName, contactEmail: vendor.contactEmail,
            contactPhone: vendor.contactPhone || '', website: vendor.website || '',
            industry: vendor.industry || 'Other', riskTier: vendor.riskTier || 'Medium',
            internalOwner: typeof vendor.internalOwner === 'object' ? vendor.internalOwner?._id : (vendor.internalOwner || ''),
            assessorId: typeof vendor.assessorId === 'object' ? vendor.assessorId?._id : (vendor.assessorId || ''),
            dataElements: vendor.dataElements || []
        });
        setIsDialogOpen(true);
    };

    // Save vendor
    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const payload: any = { ...formData };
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
        } catch (err: any) {
            console.error('Save error:', err);
            setError(err.response?.data?.message || err.response?.data?.errors?.[0]?.msg || 'Failed to save vendor');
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
                    setError(err.response?.data?.message || 'Failed to start onboarding');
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
        <div className="flex flex-col h-full space-y-6 overflow-hidden">
            <div className="shrink-0 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <TypographyH2 className="border-none pb-0">Vendor Management</TypographyH2>
                    <TypographyMuted>Manage your vendor inventory and risk lifecycles.</TypographyMuted>
                </div>
                {hasRole('Administrator', 'Risk Manager') && (
                    <Button onClick={handleAdd} className="shadow-sm">
                        <Plus className="mr-2 h-4 w-4" /> Add Vendor
                    </Button>
                )}
            </div>

            {/* Filters */}
            <Card className="shrink-0">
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
                                    <SelectItem value="Onboarding">Onboarding</SelectItem>
                                    <SelectItem value="Inherent Assessment">Inherent Assessment</SelectItem>
                                    <SelectItem value="Vendor In-Progress">Vendor In-Progress</SelectItem>
                                    <SelectItem value="Under Review">Under Review</SelectItem>
                                    <SelectItem value="Completed">Completed</SelectItem>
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

            {error && (
                <div className="shrink-0 bg-destructive/15 text-destructive p-3 rounded-md border border-destructive/20 text-sm font-medium">
                    {error}
                </div>
            )}

            {/* Vendors Table */}
            <Card className="flex-1 overflow-hidden flex flex-col min-h-0 min-w-0">
                <CardContent className="p-0 flex-1 overflow-auto relative">
                    <Table>
                        <TableHeader className="sticky top-0 bg-background z-10 shadow-sm">
                            <TableRow>
                                <TableHead className="p-2 sm:p-3 cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('name')}>
                                    <div className="flex items-center gap-1">
                                        Vendor
                                        <SortIcon columnKey="name" />
                                    </div>
                                </TableHead>
                                <TableHead className="p-2 sm:p-3 cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('department')}>
                                    <div className="flex items-center gap-1">
                                        Dept
                                        <SortIcon columnKey="department" />
                                    </div>
                                </TableHead>
                                <TableHead className="p-2 sm:p-3 cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('internalOwner')}>
                                    <div className="flex items-center gap-1">
                                        Owner
                                        <SortIcon columnKey="internalOwner" />
                                    </div>
                                </TableHead>
                                <TableHead className="p-2 sm:p-3">Data Elements</TableHead>
                                <TableHead className="p-2 sm:p-3 cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('assessor')}>
                                    <div className="flex items-center gap-1">
                                        Assessor
                                        <SortIcon columnKey="assessor" />
                                    </div>
                                </TableHead>
                                <TableHead className="p-2 sm:p-3">Contact</TableHead>
                                <TableHead className="p-2 sm:p-3 cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('industry')}>
                                    <div className="flex items-center gap-1">
                                        Industry
                                        <SortIcon columnKey="industry" />
                                    </div>
                                </TableHead>
                                <TableHead className="p-2 sm:p-3 cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('riskTier')}>
                                    <div className="flex items-center gap-1">
                                        Risk
                                        <SortIcon columnKey="riskTier" />
                                    </div>
                                </TableHead>
                                <TableHead className="p-2 sm:p-3 cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('status')}>
                                    <div className="flex items-center gap-1">
                                        Status
                                        <SortIcon columnKey="status" />
                                    </div>
                                </TableHead>
                                <TableHead className="p-2 sm:p-3 text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={10} className="h-24 text-center">
                                        <div className="flex justify-center items-center">
                                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : sortedVendors.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={10} className="h-24 text-center">
                                        <TypographyMuted>No vendors found matching your criteria.</TypographyMuted>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                sortedVendors.map(vendor => (
                                    <TableRow key={vendor._id}>
                                        <TableCell className="p-2 sm:p-3 max-w-[180px]">
                                            <div className="flex flex-col">
                                                <Link to={`/vendors/${vendor._id}`} className="font-medium text-primary hover:underline truncate">
                                                    {vendor.name}
                                                </Link>
                                                {vendor.description && (
                                                    <span className="text-xs text-muted-foreground truncate w-full">
                                                        {vendor.description}
                                                    </span>
                                                )}
                                            </div>
                                        </TableCell>
                                        <TableCell className="p-2 sm:p-3">
                                            {vendor.department ? (
                                                <Badge variant="outline" className="font-normal text-[10px] px-1.5 h-5">{vendor.department}</Badge>
                                            ) : (
                                                <span className="text-muted-foreground italic text-xs">-</span>
                                            )}
                                        </TableCell>
                                        <TableCell className="p-2 sm:p-3 max-w-[140px]">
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
                                        <TableCell className="p-2 sm:p-3 max-w-[150px]">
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
                                        <TableCell className="p-2 sm:p-3 max-w-[140px]">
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
                                        <TableCell className="p-2 sm:p-3 max-w-[140px]">
                                            <div className="flex flex-col">
                                                <span className="text-sm truncate" title={vendor.contactName}>{vendor.contactName}</span>
                                                <span className="text-xs text-muted-foreground truncate" title={vendor.contactEmail}>{vendor.contactEmail}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="p-2 sm:p-3 text-xs max-w-[100px] truncate" title={vendor.industry}>{vendor.industry}</TableCell>
                                        <TableCell className="p-2 sm:p-3">
                                            <RiskBadge tier={vendor.riskTier || 'Unassessed'} />
                                        </TableCell>
                                        <TableCell className="p-2 sm:p-3">
                                            <StatusBadge status={vendor.status} />
                                        </TableCell>
                                        <TableCell className="p-2 sm:p-3 text-right">
                                            <div className="flex justify-end gap-2">
                                                {(vendor.status === 'Onboarding' || vendor.status === 'Pending Onboarding') && hasRole('Administrator', 'Risk Manager') && (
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

                                                {hasRole('Administrator', 'Risk Manager') && (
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
                <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{editingVendor ? 'Edit Vendor' : 'Add New Vendor'}</DialogTitle>
                        <DialogDescription>
                            Enter the details for the vendor entity.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSave} className="py-2">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="name">Vendor Name *</Label>
                                <Input id="name" name="name" value={formData.name} onChange={handleChange} required />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="department">Department</Label>
                                <Input id="department" name="department" value={formData.department} onChange={handleChange} placeholder="e.g. IT, Legal, HR" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="industry">Industry</Label>
                                <Select value={formData.industry} onValueChange={(val: string) => handleSelectChange('industry', val)}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select Industry" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="IT Services">IT Services</SelectItem>
                                        <SelectItem value="Cloud Provider">Cloud Provider</SelectItem>
                                        <SelectItem value="SaaS">SaaS</SelectItem>
                                        <SelectItem value="Financial Services">Financial Services</SelectItem>
                                        <SelectItem value="Healthcare">Healthcare</SelectItem>
                                        <SelectItem value="Other">Other</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <Label>Internal Business Owner</Label>
                                <Select value={formData.internalOwner} onValueChange={(val: string) => handleSelectChange('internalOwner', val)}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select Internal Owner" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {internalOwners.map((user: User) => (
                                            <SelectItem key={user._id} value={user._id}>
                                                {user.name} ({user.role})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label>Assessor (Optional)</Label>
                                <Select value={formData.assessorId} onValueChange={(val: string) => handleSelectChange('assessorId', val)}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select Assessor" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {assessors.map(user => (
                                            <SelectItem key={user._id} value={user._id}>
                                                {user.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label>Data Elements</Label>
                                <MultiSelect
                                    options={dataElementOptions}
                                    selected={formData.dataElements}
                                    onChange={(selected) => setFormData({ ...formData, dataElements: selected })}
                                    placeholder="Select Data Elements"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="contactName">Vendor PoC Name *</Label>
                                <Input id="contactName" name="contactName" value={formData.contactName} onChange={handleChange} required />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="contactEmail">Vendor PoC Email *</Label>
                                <Input id="contactEmail" type="email" name="contactEmail" value={formData.contactEmail} onChange={handleChange} required />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="description">Description</Label>
                                <textarea
                                    className="flex min-h-[40px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                    name="description"
                                    value={formData.description}
                                    onChange={handleChange}
                                    rows={1}
                                    style={{ height: '40px', resize: 'none' }}
                                />
                            </div>
                        </div>

                        <DialogFooter className="mt-6">
                            <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                            <Button type="submit">{editingVendor ? 'Update' : 'Create'} Vendor</Button>
                        </DialogFooter>
                    </form>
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

export default Vendors;
