/**
 * =============================================================================
 * Attribute Manager Page
 * =============================================================================
 * 
 * Admin page for managing custom attributes and attribute groups.
 * Similar to OneTrust's Attribute Manager interface.
 * =============================================================================
 */

import React, { useState, useEffect, useRef } from 'react';
import { Container, VStack } from '../components/ui/layout';
import PageHeader from '../components/PageHeader';
import { Link } from 'react-router-dom';
import {
    Plus,
    Search,
    Tags,
    FolderOpen,
    MoreHorizontal,
    Edit,
    Trash2,
    ToggleLeft,
    ToggleRight,
    ChevronRight,
    ArrowLeft,
    X,
    Save
} from 'lucide-react';
import api from '../services/api';
import { cn } from '../lib/utils';
import ScoringSettings, { ScoringSettingsRef } from './ScoringSettings';

// UI Components
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow
} from '../components/ui/table';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger
} from '../components/ui/dropdown-menu';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle
} from '../components/ui/dialog';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "../components/ui/card";
import { Label } from '../components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from '../components/ui/select';
import { Textarea } from '../components/ui/textarea';
import { Switch } from '../components/ui/switch';

// Types
interface AttributeOption {
    label: string;
    value: string;
    color?: string;
}

interface CustomAttribute {
    _id: string;
    key: string;
    name: string;
    description?: string;
    responseType: string;
    options?: AttributeOption[];
    source: 'System' | 'Custom';
    status: 'Active' | 'Inactive';
    entityType: 'Vendor' | 'Assessment' | 'All';
    group?: { _id: string; name: string } | null;
    order: number;
    createdAt: string;
}

interface AttributeGroup {
    _id: string;
    name: string;
    description?: string;
    entityType: string;
    order: number;
}

interface TenantSettings {
    dataElementOptions: string[];
}

const RESPONSE_TYPES = [
    { value: 'Text', label: 'Text', description: 'Short text (up to 1,000 chars)' },
    { value: 'TextArea', label: 'Text Area', description: 'Long text (up to 4,000 chars)' },
    { value: 'SingleSelect', label: 'Single Select', description: 'Choose one option' },
    { value: 'MultiSelect', label: 'Multi Select', description: 'Choose multiple options' },
    { value: 'Date', label: 'Date', description: 'Date picker' },
    { value: 'DateTime', label: 'Date & Time', description: 'Date and time picker' },
    { value: 'Number', label: 'Number', description: 'Numerical value' },
    { value: 'Formula', label: 'Formula', description: 'Calculated field' }
];

const ENTITY_TYPES = [
    { value: 'Vendor', label: 'Vendor' }
];

// Response Type Badge Component
const ResponseTypeBadge: React.FC<{ type: string }> = ({ type }) => {
    const colors: Record<string, string> = {
        'Text': 'bg-slate-100 text-slate-700',
        'TextArea': 'bg-slate-100 text-slate-700',
        'SingleSelect': 'bg-blue-50 text-blue-700',
        'MultiSelect': 'bg-blue-100 text-blue-800',
        'Date': 'bg-purple-50 text-purple-700',
        'DateTime': 'bg-purple-100 text-purple-800',
        'Number': 'bg-green-50 text-green-700',
        'Formula': 'bg-amber-50 text-amber-700'
    };
    return (
        <Badge variant="outline" className={cn('text-xs font-normal border-0', colors[type] || 'bg-secondary')}>
            {type}
        </Badge>
    );
};

// Status Badge Component
const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
    return (
        <Badge
            variant="outline"
            className={cn(
                'text-xs font-medium border',
                status === 'Active' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-slate-50 text-slate-500 border-slate-200'
            )}
        >
            {status}
        </Badge>
    );
};

// Source Badge Component  
const SourceBadge: React.FC<{ source: string }> = ({ source }) => {
    return (
        <Badge
            variant="outline"
            className={cn(
                'text-xs font-normal border',
                source === 'System' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-slate-50 text-slate-600 border-slate-200'
            )}
        >
            {source}
        </Badge>
    );
};

import ConfirmationModal from '../components/ConfirmationModal';
import { useToast } from '../context/ToastContext';

// ... (existing imports)

const AttributeManager: React.FC = () => {
    // State
    const { showToast } = useToast();
    const [attributes, setAttributes] = useState<CustomAttribute[]>([]);
    const [groups, setGroups] = useState<AttributeGroup[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [entityFilter, setEntityFilter] = useState<string>('All');
    const [activeTab, setActiveTab] = useState('attributes');

    // Dialog state
    const [attributeDialogOpen, setAttributeDialogOpen] = useState(false);
    const [groupDialogOpen, setGroupDialogOpen] = useState(false);
    const [editingAttribute, setEditingAttribute] = useState<CustomAttribute | null>(null);
    const [editingGroup, setEditingGroup] = useState<AttributeGroup | null>(null);

    // Form state
    const [formData, setFormData] = useState({
        key: '',
        name: '',
        description: '',
        responseType: 'Text',
        entityType: 'Vendor',
        group: '',
        options: [] as AttributeOption[]
    });
    const [groupFormData, setGroupFormData] = useState({
        name: '',
        description: '',
        entityType: 'Vendor'
    });
    const [newOption, setNewOption] = useState('');

    const [deleteConfirmation, setDeleteConfirmation] = useState<{
        show: boolean;
        type: 'attribute' | 'group' | null;
        id: string | null;
        name: string;
    }>({ show: false, type: null, id: null, name: '' });

    // Refs
    const scoringRef = useRef<ScoringSettingsRef>(null);

    // Data Element Settings State
    const [settings, setSettings] = useState<TenantSettings | null>(null);
    const [newDataOption, setNewDataOption] = useState("");
    const [savingSettings, setSavingSettings] = useState(false);
    const [settingsError, setSettingsError] = useState<string | null>(null);
    const [settingsSuccess, setSettingsSuccess] = useState<string | null>(null);

    // Fetch data
    useEffect(() => {
        fetchData();
        fetchSettings();
    }, [entityFilter]);

    const fetchData = async () => {
        try {
            setLoading(true);
            const [attrRes, groupRes] = await Promise.all([
                api.get('/custom-attributes', { params: { entityType: entityFilter } }),
                api.get('/custom-attributes/groups/list', { params: { entityType: entityFilter } })
            ]);
            setAttributes(Array.isArray(attrRes.data) ? attrRes.data : (attrRes.data?.data?.attributes || []));
            setGroups(Array.isArray(groupRes.data) ? groupRes.data : (groupRes.data?.data?.groups || []));
        } catch (error) {
            console.error('Error fetching attributes:', error);
        } finally {
            setLoading(false);
        }
    };

    // --- Settings Functions ---
    const fetchSettings = async () => {
        try {
            const res = await api.get('/tenants/settings');
            if (res.data.success) {
                setSettings(res.data.data);
            }
        } catch (error) {
            console.error("Error fetching settings:", error);
        }
    };

    const handleAddDataOption = () => {
        setSettingsError(null);
        setSettingsSuccess(null);
        if (!newDataOption.trim()) return;
        if (settings?.dataElementOptions.includes(newDataOption.trim())) {
            setSettingsError("This option already exists.");
            return;
        }

        setSettings(prev => prev ? {
            ...prev,
            dataElementOptions: [...prev.dataElementOptions, newDataOption.trim()]
        } : null);
        setNewDataOption("");
    };

    const handleRemoveDataOption = (option: string) => {
        setSettingsError(null);
        setSettingsSuccess(null);
        setSettings(prev => prev ? {
            ...prev,
            dataElementOptions: prev.dataElementOptions.filter(o => o !== option)
        } : null);
    };

    const handleSaveSettings = async () => {
        if (!settings) return;
        setSavingSettings(true);
        setSettingsError(null);
        setSettingsSuccess(null);
        try {
            await api.put('/tenants/settings/data-elements', { dataElementOptions: settings.dataElementOptions });
            setSettingsSuccess("Settings saved successfully.");
        } catch (error) {
            console.error("Error saving settings:", error);
            setSettingsError("Failed to save settings.");
        } finally {
            setSavingSettings(false);
        }
    };

    // Filter attributes
    const filteredAttributes = attributes.filter(attr =>
        attr.key.toLowerCase().includes(searchTerm.toLowerCase()) ||
        attr.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    // Handle attribute save
    const handleSaveAttribute = async () => {
        try {
            const payload = { ...formData };
            // Convert empty string or 'none' group to null to avoid Mongoose CastError
            if (!payload.group || payload.group === 'none') {
                (payload as any).group = null;
            }

            if (editingAttribute) {
                await api.put(`/custom-attributes/${editingAttribute._id}`, payload);
            } else {
                await api.post('/custom-attributes', payload);
            }
            setAttributeDialogOpen(false);
            resetAttributeForm();
            fetchData();
            showToast('Attribute saved successfully', 'success');
        } catch (error: any) {
            console.error('Error saving attribute:', error);
            showToast(error.response?.data?.message || 'Failed to save attribute', 'error');
        }
    };

    // Handle group save
    const handleSaveGroup = async () => {
        try {
            if (editingGroup) {
                await api.put(`/custom-attributes/groups/${editingGroup._id}`, groupFormData);
            } else {
                await api.post('/custom-attributes/groups', groupFormData);
            }
            setGroupDialogOpen(false);
            resetGroupForm();
            fetchData();
            showToast('Group saved successfully', 'success');
        } catch (error: any) {
            console.error('Error saving group:', error);
            showToast(error.response?.data?.message || 'Failed to save group', 'error');
        }
    };

    // Toggle attribute status
    const handleToggleStatus = async (attr: CustomAttribute) => {
        try {
            await api.patch(`/custom-attributes/${attr._id}/toggle`);
            fetchData();
        } catch (error) {
            console.error('Error toggling status:', error);
        }
    };

    // Delete attribute
    const handleDeleteAttribute = (attr: CustomAttribute) => {
        setDeleteConfirmation({
            show: true,
            type: 'attribute',
            id: attr._id,
            name: attr.name
        });
    };

    // Remove attribute from group
    const handleRemoveFromGroup = async (attrId: string) => {
        try {
            // Find current attribute to preserve other fields
            const attr = attributes.find(a => a._id === attrId);
            if (!attr) return;

            await api.put(`/custom-attributes/${attrId}`, {
                ...attr,
                group: null // Remove group
            });
            fetchData();
            showToast('Attribute removed from group', 'success');
        } catch (error) {
            console.error('Error removing from group:', error);
            showToast('Failed to remove attribute from group', 'error');
        }
    };

    const confirmDeleteAttribute = async () => {
        if (!deleteConfirmation.id) return;
        try {
            await api.delete(`/custom-attributes/${deleteConfirmation.id}`);
            fetchData();
            showToast('Attribute deleted successfully', 'success');
        } catch (error: any) {
            showToast(error.response?.data?.message || 'Failed to delete attribute', 'error');
        } finally {
            setDeleteConfirmation({ show: false, type: null, id: null, name: '' });
        }
    };

    // Delete group
    const handleDeleteGroup = (group: AttributeGroup) => {
        setDeleteConfirmation({
            show: true,
            type: 'group',
            id: group._id,
            name: group.name
        });
    };

    const confirmDeleteGroup = async () => {
        if (!deleteConfirmation.id) return;
        try {
            await api.delete(`/custom-attributes/groups/${deleteConfirmation.id}`);
            fetchData();
            showToast('Group deleted successfully', 'success');
        } catch (error: any) {
            showToast(error.response?.data?.message || 'Failed to delete group', 'error');
        } finally {
            setDeleteConfirmation({ show: false, type: null, id: null, name: '' });
        }
    };

    // Open edit dialogs
    const openEditAttribute = (attr: CustomAttribute) => {
        setEditingAttribute(attr);
        setFormData({
            key: attr.key,
            name: attr.name,
            description: attr.description || '',
            responseType: attr.responseType,
            entityType: attr.entityType,
            group: attr.group?._id || '',
            options: attr.options || []
        });
        setAttributeDialogOpen(true);
    };

    const openEditGroup = (group: AttributeGroup) => {
        setEditingGroup(group);
        setGroupFormData({
            name: group.name,
            description: group.description || '',
            entityType: group.entityType
        });
        setGroupDialogOpen(true);
    };

    // Reset forms
    const resetAttributeForm = () => {
        setEditingAttribute(null);
        setFormData({
            key: '',
            name: '',
            description: '',
            responseType: 'Text',
            entityType: 'Vendor',
            group: '',
            options: []
        });
        setNewOption('');
    };

    const resetGroupForm = () => {
        setEditingGroup(null);
        setGroupFormData({ name: '', description: '', entityType: 'Vendor' });
    };

    // Add option for select types
    const addOption = () => {
        if (!newOption.trim()) return;
        setFormData(prev => ({
            ...prev,
            options: [...prev.options, { label: newOption.trim(), value: newOption.trim().toUpperCase().replace(/\s+/g, '_') }]
        }));
        setNewOption('');
    };

    const removeOption = (index: number) => {
        setFormData(prev => ({
            ...prev,
            options: prev.options.filter((_, i) => i !== index)
        }));
    };

    return (
        <div className="h-full flex flex-col bg-slate-50 dark:bg-slate-900/50">
            <Container className="py-6 flex-1 flex flex-col min-h-0">
                <VStack gap={6} className="h-full">
                    <PageHeader
                        title="Attribute Manager"
                        subtitle="Manage custom fields for vendors and assessments"
                        breadcrumbs={[{ label: 'Home' }, { label: 'Attribute Manager' }]}
                        actions={
                            activeTab === 'scoring' ? (
                                <Button
                                    size="sm"
                                    onClick={() => scoringRef.current?.createNewFormula()}
                                >
                                    <Plus className="h-4 w-4 mr-2" />
                                    New Formula
                                </Button>
                            ) : (
                                <>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                            resetGroupForm();
                                            setGroupDialogOpen(true);
                                        }}
                                    >
                                        <FolderOpen className="h-4 w-4 mr-2" />
                                        Add Group
                                    </Button>
                                    <Button
                                        size="sm"
                                        onClick={() => {
                                            resetAttributeForm();
                                            setAttributeDialogOpen(true);
                                        }}
                                    >
                                        <Plus className="h-4 w-4 mr-2" />
                                        Add Attribute
                                    </Button>
                                </>
                            )
                        }
                    />

                    <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                        {/* Tabs */}
                        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
                            <div className="flex items-center justify-between">
                                <TabsList className="w-full justify-start rounded-none border-b bg-transparent p-0 h-auto">
                                    <TabsTrigger
                                        value="attributes"
                                        className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2 text-muted-foreground data-[state=active]:text-primary"
                                    >Attributes</TabsTrigger>
                                    <TabsTrigger
                                        value="groups"
                                        className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2 text-muted-foreground data-[state=active]:text-primary"
                                    >Groups</TabsTrigger>
                                    <TabsTrigger
                                        value="data-elements"
                                        className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2 text-muted-foreground data-[state=active]:text-primary"
                                    >Data Elements</TabsTrigger>
                                    <TabsTrigger
                                        value="scoring"
                                        className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2 text-muted-foreground data-[state=active]:text-primary"
                                    >Risk Formulas</TabsTrigger>
                                </TabsList>

                                {/* Filters */}
                                <div className="flex items-center gap-2">
                                    <div className="relative">
                                        <Search className="absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
                                        <Input
                                            placeholder="Search by key..."
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                            className="pl-8 h-8 w-[180px] text-xs"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Attributes Tab */}
                            <TabsContent value="attributes" className="mt-4">
                                <div className="border rounded-lg overflow-hidden bg-white">
                                    <Table>
                                        <TableHeader>
                                            <TableRow className="bg-slate-50/80">
                                                <TableHead className="w-[120px] text-xs font-semibold">Key</TableHead>
                                                <TableHead className="w-[150px] text-xs font-semibold">Name</TableHead>
                                                <TableHead className="text-xs font-semibold">Description</TableHead>
                                                <TableHead className="text-xs font-semibold">Group</TableHead>
                                                <TableHead className="w-[100px] text-xs font-semibold">Response Type</TableHead>
                                                <TableHead className="w-[80px] text-xs font-semibold">Source</TableHead>
                                                <TableHead className="w-[80px] text-xs font-semibold">Status</TableHead>
                                                <TableHead className="w-[50px]"></TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {loading ? (
                                                <TableRow>
                                                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                                                        Loading...
                                                    </TableCell>
                                                </TableRow>
                                            ) : filteredAttributes.length === 0 ? (
                                                <TableRow>
                                                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                                                        No attributes found. Click "Add Attribute" to create one.
                                                    </TableCell>
                                                </TableRow>
                                            ) : (
                                                filteredAttributes.map((attr) => (
                                                    <TableRow key={attr._id} className="hover:bg-slate-50/50">
                                                        <TableCell className="font-mono text-xs text-blue-600">{attr.key}</TableCell>
                                                        <TableCell className="text-sm font-medium">{attr.name}</TableCell>
                                                        <TableCell className="text-xs text-muted-foreground truncate max-w-[200px]">
                                                            {attr.description || '—'}
                                                        </TableCell>
                                                        <TableCell>
                                                            {attr.group ? (
                                                                <Badge variant="outline" className="text-xs font-normal bg-slate-50">
                                                                    {attr.group.name}
                                                                </Badge>
                                                            ) : (
                                                                <span className="text-muted-foreground text-xs">—</span>
                                                            )}
                                                        </TableCell>
                                                        <TableCell><ResponseTypeBadge type={attr.responseType} /></TableCell>
                                                        <TableCell><SourceBadge source={attr.source} /></TableCell>
                                                        <TableCell><StatusBadge status={attr.status} /></TableCell>
                                                        <TableCell>
                                                            <DropdownMenu>
                                                                <DropdownMenuTrigger asChild>
                                                                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                                                                        <MoreHorizontal className="h-4 w-4" />
                                                                    </Button>
                                                                </DropdownMenuTrigger>
                                                                <DropdownMenuContent align="end" className="w-36">
                                                                    <DropdownMenuItem onClick={() => openEditAttribute(attr)} disabled={attr.source === 'System'}>
                                                                        <Edit className="h-3.5 w-3.5 mr-2" /> Edit
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuItem onClick={() => handleToggleStatus(attr)}>
                                                                        {attr.status === 'Active' ? (
                                                                            <><ToggleLeft className="h-3.5 w-3.5 mr-2" /> Deactivate</>
                                                                        ) : (
                                                                            <><ToggleRight className="h-3.5 w-3.5 mr-2" /> Activate</>
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuItem
                                                                        onClick={() => handleDeleteAttribute(attr)}
                                                                        disabled={attr.source === 'System'}
                                                                        className="text-red-600"
                                                                    >
                                                                        <Trash2 className="h-3.5 w-3.5 mr-2" /> Delete
                                                                    </DropdownMenuItem>
                                                                </DropdownMenuContent>
                                                            </DropdownMenu>
                                                        </TableCell>
                                                    </TableRow>
                                                ))
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>
                                <div className="flex justify-end mt-2 text-xs text-muted-foreground">
                                    Showing {filteredAttributes.length} of {attributes.length} attributes
                                </div>
                            </TabsContent>

                            {/* Groups Tab */}
                            <TabsContent value="groups" className="mt-4">
                                <div className="border rounded-lg overflow-hidden bg-white">
                                    <Table>
                                        <TableHeader>
                                            <TableRow className="bg-slate-50/80">
                                                <TableHead className="text-xs font-semibold">Name</TableHead>
                                                <TableHead className="text-xs font-semibold">Description</TableHead>
                                                <TableHead className="w-[100px] text-xs font-semibold">Entity Type</TableHead>
                                                <TableHead className="text-xs font-semibold">Attributes</TableHead>
                                                <TableHead className="w-[50px]"></TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {groups.length === 0 ? (
                                                <TableRow>
                                                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                                                        No groups found. Click "Add Group" to create one.
                                                    </TableCell>
                                                </TableRow>
                                            ) : (
                                                groups.map((group) => (
                                                    <TableRow key={group._id} className="hover:bg-slate-50/50">
                                                        <TableCell className="font-medium">{group.name}</TableCell>
                                                        <TableCell className="text-xs text-muted-foreground">{group.description || '—'}</TableCell>
                                                        <TableCell>
                                                            <Badge variant="outline" className="text-xs">{group.entityType}</Badge>
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="flex flex-wrap gap-1">
                                                                {attributes.filter(a => a.group?._id === group._id).length > 0 ? (
                                                                    attributes.filter(a => a.group?._id === group._id).map(attr => (
                                                                        <Badge key={attr._id} variant="secondary" className="text-[10px] px-1.5 py-0 h-5 font-normal border-slate-200 bg-slate-100 text-slate-700">
                                                                            {attr.name}
                                                                        </Badge>
                                                                    ))
                                                                ) : (
                                                                    <span className="text-muted-foreground text-xs italic">0 attributes</span>
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                        <TableCell>
                                                            <DropdownMenu>
                                                                <DropdownMenuTrigger asChild>
                                                                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                                                                        <MoreHorizontal className="h-4 w-4" />
                                                                    </Button>
                                                                </DropdownMenuTrigger>
                                                                <DropdownMenuContent align="end" className="w-36">
                                                                    <DropdownMenuItem onClick={() => openEditGroup(group)}>
                                                                        <Edit className="h-3.5 w-3.5 mr-2" /> Edit
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuItem onClick={() => handleDeleteGroup(group)} className="text-red-600">
                                                                        <Trash2 className="h-3.5 w-3.5 mr-2" /> Delete
                                                                    </DropdownMenuItem>
                                                                </DropdownMenuContent>
                                                            </DropdownMenu>
                                                        </TableCell>
                                                    </TableRow>
                                                ))
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>
                            </TabsContent>

                            {/* Data Elements Tab */}
                            <TabsContent value="data-elements" className="mt-4">
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Data Elements</CardTitle>
                                        <CardDescription>
                                            Configure the list of data elements available for vendor classification.
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        {settingsError && (
                                            <div className="bg-destructive/15 text-destructive text-sm p-3 rounded-md border border-destructive/20 font-medium">
                                                {settingsError}
                                            </div>
                                        )}
                                        {settingsSuccess && (
                                            <div className="bg-green-100 text-green-800 text-sm p-3 rounded-md border border-green-200 font-medium">
                                                {settingsSuccess}
                                            </div>
                                        )}

                                        <div className="flex gap-2">
                                            <Input
                                                placeholder="Add new data element (e.g., GDPR, PCI-DSS)"
                                                value={newDataOption}
                                                onChange={(e) => setNewDataOption(e.target.value)}
                                                onKeyDown={(e) => e.key === 'Enter' && handleAddDataOption()}
                                                className="max-w-md"
                                            />
                                            <Button onClick={handleAddDataOption} variant="secondary">
                                                <Plus className="h-4 w-4 mr-2" /> Add
                                            </Button>
                                        </div>

                                        <div className="flex flex-wrap gap-2 pt-2">
                                            {settings?.dataElementOptions.map((option) => (
                                                <Badge key={option} variant="outline" className="pl-3 pr-1 py-1 text-sm bg-background">
                                                    {option}
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-4 w-4 ml-2 hover:bg-destructive hover:text-destructive-foreground rounded-full"
                                                        onClick={() => handleRemoveDataOption(option)}
                                                    >
                                                        <X className="h-3 w-3" />
                                                    </Button>
                                                </Badge>
                                            ))}
                                            {settings?.dataElementOptions.length === 0 && (
                                                <span className="text-muted-foreground italic">No data elements configured.</span>
                                            )}
                                        </div>

                                        <div className="pt-4">
                                            <Button onClick={handleSaveSettings} disabled={savingSettings}>
                                                {savingSettings ? "Saving..." : <><Save className="h-4 w-4 mr-2" /> Save Changes</>}
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            </TabsContent>

                            {/* Risk Formulas Tab */}
                            <TabsContent 
                                value="scoring" 
                                forceMount 
                                className={cn(
                                    activeTab === 'scoring' ? "mt-4 flex-1 flex flex-col min-h-0" : "hidden"
                                )}
                            >
                                <div className="flex-1 overflow-y-auto">
                                    <ScoringSettings ref={scoringRef} embedded={true} />
                                </div>
                            </TabsContent>
                        </Tabs>
                    </div>
                </VStack>
            </Container>

            {/* Attribute Dialog */}
            <ConfirmationModal
                show={deleteConfirmation.show}
                onHide={() => setDeleteConfirmation({ show: false, type: null, id: null, name: '' })}
                onConfirm={deleteConfirmation.type === 'attribute' ? confirmDeleteAttribute : confirmDeleteGroup}
                title={`Delete ${deleteConfirmation.type === 'attribute' ? 'Attribute' : 'Group'}`}
                message={`Are you sure you want to delete the ${deleteConfirmation.type} "${deleteConfirmation.name}"? This action cannot be undone.`}
                variant="danger"
                confirmText="Delete"
            />
            <Dialog open={attributeDialogOpen} onOpenChange={setAttributeDialogOpen}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle>{editingAttribute ? 'Edit Attribute' : 'Add Attribute'}</DialogTitle>
                        <DialogDescription>
                            {editingAttribute ? 'Modify the attribute details below.' : 'Create a new custom attribute.'}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="name">Name *</Label>
                            <Input
                                id="name"
                                value={formData.name}
                                onChange={(e) => {
                                    const nextName = e.target.value;
                                    setFormData(prev => {
                                        const nextData = { ...prev, name: nextName };
                                        // Auto-generate key if not edited or empty
                                        if (!editingAttribute || !prev.key) {
                                            nextData.key = nextName.trim().toUpperCase().replace(/\s+/g, '_').replace(/[^A-Z0-9_]/g, '');
                                        }
                                        return nextData;
                                    });
                                }}
                                placeholder="e.g., Contract Renewal Date"
                            />
                        </div>
                        <div className="grid gap-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="key" className="text-xs font-semibold">Key *</Label>
                                <span className="text-[10px] text-muted-foreground uppercase">Unique identifier</span>
                            </div>
                            <Input
                                id="key"
                                value={formData.key}
                                onChange={(e) => setFormData(prev => ({ ...prev, key: e.target.value.toUpperCase().replace(/\s+/g, '_').replace(/[^A-Z0-9_]/g, '') }))}
                                placeholder="E.G. CONTRACT_RENEWAL_DATE"
                                className="font-mono text-xs uppercase"
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="description">Description</Label>
                            <Textarea
                                id="description"
                                value={formData.description}
                                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                                placeholder="Brief description of this attribute..."
                                rows={2}
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                                <Label>Response Type *</Label>
                                <Select
                                    value={formData.responseType}
                                    onValueChange={(val) => setFormData(prev => ({ ...prev, responseType: val }))}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {RESPONSE_TYPES.map(rt => (
                                            <SelectItem key={rt.value} value={rt.value}>
                                                {rt.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="grid gap-2">
                                <Label>Entity Type *</Label>
                                <Select
                                    value={formData.entityType}
                                    onValueChange={(val) => setFormData(prev => ({ ...prev, entityType: val }))}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {ENTITY_TYPES.map(et => (
                                            <SelectItem key={et.value} value={et.value}>
                                                {et.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <div className="grid gap-2">
                            <Label>Group (Optional)</Label>
                            <Select
                                value={formData.group || 'none'}
                                onValueChange={(val) => setFormData(prev => ({ ...prev, group: val === 'none' ? '' : val }))}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a group..." />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">None</SelectItem>
                                    {groups
                                        .filter(g => g.entityType === formData.entityType || g.entityType === 'All')
                                        .map(g => (
                                            <SelectItem key={g._id} value={g._id}>{g.name}</SelectItem>
                                        ))
                                    }
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Options for Select types */}
                        {(formData.responseType === 'SingleSelect' || formData.responseType === 'MultiSelect') && (
                            <div className="grid gap-2">
                                <Label>Options</Label>
                                <div className="flex gap-2">
                                    <Input
                                        value={newOption}
                                        onChange={(e) => setNewOption(e.target.value)}
                                        placeholder="Add option..."
                                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addOption())}
                                    />
                                    <Button type="button" variant="outline" size="sm" onClick={addOption}>
                                        <Plus className="h-4 w-4" />
                                    </Button>
                                </div>
                                <div className="flex flex-wrap gap-1.5 mt-1">
                                    {formData.options.map((opt, i) => (
                                        <Badge key={i} variant="secondary" className="pr-1">
                                            {opt.label}
                                            <button
                                                type="button"
                                                onClick={() => removeOption(i)}
                                                className="ml-1 hover:text-red-500"
                                            >
                                                ×
                                            </button>
                                        </Badge>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setAttributeDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleSaveAttribute} disabled={!formData.name}>
                            {editingAttribute ? 'Save Changes' : 'Create Attribute'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Group Dialog */}
            <Dialog open={groupDialogOpen} onOpenChange={setGroupDialogOpen}>
                <DialogContent className="sm:max-w-[400px]">
                    <DialogHeader>
                        <DialogTitle>{editingGroup ? 'Edit Group' : 'Add Group'}</DialogTitle>
                        <DialogDescription>
                            {editingGroup ? 'Modify the group details.' : 'Create a new attribute group.'}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="groupName">Name *</Label>
                            <Input
                                id="groupName"
                                value={groupFormData.name}
                                onChange={(e) => setGroupFormData(prev => ({ ...prev, name: e.target.value }))}
                                placeholder="e.g., Contract Details"
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="groupDesc">Description</Label>
                            <Textarea
                                id="groupDesc"
                                value={groupFormData.description}
                                onChange={(e) => setGroupFormData(prev => ({ ...prev, description: e.target.value }))}
                                placeholder="Brief description..."
                                rows={2}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label>Entity Type *</Label>
                            <Select
                                value={groupFormData.entityType}
                                onValueChange={(val) => setGroupFormData(prev => ({ ...prev, entityType: val }))}
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {ENTITY_TYPES.map(et => (
                                        <SelectItem key={et.value} value={et.value}>
                                            {et.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {editingGroup && (
                            <div className="grid gap-2 border-t pt-4 mt-2">
                                <Label className="text-xs font-semibold uppercase text-muted-foreground">Associated Attributes</Label>
                                <div className="rounded-md border bg-slate-50 p-3 min-h-[60px] max-h-[150px] overflow-y-auto">
                                    {attributes.filter(a => a.group?._id === editingGroup._id).length > 0 ? (
                                        <div className="flex flex-wrap gap-2">
                                            {attributes
                                                .filter(a => a.group?._id === editingGroup._id)
                                                .map(attr => (
                                                    <Badge key={attr._id} variant="outline" className="bg-white pr-1 gap-1 py-1">
                                                        {attr.name}
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemoveFromGroup(attr._id)}
                                                            className="ml-1 hover:text-red-500 rounded-full h-4 w-4 inline-flex items-center justify-center transition-colors"
                                                            title="Remove from group"
                                                        >
                                                            <X className="h-3 w-3" />
                                                        </button>
                                                    </Badge>
                                                ))
                                            }
                                        </div>
                                    ) : (
                                        <p className="text-sm text-muted-foreground text-center italic py-2">No attributes in this group.</p>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setGroupDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleSaveGroup} disabled={!groupFormData.name}>
                            {editingGroup ? 'Save Changes' : 'Create Group'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default AttributeManager;
