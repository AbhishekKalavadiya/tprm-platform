/**
 * =============================================================================
 * Assessments Page - Assessment list and management (Redesigned)
 * =============================================================================
 */

import React, { useState, useEffect, useMemo } from 'react';
import PageHeader from '../components/PageHeader';
import { Link } from 'react-router-dom';
import {
    Plus, Send, AlertCircle, ArrowDownAZ, ArrowUpZA, ArrowUpDown,
    Trash2, CheckCircle, Loader2, ClipboardList, Clock, Filter,
    BarChart3, Eye
} from 'lucide-react';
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
    TypographyMuted,
} from '../components/ui/typography';
import { Container, VStack, HStack } from '../components/ui/layout';
import { AssessmentStatusBadge } from '../components/StatusBadges';

interface AssessmentFormData {
    vendorId: string;
    questionnaireId: string;
    name: string;
    dueDate: string;
}

const calculateProgress = (status: string, assessmentType: string = 'Vendor', currentStage?: string): number => {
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

const getProgressColor = (progress: number): string => {
    if (progress >= 100) return 'bg-emerald-500';
    if (progress >= 75) return 'bg-blue-500';
    if (progress >= 40) return 'bg-amber-500';
    return 'bg-slate-400';
};

const Assessments: React.FC = () => {
    const { hasRole, hasPermission } = useAuth();
    const [assessments, setAssessments] = useState<Assessment[]>([]);
    const [vendors, setVendors] = useState<Vendor[]>([]);
    const [questionnaires, setQuestionnaires] = useState<Questionnaire[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');
    const [dialogError, setDialogError] = useState<string>('');
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [showModal, setShowModal] = useState<boolean>(false);
    const [filterStatus, setFilterStatus] = useState<string>('all');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [modalConfig, setModalConfig] = useState<any>({});
    const [cleanupLoading, setCleanupLoading] = useState<boolean>(false);
    const [successMessage, setSuccessMessage] = useState<string>('');

    useEffect(() => {
        if (successMessage) {
            const timer = setTimeout(() => setSuccessMessage(''), 3000);
            return () => clearTimeout(timer);
        }
    }, [successMessage]);

    const [sortConfig, setSortConfig] = useState<{ key: string | null, direction: 'asc' | 'desc' | 'none' }>({ key: null, direction: 'none' });

    const [formData, setFormData] = useState<AssessmentFormData>({
        vendorId: '', questionnaireId: '', name: '', dueDate: ''
    });

    const fetchData = async () => {
        setLoading(true);
        const params = filterStatus && filterStatus !== 'all' ? `?status=${filterStatus}` : '';

        try {
            try {
                const assessRes = await api.get(`/assessments${params}`);
                setAssessments(assessRes.data.data.assessments);
            } catch (err) {
                console.error('Failed to fetch assessments:', err);
            }

            try {
                const vendorRes = await api.get('/vendors');
                setVendors(vendorRes.data.data.vendors);
            } catch (err) {
                console.error('Failed to fetch vendors:', err);
            }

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

    // Stats
    const stats = useMemo(() => {
        const total = assessments.length;
        const inProgress = assessments.filter(a => ['In Progress', 'Sent', 'Submitted', 'Under Review'].includes(a.status)).length;
        const completed = assessments.filter(a => ['Approved', 'Completed', 'Closed'].includes(a.status)).length;
        const overdue = assessments.filter(a => {
            if (!a.dueDate) return false;
            return new Date(a.dueDate) < new Date() && !['Approved', 'Completed', 'Closed', 'Rejected'].includes(a.status);
        }).length;
        return { total, inProgress, completed, overdue };
    }, [assessments]);

    const filteredAndSortedAssessments = useMemo(() => {
        let filtered = assessments;

        // Search filter
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            filtered = filtered.filter(a =>
                (a.name || '').toLowerCase().includes(q) ||
                (typeof a.vendorId === 'object' ? a.vendorId?.name || '' : '').toLowerCase().includes(q) ||
                (typeof a.questionnaireId === 'object' ? a.questionnaireId?.title || '' : '').toLowerCase().includes(q)
            );
        }

        if (sortConfig.direction === 'none' || !sortConfig.key) return filtered;

        return [...filtered].sort((a, b) => {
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
                case 'completedDate':
                    valA = a.completedDate || '';
                    valB = b.completedDate || '';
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
    }, [assessments, sortConfig, searchQuery]);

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
            return <ArrowUpDown className="h-3.5 w-3.5 opacity-30" />;
        }
        return sortConfig.direction === 'asc' ? <ArrowDownAZ className="h-3.5 w-3.5 text-blue-600" /> : <ArrowUpZA className="h-3.5 w-3.5 text-blue-600" />;
    };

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

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setDialogError('');
        setFieldErrors({});
        try {
            await api.post('/assessments', formData);
            setShowModal(false);
            fetchData();
        } catch (err: any) {
            console.error('Create assessment error:', err);
            const responseData = err.response?.data;
            if (responseData?.errors && Array.isArray(responseData.errors)) {
                const errorsMap: Record<string, string> = {};
                responseData.errors.forEach((e: any) => {
                    errorsMap[e.field] = e.message;
                });
                setFieldErrors(errorsMap);
                setDialogError(responseData.message || 'Validation Error');
            } else {
                setDialogError(responseData?.message || 'Failed to create assessment');
            }
        }
    };

    const handleSend = async (id: string) => {
        try {
            const res = await api.post(`/assessments/${id}/send-vendor-questionnaire`);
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

    const handleClearFilters = () => {
        setFilterStatus('all');
        setSearchQuery('');
    };

    // Cleanup all orphaned assessments (where vendor was deleted)
    const handleCleanupOrphaned = async () => {
        setModalConfig({
            show: true,
            title: 'Cleanup Orphaned Assessments',
            message: 'This will permanently delete all assessments where the vendor has been deleted. Continue?',
            variant: 'danger',
            confirmText: 'Cleanup',
            onConfirm: async () => {
                handleModalClose();
                try {
                    setCleanupLoading(true);
                    setError('');
                    const res = await api.delete('/assessments/cleanup/orphaned');

                    if (res.data.data.deletedCount === 0) {
                        setSuccessMessage('No orphaned assessments found.');
                    } else {
                        setSuccessMessage(`Successfully deleted ${res.data.data.deletedCount} orphaned assessments`);
                        fetchData();
                    }
                } catch (err: any) {
                    setError(err.response?.data?.message || 'Failed to cleanup orphaned assessments');
                } finally {
                    setCleanupLoading(false);
                }
            }
        });
    };

    const handleModalClose = () => {
        setModalConfig({ ...modalConfig, show: false });
    };

    return (
        <div className="h-full overflow-hidden flex flex-col bg-slate-50/70">
            <Container className="py-4">
                <PageHeader
                    title="Assessments"
                    subtitle="Manage and track vendor risk assessments"
                    breadcrumbs={[{ label: 'Home', href: '/dashboard' }, { label: 'Assessments' }]}
                    actions={
                        hasPermission('assessments_manage') && (
                            <HStack gap={2}>
                                <div className="relative group">
                                    <Button
                                        variant="outline"
                                        onClick={handleCleanupOrphaned}
                                        className="text-slate-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors"
                                        size="sm"
                                        disabled={cleanupLoading}
                                    >
                                        {cleanupLoading ? (
                                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                            <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                                        )}
                                        Cleanup Orphaned
                                    </Button>
                                    {/* Hover tooltip */}
                                    <div className="absolute right-0 top-full mt-2 w-64 bg-slate-800 text-white text-xs rounded-lg p-3 shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 pointer-events-none">
                                        <div className="font-semibold mb-1">What does this do?</div>
                                        <p className="text-slate-300 leading-relaxed">Removes assessments that are linked to vendors which have been permanently deleted. These orphaned records are no longer useful and can be safely cleaned up.</p>
                                        <div className="absolute -top-1 right-6 w-2 h-2 bg-slate-800 rotate-45" />
                                    </div>
                                </div>
                                <Button onClick={() => {
                                    setDialogError('');
                                    setFieldErrors({});
                                    setFormData({ vendorId: '', questionnaireId: '', name: '', dueDate: '' });
                                    setShowModal(true);
                                }} size="sm" className="bg-blue-600 hover:bg-blue-700 shadow-sm">
                                    <Plus className="mr-1.5 h-4 w-4" /> New Assessment
                                </Button>
                            </HStack>
                        )
                    }
                />
            </Container>

            <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                <Container className="pb-6 h-full flex flex-col">
                    <VStack gap={4} className="h-full">
                        {error && (
                            <div className="shrink-0 bg-red-50 text-red-700 p-3 rounded-lg border border-red-200 text-sm font-medium flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
                                <AlertCircle className="h-4 w-4 shrink-0" /> {error}
                                <button onClick={() => setError('')} className="ml-auto text-red-400 hover:text-red-600 text-xs">✕</button>
                            </div>
                        )}

                        {successMessage && (
                            <div className="shrink-0 bg-emerald-50 text-emerald-700 p-3 rounded-lg border border-emerald-200 text-sm font-medium flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
                                <CheckCircle className="h-4 w-4 shrink-0" /> {successMessage}
                            </div>
                        )}

                        {/* Stats Strip */}
                        <div className="shrink-0 grid grid-cols-4 gap-3">
                            <div className="bg-white rounded-lg border border-slate-200 px-4 py-3 flex items-center gap-3">
                                <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-blue-50">
                                    <ClipboardList className="h-4.5 w-4.5 text-blue-600" />
                                </div>
                                <div>
                                    <div className="text-2xl font-bold text-slate-800 leading-none">{stats.total}</div>
                                    <div className="text-[11px] text-slate-500 mt-0.5">Total</div>
                                </div>
                            </div>
                            <div className="bg-white rounded-lg border border-slate-200 px-4 py-3 flex items-center gap-3">
                                <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-amber-50">
                                    <BarChart3 className="h-4.5 w-4.5 text-amber-600" />
                                </div>
                                <div>
                                    <div className="text-2xl font-bold text-slate-800 leading-none">{stats.inProgress}</div>
                                    <div className="text-[11px] text-slate-500 mt-0.5">In Progress</div>
                                </div>
                            </div>
                            <div className="bg-white rounded-lg border border-slate-200 px-4 py-3 flex items-center gap-3">
                                <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-emerald-50">
                                    <CheckCircle className="h-4.5 w-4.5 text-emerald-600" />
                                </div>
                                <div>
                                    <div className="text-2xl font-bold text-slate-800 leading-none">{stats.completed}</div>
                                    <div className="text-[11px] text-slate-500 mt-0.5">Completed</div>
                                </div>
                            </div>
                            <div className={cn(
                                "rounded-lg border px-4 py-3 flex items-center gap-3",
                                stats.overdue > 0 ? "bg-red-50 border-red-200" : "bg-white border-slate-200"
                            )}>
                                <div className={cn(
                                    "flex items-center justify-center w-9 h-9 rounded-lg",
                                    stats.overdue > 0 ? "bg-red-100" : "bg-slate-50"
                                )}>
                                    <Clock className={cn("h-4.5 w-4.5", stats.overdue > 0 ? "text-red-600" : "text-slate-400")} />
                                </div>
                                <div>
                                    <div className={cn("text-2xl font-bold leading-none", stats.overdue > 0 ? "text-red-700" : "text-slate-800")}>{stats.overdue}</div>
                                    <div className={cn("text-[11px] mt-0.5", stats.overdue > 0 ? "text-red-500" : "text-slate-500")}>Overdue</div>
                                </div>
                            </div>
                        </div>

                        {/* Filter Bar - Inline */}
                        <div className="shrink-0 flex items-center gap-3 bg-white rounded-lg border border-slate-200 px-4 py-2.5">
                            <Filter className="h-4 w-4 text-slate-400 shrink-0" />
                            <Input
                                placeholder="Search assessments..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="border-0 shadow-none h-8 px-0 text-sm focus-visible:ring-0 max-w-[250px] placeholder:text-slate-400"
                            />
                            <div className="h-5 w-px bg-slate-200 shrink-0" />
                            <Select value={filterStatus} onValueChange={setFilterStatus}>
                                <SelectTrigger className="w-[160px] h-8 border-0 shadow-none text-sm focus:ring-0">
                                    <SelectValue placeholder="All Statuses" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Statuses</SelectItem>
                                    <SelectItem value="Draft">Draft</SelectItem>
                                    <SelectItem value="Sent">Sent</SelectItem>
                                    <SelectItem value="In Progress">In Progress</SelectItem>
                                    <SelectItem value="Submitted">Submitted</SelectItem>
                                    <SelectItem value="Completed">Completed</SelectItem>
                                    <SelectItem value="Approved">Approved</SelectItem>
                                    <SelectItem value="Rejected">Rejected</SelectItem>
                                </SelectContent>
                            </Select>

                            {(filterStatus !== 'all' || searchQuery.trim()) && (
                                <>
                                    <div className="h-5 w-px bg-slate-200 shrink-0" />
                                    <Button
                                        variant="ghost"
                                        onClick={handleClearFilters}
                                        className="h-7 px-2 text-xs text-slate-500 hover:text-red-600"
                                    >
                                        Clear
                                    </Button>
                                </>
                            )}

                            <div className="ml-auto text-xs text-slate-400">
                                {filteredAndSortedAssessments.length} result{filteredAndSortedAssessments.length !== 1 ? 's' : ''}
                            </div>
                        </div>

                        {/* Assessments Table */}
                        <Card className="flex-1 overflow-hidden flex flex-col min-h-0 border-slate-200">
                            <CardContent className="p-0 flex-1 overflow-auto relative">
                                <Table>
                                    <TableHeader className="sticky top-0 bg-slate-50 z-10 border-b">
                                        <TableRow className="hover:bg-slate-50">
                                            <TableHead className="cursor-pointer hover:text-blue-600 transition-colors select-none text-xs font-semibold text-slate-500 uppercase tracking-wider" onClick={() => handleSort('name')}>
                                                <div className="flex items-center gap-1">
                                                    Assessment Name
                                                    <SortIcon columnKey="name" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="cursor-pointer hover:text-blue-600 transition-colors select-none text-xs font-semibold text-slate-500 uppercase tracking-wider" onClick={() => handleSort('vendor')}>
                                                <div className="flex items-center gap-1">
                                                    Vendor
                                                    <SortIcon columnKey="vendor" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="cursor-pointer hover:text-blue-600 transition-colors select-none text-xs font-semibold text-slate-500 uppercase tracking-wider" onClick={() => handleSort('questionnaire')}>
                                                <div className="flex items-center gap-1">
                                                    Questionnaire
                                                    <SortIcon columnKey="questionnaire" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="w-[160px] text-xs font-semibold text-slate-500 uppercase tracking-wider">Progress</TableHead>
                                            <TableHead className="cursor-pointer hover:text-blue-600 transition-colors select-none text-xs font-semibold text-slate-500 uppercase tracking-wider" onClick={() => handleSort('status')}>
                                                <div className="flex items-center gap-1">
                                                    Status
                                                    <SortIcon columnKey="status" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="cursor-pointer hover:text-blue-600 transition-colors select-none text-xs font-semibold text-slate-500 uppercase tracking-wider" onClick={() => handleSort('dueDate')}>
                                                <div className="flex items-center gap-1">
                                                    Due Date
                                                    <SortIcon columnKey="dueDate" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="cursor-pointer hover:text-blue-600 transition-colors select-none text-xs font-semibold text-slate-500 uppercase tracking-wider" onClick={() => handleSort('completedDate')}>
                                                <div className="flex items-center gap-1">
                                                    Completion Date
                                                    <SortIcon columnKey="completedDate" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wider w-[100px]">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {loading ? (
                                            <TableRow>
                                                <TableCell colSpan={8} className="text-center h-32">
                                                    <div className="flex flex-col items-center gap-2 text-slate-400">
                                                        <Loader2 className="h-6 w-6 animate-spin" />
                                                        <span className="text-sm">Loading assessments...</span>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ) : filteredAndSortedAssessments.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={8} className="text-center h-32">
                                                    <div className="flex flex-col items-center gap-2 text-slate-400">
                                                        <ClipboardList className="h-8 w-8 text-slate-300" />
                                                        <span className="text-sm font-medium">No assessments found</span>
                                                        <span className="text-xs text-slate-400">
                                                            {searchQuery || filterStatus !== 'all' ? 'Try adjusting your filters' : 'Create your first assessment to get started'}
                                                        </span>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            filteredAndSortedAssessments.map(assessment => {
                                                const progress = calculateProgress(assessment.status, assessment.assessmentType, assessment.current_stage);
                                                const progressColor = getProgressColor(progress);
                                                const vendorName = assessment.vendorId && typeof assessment.vendorId === 'object' ? assessment.vendorId.name : null;
                                                const questionnaireName = assessment.questionnaireId && typeof assessment.questionnaireId === 'object' ? assessment.questionnaireId.title : null;

                                                return (
                                                    <TableRow key={assessment._id} className="hover:bg-blue-50/30 transition-colors">
                                                        <TableCell>
                                                            <Link to={`/assessments/${assessment._id}`} className="font-medium text-slate-800 hover:text-blue-600 transition-colors">
                                                                {assessment.name}
                                                            </Link>
                                                        </TableCell>
                                                        <TableCell>
                                                            {vendorName ? (
                                                                <span className="text-slate-600">{vendorName}</span>
                                                            ) : (
                                                                <span className="text-slate-400 italic text-xs">Deleted Vendor</span>
                                                            )}
                                                        </TableCell>
                                                        <TableCell>
                                                            <span className="text-slate-600 text-sm">{questionnaireName || 'N/A'}</span>
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="space-y-1">
                                                                <div className="flex items-center justify-between">
                                                                    <span className={cn(
                                                                        "text-xs font-semibold",
                                                                        progress >= 100 ? "text-emerald-600" : progress >= 75 ? "text-blue-600" : "text-slate-500"
                                                                    )}>{progress}%</span>
                                                                </div>
                                                                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                                                    <div
                                                                        className={cn("h-full rounded-full transition-all duration-500", progressColor)}
                                                                        style={{ width: `${progress}%` }}
                                                                    />
                                                                </div>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell><AssessmentStatusBadge status={assessment.status} /></TableCell>
                                                        <TableCell>
                                                            <DueDateBadge dueDate={assessment.dueDate} status={assessment.status} />
                                                        </TableCell>
                                                        <TableCell className="text-slate-600 text-sm">
                                                            {assessment.completedDate ? new Date(assessment.completedDate).toLocaleDateString() : '—'}
                                                        </TableCell>
                                                        <TableCell className="text-right">
                                                            <div className="flex justify-end gap-1">
                                                                <Link to={`/assessments/${assessment._id}`}>
                                                                    <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-400 hover:text-blue-600 hover:bg-blue-50" title="View Assessment">
                                                                        <Eye className="h-3.5 w-3.5" />
                                                                    </Button>
                                                                </Link>
                                                                {assessment.status === 'Draft' && hasPermission('assessments_manage') && (
                                                                    <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50" onClick={() => handleSend(assessment._id)} title="Send to Vendor">
                                                                        <Send className="h-3.5 w-3.5" />
                                                                    </Button>
                                                                )}
                                                                {hasPermission('assessments_manage') && (
                                                                    <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-400 hover:text-red-600 hover:bg-red-50" onClick={() => handleDelete(assessment._id)} title="Delete Assessment">
                                                                        <Trash2 className="h-3.5 w-3.5" />
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })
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
                                    {dialogError && (
                                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm flex items-center gap-2 mb-4">
                                            <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
                                            <span>{dialogError}</span>
                                        </div>
                                    )}
                                    <div className="grid gap-4 py-4">
                                        <div className="grid gap-2">
                                            <Label htmlFor="name" className={fieldErrors.name ? 'text-red-500' : ''}>Assessment Name *</Label>
                                            <Input id="name" name="name" value={formData.name} onChange={handleChange} required placeholder="e.g., Annual Security Review 2025" className={fieldErrors.name ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                            {fieldErrors.name && <p className="text-xs text-red-500 mt-0.5">{fieldErrors.name}</p>}
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="vendor" className={fieldErrors.vendorId ? 'text-red-500' : ''}>Select Vendor *</Label>
                                            <Select value={formData.vendorId} onValueChange={(val: string) => handleSelectChange('vendorId', val)} required>
                                                <SelectTrigger id="vendor" className={fieldErrors.vendorId ? 'border-red-500 focus:ring-red-500' : ''}>
                                                    <SelectValue placeholder="Choose a vendor..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {vendors.map(v => <SelectItem key={v._id} value={v._id}>{v.name}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                            {fieldErrors.vendorId && <p className="text-xs text-red-500 mt-0.5">{fieldErrors.vendorId}</p>}
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="questionnaire" className={fieldErrors.questionnaireId ? 'text-red-500' : ''}>Select Questionnaire *</Label>
                                            <Select value={formData.questionnaireId} onValueChange={(val: string) => handleSelectChange('questionnaireId', val)} required>
                                                <SelectTrigger id="questionnaire" className={fieldErrors.questionnaireId ? 'border-red-500 focus:ring-red-500' : ''}>
                                                    <SelectValue placeholder="Choose a questionnaire..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {questionnaires.map(q => <SelectItem key={q._id} value={q._id}>{q.title}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                            {fieldErrors.questionnaireId && <p className="text-xs text-red-500 mt-0.5">{fieldErrors.questionnaireId}</p>}
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="dueDate" className={fieldErrors.dueDate ? 'text-red-500' : ''}>Due Date *</Label>
                                            <Input type="date" id="dueDate" name="dueDate" value={formData.dueDate} onChange={handleChange} required min={new Date().toISOString().split('T')[0]} className={fieldErrors.dueDate ? 'border-red-500 focus-visible:ring-red-500' : ''} />
                                            {fieldErrors.dueDate && <p className="text-xs text-red-500 mt-0.5">{fieldErrors.dueDate}</p>}
                                        </div>
                                    </div>
                                    <DialogFooter>
                                        <Button type="button" variant="outline" onClick={() => setShowModal(false)}>Cancel</Button>
                                        <Button type="submit" className="bg-blue-600 hover:bg-blue-700">Create Assessment</Button>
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
