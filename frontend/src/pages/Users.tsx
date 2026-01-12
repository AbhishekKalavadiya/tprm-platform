/**
 * =============================================================================
 * Users Page - User management (Admin only)
 * =============================================================================
 */

import React, { useState, useEffect, useMemo } from 'react';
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
    ArrowUpDown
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

const RoleBadge: React.FC<{ role: string }> = ({ role }) => {
    const styles: Record<string, string> = {
        'Administrator': 'bg-red-100 text-red-800 hover:bg-red-200 border-red-200',
        'Risk Manager': 'bg-orange-100 text-orange-800 hover:bg-orange-200 border-orange-200',
        'Assessor': 'bg-blue-100 text-blue-800 hover:bg-blue-200 border-blue-200',
        'Reviewer': 'bg-indigo-100 text-indigo-800 hover:bg-indigo-200 border-indigo-200',
        'Collaborator': 'bg-slate-100 text-slate-800 hover:bg-slate-200 border-slate-200',
        'Business Owner': 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border-emerald-200'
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
    { key: 'users_manage', label: 'Manage Users' },
    { key: 'reports_view', label: 'View Reports/Logs' },
];

const ROLE_DEFAULT_PERMISSIONS: Record<string, string[]> = {
    'Administrator': ['dashboard_view', 'vendors_view', 'vendors_manage', 'assessments_view', 'assessments_manage', 'questionnaires_manage', 'users_manage', 'reports_view'],
    'Risk Manager': ['dashboard_view', 'vendors_manage', 'vendors_view', 'assessments_manage', 'assessments_view', 'reports_view', 'questionnaires_manage', 'users_manage'],
    'Reviewer': ['dashboard_view', 'assessments_view', 'vendors_view'],
    'Collaborator': ['dashboard_view', 'assessments_view'],
    'Business Owner': ['dashboard_view', 'vendors_view', 'assessments_view'],
    'Assessor': ['dashboard_view', 'vendors_view', 'assessments_view', 'assessments_manage'],
    'Vendor': ['dashboard_view', 'assessments_view']
};

interface UserFormData {
    name: string;
    email: string;
    password?: string;
    role: string;
    features: string[];
}

const Users: React.FC = () => {
    const { user: currentUser } = useAuth();
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');
    const [showModal, setShowModal] = useState<boolean>(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [activeTab, setActiveTab] = useState<string>('business-owners');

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
    };

    const handleRoleChange = (value: string) => {
        const defaultFeatures = ROLE_DEFAULT_PERMISSIONS[value] || [];
        setFormData({ ...formData, role: value, features: [...defaultFeatures] });
    };

    const handleAdd = () => {
        setEditingUser(null);
        const defaultRole = activeTab === 'business-owners' ? 'Business Owner' : 'Collaborator';
        const defaultFeatures = ROLE_DEFAULT_PERMISSIONS[defaultRole] || [];
        setFormData({ name: '', email: '', password: '', role: defaultRole, features: [...defaultFeatures] });
        setShowModal(true);
    };

    const handleEdit = (user: User) => {
        setEditingUser(user);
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
            setError(err.response?.data?.message || 'Failed to save user');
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

    const handleDelete = async (id: string) => {
        if (window.confirm('Are you sure you want to deactivate this user?')) {
            try {
                await api.delete(`/users/${id}`);
                fetchUsers();
            } catch (err: any) {
                setError(err.response?.data?.error || err.response?.data?.message || 'Failed to delete user');
            }
        }
    };

    const filteredUsers = users.filter(u => {
        if (activeTab === 'business-owners') return u.role === 'Business Owner';
        return u.role !== 'Business Owner';
    });

    return (
        <div className="flex flex-col h-full space-y-6 overflow-hidden">
            <div className="shrink-0 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <TypographyH2 className="border-none pb-0">User Management</TypographyH2>
                    <TypographyMuted>Manage authorized users and permissions</TypographyMuted>
                </div>
                <Button onClick={handleAdd} className={activeTab === 'business-owners' ? 'bg-emerald-600 hover:bg-emerald-700' : ''}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add {activeTab === 'business-owners' ? 'Business Owner' : 'System User'}
                </Button>
            </div>

            {error && (
                <div className="bg-destructive/15 text-destructive p-3 rounded-md border border-destructive/20 text-sm font-medium flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" /> {error}
                </div>
            )}

            <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
                <TabsList className="shrink-0 w-full justify-start border-b rounded-none bg-transparent p-0 mb-4 h-auto">
                    <TabsTrigger
                        value="business-owners"
                        className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2"
                    >
                        Business Owners
                    </TabsTrigger>
                    <TabsTrigger
                        value="system-users"
                        className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2"
                    >
                        System Users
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
            </Tabs>

            {/* Add/Edit Modal */}
            <Dialog open={showModal} onOpenChange={setShowModal}>
                <DialogContent className="max-w-[600px] max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{editingUser ? 'Edit User' : `Add New ${activeTab === 'business-owners' ? 'Business Owner' : 'User'}`}</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleSave} className="space-y-4 py-2">
                        <div className="space-y-2">
                            <Label htmlFor="name">Full Name *</Label>
                            <Input id="name" name="name" value={formData.name} onChange={handleChange} required />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="email">Email *</Label>
                            <Input type="email" id="email" name="email" value={formData.email} onChange={handleChange} required />
                            <TypographySmall className="text-[10px] text-muted-foreground mt-1">Must match admin domain if domain restriction is active.</TypographySmall>
                        </div>
                        {!editingUser && (
                            <div className="space-y-2">
                                <Label htmlFor="password">Password *</Label>
                                <Input type="password" id="password" name="password" value={formData.password} onChange={handleChange} required minLength={6} />
                            </div>
                        )}
                        <div className="space-y-2">
                            <Label htmlFor="role">Role *</Label>
                            <Select value={formData.role} onValueChange={handleRoleChange}>
                                <SelectTrigger>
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
                                        </>
                                    )}
                                </SelectContent>
                            </Select>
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
        </div >
    );
};

// Extracted for reusability in Tabs
const UsersTable = ({ users, loading, currentUser, onEdit, onToggleActive, onDelete }: any) => {
    const [sortConfig, setSortConfig] = useState<{ key: string | null, direction: 'asc' | 'desc' | 'none' }>({ key: null, direction: 'none' });

    const sortedUsers = useMemo(() => {
        if (sortConfig.direction === 'none' || !sortConfig.key) return users;

        return [...users].sort((a, b) => {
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
                        <div className="flex items-center gap-1">
                            Name
                            <SortIcon columnKey="name" />
                        </div>
                    </TableHead>
                    <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('email')}>
                        <div className="flex items-center gap-1">
                            Email
                            <SortIcon columnKey="email" />
                        </div>
                    </TableHead>
                    <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('role')}>
                        <div className="flex items-center gap-1">
                            Role
                            <SortIcon columnKey="role" />
                        </div>
                    </TableHead>
                    <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('status')}>
                        <div className="flex items-center gap-1">
                            Status
                            <SortIcon columnKey="status" />
                        </div>
                    </TableHead>
                    <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('lastLogin')}>
                        <div className="flex items-center gap-1">
                            Last Login
                            <SortIcon columnKey="lastLogin" />
                        </div>
                    </TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading ? (
                    <TableRow>
                        <TableCell colSpan={6} className="text-center h-24">Loading...</TableCell>
                    </TableRow>
                ) : users.length === 0 ? (
                    <TableRow>
                        <TableCell colSpan={6} className="text-center h-24">
                            <TypographyMuted>No users found.</TypographyMuted>
                        </TableCell>
                    </TableRow>
                ) : (
                    sortedUsers.map((user: User) => (
                        <TableRow key={user._id}>
                            <TableCell className="font-medium">{user.name}</TableCell>
                            <TableCell>{user.email}</TableCell>
                            <TableCell><RoleBadge role={user.role} /></TableCell>
                            <TableCell>
                                <div className={cn(
                                    "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
                                    user.isActive ? "border-transparent bg-green-100 text-green-800 hover:bg-green-200" : "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80"
                                )}>
                                    {user.isActive ? 'Active' : 'Inactive'}
                                </div>
                            </TableCell>
                            <TableCell className="text-muted-foreground text-sm">
                                {user.lastLogin ? new Date(user.lastLogin).toLocaleDateString() : 'Never'}
                            </TableCell>
                            <TableCell className="text-right">
                                {!(currentUser?.role === 'Risk Manager' && user.role === 'Administrator') && (
                                    <div className="flex justify-end gap-1">
                                        <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-foreground" onClick={() => onEdit(user)}>
                                            <Edit2 className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            className={cn("h-8 w-8", user.isActive ? "text-amber-600 hover:text-amber-700 hover:bg-amber-50" : "text-green-600 hover:text-green-700 hover:bg-green-50")}
                                            onClick={() => onToggleActive(user)}
                                            title={user.isActive ? 'Deactivate' : 'Activate'}
                                        >
                                            {user.isActive ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                                        </Button>
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            className="h-8 w-8 text-destructive hover:bg-destructive/10"
                                            onClick={() => onDelete(user._id)}
                                            // @ts-ignore
                                            disabled={user._id === (currentUser?.id || currentUser?._id)}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                )}
                            </TableCell>
                        </TableRow>
                    ))
                )}
            </TableBody>
        </Table>
    );
};

export default Users;
