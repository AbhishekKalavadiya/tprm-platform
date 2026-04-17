/**
 * =============================================================================
 * Risk Register Page
 * =============================================================================
 * 
 * Central view for all risks with filtering, search, and summary statistics.
 * Supports role-based access (Vendors see only approved risks for their vendor).
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import RiskGuideDialog from '../components/RiskGuideDialog';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';

import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "../components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Container, VStack, HStack } from '../components/ui/layout';
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Badge } from "../components/ui/badge";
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
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import {
    AlertTriangle,
    Search,
    Plus,
    Filter,
    MoreHorizontal,
    Eye,
    CheckCircle,
    XCircle,
    Clock,
    ShieldAlert,
    RefreshCw,
    AlertCircle,
    ArrowUpDown,
    ArrowDownAZ,
    ArrowUpZA,
    ChevronLeft,
    ChevronRight,
    Building2,
    Edit,
    FilterX
} from 'lucide-react';

// Types
interface Risk {
    _id: string;
    riskId: string;
    title: string;
    description: string;
    vendorId: { _id: string; name: string } | null;
    riskTypeId: { _id: string; name: string; colorCode: string } | null;
    riskCategoryId: { _id: string; name: string } | null;
    riskLevel: 'Critical' | 'High' | 'Medium' | 'Low';
    currentStatus: string;
    adminApprovalStatus: string;
    priority: string;
    targetDate: string | null;
    identifiedDate: string;
    daysOpen: number;
    isOverdue: boolean;
    raisedBy: { _id: string; name: string } | null;
}

interface RiskStats {
    total: number;
    byLevel: { Critical?: number; High?: number; Medium?: number; Low?: number };
    byStatus: Record<string, number>;
    byApproval: Record<string, number>;
    overdue: number;
    pendingApproval: number;
}

interface RiskType {
    _id: string;
    name: string;
    colorCode: string;
}

// Badge components
const RiskLevelBadge: React.FC<{ level: string }> = ({ level }) => {
    const colorMap: Record<string, string> = {
        'Critical': 'bg-red-100 text-red-800 border-red-200',
        'High': 'bg-orange-100 text-orange-800 border-orange-200',
        'Medium': 'bg-amber-100 text-amber-800 border-amber-200',
        'Low': 'bg-emerald-100 text-emerald-800 border-emerald-200'
    };
    return (
        <Badge variant="outline" className={cn("font-semibold text-xs px-2 py-0.5 border", colorMap[level] || '')}>
            {level}
        </Badge>
    );
};

const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
    const colorMap: Record<string, string> = {
        'Identified': 'bg-slate-100 text-slate-700 border-slate-200',
        'Under Assessment': 'bg-blue-100 text-blue-700 border-blue-200',
        'Awaiting Vendor Response': 'bg-amber-100 text-amber-700 border-amber-200',
        'Awaiting Remediation Plan': 'bg-orange-100 text-orange-700 border-orange-200',
        'Remediation Plan Review': 'bg-violet-100 text-violet-700 border-violet-200',
        'In Remediation': 'bg-purple-100 text-purple-700 border-purple-200',
        'Remediation In Progress': 'bg-purple-100 text-purple-700 border-purple-200',
        'Escalated': 'bg-red-100 text-red-700 border-red-200',
        'Pending Validation': 'bg-pink-100 text-pink-700 border-pink-200',
        'Awaiting Validation': 'bg-pink-100 text-pink-700 border-pink-200',
        'Resolved': 'bg-green-100 text-green-700 border-green-200',
        'Accepted': 'bg-indigo-100 text-indigo-700 border-indigo-200',
        'Closed': 'bg-gray-100 text-gray-600 border-gray-200',
        'Reopened': 'bg-red-100 text-red-700 border-red-200'
    };
    return (
        <Badge variant="outline" className={cn("font-medium text-[11px] px-2 py-0.5 border", colorMap[status] || '')}>
            {status}
        </Badge>
    );
};

const ApprovalBadge: React.FC<{ status: string }> = ({ status }) => {
    const iconMap: Record<string, React.ReactNode> = {
        'Draft': <span className="w-1.5 h-1.5 rounded-full bg-gray-400 mr-1.5" />,
        'Pending Admin Review': <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5 animate-pulse" />,
        'Approved': <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5" />,
        'Rejected': <span className="w-1.5 h-1.5 rounded-full bg-red-500 mr-1.5" />
    };
    const colorMap: Record<string, string> = {
        'Draft': 'bg-gray-50 text-gray-600 border-gray-200',
        'Pending Admin Review': 'bg-amber-50 text-amber-700 border-amber-200',
        'Approved': 'bg-green-50 text-green-700 border-green-200',
        'Rejected': 'bg-red-50 text-red-700 border-red-200'
    };
    return (
        <Badge variant="outline" className={cn("text-[11px] flex items-center border", colorMap[status] || '')}>
            {iconMap[status]}
            {status === 'Pending Admin Review' ? 'Pending' : status}
        </Badge>
    );
};

const PriorityBadge: React.FC<{ priority: string }> = ({ priority }) => {
    const colorMap: Record<string, string> = {
        'P0': 'bg-red-50 text-red-700 border-red-200 font-bold',
        'P1': 'bg-orange-50 text-orange-700 border-orange-200',
        'P2': 'bg-blue-50 text-blue-700 border-blue-200',
        'P3': 'bg-slate-50 text-slate-600 border-slate-200'
    };
    return (
        <Badge variant="outline" className={cn("text-[11px] px-2 py-0.5 border", colorMap[priority] || '')}>
            {priority}
        </Badge>
    );
};

const RiskRegister: React.FC = () => {
    const navigate = useNavigate();
    const { user, hasPermission } = useAuth();
    const { showToast } = useToast();

    // State
    const [risks, setRisks] = useState<Risk[]>([]);
    const [stats, setStats] = useState<RiskStats | null>(null);
    const [riskTypes, setRiskTypes] = useState<RiskType[]>([]);
    const [loading, setLoading] = useState(true);
    const [statsLoading, setStatsLoading] = useState(true);

    // Filters
    const [search, setSearch] = useState('');
    const [levelFilter, setLevelFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [approvalFilter, setApprovalFilter] = useState('all');
    const [priorityFilter, setPriorityFilter] = useState('all');
    const [overdueFilter, setOverdueFilter] = useState('all');

    // Sort
    const [sortConfig, setSortConfig] = useState<{ key: string | null, direction: 'asc' | 'desc' | 'none' }>({ key: null, direction: 'none' });

    // Pagination
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);

    const canManageRisks = hasPermission('risks_manage');
    const canApproveRisks = hasPermission('risks_approve');
    const isVendor = user?.role === 'Vendor';

    // Fetch risks
    const fetchRisks = async () => {
        setLoading(true);
        try {
            const params: Record<string, string> = { page: String(page), limit: '20' };
            if (search) params.search = search;
            if (levelFilter !== 'all') params.riskLevel = levelFilter;
            if (statusFilter !== 'all') params.currentStatus = statusFilter;
            if (approvalFilter !== 'all') params.adminApprovalStatus = approvalFilter;
            if (priorityFilter !== 'all') params.priority = priorityFilter;
            if (overdueFilter === 'overdue') params.isOverdue = 'true';

            const response = await api.get('/risks', { params });
            setRisks(response.data.risks || []);
            setTotal(response.data.total || 0);
            setTotalPages(response.data.totalPages || 1);
        } catch (error: any) {
            showToast(error.response?.data?.message || 'Failed to load risks', 'error');
        } finally {
            setLoading(false);
        }
    };

    // Fetch stats
    const fetchStats = async () => {
        setStatsLoading(true);
        try {
            const response = await api.get('/risks/stats');
            setStats(response.data.data);
        } catch (error) {
            console.error('Failed to load risk stats');
        } finally {
            setStatsLoading(false);
        }
    };

    // Fetch risk types
    const fetchRiskTypes = async () => {
        try {
            const response = await api.get('/risk-config/types');
            setRiskTypes(response.data.data?.types || []);
        } catch (error) {
            console.error('Failed to load risk types');
        }
    };

    useEffect(() => {
        fetchRisks();
    }, [page, search, levelFilter, statusFilter, approvalFilter, priorityFilter, overdueFilter]);

    useEffect(() => {
        fetchStats();
        fetchRiskTypes();
    }, []);

    // Debounced search
    const [debouncedSearch, setDebouncedSearch] = useState('');
    useEffect(() => {
        const timer = setTimeout(() => {
            setSearch(debouncedSearch);
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [debouncedSearch]);

    // Sort
    const handleSort = (key: string) => {
        setSortConfig(prev => {
            if (prev.key !== key) return { key, direction: 'asc' };
            if (prev.direction === 'asc') return { key, direction: 'desc' };
            if (prev.direction === 'desc') return { key: null, direction: 'none' };
            return { key, direction: 'asc' };
        });
    };

    const SortIcon = ({ columnKey }: { columnKey: string }) => {
        if (sortConfig.key !== columnKey || sortConfig.direction === 'none') {
            return <ArrowUpDown className="h-3.5 w-3.5 opacity-30" />;
        }
        return sortConfig.direction === 'asc' ? <ArrowDownAZ className="h-3.5 w-3.5 text-blue-600" /> : <ArrowUpZA className="h-3.5 w-3.5 text-blue-600" />;
    };

    // Sorted risks (client-side for the current page)
    const sortedRisks = useMemo(() => {
        if (!sortConfig.key || sortConfig.direction === 'none') return risks;
        return [...risks].sort((a, b) => {
            let valA = '', valB = '';
            switch (sortConfig.key) {
                case 'riskId': valA = a.riskId; valB = b.riskId; break;
                case 'title': valA = a.title; valB = b.title; break;
                case 'vendor': valA = a.vendorId?.name || ''; valB = b.vendorId?.name || ''; break;
                case 'level':
                    const levelOrder: Record<string, number> = { Critical: 4, High: 3, Medium: 2, Low: 1 };
                    return sortConfig.direction === 'asc'
                        ? (levelOrder[a.riskLevel] || 0) - (levelOrder[b.riskLevel] || 0)
                        : (levelOrder[b.riskLevel] || 0) - (levelOrder[a.riskLevel] || 0);
                case 'daysOpen':
                    return sortConfig.direction === 'asc' ? a.daysOpen - b.daysOpen : b.daysOpen - a.daysOpen;
                default: return 0;
            }
            return sortConfig.direction === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        });
    }, [risks, sortConfig]);

    // Stats cards data
    const statsCards = [
        {
            label: 'Total Risks',
            value: stats?.total || 0,
            icon: ShieldAlert,
            color: 'text-slate-600',
            bg: 'bg-slate-50 border-slate-200'
        },
        {
            label: 'Critical',
            value: stats?.byLevel?.Critical || 0,
            icon: AlertTriangle,
            color: 'text-red-600',
            bg: 'bg-red-50/50 border-red-200'
        },
        {
            label: 'High',
            value: stats?.byLevel?.High || 0,
            icon: AlertCircle,
            color: 'text-orange-600',
            bg: 'bg-orange-50/50 border-orange-200'
        },
        {
            label: 'Overdue',
            value: stats?.overdue || 0,
            icon: Clock,
            color: 'text-amber-600',
            bg: 'bg-amber-50/50 border-amber-200'
        },
        {
            label: 'Pending Approval',
            value: stats?.pendingApproval || 0,
            icon: RefreshCw,
            color: 'text-purple-600',
            bg: 'bg-purple-50/50 border-purple-200',
            hidden: isVendor
        }
    ].filter(c => !c.hidden);

    const clearFilters = () => {
        setDebouncedSearch('');
        setSearch('');
        setLevelFilter('all');
        setStatusFilter('all');
        setApprovalFilter('all');
        setPriorityFilter('all');
        setOverdueFilter('all');
        setPage(1);
    };

    const hasActiveFilters = search || levelFilter !== 'all' || statusFilter !== 'all' ||
        approvalFilter !== 'all' || priorityFilter !== 'all' || overdueFilter !== 'all';

    const activeFilterCount = [
        search ? 1 : 0,
        levelFilter !== 'all' ? 1 : 0,
        statusFilter !== 'all' ? 1 : 0,
        approvalFilter !== 'all' ? 1 : 0,
        priorityFilter !== 'all' ? 1 : 0,
        overdueFilter !== 'all' ? 1 : 0
    ].reduce((a, b) => a + b, 0);

    // Format date nicely
    const formatDate = (date?: string | null) => {
        if (!date) return '-';
        return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    return (
        <div className="h-full overflow-hidden flex flex-col bg-slate-50/70 dark:bg-slate-900/50">
            {/* Header Band */}
            <div className="bg-white border-b shadow-sm">
                <div className="h-1 w-full bg-gradient-to-r from-red-500 via-orange-400 to-amber-400" />
                <Container className="py-4">
                    <PageHeader
                        title="Risk Register"
                        subtitle="Centralized view of all vendor risks across your portfolio"
                        breadcrumbs={[
                            { label: 'Dashboard', href: '/dashboard' },
                            { label: 'Risk Register' }
                        ]}
                        actions={
                            <HStack gap={2}>
                                <RiskGuideDialog />
                                {canManageRisks && (
                                    <>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="h-8 bg-white hover:bg-slate-100 transition-colors"
                                        onClick={() => { fetchRisks(); fetchStats(); }}
                                    >
                                        <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                                        Refresh
                                    </Button>
                                    <Button onClick={() => navigate('/risks/new')} size="sm" className="shadow-sm h-8">
                                        <Plus className="w-3.5 h-3.5 mr-1.5" />
                                        Raise Risk
                                    </Button>
                                    </>
                                )}
                            </HStack>
                        }
                    />
                </Container>
            </div>

            <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                <Container className="py-4 h-full flex flex-col">
                    <VStack gap={4} className="h-full">

                        {/* Stats Cards */}
                        <div className="shrink-0 grid grid-cols-2 md:grid-cols-5 gap-3">
                            {statsCards.map((stat, i) => (
                                <div key={i} className={cn("flex items-center gap-3 px-4 py-3 rounded-lg border transition-shadow hover:shadow-sm", stat.bg)}>
                                    <stat.icon className={cn("h-5 w-5 shrink-0", stat.color)} />
                                    <div>
                                        <p className="text-xl font-bold text-slate-900 leading-none">
                                            {statsLoading ? <span className="animate-pulse">...</span> : stat.value}
                                        </p>
                                        <p className="text-[11px] text-muted-foreground mt-0.5">{stat.label}</p>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Filters */}
                        <Card className="shrink-0 shadow-sm">
                            <CardContent className="p-4">
                                <div className="flex flex-wrap items-center gap-3">
                                    <div className="relative flex-1 min-w-[200px]">
                                        <div className="flex items-center border border-input rounded-md bg-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 ring-offset-background h-9 overflow-hidden shadow-sm transition-shadow">
                                            <Search className="ml-3 h-4 w-4 text-muted-foreground shrink-0" />
                                            <input
                                                placeholder="Search by ID, title, vendor..."
                                                className="flex-1 bg-transparent px-3 py-2 text-sm focus:outline-none placeholder:text-muted-foreground"
                                                value={debouncedSearch}
                                                onChange={(e) => setDebouncedSearch(e.target.value)}
                                            />
                                        </div>
                                    </div>

                                    <Select value={levelFilter} onValueChange={(v) => { setLevelFilter(v); setPage(1); }}>
                                        <SelectTrigger className="w-[130px] h-9">
                                            <SelectValue placeholder="Risk Level" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Levels</SelectItem>
                                            <SelectItem value="Critical">Critical</SelectItem>
                                            <SelectItem value="High">High</SelectItem>
                                            <SelectItem value="Medium">Medium</SelectItem>
                                            <SelectItem value="Low">Low</SelectItem>
                                        </SelectContent>
                                    </Select>

                                    <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
                                        <SelectTrigger className="w-[170px] h-9">
                                            <SelectValue placeholder="Status" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Statuses</SelectItem>
                                            <SelectItem value="Identified">Identified</SelectItem>
                                            <SelectItem value="Awaiting Vendor Response">Awaiting Response</SelectItem>
                                            <SelectItem value="In Remediation">In Remediation</SelectItem>
                                            <SelectItem value="Pending Validation">Pending Validation</SelectItem>
                                            <SelectItem value="Resolved">Resolved</SelectItem>
                                            <SelectItem value="Accepted">Accepted</SelectItem>
                                        </SelectContent>
                                    </Select>

                                    {!isVendor && (
                                        <Select value={approvalFilter} onValueChange={(v) => { setApprovalFilter(v); setPage(1); }}>
                                            <SelectTrigger className="w-[150px] h-9">
                                                <SelectValue placeholder="Approval" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">All Approvals</SelectItem>
                                                <SelectItem value="Draft">Draft</SelectItem>
                                                <SelectItem value="Pending Admin Review">Pending Review</SelectItem>
                                                <SelectItem value="Approved">Approved</SelectItem>
                                                <SelectItem value="Rejected">Rejected</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    )}

                                    <Select value={overdueFilter} onValueChange={(v) => { setOverdueFilter(v); setPage(1); }}>
                                        <SelectTrigger className="w-[120px] h-9">
                                            <SelectValue placeholder="Due" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All</SelectItem>
                                            <SelectItem value="overdue">Overdue Only</SelectItem>
                                        </SelectContent>
                                    </Select>

                                    {hasActiveFilters && (
                                        <Button variant="ghost" size="sm" className="h-8 text-xs text-muted-foreground hover:text-foreground gap-1" onClick={clearFilters}>
                                            <FilterX className="h-3 w-3" />
                                            Clear ({activeFilterCount})
                                        </Button>
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Risk Table */}
                        <Card className="flex-1 overflow-hidden flex flex-col min-h-0 min-w-0">
                            {/* Result count bar */}
                            <div className="px-4 py-2 border-b bg-slate-50/50 flex items-center justify-between shrink-0">
                                <span className="text-xs text-muted-foreground">
                                    {loading ? 'Loading...' : `Showing ${risks.length} of ${total} risks`}
                                </span>
                                {hasActiveFilters && (
                                    <div className="flex items-center gap-2">
                                        <Badge variant="secondary" className="text-[10px] h-5">
                                            {activeFilterCount} filter{activeFilterCount > 1 ? 's' : ''} active
                                        </Badge>
                                    </div>
                                )}
                            </div>
                            <CardContent className="p-0 flex-1 overflow-auto relative">
                                <Table>
                                    <TableHeader className="sticky top-0 bg-slate-50 z-10 border-b">
                                        <TableRow>
                                            <TableHead
                                                className="w-[120px] p-3 cursor-pointer hover:text-blue-600 transition-colors select-none"
                                                onClick={() => handleSort('riskId')}
                                            >
                                                <div className="flex items-center gap-1">
                                                    Risk ID
                                                    <SortIcon columnKey="riskId" />
                                                </div>
                                            </TableHead>
                                            <TableHead
                                                className="p-3 cursor-pointer hover:text-blue-600 transition-colors select-none"
                                                onClick={() => handleSort('title')}
                                            >
                                                <div className="flex items-center gap-1">
                                                    Title
                                                    <SortIcon columnKey="title" />
                                                </div>
                                            </TableHead>
                                            <TableHead
                                                className="p-3 cursor-pointer hover:text-blue-600 transition-colors select-none"
                                                onClick={() => handleSort('vendor')}
                                            >
                                                <div className="flex items-center gap-1">
                                                    Vendor
                                                    <SortIcon columnKey="vendor" />
                                                </div>
                                            </TableHead>
                                            <TableHead
                                                className="p-3 cursor-pointer hover:text-blue-600 transition-colors select-none"
                                                onClick={() => handleSort('level')}
                                            >
                                                <div className="flex items-center gap-1">
                                                    Level
                                                    <SortIcon columnKey="level" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="p-3">Status</TableHead>
                                            {!isVendor && <TableHead className="p-3">Approval</TableHead>}
                                            <TableHead className="p-3">Priority</TableHead>
                                            <TableHead className="p-3">Target Date</TableHead>
                                            <TableHead
                                                className="p-3 text-right cursor-pointer hover:text-blue-600 transition-colors select-none"
                                                onClick={() => handleSort('daysOpen')}
                                            >
                                                <div className="flex items-center gap-1 justify-end">
                                                    Days Open
                                                    <SortIcon columnKey="daysOpen" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="w-[50px] p-3"></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {loading ? (
                                            <TableRow>
                                                <TableCell colSpan={isVendor ? 9 : 10} className="text-center py-16">
                                                    <div className="flex flex-col items-center gap-2">
                                                        <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
                                                        <span className="text-sm text-muted-foreground">Loading risks...</span>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ) : risks.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={isVendor ? 9 : 10} className="text-center py-16">
                                                    <div className="flex flex-col items-center gap-3">
                                                        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center">
                                                            <ShieldAlert className="w-6 h-6 text-slate-400" />
                                                        </div>
                                                        <div>
                                                            <p className="font-medium text-slate-600">No risks found</p>
                                                            <p className="text-sm text-muted-foreground mt-1">
                                                                {hasActiveFilters ? 'Try adjusting your filters.' : 'No risks have been raised yet.'}
                                                            </p>
                                                        </div>
                                                        {canManageRisks && !hasActiveFilters && (
                                                            <Button size="sm" onClick={() => navigate('/risks/new')} className="mt-2">
                                                                <Plus className="w-3.5 h-3.5 mr-1.5" />
                                                                Raise First Risk
                                                            </Button>
                                                        )}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            sortedRisks.map((risk) => (
                                                <TableRow
                                                    key={risk._id}
                                                    className={cn(
                                                        "cursor-pointer transition-colors",
                                                        risk.isOverdue
                                                            ? "bg-red-50/40 hover:bg-red-50/70"
                                                            : "hover:bg-blue-50/30"
                                                    )}
                                                    onClick={() => navigate(`/risks/${risk._id}`)}
                                                >
                                                    <TableCell className="p-3 font-mono text-xs font-medium text-blue-700">
                                                        {risk.riskId}
                                                    </TableCell>
                                                    <TableCell className="p-3 max-w-[260px]">
                                                        <div className="truncate font-medium text-sm text-slate-800">{risk.title}</div>
                                                        {risk.riskTypeId && (
                                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                                <span
                                                                    className="w-1.5 h-1.5 rounded-full shrink-0"
                                                                    style={{ backgroundColor: risk.riskTypeId.colorCode }}
                                                                />
                                                                <span
                                                                    className="text-[11px]"
                                                                    style={{ color: risk.riskTypeId.colorCode }}
                                                                >
                                                                    {risk.riskTypeId.name}
                                                                </span>
                                                            </div>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="p-3">
                                                        <div className="flex items-center gap-1.5 text-sm text-slate-600">
                                                            <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                                            <span className="truncate max-w-[120px]">{risk.vendorId?.name || '-'}</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="p-3">
                                                        <RiskLevelBadge level={risk.riskLevel} />
                                                    </TableCell>
                                                    <TableCell className="p-3">
                                                        <StatusBadge status={risk.currentStatus} />
                                                    </TableCell>
                                                    {!isVendor && (
                                                        <TableCell className="p-3">
                                                            <ApprovalBadge status={risk.adminApprovalStatus} />
                                                        </TableCell>
                                                    )}
                                                    <TableCell className="p-3">
                                                        <PriorityBadge priority={risk.priority} />
                                                    </TableCell>
                                                    <TableCell className="p-3 text-xs text-slate-600">
                                                        <span className={cn(risk.isOverdue && "text-red-600 font-medium")}>
                                                            {formatDate(risk.targetDate)}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="p-3 text-right">
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            <span className={cn(
                                                                "text-sm font-semibold tabular-nums",
                                                                risk.isOverdue ? "text-red-600" : risk.daysOpen > 30 ? "text-orange-600" : "text-slate-600"
                                                            )}>
                                                                {risk.daysOpen}
                                                            </span>
                                                            {risk.isOverdue && (
                                                                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="p-3">
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                                                                <Button variant="ghost" size="icon" className="h-7 w-7 hover:bg-slate-100">
                                                                    <MoreHorizontal className="w-4 h-4" />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end" className="w-48">
                                                                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/risks/${risk._id}`); }}>
                                                                    <Eye className="w-4 h-4 mr-2" />
                                                                    View Details
                                                                </DropdownMenuItem>
                                                                {canManageRisks && (
                                                                    <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/risks/${risk._id}/edit`); }}>
                                                                        <Edit className="w-4 h-4 mr-2" />
                                                                        Edit Risk
                                                                    </DropdownMenuItem>
                                                                )}
                                                                {canApproveRisks && risk.adminApprovalStatus === 'Pending Admin Review' && (
                                                                    <>
                                                                        <DropdownMenuSeparator />
                                                                        <DropdownMenuItem onClick={(e) => e.stopPropagation()} className="text-green-600">
                                                                            <CheckCircle className="w-4 h-4 mr-2" />
                                                                            Quick Approve
                                                                        </DropdownMenuItem>
                                                                        <DropdownMenuItem onClick={(e) => e.stopPropagation()} className="text-red-600">
                                                                            <XCircle className="w-4 h-4 mr-2" />
                                                                            Reject
                                                                        </DropdownMenuItem>
                                                                    </>
                                                                )}
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>

                            {/* Pagination */}
                            {totalPages > 1 && (
                                <div className="flex items-center justify-between px-4 py-3 border-t bg-slate-50/50 shrink-0">
                                    <p className="text-xs text-muted-foreground">
                                        Page {page} of {totalPages} · {total} total risks
                                    </p>
                                    <div className="flex items-center gap-1">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="h-8 w-8 p-0"
                                            disabled={page <= 1}
                                            onClick={() => setPage(p => p - 1)}
                                        >
                                            <ChevronLeft className="h-4 w-4" />
                                        </Button>
                                        {/* Page numbers */}
                                        {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                                            let pageNum: number;
                                            if (totalPages <= 5) {
                                                pageNum = i + 1;
                                            } else if (page <= 3) {
                                                pageNum = i + 1;
                                            } else if (page >= totalPages - 2) {
                                                pageNum = totalPages - 4 + i;
                                            } else {
                                                pageNum = page - 2 + i;
                                            }
                                            return (
                                                <Button
                                                    key={pageNum}
                                                    variant={page === pageNum ? "default" : "outline"}
                                                    size="sm"
                                                    className="h-8 w-8 p-0 text-xs"
                                                    onClick={() => setPage(pageNum)}
                                                >
                                                    {pageNum}
                                                </Button>
                                            );
                                        })}
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="h-8 w-8 p-0"
                                            disabled={page >= totalPages}
                                            onClick={() => setPage(p => p + 1)}
                                        >
                                            <ChevronRight className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </Card>
                    </VStack>
                </Container>
            </div>
        </div>
    );
};

export default RiskRegister;
