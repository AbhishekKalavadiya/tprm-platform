/**
 * Security Domain Manager — Admin component for managing security domains
 * Used in Settings page or standalone.
 */

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Label } from './ui/label';
import { Switch } from './ui/switch';
import { Plus, Edit2, Trash2, GripVertical, Save, X, Shield } from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from './ui/dialog';
import { securityDomainApi } from '../services/trustCardApi';
import { SecurityDomain } from '../types';
import { useToast } from '../context/ToastContext';

export const SecurityDomainManager: React.FC = () => {
    const [domains, setDomains] = useState<SecurityDomain[]>([]);
    const [loading, setLoading] = useState(true);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<SecurityDomain | null>(null);
    const [form, setForm] = useState({ name: '', description: '', icon: 'Shield' });
    const [saving, setSaving] = useState(false);
    const { showToast } = useToast();

    const fetchDomains = async () => {
        try {
            const res = await securityDomainApi.listAll();
            setDomains(res.data.data);
        } catch {
            showToast('Failed to load security domains', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchDomains(); }, []);

    const openCreate = () => {
        setEditing(null);
        setForm({ name: '', description: '', icon: 'Shield' });
        setDialogOpen(true);
    };

    const openEdit = (domain: SecurityDomain) => {
        setEditing(domain);
        setForm({ name: domain.name, description: domain.description, icon: domain.icon });
        setDialogOpen(true);
    };

    const handleSave = async () => {
        if (!form.name.trim()) return;
        setSaving(true);
        try {
            if (editing) {
                await securityDomainApi.update(editing._id, form);
                showToast('Domain updated', 'success');
            } else {
                await securityDomainApi.create(form);
                showToast('Domain created', 'success');
            }
            setDialogOpen(false);
            fetchDomains();
        } catch (err: any) {
            showToast(err.response?.data?.message || 'Failed to save domain', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm('Delete this security domain? Questions tagged with it will become untagged.')) return;
        try {
            await securityDomainApi.remove(id);
            showToast('Domain deleted', 'success');
            fetchDomains();
        } catch (err: any) {
            showToast(err.response?.data?.message || 'Failed to delete', 'error');
        }
    };

    const handleToggleActive = async (domain: SecurityDomain) => {
        try {
            await securityDomainApi.update(domain._id, { isActive: !domain.isActive } as any);
            fetchDomains();
        } catch {
            showToast('Failed to update', 'error');
        }
    };

    if (loading) {
        return (
            <Card>
                <CardContent className="p-6 text-center text-gray-400">Loading domains...</CardContent>
            </Card>
        );
    }

    return (
        <>
            <Card>
                <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                        <CardTitle className="text-base flex items-center gap-2">
                            <Shield className="h-4 w-4" />
                            Security Domains
                        </CardTitle>
                        <Button size="sm" onClick={openCreate}>
                            <Plus className="h-4 w-4 mr-1" /> Add Domain
                        </Button>
                    </div>
                    <p className="text-sm text-muted-foreground">
                        Define security domains to categorize questionnaire questions and structure Trust Cards.
                    </p>
                </CardHeader>
                <CardContent>
                    {domains.length === 0 ? (
                        <div className="text-center py-8 text-gray-400">
                            <Shield className="h-10 w-10 mx-auto mb-2 opacity-30" />
                            <p>No security domains yet. Create your first domain to start categorizing questions.</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {domains.map((domain) => (
                                <div
                                    key={domain._id}
                                    className={`flex items-center justify-between p-3 rounded-lg border ${
                                        domain.isActive ? 'bg-card' : 'bg-muted/50 opacity-60'
                                    }`}
                                >
                                    <div className="flex items-center gap-3">
                                        <GripVertical className="h-4 w-4 text-gray-400 cursor-grab" />
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="font-medium text-sm">{domain.name}</span>
                                                {!domain.isActive && (
                                                    <Badge variant="outline" className="text-xs">Inactive</Badge>
                                                )}
                                            </div>
                                            {domain.description && (
                                                <p className="text-xs text-muted-foreground mt-0.5">{domain.description}</p>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Switch
                                            checked={domain.isActive}
                                            onCheckedChange={() => handleToggleActive(domain)}
                                        />
                                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(domain)}>
                                            <Edit2 className="h-3.5 w-3.5" />
                                        </Button>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600" onClick={() => handleDelete(domain._id)}>
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{editing ? 'Edit Domain' : 'New Security Domain'}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div>
                            <Label>Domain Name</Label>
                            <Input
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                                placeholder="e.g., Data Protection & Encryption"
                            />
                        </div>
                        <div>
                            <Label>Description</Label>
                            <Input
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                                placeholder="Brief description of what this domain covers"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleSave} disabled={saving || !form.name.trim()}>
                            {saving ? 'Saving...' : editing ? 'Update' : 'Create'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
};
