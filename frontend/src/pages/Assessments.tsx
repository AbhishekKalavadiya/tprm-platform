/**
 * =============================================================================
 * Assessments Page - Assessment list and management
 * =============================================================================
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Send, AlertCircle, Search, ArrowDownAZ, ArrowUpZA, ArrowUpDown } from 'lucide-react';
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
import ConfirmationModal from '../components/ConfirmationModal';
import {
    TypographyH2,
    TypographyP,
    TypographyMuted,
    TypographySmall
} from '../components/ui/typography';

const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
    const styles: Record<string, string> = {
        'Draft': 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        'Sent': 'bg-blue-100 text-blue-800 hover:bg-blue-200 border-blue-200',
        'In Progress': 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200 border-yellow-200',
        'Submitted': 'bg-purple-100 text-purple-800 hover:bg-purple-200 border-purple-200',
        'Under Review': 'bg-indigo-100 text-indigo-800 hover:bg-indigo-200 border-indigo-200',
        'Approved': 'bg-green-100 text-green-800 hover:bg-green-200 border-green-200',
        'Rejected': 'bg-red-100 text-red-800 hover:bg-red-200 border-red-200',
        'Completed': 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border-emerald-200',
        'Pending Approval': 'bg-orange-100 text-orange-800 hover:bg-orange-200 border-orange-200'
    };
    return <Badge variant="outline" className={cn("font-medium", styles[status] || styles['Draft'])}>{status}</Badge>;
};

interface AssessmentFormData {
    vendorId: string;
    questionnaireId: string;
    name: string;
    dueDate: string;
}

const Assessments: React.FC = () => {
    const { hasRole } = useAuth();
    const [assessments, setAssessments] = useState<Assessment[]>([]);
    const [vendors, setVendors] = useState<Vendor[]>([]);
    const [questionnaires, setQuestionnaires] = useState<Questionnaire[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');
    const [showModal, setShowModal] = useState<boolean>(false);
    const [filterStatus, setFilterStatus] = useState<string>('all');
    const [modalConfig, setModalConfig] = useState<any>({}); // { title, message, variant, onConfirm, showInput... }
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
                // Don't block page load if this fails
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
            await api.put(`/assessments/${id}/send`);
            fetchData();
        } catch (err) {
            setError('Failed to send assessment');
        }
    };

    const handleModalClose = () => {
        setModalConfig({ ...modalConfig, show: false });
    };

    return (
        <div className="flex flex-col h-full space-y-6 overflow-hidden">
            <div className="shrink-0 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <TypographyH2 className="border-none pb-0">Assessments</TypographyH2>
                    <TypographyMuted>Manage and track vendor risk assessments</TypographyMuted>
                </div>
                {hasRole('Administrator', 'Risk Manager') && (
                    <Button onClick={() => setShowModal(true)}>
                        <Plus className="mr-2 h-4 w-4" /> New Assessment
                    </Button>
                )}
            </div>

            {error && (
                <div className="bg-destructive/15 text-destructive p-3 rounded-md border border-destructive/20 text-sm font-medium flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" /> {error}
                </div>
            )}

            {/* Filter */}
            <Card>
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
                                        <TableCell>{(typeof assessment.vendorId === 'object' ? assessment.vendorId.name : 'N/A')}</TableCell>
                                        <TableCell>{(typeof assessment.questionnaireId === 'object' ? assessment.questionnaireId.title : 'N/A')}</TableCell>
                                        <TableCell><StatusBadge status={assessment.status} /></TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-2">
                                                {new Date(assessment.dueDate).toLocaleDateString()}
                                                {new Date(assessment.dueDate) < new Date() &&
                                                    !['Approved', 'Rejected', 'Closed', 'Completed'].includes(assessment.status) && (
                                                        <Badge variant="destructive" className="text-[10px] px-1 py-0 h-5">Overdue</Badge>
                                                    )}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            {assessment.status === 'Draft' && hasRole('Administrator', 'Risk Manager') && (
                                                <Button size="sm" variant="outline" onClick={() => handleSend(assessment._id)} title="Send to Vendor">
                                                    <Send className="h-4 w-4 mr-1" /> Send
                                                </Button>
                                            )}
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

            <ConfirmationModal
                show={modalConfig.show}
                onHide={handleModalClose}
                {...modalConfig}
            />
        </div>
    );
};

export default Assessments;
