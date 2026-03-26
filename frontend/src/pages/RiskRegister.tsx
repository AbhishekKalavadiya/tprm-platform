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
    AlertCircle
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
        'Critical': 'bg-red-500/10 text-red-500 border-red-500/20',
        'High': 'bg-orange-500/10 text-orange-500 border-orange-500/20',
        'Medium': 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
        'Low': 'bg-green-500/10 text-green-500 border-green-500/20'
    };
    return (
        <Badge variant="outline" className={cn("font-semibold", colorMap[level] || '')}>
            {level}
        </Badge>
    );
};

const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
    const colorMap: Record<string, string> = {
        'Identified': 'bg-slate-500/10 text-slate-500',
        'Under Assessment': 'bg-blue-500/10 text-blue-500',
        'Awaiting Vendor Response': 'bg-yellow-500/10 text-yellow-500',
        'In Remediation': 'bg-purple-500/10 text-purple-500',
        'Pending Validation': 'bg-pink-500/10 text-pink-500',
        'Resolved': 'bg-green-500/10 text-green-500',
        'Accepted': 'bg-indigo-500/10 text-indigo-500',
        'Closed': 'bg-gray-500/10 text-gray-500',
        'Reopened': 'bg-red-500/10 text-red-500'
    };
    return (
        <Badge variant="outline" className={cn("font-medium text-xs", colorMap[status] || '')}>
            {status}
        </Badge>
    );
};

const ApprovalBadge: React.FC<{ status: string }> = ({ status }) => {
    const colorMap: Record<string, string> = {
        'Draft': 'bg-gray-500/10 text-gray-500',
        'Pending Admin Review': 'bg-amber-500/10 text-amber-500',
        'Approved': 'bg-green-500/10 text-green-500',
        'Rejected': 'bg-red-500/10 text-red-500'
    };
    return (
        <Badge variant="outline" className={cn("text-xs", colorMap[status] || '')}>
            {status}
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

    // Stats cards data
    const statsCards = [
        { label: 'Total Risks', value: stats?.total || 0, icon: ShieldAlert, color: 'text-blue-500' },
        { label: 'Critical', value: stats?.byLevel?.Critical || 0, icon: AlertTriangle, color: 'text-red-500' },
        { label: 'High', value: stats?.byLevel?.High || 0, icon: AlertCircle, color: 'text-orange-500' },
        { label: 'Overdue', value: stats?.overdue || 0, icon: Clock, color: 'text-amber-500' },
        { label: 'Pending Approval', value: stats?.pendingApproval || 0, icon: RefreshCw, color: 'text-purple-500', hidden: isVendor }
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

    return (
        <div className="h-full overflow-hidden flex flex-col">
            <Container className="py-6">
                <PageHeader
                    title="Risk Register"
                    subtitle="Centralized view of all vendor risks"
                    breadcrumbs={[
                        { label: 'Dashboard', href: '/dashboard' },
                        { label: 'Risk Register' }
                    ]}
                    actions={
                        canManageRisks && (
                            <Button onClick={() => navigate('/risks/new')} size="sm">
                                <Plus className="w-4 h-4 mr-2" />
                                Raise Risk
                            </Button>
                        )
                    }
                />
            </Container>

            <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                <Container className="pb-6 h-full flex flex-col">
                    <VStack gap={6} className="h-full">

                        {/* Stats Cards */}
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                            {statsCards.map((stat, i) => (
                                <Card key={i} className="bg-card">
                                    <CardContent className="p-4">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium">{stat.label}</p>
                                                <p className={cn("text-2xl font-bold", stat.color)}>
                                                    {statsLoading ? '...' : stat.value}
                                                </p>
                                            </div>
                                            <stat.icon className={cn("w-8 h-8 opacity-20", stat.color)} />
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>

                        {/* Filters */}
                        <Card>
                            <CardContent className="p-4">
                                <div className="flex flex-wrap items-center gap-3">
                                    <div className="relative flex-1 min-w-[200px]">
                                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                                        <Input
                                            placeholder="Search risks..."
                                            value={debouncedSearch}
                                            onChange={(e) => setDebouncedSearch(e.target.value)}
                                            className="pl-10"
                                        />
                                    </div>

                                    <Select value={levelFilter} onValueChange={(v) => { setLevelFilter(v); setPage(1); }}>
                                        <SelectTrigger className="w-[130px]">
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
                                        <SelectTrigger className="w-[180px]">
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
                                            <SelectTrigger className="w-[160px]">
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
                                        <SelectTrigger className="w-[120px]">
                                            <SelectValue placeholder="Due" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All</SelectItem>
                                            <SelectItem value="overdue">Overdue Only</SelectItem>
                                        </SelectContent>
                                    </Select>

                                    {hasActiveFilters && (
                                        <Button variant="ghost" size="sm" onClick={clearFilters}>
                                            Clear Filters
                                        </Button>
                                    )}

                                    <Button variant="outline" size="icon" onClick={() => { fetchRisks(); fetchStats(); }}>
                                        <RefreshCw className="w-4 h-4" />
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Risk Table */}
                        <Card>
                            <CardContent className="p-0">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-[120px]">Risk ID</TableHead>
                                            <TableHead>Title</TableHead>
                                            <TableHead>Vendor</TableHead>
                                            <TableHead>Level</TableHead>
                                            <TableHead>Status</TableHead>
                                            {!isVendor && <TableHead>Approval</TableHead>}
                                            <TableHead>Priority</TableHead>
                                            <TableHead>Target Date</TableHead>
                                            <TableHead className="text-right">Days Open</TableHead>
                                            <TableHead className="w-[50px]"></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {loading ? (
                                            <TableRow>
                                                <TableCell colSpan={isVendor ? 9 : 10} className="text-center py-10">
                                                    <RefreshCw className="w-6 h-6 animate-spin mx-auto text-muted-foreground" />
                                                </TableCell>
                                            </TableRow>
                                        ) : risks.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={isVendor ? 9 : 10} className="text-center py-10 text-muted-foreground">
                                                    No risks found
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            risks.map((risk) => (
                                                <TableRow
                                                    key={risk._id}
                                                    className={cn(
                                                        "cursor-pointer hover:bg-muted/50",
                                                        risk.isOverdue && "bg-red-500/5"
                                                    )}
                                                    onClick={() => navigate(`/risks/${risk._id}`)}
                                                >
                                                    <TableCell className="font-mono text-xs font-medium">
                                                        {risk.riskId}
                                                    </TableCell>
                                                    <TableCell className="max-w-[250px]">
                                                        <div className="truncate font-medium">{risk.title}</div>
                                                        {risk.riskTypeId && (
                                                            <span
                                                                className="text-xs"
                                                                style={{ color: risk.riskTypeId.colorCode }}
                                                            >
                                                                {risk.riskTypeId.name}
                                                            </span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell>
                                                        {risk.vendorId?.name || '-'}
                                                    </TableCell>
                                                    <TableCell>
                                                        <RiskLevelBadge level={risk.riskLevel} />
                                                    </TableCell>
                                                    <TableCell>
                                                        <StatusBadge status={risk.currentStatus} />
                                                    </TableCell>
                                                    {!isVendor && (
                                                        <TableCell>
                                                            <ApprovalBadge status={risk.adminApprovalStatus} />
                                                        </TableCell>
                                                    )}
                                                    <TableCell>
                                                        <Badge variant="outline" className="text-xs">
                                                            {risk.priority}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-sm">
                                                        {risk.targetDate
                                                            ? new Date(risk.targetDate).toLocaleDateString()
                                                            : '-'
                                                        }
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <span className={cn(
                                                            "font-medium",
                                                            risk.isOverdue ? "text-red-500" : "text-muted-foreground"
                                                        )}>
                                                            {risk.daysOpen}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell>
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                                                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                                                    <MoreHorizontal className="w-4 h-4" />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end">
                                                                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/risks/${risk._id}`); }}>
                                                                    <Eye className="w-4 h-4 mr-2" />
                                                                    View Details
                                                                </DropdownMenuItem>
                                                                {canApproveRisks && risk.adminApprovalStatus === 'Pending Admin Review' && (
                                                                    <>
                                                                        <DropdownMenuItem onClick={(e) => e.stopPropagation()}>
                                                                            <CheckCircle className="w-4 h-4 mr-2 text-green-500" />
                                                                            Quick Approve
                                                                        </DropdownMenuItem>
                                                                        <DropdownMenuItem onClick={(e) => e.stopPropagation()}>
                                                                            <XCircle className="w-4 h-4 mr-2 text-red-500" />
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

                                {/* Pagination */}
                                {totalPages > 1 && (
                                    <div className="flex items-center justify-between px-4 py-3 border-t">
                                        <p className="text-sm text-muted-foreground">
                                            Showing {risks.length} of {total} risks
                                        </p>
                                        <div className="flex items-center gap-2">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                disabled={page <= 1}
                                                onClick={() => setPage(p => p - 1)}
                                            >
                                                Previous
                                            </Button>
                                            <span className="text-sm text-muted-foreground">
                                                Page {page} of {totalPages}
                                            </span>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                disabled={page >= totalPages}
                                                onClick={() => setPage(p => p + 1)}
                                            >
                                                Next
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </VStack>
                </Container>
            </div>
        </div>
    );
};

export default RiskRegister;
