/**
 * Automation Rules Management Page
 * List, create, edit, and delete automation rules
 */

import React, { useState, useEffect } from 'react';
import PageHeader from '../components/PageHeader';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Label } from '../components/ui/label';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '../components/ui/table';
import { Switch } from '../components/ui/switch';
import {
    Plus,
    Edit,
    Trash,
    Zap,
    ArrowLeft,
    Clock,
    Activity,
    AlertTriangle,
    PlayCircle
} from 'lucide-react';
import { TypographyH2, TypographyP, TypographyH4 } from '../components/ui/typography';
import { AutomationRuleDialog } from '../components/AutomationRuleDialog';
import { Alert, AlertDescription, AlertTitle } from '../components/ui/Alert';
import { Container, Grid, VStack, HStack } from '../components/ui/layout';
import { OffboardedVendorsDialog } from '../components/OffboardedVendorsDialog';

interface Condition {
    field: string;
    operator: string;
    value: string;
}

interface Action {
    type: string;
    config: any;
}

interface AutomationRule {
    _id: string;
    name: string;
    description: string;
    isActive: boolean;
    trigger: {
        type: string;
        conditions: Condition[];
    };
    actions: Action[];
    lastExecuted?: string;
    executionCount: number;
    createdAt: string;
}

import ConfirmationModal from '../components/ConfirmationModal';
import { useToast } from '../context/ToastContext';

// ... (existing imports)

const AutomationRules: React.FC = () => {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const [rules, setRules] = useState<AutomationRule[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [dialogOpen, setDialogOpen] = useState(false);
    const [selectedRuleId, setSelectedRuleId] = useState<string | undefined>(undefined);
    const [deleteConfirmation, setDeleteConfirmation] = useState<{ show: boolean, ruleId: string | null }>({ show: false, ruleId: null });
    const [offboardedDialogOpen, setOffboardedDialogOpen] = useState(false);

    const fetchRules = async () => {
        try {
            setLoading(true);
            const res = await api.get('/automation/rules');
            setRules(res.data.data.rules || []);
        } catch (err) {
            console.error('Failed to fetch rules:', err);
            setError('Failed to load automation rules');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchRules();
    }, []);

    const handleCreate = () => {
        setSelectedRuleId(undefined);
        setDialogOpen(true);
    };

    const handleEdit = (id: string) => {
        setSelectedRuleId(id);
        setDialogOpen(true);
    };

    const handleDelete = (id: string) => {
        setDeleteConfirmation({ show: true, ruleId: id });
    };

    const confirmDelete = async () => {
        if (!deleteConfirmation.ruleId) return;
        try {
            await api.delete(`/automation/rules/${deleteConfirmation.ruleId}`);
            fetchRules();
            showToast('Rule deleted successfully', 'success');
        } catch (err) {
            console.error('Failed to delete rule:', err);
            showToast('Failed to delete rule', 'error');
        } finally {
            setDeleteConfirmation({ show: false, ruleId: null });
        }
    };

    const handleToggleStatus = async (id: string) => {
        try {
            await api.post(`/automation/rules/${id}/toggle`);
            // Optimistic update
            setRules(rules.map(r => r._id === id ? { ...r, isActive: !r.isActive } : r));
        } catch (err) {
            console.error('Failed to toggle status:', err);
            showToast('Failed to update rule status', 'error');
            fetchRules(); // Revert on error
        }
    };

    const handleLifecycleTrigger = async (type: 'reassessment' | 'archive') => {
        try {
            const endpoint = type === 'reassessment'
                ? '/automation/trigger-auto-reassessment'
                : '/automation/trigger-auto-archive';

            await api.post(endpoint);
            showToast(`Auto-${type} job triggered successfully`, 'success');
        } catch (err) {
            console.error(`Failed to trigger ${type}:`, err);
            showToast(`Failed to trigger ${type} job`, 'error');
        }
    };

    const getTriggerIcon = (type: string) => {
        switch (type) {
            case 'vendor_created': return <Plus className="h-4 w-4" />;
            case 'vendor_updated': return <Edit className="h-4 w-4" />;
            case 'assessment_completed': return <Activity className="h-4 w-4" />;
            case 'scheduled': return <Clock className="h-4 w-4" />;
            default: return <Zap className="h-4 w-4" />;
        }
    };

    return (
        <div className="h-full overflow-hidden flex flex-col">
            <Container className="py-6">
                <PageHeader
                    title="Automation Rules"
                    subtitle="Configure automated workflows and rules to streamline your TPRM process."
                    breadcrumbs={[{ label: 'Settings', href: '/settings' }, { label: 'Automation Rules' }]}
                    actions={
                        <Button onClick={handleCreate} size="sm">
                            <Plus className="h-4 w-4 mr-2" /> Create Rule
                        </Button>
                    }
                />
            </Container>

            <div className="flex-1 overflow-auto flex flex-col min-h-0">
                <Container className="pb-8">
                    <Grid cols={3} gap={6}>
                        {/* Main Content - Rules List */}
                        <div className="md:col-span-2 space-y-6">
                            <Card>
                                <CardHeader>
                                    <CardTitle>Active Rules</CardTitle>
                                    <CardDescription>
                                        Manage your custom automation rules.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    {loading ? (
                                        <div className="text-center py-8 text-muted-foreground">Loading rules...</div>
                                    ) : error ? (
                                        <div className="text-destructive p-4 border border-destructive/20 rounded bg-red-50">{error}</div>
                                    ) : rules.length === 0 ? (
                                        <div className="text-center py-12 border border-dashed rounded-lg">
                                            <Zap className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                                            <h3 className="text-lg font-medium">No rules defined</h3>
                                            <p className="text-muted-foreground mb-4">Create your first automation rule to get started.</p>
                                            <Button variant="outline" onClick={handleCreate}>Create Rule</Button>
                                        </div>
                                    ) : (
                                        <div className="rounded-md border">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead>Rule Name</TableHead>
                                                        <TableHead>Trigger</TableHead>
                                                        <TableHead>Status</TableHead>
                                                        <TableHead className="text-right">Actions</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {rules.map((rule) => (
                                                        <TableRow key={rule._id}>
                                                            <TableCell>
                                                                <div className="font-medium">{rule.name}</div>
                                                                <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                                                                    {rule.description || 'No description'}
                                                                </div>
                                                            </TableCell>
                                                            <TableCell>
                                                                <Badge variant="outline" className="flex items-center gap-1 w-fit bg-slate-50">
                                                                    {getTriggerIcon(rule.trigger.type)}
                                                                    <span className="capitalize">{rule.trigger.type.replace('_', ' ')}</span>
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell>
                                                                <Switch
                                                                    checked={rule.isActive}
                                                                    onCheckedChange={() => handleToggleStatus(rule._id)}
                                                                />
                                                            </TableCell>
                                                            <TableCell className="text-right">
                                                                <div className="flex justify-end gap-2">
                                                                    <Button variant="ghost" size="icon" onClick={() => handleEdit(rule._id)}>
                                                                        <Edit className="h-4 w-4" />
                                                                    </Button>
                                                                    <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => handleDelete(rule._id)}>
                                                                        <Trash className="h-4 w-4" />
                                                                    </Button>
                                                                </div>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Pre-defined Workflows Section */}
                            <Card>
                                <CardHeader>
                                    <CardTitle>System Workflows</CardTitle>
                                    <CardDescription>Built-in automation workflows handled by the system.</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="flex items-start justify-between p-4 border rounded-lg bg-slate-50">
                                        <div className="space-y-1">
                                            <h4 className="font-medium flex items-center gap-2">
                                                Vendor Offboarding <Badge variant="secondary" className="text-xs">Built-in</Badge>
                                            </h4>
                                            <p className="text-sm text-muted-foreground">
                                                Offboard vendors with optional questionnaire, approval workflow, assessment closure, and stakeholder notifications.
                                            </p>
                                        </div>
                                        <Button variant="outline" size="sm" onClick={() => setOffboardedDialogOpen(true)}>View Offboarded</Button>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Sidebar - Lifecycle Automation */}
                        <div className="space-y-6">
                            {/* Lifecycle Automation - Hidden for now
                            <Card className="bg-blue-50/50 border-blue-100">
                                <CardHeader>
                                    <CardTitle className="text-blue-900 flex items-center gap-2">
                                        <Clock className="h-5 w-5" /> Lifecycle Automation
                                    </CardTitle>
                                    <CardDescription className="text-blue-700">
                                        Manage automated periodic tasks.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="space-y-2">
                                        <div className="flex justify-between items-center">
                                            <Label className="font-medium">Auto-Reassessment</Label>
                                            <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-200 border-none">Active</Badge>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            Automatically creates assessments for vendors every 12 months.
                                        </p>
                                        <Button size="sm" variant="outline" className="w-full bg-white" onClick={() => handleLifecycleTrigger('reassessment')}>
                                            <PlayCircle className="h-3 w-3 mr-2" /> Run Now
                                        </Button>
                                    </div>

                                    <hr className="border-blue-200" />

                                    <div className="space-y-2">
                                        <div className="flex justify-between items-center">
                                            <Label className="font-medium">Auto-Archive</Label>
                                            <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-200 border-none">Active</Badge>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            Archives vendors inactive for 24+ months.
                                        </p>
                                        <Button size="sm" variant="outline" className="w-full bg-white" onClick={() => handleLifecycleTrigger('archive')}>
                                            <PlayCircle className="h-3 w-3 mr-2" /> Run Now
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                            */}

                            <Alert className="bg-yellow-50 border-yellow-200">
                                <AlertTriangle className="h-4 w-4 text-yellow-600" />
                                <TypographyH4 className="text-sm font-medium text-yellow-800 ml-2">Note</TypographyH4>
                                <AlertDescription className="text-yellow-700 text-xs mt-1">
                                    New rules take effect immediately. Ensure you test complex rules on a single vendor before applying broadly.
                                </AlertDescription>
                            </Alert>
                        </div>
                    </Grid>
                </Container>
            </div>

            <AutomationRuleDialog
                isOpen={dialogOpen}
                onClose={() => setDialogOpen(false)}
                onSuccess={() => {
                    fetchRules();
                    setDialogOpen(false);
                }}
                ruleId={selectedRuleId}
            />

            <ConfirmationModal
                show={deleteConfirmation.show}
                onHide={() => setDeleteConfirmation({ show: false, ruleId: null })}
                onConfirm={confirmDelete}
                title="Delete Automation Rule"
                message="Are you sure you want to delete this rule? This action cannot be undone."
                variant="danger"
                confirmText="Delete"
            />

            {/* Offboarded Vendors Dialog */}
            <OffboardedVendorsDialog
                isOpen={offboardedDialogOpen}
                onClose={() => setOffboardedDialogOpen(false)}
            />
        </div >
    );
};

export default AutomationRules;
