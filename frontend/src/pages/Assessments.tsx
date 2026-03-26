/**
 * =============================================================================
 * Assessments Page - Assessment list and management
 * =============================================================================
 */

import React, { useState, useEffect, useMemo } from 'react';
import PageHeader from '../components/PageHeader';
import { Link } from 'react-router-dom';
import { Plus, Send, AlertCircle, Search, ArrowDownAZ, ArrowUpZA, ArrowUpDown, Trash2, CheckCircle, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Assessment, Vendor, Questionnaire } from '../types';

import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Label } from '../components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { cn } from '../lib/utils';
import { Progress } from '../components/ui/progress';
import ConfirmationModal from '../components/ConfirmationModal';
import { DueDateBadge } from '../components/DueDateBadge';
import {
    TypographyH2,
    TypographyP,
    TypographyMuted,
    TypographySmall
} from '../components/ui/typography';
import { Container, VStack, HStack } from '../components/ui/layout';
import { AssessmentStatusBadge } from '../components/StatusBadges';

// StatusBadge is now imported as AssessmentStatusBadge from ../components/StatusBadges

interface AssessmentFormData {
    vendorId: string;
    questionnaireId: string;
    name: string;
    dueDate: string;
}

const calculateProgress = (status: string, assessmentType: string = 'Vendor', currentStage?: string): number => {
    // Use current_stage for granular progress if available
    if (currentStage) {
        switch (currentStage) {
            case 'Inherent Risk': return 25;
            case 'Vendor Questionnaire': return 50;
            case 'Review': return 70;
            case 'Pending Approval': return 90;
            case 'Complete':
            case 'Approved':
            case 'Completed':
                return 100;
            default: break;
        }
    }
    // Fallback to status-based for when current_stage is not set
    switch (status) {
        case 'Draft': return 5;
        case 'Not Started': return 10;
        case 'In Progress': return 30;
        case 'Sent': return 40;
        case 'Submitted': return 60;
        case 'Under Review': return 75;
        case 'Pending Approval': return 90;
        case 'Approved':
        case 'Completed':
        case 'Closed':
            return 100;
        case 'Rejected': return 100;
        default: return 0;
    }
};

const Assessments: React.FC = () => {
    const { hasRole } = useAuth();
    const [assessments, setAssessments] = useState<Assessment[]>([]);
    const [vendors, setVendors] = useState<Vendor[]>([]);
    const [questionnaires, setQuestionnaires] = useState<Questionnaire[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');
    const [showModal, setShowModal] = useState<boolean>(false);
    const [filterStatus, setFilterStatus] = useState<string>('all');
    const [modalConfig, setModalConfig] = useState<any>({});
    const [cleanupLoading, setCleanupLoading] = useState<boolean>(false);
    const [successMessage, setSuccessMessage] = useState<string>('');

    // Clear success message after 3 seconds
    useEffect(() => {
        if (successMessage) {
            const timer = setTimeout(() => setSuccessMessage(''), 3000);
            return () => clearTimeout(timer);
        }
    }, [successMessage]);

    const [sortConfig, setSortConfig] = useState<{ key: string | null, direction: 'asc' | 'desc' | 'none' }>({ key: null, direction: 'none' });

    // Form state for new assessment
    const [formData, setFormData] = useState<AssessmentFormData>({
        vendorId: '', questionnaireId: '', name: '', dueDate: ''
    });

    // Fetch data
    const fetchData = async () => {
        setLoading(true);
        const params = filterStatus && filterStatus !== 'all' ? `?status=${filterStatus}` : '';

        try {
            // Fetch Assessments
            try {
                const assessRes = await api.get(`/assessments${params}`);
                setAssessments(assessRes.data.data.assessments);
            } catch (err) {
                console.error('Failed to fetch assessments:', err);
            }

            // Fetch Vendors (Only if needed or allow fail)
            try {
                const vendorRes = await api.get('/vendors');
                setVendors(vendorRes.data.data.vendors);
            } catch (err) {
                console.error('Failed to fetch vendors:', err);
            }

            // Fetch Questionnaires
            try {
                const questRes = await api.get('/questionnaires');
                setQuestionnaires(questRes.data.data.questionnaires);
            } catch (err) {
                console.error('Failed to fetch questionnaires:', err);
            }

        } catch (err) {
            console.error('General fetch error:', err);
            setError('Failed to load data. Check console for details.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [filterStatus]);

    const sortedAssessments = useMemo(() => {
        if (sortConfig.direction === 'none' || !sortConfig.key) return assessments;

        return [...assessments].sort((a, b) => {
            let valA = '';
            let valB = '';

            switch (sortConfig.key) {
                case 'name':
                    valA = a.name || '';
                    valB = b.name || '';
                    break;
                case 'vendor':
                    valA = typeof a.vendorId === 'object' ? a.vendorId?.name || '' : '';
                    valB = typeof b.vendorId === 'object' ? b.vendorId?.name || '' : '';
                    break;
                case 'questionnaire':
                    valA = typeof a.questionnaireId === 'object' ? a.questionnaireId?.title || '' : '';
                    valB = typeof b.questionnaireId === 'object' ? b.questionnaireId?.title || '' : '';
                    break;
                case 'status':
                    valA = a.status || '';
                    valB = b.status || '';
                    break;
                case 'dueDate':
                    valA = a.dueDate || '';
                    valB = b.dueDate || '';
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
    }, [assessments, sortConfig]);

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
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSelectChange = (name: string, value: string) => {
        setFormData({ ...formData, [name]: value });
    };

    // Create assessment
    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await api.post('/assessments', formData);
            setShowModal(false);
            fetchData();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to create assessment');
        }
    };

    // Send assessment to vendor
    const handleSend = async (id: string) => {
        try {
            const res = await api.post(`/assessments/${id}/send-vendor-questionnaire`);
            
            // Check if there are temporary credentials returned (for testing workaround)
            const assessmentData = res.data.data;
            if (assessmentData && assessmentData._tempCredentials) {
                const { email, password } = assessmentData._tempCredentials;
                setSuccessMessage(`Assessment sent! Vendor login (Workaround): ${email} / ${password}`);
            } else {
                setSuccessMessage('Assessment sent successfully to vendor.');
            }
            
            fetchData();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to send assessment');
        }
    };

    // Delete a single assessment
    const handleDelete = async (id: string) => {
        setModalConfig({
            show: true,
            title: 'Delete Assessment',
            message: 'Are you sure you want to permanently delete this assessment? This action cannot be undone.',
            variant: 'danger',
            confirmText: 'Delete',
            onConfirm: async () => {
                try {
                    await api.delete(`/assessments/${id}`);
                    fetchData();
                    handleModalClose();
                } catch (err: any) {
                    setError(err.response?.data?.message || 'Failed to delete assessment');
                    handleModalClose();
                }
            }
        });
    };

    // Cleanup all orphaned assessments
    const handleCleanupOrphaned = async () => {
        setModalConfig({
            show: true,
            title: 'Cleanup Orphaned Assessments',
            message: 'This will permanently delete all assessments where the vendor has been deleted. Continue?',
            variant: 'danger',
            confirmText: 'Cleanup',
            onConfirm: async () => {
                handleModalClose(); // Close modal first
                try {
                    setCleanupLoading(true);
                    setError('');
                    const res = await api.delete('/assessments/cleanup/orphaned');

                    if (res.data.data.deletedCount === 0) {
                        setSuccessMessage('No orphaned assessments found.');
                    } else {
                        setSuccessMessage(`Successfully deleted ${res.data.data.deletedCount} orphaned assessments`);
                        fetchData(); // Refresh list only if changes made
                    }
                } catch (err: any) {
                    setError(err.response?.data?.message || 'Failed to cleanup orphaned assessments');
                } finally {
                    setCleanupLoading(false);
                }
            }
        });
    };

    const handleClearFilters = () => {
        setFilterStatus('all');
    };

    const handleModalClose = () => {
        setModalConfig({ ...modalConfig, show: false });
    };

    return (
        <div className="h-full overflow-hidden flex flex-col">
            <Container className="py-6">
                <PageHeader
                    title="Assessments"
                    subtitle="Manage and track vendor risk assessments"
                    breadcrumbs={[{ label: 'Home' }, { label: 'Assessments' }]}
                    actions={
                        hasRole('Administrator', 'Risk Manager') && (
                            <HStack gap={2}>
                                <Button variant="outline" onClick={handleCleanupOrphaned} className="text-destructive hover:text-destructive hover:bg-destructive/10" size="sm">
                                    <Trash2 className="mr-2 h-4 w-4" /> Cleanup Orphaned
                                </Button>
                                <Button onClick={() => setShowModal(true)} size="sm">
                                    <Plus className="mr-2 h-4 w-4" /> New Assessment
                                </Button>
                            </HStack>
                        )
                    }
                />
            </Container>

            <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                <Container className="pb-6 h-full flex flex-col">
                    <VStack gap={6} className="h-full">
                        {error && (
                            <div className="shrink-0 bg-destructive/15 text-destructive p-3 rounded-md border border-destructive/20 text-sm font-medium flex items-center gap-2">
                                <AlertCircle className="h-4 w-4" /> {error}
                            </div>
                        )}

                        {successMessage && (
                            <div className="shrink-0 bg-green-50 text-green-700 p-3 rounded-md border border-green-200 text-sm font-medium flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
                                <CheckCircle className="h-4 w-4" /> {successMessage}
                            </div>
                        )}

                        {/* Filter */}
                        <Card className="shrink-0">
                            <CardContent className="p-4 flex items-center gap-4">
                                <div className="grid w-full max-w-sm items-center gap-1.5">
                                    <Label htmlFor="status-filter">Filter by Status</Label>
                                    <Select value={filterStatus} onValueChange={setFilterStatus}>
                                        <SelectTrigger id="status-filter" className="w-[180px]">
                                            <SelectValue placeholder="All Statuses" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Statuses</SelectItem>
                                            <SelectItem value="Draft">Draft</SelectItem>
                                            <SelectItem value="Sent">Sent</SelectItem>
                                            <SelectItem value="In Progress">In Progress</SelectItem>
                                            <SelectItem value="Submitted">Submitted</SelectItem>
                                            <SelectItem value="Approved">Approved</SelectItem>
                                            <SelectItem value="Rejected">Rejected</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {(filterStatus !== 'all') && (
                                    <Button
                                        variant="ghost"
                                        onClick={handleClearFilters}
                                        className="h-10 px-3 text-muted-foreground hover:text-destructive transition-colors"
                                    >
                                        Clear Filters
                                    </Button>
                                )}
                            </CardContent>
                        </Card>

                        {/* Assessments Table */}
                        <Card className="flex-1 overflow-hidden flex flex-col min-h-0">
                            <CardContent className="p-0 flex-1 overflow-auto relative">
                                <Table>
                                    <TableHeader className="sticky top-0 bg-background z-10 shadow-sm">
                                        <TableRow>
                                            <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('name')}>
                                                <div className="flex items-center gap-1">
                                                    Assessment Name
                                                    <SortIcon columnKey="name" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('vendor')}>
                                                <div className="flex items-center gap-1">
                                                    Vendor
                                                    <SortIcon columnKey="vendor" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('questionnaire')}>
                                                <div className="flex items-center gap-1">
                                                    Questionnaire
                                                    <SortIcon columnKey="questionnaire" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="w-[180px]">Progress</TableHead>
                                            <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('status')}>
                                                <div className="flex items-center gap-1">
                                                    Status
                                                    <SortIcon columnKey="status" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('dueDate')}>
                                                <div className="flex items-center gap-1">
                                                    Due Date
                                                    <SortIcon columnKey="dueDate" />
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
                                        ) : assessments.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={6} className="text-center h-24">
                                                    <TypographyMuted>No assessments found.</TypographyMuted>
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            sortedAssessments.map(assessment => (
                                                <TableRow key={assessment._id}>
                                                    <TableCell>
                                                        <div className="font-medium">
                                                            <Link to={`/assessments/${assessment._id}`} className="hover:underline hover:text-primary">
                                                                {assessment.name}
                                                            </Link>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>{(assessment.vendorId && typeof assessment.vendorId === 'object' ? assessment.vendorId.name : 'Deleted Vendor')}</TableCell>
                                                    <TableCell>{(assessment.questionnaireId && typeof assessment.questionnaireId === 'object' ? assessment.questionnaireId.title : 'N/A')}</TableCell>
                                                    <TableCell>
                                                        <div className="space-y-1">
                                                            <div className="flex justify-between text-xs text-muted-foreground">
                                                                <span>{calculateProgress(assessment.status, assessment.assessmentType, assessment.current_stage)}%</span>
                                                            </div>
                                                            <Progress value={calculateProgress(assessment.status, assessment.assessmentType, assessment.current_stage)} className="h-2" />
                                                        </div>
                                                    </TableCell>
                                                    <TableCell><AssessmentStatusBadge status={assessment.status} /></TableCell>
                                                    <TableCell>
                                                        <DueDateBadge dueDate={assessment.dueDate} />
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <div className="flex justify-end gap-1">
                                                            {assessment.status === 'Draft' && hasRole('Administrator', 'Risk Manager') && (
                                                                <Button size="sm" variant="outline" onClick={() => handleSend(assessment._id)} title="Send to Vendor">
                                                                    <Send className="h-4 w-4 mr-1" /> Send
                                                                </Button>
                                                            )}
                                                            {hasRole('Administrator', 'Risk Manager') && (
                                                                <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => handleDelete(assessment._id)} title="Delete Assessment">
                                                                    <Trash2 className="h-4 w-4" />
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

                        {/* New Assessment Dialog */}
                        <Dialog open={showModal} onOpenChange={setShowModal}>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Create New Assessment</DialogTitle>
                                </DialogHeader>
                                <form onSubmit={handleCreate}>
                                    <div className="grid gap-4 py-4">
                                        <div className="grid gap-2">
                                            <Label htmlFor="name">Assessment Name *</Label>
                                            <Input id="name" name="name" value={formData.name} onChange={handleChange} required placeholder="e.g., Annual Security Review 2025" />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="vendor">Select Vendor *</Label>
                                            <Select onValueChange={(val: string) => handleSelectChange('vendorId', val)} required>
                                                <SelectTrigger id="vendor">
                                                    <SelectValue placeholder="Choose a vendor..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {vendors.map(v => <SelectItem key={v._id} value={v._id}>{v.name}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="questionnaire">Select Questionnaire *</Label>
                                            <Select onValueChange={(val: string) => handleSelectChange('questionnaireId', val)} required>
                                                <SelectTrigger id="questionnaire">
                                                    <SelectValue placeholder="Choose a questionnaire..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {questionnaires.map(q => <SelectItem key={q._id} value={q._id}>{q.title}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="dueDate">Due Date *</Label>
                                            <Input type="date" id="dueDate" name="dueDate" value={formData.dueDate} onChange={handleChange} required min={new Date().toISOString().split('T')[0]} />
                                        </div>
                                    </div>
                                    <DialogFooter>
                                        <Button type="button" variant="outline" onClick={() => setShowModal(false)}>Cancel</Button>
                                        <Button type="submit">Create Assessment</Button>
                                    </DialogFooter>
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
        </div>
    );
};

export default Assessments;
