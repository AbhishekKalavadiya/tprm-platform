/**
 * =============================================================================
 * Super Admin Dashboard
 * =============================================================================
 * Main interface for Platform Administrators to manage tenants.
 */

import React, { useState, useEffect } from 'react';
import { Container, VStack } from '../components/ui/layout';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '../components/ui/table';
import { Badge } from '../components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
    Shield,
    Building2,
    Server,
    Globe,
    Plus,
    Search,
    Trash2,
    MoreHorizontal,
    ExternalLink,
    Copy,
    Check,
    RefreshCw,
    Loader2
} from 'lucide-react';
import { TypographyH2, TypographyMuted } from "../components/ui/typography";

interface Tenant {
    _id: string;
    name: string;
    slug: string;
    contactEmail: string;
    databaseName: string;
    isActive: boolean;
    subscription?: {
        plan: string;
        status?: string;
    };
    modules?: {
        cmEnabled?: boolean;
        cmTier?: 'starter' | 'growth' | 'enterprise';
        tprmEnabled?: boolean;
    };
    createdAt: string;
}

import IntegrationCenter from '../components/IntegrationCenter';

import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';

// ... (existing imports)

const SuperAdminDashboard: React.FC = () => {
    const { user: currentUser } = useAuth();
    const { showToast } = useToast();
    const [tenants, setTenants] = useState<Tenant[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [dialogError, setDialogError] = useState('');
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [isCreateOpen, setIsCreateOpen] = useState(false);

    // New Tenant Form State
    const [formData, setFormData] = useState({
        name: '',
        adminEmail: '',
        adminName: '',
        plan: 'Enterprise'
    });
    const [submitting, setSubmitting] = useState(false);

    // Activation Link State
    const [activationLink, setActivationLink] = useState('');
    const [isLinkOpen, setIsLinkOpen] = useState(false);

    const [deleteConfirmation, setDeleteConfirmation] = useState<{ isOpen: boolean; tenantId: string; tenantName: string }>({
        isOpen: false,
        tenantId: '',
        tenantName: ''
    });

    // CM Configuration State  
    const [cmDialog, setCmDialog] = useState<{ isOpen: boolean; tenantId: string; tenantName: string; cmEnabled: boolean; cmTier: string }>({
        isOpen: false,
        tenantId: '',
        tenantName: '',
        cmEnabled: false,
        cmTier: 'starter'
    });
    const [cmUpdating, setCmUpdating] = useState(false);

    // Regenerate Activation Link State
    const [regeneratingTenantId, setRegeneratingTenantId] = useState<string | null>(null);

    useEffect(() => {
        fetchTenants();
    }, []);

    const fetchTenants = async () => {
        try {
            setLoading(true);
            const response = await api.get('/admin/tenants');
            setTenants(response.data.data);
            setError('');
        } catch (err: any) {
            console.error('Fetch tenants error:', err);
            setError(err.response?.data?.message || 'Failed to load tenants');
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFormData({ ...formData, [e.target.id || e.target.name]: e.target.value });
        if (fieldErrors[e.target.id || e.target.name]) {
            setFieldErrors(prev => {
                const next = { ...prev };
                delete next[e.target.id || e.target.name];
                return next;
            });
        }
    };

    const handleOpenCreate = () => {
        setDialogError('');
        setFieldErrors({});
        setFormData({ name: '', adminEmail: '', adminName: '', plan: 'Enterprise' });
        setIsCreateOpen(true);
    };

    const handleCreateTenant = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        setDialogError('');
        setFieldErrors({});
        try {
            const response = await api.post('/admin/tenants', formData);
            if (response.data.success) {
                await fetchTenants();
                setIsCreateOpen(false);
                setFormData({ name: '', adminEmail: '', adminName: '', plan: 'Enterprise' });
                
                if (response.data.activationLink) {
                    setActivationLink(response.data.activationLink);
                    setIsLinkOpen(true);
                } else {
                    showToast('Tenant created successfully', 'success');
                }
            }
        } catch (err: any) {
            console.error('Create tenant error:', err);
            const responseData = err.response?.data;
            if (responseData?.errors && Array.isArray(responseData.errors)) {
                const errorsMap: Record<string, string> = {};
                responseData.errors.forEach((e: any) => {
                    errorsMap[e.field] = e.message;
                });
                setFieldErrors(errorsMap);
                setDialogError(responseData.message || 'Validation Error');
            } else {
                setDialogError(responseData?.message || 'Failed to create tenant');
            }
        } finally {
            setSubmitting(false);
        }
    };

    const confirmDeleteTenant = async () => {
        try {
            await api.delete(`/admin/tenants/${deleteConfirmation.tenantId}?confirm=true`);
            await fetchTenants();
            setDeleteConfirmation({ isOpen: false, tenantId: '', tenantName: '' });
            showToast('Tenant deleted successfully', 'success');
        } catch (err: any) {
            console.error('Delete tenant error:', err);
            showToast(err.response?.data?.message || 'Failed to delete tenant', 'error');
        }
    };

    const handleDeleteClick = (id: string, name: string) => {
        setDeleteConfirmation({ isOpen: true, tenantId: id, tenantName: name });
    };

    const handleCMConfigClick = (tenant: Tenant) => {
        setCmDialog({
            isOpen: true,
            tenantId: tenant._id,
            tenantName: tenant.name,
            cmEnabled: tenant.modules?.cmEnabled || false,
            cmTier: tenant.modules?.cmTier || 'starter'
        });
    };

    const handleUpdateCMConfig = async () => {
        try {
            setCmUpdating(true);
            await api.put(`/admin/tenants/${cmDialog.tenantId}/cm-config`, {
                enabled: cmDialog.cmEnabled,
                tier: cmDialog.cmTier
            });
            await fetchTenants();
            setCmDialog({ ...cmDialog, isOpen: false });
            showToast('CM configuration updated successfully', 'success');
        } catch (err: any) {
            console.error('CM config error:', err);
            showToast(err.response?.data?.message || 'Failed to update CM configuration', 'error');
        } finally {
            setCmUpdating(false);
        }
    };

    const handleRegenerateActivation = async (tenantId: string, tenantName: string) => {
        try {
            setRegeneratingTenantId(tenantId);
            const response = await api.post(`/admin/tenants/${tenantId}/regenerate-activation`);
            if (response.data.success && response.data.activationLink) {
                setActivationLink(response.data.activationLink);
                setIsLinkOpen(true);
                showToast(`New activation link generated for ${tenantName}`, 'success');
            }
        } catch (err: any) {
            const msg = err.response?.data?.message || 'Failed to regenerate activation link';
            showToast(msg, 'error');
        } finally {
            setRegeneratingTenantId(null);
        }
    };

    return (
        <div className="h-full flex flex-col bg-slate-50 dark:bg-slate-900/50 overflow-y-auto">
            <Container className="py-6">
                <VStack gap={6}>
                    <div className="flex justify-between items-center bg-white/50 backdrop-blur-sm p-4 rounded-lg border border-slate-200 shadow-sm">
                        <div>
                            <TypographyH2 className="border-none pb-0 text-2xl">Platform Administration</TypographyH2>
                            <TypographyMuted>Manage all tenants and databases from one place</TypographyMuted>
                        </div>
                        <div className="flex gap-2">
                             <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
                                     <Button onClick={handleOpenCreate} className="bg-indigo-600 hover:bg-indigo-700">
                                         <Plus className="w-4 h-4 mr-2" />
                                         Provision New Tenant
                                     </Button>
                                 <DialogContent className="sm:max-w-[500px]">
                                     <DialogHeader>
                                         <DialogTitle>Provision New Tenant</DialogTitle>
                                     </DialogHeader>
                                     <form onSubmit={handleCreateTenant} className="space-y-4 py-4">
                                         {dialogError && (
                                             <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm flex items-center gap-2">
                                                 <Shield className="w-5 h-5 shrink-0 text-red-600" />
                                                 <span>{dialogError}</span>
                                             </div>
                                         )}
                                         <div className="space-y-2">
                                             <Label htmlFor="name" className={fieldErrors.name ? 'text-red-500' : ''}>Company Name</Label>
                                             <Input
                                                 id="name"
                                                 placeholder="Acme Corp"
                                                 value={formData.name}
                                                 onChange={handleChange}
                                                 required
                                                 className={fieldErrors.name ? 'border-red-500 focus-visible:ring-red-500' : ''}
                                             />
                                             {fieldErrors.name && <p className="text-xs text-red-500 mt-1">{fieldErrors.name}</p>}
                                             <p className="text-xs text-muted-foreground">This will generate the database name (e.g. tprm_acme-corp)</p>
                                         </div>

                                         <div className="grid grid-cols-2 gap-4">
                                             <div className="space-y-2">
                                                 <Label htmlFor="adminName" className={fieldErrors.adminName ? 'text-red-500' : ''}>Admin Name</Label>
                                                 <Input
                                                     id="adminName"
                                                     placeholder="John Doe"
                                                     value={formData.adminName}
                                                     onChange={handleChange}
                                                     required
                                                     className={fieldErrors.adminName ? 'border-red-500 focus-visible:ring-red-500' : ''}
                                                 />
                                                 {fieldErrors.adminName && <p className="text-xs text-red-500 mt-1">{fieldErrors.adminName}</p>}
                                             </div>
                                             <div className="space-y-2">
                                                 <Label htmlFor="plan" className={fieldErrors.plan ? 'text-red-500' : ''}>Plan</Label>
                                                 <select
                                                     id="plan"
                                                     className={cn(
                                                         "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                                                         fieldErrors.plan ? 'border-red-500 focus:ring-red-500' : ''
                                                     )}
                                                     value={formData.plan}
                                                     onChange={handleChange}
                                                 >
                                                     <option value="Enterprise">Enterprise</option>
                                                     <option value="Professional">Professional</option>
                                                     <option value="Standard">Standard</option>
                                                     <option value="Free">Free</option>
                                                 </select>
                                                 {fieldErrors.plan && <p className="text-xs text-red-500 mt-1">{fieldErrors.plan}</p>}
                                             </div>
                                         </div>

                                         <div className="space-y-2">
                                             <Label htmlFor="adminEmail" className={fieldErrors.adminEmail ? 'text-red-500' : ''}>Admin Email</Label>
                                             <Input
                                                 id="adminEmail"
                                                 type="email"
                                                 placeholder="admin@acme.com"
                                                 value={formData.adminEmail}
                                                 onChange={handleChange}
                                                 required
                                                 className={fieldErrors.adminEmail ? 'border-red-500 focus-visible:ring-red-500' : ''}
                                             />
                                             {fieldErrors.adminEmail && <p className="text-xs text-red-500 mt-1">{fieldErrors.adminEmail}</p>}
                                         </div>

                                         <DialogFooter className="pt-4">
                                             <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
                                             <Button type="submit" disabled={submitting}>
                                                 {submitting ? 'Provisioning...' : 'Provision Tenant'}
                                             </Button>
                                         </DialogFooter>
                                     </form>
                                 </DialogContent>
                             </Dialog>

                            {/* Tenant Provisioned Successfully & Secret Activation Link Modal */}
                            <Dialog open={isLinkOpen} onOpenChange={setIsLinkOpen}>
                                <DialogContent className="sm:max-w-[550px] bg-slate-900 border-slate-800 text-slate-100">
                                    <DialogHeader>
                                        <DialogTitle className="flex items-center gap-2 text-xl font-bold text-emerald-500">
                                            <Check className="h-6 w-6 text-emerald-400" />
                                            Tenant Provisioned Successfully
                                        </DialogTitle>
                                        <CardDescription className="pt-2 text-slate-400">
                                            The logical and physical database environments have been completely isolated and bootstrapped. 
                                            <span className="font-semibold block mt-1 text-slate-300">Please copy the one-time activation link below.</span>
                                            This link is active for <strong className="text-amber-500">5 hours</strong> and allows the client admin to securely set their password.
                                        </CardDescription>
                                    </DialogHeader>
                                    <div className="space-y-4 py-4">
                                        <div className="space-y-2">
                                            <Label className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Secret Activation Link</Label>
                                            <div className="flex gap-2">
                                                <Input
                                                    readOnly
                                                    value={activationLink}
                                                    className="font-mono text-sm bg-slate-950 border-slate-800 text-slate-200 focus-visible:ring-0"
                                                />
                                                <Button
                                                    onClick={() => {
                                                        navigator.clipboard.writeText(activationLink);
                                                        showToast('Activation link copied to clipboard', 'success');
                                                    }}
                                                    className="bg-indigo-600 hover:bg-indigo-700 text-white shrink-0"
                                                >
                                                    <Copy className="h-4 w-4 mr-2" />
                                                    Copy
                                                </Button>
                                            </div>
                                        </div>
                                        <div className="rounded-md bg-amber-950/20 border border-amber-900/50 p-3 text-xs text-amber-400">
                                            <strong>🔒 Security Warning:</strong> This link is one-time use only. For security, do not post it in public chat channels. Once the administrator sets their password, the link is permanently invalidated.
                                        </div>
                                    </div>
                                    <DialogFooter>
                                        <Button className="bg-slate-850 hover:bg-slate-800 text-white w-full sm:w-auto" onClick={() => setIsLinkOpen(false)}>Done</Button>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>

                            {/* Delete Confirmation Dialog */}
                            <Dialog open={deleteConfirmation.isOpen} onOpenChange={(open) => !open && setDeleteConfirmation({ ...deleteConfirmation, isOpen: false })}>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>Delete Tenant</DialogTitle>
                                        <CardDescription className="pt-2">
                                            Are you sure you want to delete <span className="font-semibold text-slate-900">{deleteConfirmation.tenantName}</span>?
                                            <br /><br />
                                            This action will <span className="font-bold text-red-600">permanently delete the database</span> and cannot be undone.
                                        </CardDescription>
                                    </DialogHeader>
                                    <DialogFooter className="pt-4">
                                        <Button variant="outline" onClick={() => setDeleteConfirmation({ ...deleteConfirmation, isOpen: false })}>Cancel</Button>
                                        <Button variant="destructive" onClick={confirmDeleteTenant}>Delete Permanently</Button>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                        </div>
                    </div>

                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md flex items-center">
                            <Shield className="w-5 h-5 mr-2" />
                            {error}
                        </div>
                    )}

                    <div className="grid gap-4 md:grid-cols-3">
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Total Tenants</CardTitle>
                                <Building2 className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{tenants.length}</div>
                                <p className="text-xs text-muted-foreground">Active databases managed</p>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">System Health</CardTitle>
                                <Server className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold text-emerald-600">Operational</div>
                                <p className="text-xs text-muted-foreground">Master Registry Online</p>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                                <Globe className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">-</div>
                                <p className="text-xs text-muted-foreground">Across all tenants</p>
                            </CardContent>
                        </Card>
                    </div>

                    <Tabs defaultValue="tenants" className="w-full">
                        <TabsList className="w-full justify-start rounded-none border-b bg-transparent p-0 h-auto mb-4">
                            <TabsTrigger value="tenants" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2 font-medium text-muted-foreground data-[state=active]:text-primary data-[state=active]:shadow-none">Tenant Registry</TabsTrigger>
                            <TabsTrigger value="connectors" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2 font-medium text-muted-foreground data-[state=active]:text-primary data-[state=active]:shadow-none">Connector Registry</TabsTrigger>
                            <TabsTrigger value="settings" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2 font-medium text-muted-foreground data-[state=active]:text-primary data-[state=active]:shadow-none">Global Settings</TabsTrigger>
                        </TabsList>

                        <TabsContent value="tenants">
                            <Card className="border-t-4 border-t-indigo-500">
                                <CardHeader>
                                    <CardTitle>Tenant Registry</CardTitle>
                                    <CardDescription>All registered companies and their database details</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Company</TableHead>
                                                <TableHead>Database</TableHead>
                                                <TableHead>Admin Email</TableHead>
                                                <TableHead>Plan</TableHead>
                                                <TableHead>CM Status</TableHead>
                                                <TableHead>Status</TableHead>
                                                <TableHead className="text-right">Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {loading ? (
                                                <TableRow>
                                                    <TableCell colSpan={7} className="text-center py-8">Loading tenants...</TableCell>
                                                </TableRow>
                                            ) : tenants.length === 0 ? (
                                                <TableRow>
                                                    <TableCell colSpan={7} className="text-center py-8">No tenants found</TableCell>
                                                </TableRow>
                                            ) : (
                                                tenants.map((tenant) => (
                                                    <TableRow key={tenant._id}>
                                                        <TableCell className="font-medium">
                                                            <div className="flex items-center">
                                                                <div className="w-8 h-8 rounded bg-indigo-100 text-indigo-700 flex items-center justify-center mr-2 font-bold text-xs">
                                                                    {tenant.name.substring(0, 2).toUpperCase()}
                                                                </div>
                                                                {tenant.name}
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="text-xs font-mono text-muted-foreground">
                                                            {tenant.databaseName}
                                                        </TableCell>
                                                        <TableCell>{tenant.contactEmail}</TableCell>
                                                        <TableCell>
                                                            <Badge variant="outline">{tenant.subscription?.plan || 'Free'}</Badge>
                                                        </TableCell>
                                                        <TableCell>
                                                            {tenant.modules?.cmEnabled ? (
                                                                <div className="flex items-center gap-1">
                                                                    <Badge className="bg-blue-500">CM Enabled</Badge>
                                                                    <Badge variant="outline" className="text-xs">
                                                                        {tenant.modules.cmTier?.toUpperCase() || 'STARTER'}
                                                                    </Badge>
                                                                </div>
                                                            ) : (
                                                                <Badge variant="outline" className="text-muted-foreground">CM Disabled</Badge>
                                                            )}
                                                        </TableCell>
                                                        <TableCell>
                                                            {tenant.isActive ?
                                                                <Badge className="bg-emerald-500">Active</Badge> :
                                                                <Badge variant="destructive">Inactive</Badge>
                                                            }
                                                        </TableCell>
                                                        <TableCell className="text-right">
                                                            <div className="flex justify-end gap-2">
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="h-8 px-2 text-xs"
                                                                    onClick={() => handleCMConfigClick(tenant)}
                                                                    title="Configure CM"
                                                                >
                                                                    CM Config
                                                                </Button>
                                                                {/* Regenerate Activation Link — only for non-self tenants */}
                                                                {currentUser?.tenantId?.toString() !== tenant._id?.toString() &&
                                                                    tenant.slug !== 'datafly' &&
                                                                    tenant.databaseName !== 'tprm_datafly' && (
                                                                        <Button
                                                                            variant="ghost"
                                                                            size="sm"
                                                                            className="h-8 px-2 text-xs text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50"
                                                                            title="Regenerate Activation Link"
                                                                            onClick={() => handleRegenerateActivation(tenant._id, tenant.name)}
                                                                            disabled={regeneratingTenantId === tenant._id}
                                                                        >
                                                                            {regeneratingTenantId === tenant._id ? (
                                                                                <Loader2 className="h-4 w-4 animate-spin" />
                                                                            ) : (
                                                                                <RefreshCw className="h-4 w-4 mr-1" />
                                                                            )}
                                                                            {regeneratingTenantId === tenant._id ? '' : 'Reactivate'}
                                                                        </Button>
                                                                    )}
                                                                {/* Hide delete button for the current tenant and system-critical tenants (self-protection) */}
                                                                {currentUser?.tenantId?.toString() !== tenant._id?.toString() &&
                                                                    tenant.slug !== 'datafly' &&
                                                                    tenant.databaseName !== 'tprm_datafly' && (
                                                                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0" title="Delete Tenant" onClick={() => handleDeleteClick(tenant._id, tenant.name)}>
                                                                            <Trash2 className="h-4 w-4 text-red-500" />
                                                                        </Button>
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
                        </TabsContent>

                        <TabsContent value="connectors">
                            <IntegrationCenter />
                        </TabsContent>

                        <TabsContent value="settings">
                            <Card>
                                <CardHeader>
                                    <CardTitle>Global Settings</CardTitle>
                                    <CardDescription>Platform-wide configuration</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <p className="text-muted-foreground text-sm">Global settings are coming soon.</p>
                                </CardContent>
                            </Card>
                        </TabsContent>
                    </Tabs>
                </VStack>
            </Container>

            {/* CM Configuration Dialog */}
            <Dialog open={cmDialog.isOpen} onOpenChange={(open) => !open && setCmDialog({ ...cmDialog, isOpen: false })}>
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Configure Continuous Monitoring</DialogTitle>
                        <CardDescription className="pt-2">
                            Manage CM module for <span className="font-semibold text-slate-900">{cmDialog.tenantName}</span>
                        </CardDescription>
                    </DialogHeader>

                    <div className="space-y-4 py-4">
                        {/* CM Enable Toggle */}
                        <div className="flex items-center justify-between">
                            <div>
                                <Label htmlFor="cm-enabled" className="text-base">Enable CM Module</Label>
                                <p className="text-sm text-muted-foreground">
                                    Activates Continuous Monitoring features
                                </p>
                            </div>
                            <input
                                type="checkbox"
                                id="cm-enabled"
                                className="h-5 w-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                checked={cmDialog.cmEnabled}
                                onChange={(e) => setCmDialog({ ...cmDialog, cmEnabled: e.target.checked })}
                            />
                        </div>

                        {/* CM Tier Selector (only if enabled) */}
                        {cmDialog.cmEnabled && (
                            <div className="space-y-2">
                                <Label htmlFor="cm-tier">CM Tier</Label>
                                <select
                                    id="cm-tier"
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                    value={cmDialog.cmTier}
                                    onChange={(e) => setCmDialog({ ...cmDialog, cmTier: e.target.value })}
                                >
                                    <option value="starter">Starter - Basic monitoring</option>
                                    <option value="growth">Growth - Advanced features</option>
                                    <option value="enterprise">Enterprise - Full capabilities</option>
                                </select>
                                <p className="text-xs text-muted-foreground">
                                    Determines feature availability and limits
                                </p>
                            </div>
                        )}

                        {/* Info Box */}
                        <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
                            <p className="text-sm text-blue-700">
                                {cmDialog.cmEnabled ? (
                                    <>✅ CM will be enabled. Tenant can add vendors and view findings.</>
                                ) : (
                                    <>⚠️ CM will be disabled. UI will hide CM features.</>
                                )}
                            </p>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setCmDialog({ ...cmDialog, isOpen: false })}>
                            Cancel
                        </Button>
                        <Button onClick={handleUpdateCMConfig} disabled={cmUpdating}>
                            {cmUpdating ? 'Updating...' : 'Save Changes'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default SuperAdminDashboard;
