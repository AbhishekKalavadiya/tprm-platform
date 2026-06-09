/**
 * =============================================================================
 * Users Page - User management (Admin only)
 * =============================================================================
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Container, VStack } from '../components/ui/layout';
import PageHeader from '../components/PageHeader';
import {
    Plus,
    Edit2,
    Trash2,
    UserCheck,
    UserX,
    Search,
    AlertCircle,
    ArrowDownAZ,
    ArrowUpZA,
    ArrowUpDown,
    Loader2,
    CheckCircle
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { User } from '../types';

import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Checkbox } from '../components/ui/checkbox';
import { cn } from '../lib/utils';
import {
    TypographyH2,
    TypographyP,
    TypographyMuted,
    TypographySmall
} from '../components/ui/typography';

import ConfirmationModal from '../components/ConfirmationModal';

const RoleBadge: React.FC<{ role: string }> = ({ role }) => {
    const styles: Record<string, string> = {
        'Administrator': 'bg-red-100 text-red-800 hover:bg-red-200 border-red-200',
        'Risk Manager': 'bg-orange-100 text-orange-800 hover:bg-orange-200 border-orange-200',
        'Assessor': 'bg-blue-100 text-blue-800 hover:bg-blue-200 border-blue-200',
        'Reviewer': 'bg-indigo-100 text-indigo-800 hover:bg-indigo-200 border-indigo-200',
        'Collaborator': 'bg-slate-100 text-slate-800 hover:bg-slate-200 border-slate-200',
        'Business Owner': 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border-emerald-200',
        'Auditor': 'bg-teal-100 text-teal-800 hover:bg-teal-200 border-teal-200',
        'Vendor': 'bg-purple-100 text-purple-800 hover:bg-purple-200 border-purple-200'
    };
    return <Badge variant="outline" className={cn("font-medium", styles[role] || 'bg-secondary')}>{role}</Badge>;
};

const AVAILABLE_FEATURES = [
    { key: 'dashboard_view', label: 'View Dashboard' },
    { key: 'vendors_view', label: 'View Vendors' },
    { key: 'vendors_manage', label: 'Manage Vendors' },
    { key: 'assessments_view', label: 'View Assessments' },
    { key: 'assessments_manage', label: 'Manage Assessments' },
    { key: 'questionnaires_manage', label: 'Manage Questionnaires (Templates)' },
    { key: 'risks_view', label: 'View Risk Register' },
    { key: 'risks_manage', label: 'Manage Risks' },
    { key: 'risks_approve', label: 'Approve Risks' },
    { key: 'users_manage', label: 'Manage Users' },
    { key: 'reports_view', label: 'View Reports/Logs' },
    { key: 'attributes_manage', label: 'Manage Attribute Manager' },
    { key: 'cm_view', label: 'View Continuous Monitoring' },
    { key: 'cm_manage', label: 'Manage Continuous Monitoring' },
];

const ROLE_DEFAULT_PERMISSIONS: Record<string, string[]> = {
    'Administrator': ['dashboard_view', 'vendors_view', 'vendors_manage', 'assessments_view', 'assessments_manage', 'questionnaires_manage', 'users_manage', 'reports_view', 'attributes_manage', 'cm_view', 'cm_manage', 'risks_view', 'risks_manage', 'risks_approve'],
    'Risk Manager': ['dashboard_view', 'vendors_manage', 'vendors_view', 'assessments_manage', 'assessments_view', 'reports_view', 'questionnaires_manage', 'users_manage', 'attributes_manage', 'cm_view', 'cm_manage', 'risks_view', 'risks_manage', 'risks_approve'],
    'Reviewer': ['dashboard_view', 'assessments_view', 'vendors_view', 'risks_view'],
    'Collaborator': ['dashboard_view', 'assessments_view'],
    'Business Owner': ['dashboard_view', 'vendors_view', 'assessments_view', 'risks_view'],
    'Assessor': ['dashboard_view', 'vendors_view', 'assessments_view', 'assessments_manage', 'risks_view', 'risks_manage'],
    'Vendor': ['dashboard_view', 'assessments_view', 'risks_view'],
    'Auditor': ['dashboard_view', 'vendors_view', 'assessments_view', 'reports_view', 'cm_view', 'risks_view']
};

interface UserFormData {
    name: string;
    email: string;
    password?: string;
    role: string;
    features: string[];
}

// Extracted for reusability in Tabs
function UsersTable({ users, loading, currentUser, onEdit, onToggleActive, onDelete, readOnly = false }: any) {
    const [sortConfig, setSortConfig] = useState<{ key: string | null, direction: 'asc' | 'desc' | 'none' }>({ key: null, direction: 'none' });

    const sortedUsers = useMemo(() => {
        if (sortConfig.direction === 'none' || !sortConfig.key) return users;

        return [...users].sort((a: any, b: any) => {
            let valA = '';
            let valB = '';

            switch (sortConfig.key) {
                case 'name':
                    valA = a.name || '';
                    valB = b.name || '';
                    break;
                case 'email':
                    valA = a.email || '';
                    valB = b.email || '';
                    break;
                case 'role':
                    valA = a.role || '';
                    valB = b.role || '';
                    break;
                case 'status':
                    valA = a.isActive ? 'Active' : 'Inactive';
                    valB = b.isActive ? 'Active' : 'Inactive';
                    break;
                case 'lastLogin':
                    valA = a.lastLogin || '';
                    valB = b.lastLogin || '';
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
    }, [users, sortConfig]);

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

    return (
        <Table>
            <TableHeader className="sticky top-0 bg-background z-10 shadow-sm">
                <TableRow>
                    <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('name')}>
                        <div className="flex items-center gap-1">Name <SortIcon columnKey="name" /></div>
                    </TableHead>
                    <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('email')}>
                        <div className="flex items-center gap-1">Email <SortIcon columnKey="email" /></div>
                    </TableHead>
                    <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('role')}>
                        <div className="flex items-center gap-1">Role <SortIcon columnKey="role" /></div>
                    </TableHead>
                    <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('status')}>
                        <div className="flex items-center gap-1">Status <SortIcon columnKey="status" /></div>
                    </TableHead>
                    <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('lastLogin')}>
                        <div className="flex items-center gap-1">Last Login <SortIcon columnKey="lastLogin" /></div>
                    </TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading ? (
                    <TableRow><TableCell colSpan={6} className="text-center h-24">Loading...</TableCell></TableRow>
                ) : users.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center h-24"><TypographyMuted>No users found.</TypographyMuted></TableCell></TableRow>
                ) : (
                    sortedUsers.map((user: User) => (
                        <TableRow key={user._id}>
                            <TableCell className="font-medium">{user.name}</TableCell>
                            <TableCell>{user.email}</TableCell>
                            <TableCell><RoleBadge role={user.role} /></TableCell>
                            <TableCell>
                                <div className={cn("inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2", user.isActive ? "border-transparent bg-green-100 text-green-800" : "border-transparent bg-secondary text-secondary-foreground")}>
                                    {user.isActive ? 'Active' : 'Inactive'}
                                </div>
                            </TableCell>
                            <TableCell className="text-muted-foreground text-sm">{user.lastLogin ? new Date(user.lastLogin).toLocaleDateString() : 'Never'}</TableCell>
                            <TableCell className="text-right">
                                {!readOnly && !(currentUser?.role === 'Risk Manager' && user.role === 'Administrator') && (
                                    <div className="flex justify-end gap-1">
                                        <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-foreground" onClick={() => onEdit(user)}><Edit2 className="h-4 w-4" /></Button>
                                        <Button size="icon" variant="ghost" className={cn("h-8 w-8", user.isActive ? "text-amber-600" : "text-green-600")} onClick={() => onToggleActive(user)} title={user.isActive ? 'Deactivate' : 'Activate'}>{user.isActive ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}</Button>
                                        <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:bg-destructive/10" onClick={() => onDelete(user._id)} disabled={user._id === (currentUser?.id || currentUser?._id)}><Trash2 className="h-4 w-4" /></Button>
                                    </div>
                                )}
                            </TableCell>
                        </TableRow>
                    ))
                )}
            </TableBody>
        </Table>
    );
}

import { useToast } from '../context/ToastContext';

// ...

const Users: React.FC = () => {
    const { user: currentUser, hasRole } = useAuth();
    const { showToast } = useToast();
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');
    const [dialogError, setDialogError] = useState<string>('');
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [showModal, setShowModal] = useState<boolean>(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [activeTab, setActiveTab] = useState<string>('business-owners');
    const [deleteConfirmation, setDeleteConfirmation] = useState<{ show: boolean, userId: string | null }>({ show: false, userId: null });
    const [cleanupLoading, setCleanupLoading] = useState<boolean>(false);
    const [successMessage, setSuccessMessage] = useState<string>('');
    const [searchQuery, setSearchQuery] = useState<string>('');

    // Clear success message after 3 seconds
    useEffect(() => {
        if (successMessage) {
            const timer = setTimeout(() => setSuccessMessage(''), 3000);
            return () => clearTimeout(timer);
        }
    }, [successMessage]);

    const [formData, setFormData] = useState<UserFormData>({
        name: '', email: '', password: '', role: 'Business Owner', features: []
    });

    const fetchUsers = async () => {
        try {
            setLoading(true);
            const response = await api.get('/users?limit=100');
            setUsers(response.data.data.users);
        } catch (err) {
            setError('Failed to load users');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchUsers(); }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
        if (fieldErrors[e.target.name]) {
            setFieldErrors(prev => {
                const next = { ...prev };
                delete next[e.target.name];
                return next;
            });
        }
    };

    const handleRoleChange = (value: string) => {
        const defaultFeatures = ROLE_DEFAULT_PERMISSIONS[value] || [];
        setFormData({ ...formData, role: value, features: [...defaultFeatures] });
        if (fieldErrors.role) {
            setFieldErrors(prev => {
                const next = { ...prev };
                delete next.role;
                return next;
            });
        }
    };

    const handleAdd = () => {
        setEditingUser(null);
        setDialogError('');
        setFieldErrors({});
        const defaultRole = activeTab === 'business-owners' ? 'Business Owner' : 'Collaborator';
        const defaultFeatures = ROLE_DEFAULT_PERMISSIONS[defaultRole] || [];
        setFormData({ name: '', email: '', password: '', role: defaultRole, features: [...defaultFeatures] });
        setShowModal(true);
    };

    const handleEdit = (user: User) => {
        setEditingUser(user);
        setDialogError('');
        setFieldErrors({});
        const userFeatures = user.features && user.features.length > 0
            ? user.features
            : (ROLE_DEFAULT_PERMISSIONS[user.role] || []);
        setFormData({ name: user.name, email: user.email, password: '', role: user.role, features: [...userFeatures] });
        setShowModal(true);
    };

    const handleFeatureChange = (featureKey: string, checked: boolean) => {
        setFormData(prev => {
            const features = prev.features || [];
            if (!checked) {
                return { ...prev, features: features.filter(f => f !== featureKey) };
            } else {
                return { ...prev, features: [...features, featureKey] };
            }
        });
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setDialogError('');
        setFieldErrors({});
        try {
            if (editingUser) {
                const updateData = { name: formData.name, email: formData.email, role: formData.role, features: formData.features };
                await api.put(`/users/${editingUser._id}`, updateData);
            } else {
                await api.post('/users', formData);
            }
            setShowModal(false);
            fetchUsers();
        } catch (err: any) {
            console.error('Save user error:', err);
            const responseData = err.response?.data;
            if (responseData?.errors && Array.isArray(responseData.errors)) {
                const errorsMap: Record<string, string> = {};
                responseData.errors.forEach((e: any) => {
                    errorsMap[e.field] = e.message;
                });
                setFieldErrors(errorsMap);
                setDialogError(responseData.message || 'Validation Error');
            } else {
                setDialogError(responseData?.message || 'Failed to save user');
            }
        }
    };

    const handleToggleActive = async (user: User) => {
        try {
            await api.put(`/users/${user._id}`, { isActive: !user.isActive });
            fetchUsers();
        } catch (err) {
            setError('Failed to update user status');
        }
    };

    const handleDelete = (id: string) => {
        setDeleteConfirmation({ show: true, userId: id });
    };

    const confirmDelete = async () => {
        if (!deleteConfirmation.userId) return;
        try {
            await api.delete(`/users/${deleteConfirmation.userId}`);
            fetchUsers();
            setDeleteConfirmation({ show: false, userId: null });
        } catch (err: any) {
            setError(err.response?.data?.error || err.response?.data?.message || 'Failed to delete user');
            setDeleteConfirmation({ show: false, userId: null });
        }
    };

    const [cleanupConfirm, setCleanupConfirm] = useState(false);

    const handleCleanupOrphanedVendors = () => {
        setCleanupConfirm(true);
    };

    const confirmCleanup = async () => {
        setCleanupConfirm(false);
        try {
            setCleanupLoading(true);
            const res = await api.delete('/users/cleanup/orphaned-vendors');
            if (res.data.data.deletedCount === 0) {
                showToast('No orphaned vendor users found.', 'info');
            } else {
                showToast(`Successfully deleted ${res.data.data.deletedCount} orphaned vendor users`, 'success');
                fetchUsers();
            }
        } catch (err: any) {
            showToast(err.response?.data?.message || 'Failed to cleanup orphaned vendor users', 'error');
        } finally {
            setCleanupLoading(false);
        }
    };

    const filteredUsers = users.filter(u => {
        if (activeTab === 'business-owners') return u.role === 'Business Owner';
        if (activeTab === 'vendor-users') return u.role === 'Vendor';
        // System users: everyone except Business Owner and Vendor
        return u.role !== 'Business Owner' && u.role !== 'Vendor';
    });

    return (
        <div className="h-full flex flex-col bg-slate-50 dark:bg-slate-900/50">
            <Container className="py-6 flex-1 flex flex-col min-h-0">
                <VStack gap={6} className="h-full">
                    <div className="flex flex-col gap-4">
                        <PageHeader
                            title="User Management"
                            subtitle="Manage authorized users and permissions"
                            breadcrumbs={[{ label: 'Settings', href: '/settings' }, { label: 'User Management' }]}
                            actions={
                                <div className="flex items-center gap-2">
                                    <div className="relative">
                                        <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                                        <Input
                                            placeholder="Search users..."
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            className="pl-8 w-[250px] bg-background"
                                        />
                                    </div>
                                    <Button
                                        onClick={handleAdd}
                                        className={activeTab === 'business-owners' ? 'bg-emerald-600 hover:bg-emerald-700' : ''}
                                        disabled={activeTab === 'vendor-users'}
                                        style={activeTab === 'vendor-users' ? { display: 'none' } : {}}
                                        size="sm"
                                    >
                                        <Plus className="mr-2 h-4 w-4" />
                                        Add {activeTab === 'business-owners' ? 'Business Owner' : 'System User'}
                                    </Button>
                                </div>
                            }
                        />
                    </div>

                    <div className="flex-1 overflow-hidden flex flex-col min-h-0 space-y-4">
                        {error && (
                            <div className="bg-destructive/15 text-destructive p-3 rounded-md border border-destructive/20 text-sm font-medium flex items-center gap-2">
                                <AlertCircle className="h-4 w-4" /> {error}
                            </div>
                        )}

                        {successMessage && (
                            <div className="bg-green-50 text-green-700 p-3 rounded-md border border-green-200 text-sm font-medium flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
                                <CheckCircle className="h-4 w-4" /> {successMessage}
                            </div>
                        )}

                        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
                            <TabsList className="shrink-0 w-full justify-start border-b rounded-none bg-transparent p-0 mb-4 h-auto">
                                <TabsTrigger
                                    value="business-owners"
                                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2 text-muted-foreground data-[state=active]:text-primary"
                                >
                                    Business Owners
                                </TabsTrigger>
                                <TabsTrigger
                                    value="system-users"
                                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2 text-muted-foreground data-[state=active]:text-primary"
                                >
                                    System Users
                                </TabsTrigger>
                                <TabsTrigger
                                    value="vendor-users"
                                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2 text-muted-foreground data-[state=active]:text-primary"
                                >
                                    Vendor Users
                                </TabsTrigger>
                            </TabsList>

                            <TabsContent value="business-owners" className="flex-1 mt-0 overflow-hidden">
                                <Card className="h-full flex flex-col">
                                    <CardContent className="p-0 flex-1 overflow-auto relative">
                                        <UsersTable
                                            users={filteredUsers}
                                            loading={loading}
                                            currentUser={currentUser}
                                            onEdit={handleEdit}
                                            onToggleActive={handleToggleActive}
                                            onDelete={handleDelete}
                                        />
                                    </CardContent>
                                </Card>
                            </TabsContent>

                            <TabsContent value="system-users" className="flex-1 mt-0 overflow-hidden">
                                <Card className="h-full flex flex-col">
                                    <CardContent className="p-0 flex-1 overflow-auto relative">
                                        <UsersTable
                                            users={filteredUsers}
                                            loading={loading}
                                            currentUser={currentUser}
                                            onEdit={handleEdit}
                                            onToggleActive={handleToggleActive}
                                            onDelete={handleDelete}
                                        />
                                    </CardContent>
                                </Card>
                            </TabsContent>

                            <TabsContent value="vendor-users" className="flex-1 mt-0 overflow-hidden">
                                <Card className="h-full flex flex-col">
                                    <CardContent className="p-0 flex-1 overflow-auto relative">
                                        <div className="p-4 bg-purple-50 border-b border-purple-100 flex justify-between items-center">
                                            <TypographySmall className="text-purple-700">
                                                Vendor users are external users created automatically during vendor onboarding. They cannot be edited or deleted.
                                            </TypographySmall>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                                onClick={handleCleanupOrphanedVendors}
                                                disabled={cleanupLoading}
                                            >
                                                {cleanupLoading ? (
                                                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                                                ) : (
                                                    <Trash2 className="mr-1 h-3 w-3" />
                                                )}
                                                Cleanup Orphaned
                                            </Button>
                                        </div>
                                        <UsersTable
                                            users={filteredUsers}
                                            loading={loading}
                                            currentUser={currentUser}
                                            onEdit={() => { }}
                                            onToggleActive={() => { }}
                                            onDelete={() => { }}
                                            readOnly={true}
                                        />
                                    </CardContent>
                                </Card>
                            </TabsContent>
                        </Tabs>

                        {/* Add/Edit Modal */}
                        <Dialog open={showModal} onOpenChange={setShowModal}>
                            <DialogContent className="max-w-[600px] max-h-[90vh] overflow-y-auto">
                                <DialogHeader>
                                    <DialogTitle>{editingUser ? 'Edit User' : `Add New ${activeTab === 'business-owners' ? 'Business Owner' : 'User'}`}</DialogTitle>
                                </DialogHeader>
                                <form onSubmit={handleSave} className="space-y-4 py-2">
                                    {dialogError && (
                                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm flex items-center gap-2">
                                            <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
                                            <span>{dialogError}</span>
                                        </div>
                                    )}
                                    <div className="space-y-2">
                                        <Label htmlFor="name" className={fieldErrors.name ? 'text-red-500' : ''}>Full Name *</Label>
                                        <Input id="name" name="name" value={formData.name} onChange={handleChange} required className={fieldErrors.name ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                        {fieldErrors.name && <p className="text-xs text-red-500 mt-1">{fieldErrors.name}</p>}
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="email" className={fieldErrors.email ? 'text-red-500' : ''}>Email *</Label>
                                        <Input type="email" id="email" name="email" value={formData.email} onChange={handleChange} required className={fieldErrors.email ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                        {fieldErrors.email && <p className="text-xs text-red-500 mt-1">{fieldErrors.email}</p>}
                                        <TypographySmall className="text-[10px] text-muted-foreground mt-1">Must match admin domain if domain restriction is active.</TypographySmall>
                                    </div>
                                    {!editingUser && (
                                        <div className="space-y-2">
                                            <Label htmlFor="password" className={fieldErrors.password ? 'text-red-500' : ''}>Password *</Label>
                                            <Input type="password" id="password" name="password" value={formData.password} onChange={handleChange} required minLength={6} className={fieldErrors.password ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                            {fieldErrors.password && <p className="text-xs text-red-500 mt-1">{fieldErrors.password}</p>}
                                        </div>
                                    )}
                                    <div className="space-y-2">
                                        <Label htmlFor="role" className={fieldErrors.role ? 'text-red-500' : ''}>Role *</Label>
                                        <Select value={formData.role} onValueChange={handleRoleChange}>
                                            <SelectTrigger className={fieldErrors.role ? 'border-red-500 focus:ring-red-500' : ''}>
                                                <SelectValue placeholder="Select role" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {activeTab === 'business-owners' ? (
                                                    <SelectItem value="Business Owner">Business Owner</SelectItem>
                                                ) : (
                                                    <>
                                                        <SelectItem value="Administrator">Administrator</SelectItem>
                                                        <SelectItem value="Risk Manager">Risk Manager</SelectItem>
                                                        <SelectItem value="Assessor">Assessor</SelectItem>
                                                        <SelectItem value="Reviewer">Reviewer</SelectItem>
                                                        <SelectItem value="Collaborator">Collaborator</SelectItem>
                                                        <SelectItem value="Auditor">Auditor</SelectItem>
                                                    </>
                                                )}
                                            </SelectContent>
                                        </Select>
                                        {fieldErrors.role && <p className="text-xs text-red-500 mt-1">{fieldErrors.role}</p>}
                                    </div>

                                    <div className="space-y-2 pt-2">
                                        <Label>Custom Permissions (Modular)</Label>
                                        <div className="rounded-md border p-4 bg-muted/20">
                                            <TypographyMuted className="text-xs mb-3">Select features to explicitly grant access. Leave empty to use Role defaults.</TypographyMuted>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                {AVAILABLE_FEATURES.map(feat => (
                                                    <div key={feat.key} className="flex items-start space-x-2">
                                                        <Checkbox
                                                            id={`feat-${feat.key}`}
                                                            checked={formData.features && formData.features.includes(feat.key)}
                                                            onCheckedChange={(checked) => handleFeatureChange(feat.key, checked as boolean)}
                                                        />
                                                        <Label htmlFor={`feat-${feat.key}`} className="text-sm font-normal cursor-pointer leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 mt-0.5">
                                                            {feat.label}
                                                        </Label>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    <DialogFooter className="pt-4">
                                        <Button type="button" variant="outline" onClick={() => setShowModal(false)}>Cancel</Button>
                                        <Button type="submit">{editingUser ? 'Update User' : 'Create User'}</Button>
                                    </DialogFooter>
                                </form>
                            </DialogContent>
                        </Dialog>

                        <ConfirmationModal
                            show={deleteConfirmation.show}
                            onHide={() => setDeleteConfirmation({ show: false, userId: null })}
                            onConfirm={confirmDelete}
                            title="Deactivate User"
                            message="Are you sure you want to deactivate this user? They will no longer be able to log in."
                            variant="danger"
                            confirmText="Deactivate"
                        />

                        <ConfirmationModal
                            show={cleanupConfirm}
                            onHide={() => setCleanupConfirm(false)}
                            onConfirm={confirmCleanup}
                            title="Cleanup Orphaned Vendors"
                            message="This will permanently delete all vendor users whose vendors no longer exist. This action cannot be undone."
                            variant="danger"
                            confirmText="Cleanup"
                        />
                    </div>
                </VStack>
            </Container>
        </div>
    );
};



export default Users;
