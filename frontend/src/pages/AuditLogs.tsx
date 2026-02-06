/**
 * =============================================================================
 * Audit Logs Page - View audit trail (Admin and Auditor only)
 * =============================================================================
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Container, VStack } from '../components/ui/layout';
import { Search, Filter, History, ChevronRight, FileJson, ArrowDownAZ, ArrowUpZA, ArrowUpDown, AlertCircle } from 'lucide-react';
import api from '../services/api';
import { AuditLog } from '../types';

import { Input } from '../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Badge } from '../components/ui/badge';
import { Card, CardContent } from '../components/ui/card';
import { cn } from '../lib/utils';
import {
    TypographyMuted,
    TypographySmall
} from '../components/ui/typography';
import { Link } from 'react-router-dom';

interface AuditLogWithDetails extends AuditLog {
    userId?: { name: string };
    userEmail?: string;
    userRole?: string;
    resourceType: string;
    isSuccess: boolean;
    createdAt: string;
}

const AuditLogs: React.FC = () => {
    const [logs, setLogs] = useState<AuditLogWithDetails[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');
    const [sortConfig, setSortConfig] = useState<{ key: string | null, direction: 'asc' | 'desc' | 'none' }>({ key: null, direction: 'none' });
    const [filters, setFilters] = useState({
        action: '', resourceType: '', search: '', startDate: '', endDate: ''
    });

    const fetchLogs = async () => {
        try {
            setLoading(true);
            const params = new URLSearchParams();
            Object.entries(filters).forEach(([key, value]) => {
                if (value) params.append(key, value);
            });
            const response = await api.get(`/audit-logs?${params}`);
            setLogs(response.data.data.logs);
        } catch (err) {
            setError('Failed to load audit logs');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchLogs(); }, [filters]);

    const sortedLogs = useMemo(() => {
        if (sortConfig.direction === 'none' || !sortConfig.key) return logs;

        return [...logs].sort((a, b) => {
            let valA: any = '';
            let valB: any = '';

            switch (sortConfig.key) {
                case 'timestamp':
                    valA = new Date(a.createdAt).getTime();
                    valB = new Date(b.createdAt).getTime();
                    break;
                case 'user':
                    valA = a.userEmail || '';
                    valB = b.userEmail || '';
                    break;
                case 'action':
                    valA = a.action || '';
                    valB = b.action || '';
                    break;
                case 'resource':
                    valA = a.resourceType || '';
                    valB = b.resourceType || '';
                    break;
                case 'status':
                    valA = a.isSuccess ? 'Success' : 'Failure';
                    valB = b.isSuccess ? 'Success' : 'Failure';
                    break;
                default:
                    return 0;
            }

            if (typeof valA === 'number' && typeof valB === 'number') {
                return sortConfig.direction === 'asc' ? valA - valB : valB - valA;
            }

            if (sortConfig.direction === 'asc') {
                return valA.toString().localeCompare(valB.toString());
            } else {
                return valB.toString().localeCompare(valA.toString());
            }
        });
    }, [logs, sortConfig]);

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

    const handleFilterChange = (name: string, value: string) => {
        setFilters(prev => ({ ...prev, [name]: value }));
    };

    const getActionColor = (action: string) => {
        if (action.includes('CREATE')) return 'bg-green-100 text-green-800 border-green-200';
        if (action.includes('UPDATE')) return 'bg-blue-100 text-blue-800 border-blue-200';
        if (action.includes('DELETE')) return 'bg-red-100 text-red-800 border-red-200';
        if (action.includes('LOGIN')) return 'bg-purple-100 text-purple-800 border-purple-200';
        if (action.includes('APPROVE')) return 'bg-emerald-100 text-emerald-800 border-emerald-200';
        if (action.includes('REJECT')) return 'bg-red-100 text-red-800 border-red-200';
        return 'bg-secondary text-secondary-foreground';
    };

    return (
        <div className="h-full flex flex-col bg-slate-50 dark:bg-slate-900/50">
            <Container className="py-6 flex-1 flex flex-col min-h-0">
                <VStack gap={6} className="h-full">
                    <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2 mb-1">
                            <div className="flex items-center text-xs text-muted-foreground">
                                <Link to="/dashboard" className="hover:text-slate-900 transition-colors">Home</Link>
                                <ChevronRight className="h-3 w-3 mx-1" />
                                <span className="font-medium text-foreground">Audit Logs</span>
                            </div>
                        </div>

                        <div className="flex items-center justify-between">
                            <div>
                                <h1 className="text-xl font-bold text-slate-900 tracking-tight">Audit Logs</h1>
                                <p className="text-sm text-muted-foreground mt-0.5">System-wide audit trail for compliance and security</p>
                            </div>
                        </div>
                    </div>

                    {error && (
                        <div className="bg-destructive/15 text-destructive p-3 rounded-md border border-destructive/20 text-sm font-medium flex items-center gap-2">
                            <AlertCircle className="h-4 w-4" /> {error}
                        </div>
                    )}

                    {/* Filters */}
                    <Card className="shrink-0">
                        <CardContent className="p-4">
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                <div className="md:col-span-4 relative">
                                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search logs..."
                                        className="pl-14-important"
                                        value={filters.search}
                                        onChange={(e) => handleFilterChange('search', e.target.value)}
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <Select value={filters.action} onValueChange={(val: string) => handleFilterChange('action', val === 'all' ? '' : val)}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="All Actions" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Actions</SelectItem>
                                            <SelectItem value="LOGIN">Login</SelectItem>
                                            <SelectItem value="USER_CREATE">User Create</SelectItem>
                                            <SelectItem value="VENDOR_CREATE">Vendor Create</SelectItem>
                                            <SelectItem value="ASSESSMENT_CREATE">Assessment Create</SelectItem>
                                            <SelectItem value="ASSESSMENT_APPROVE">Assessment Approve</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="md:col-span-2">
                                    <Select value={filters.resourceType} onValueChange={(val: string) => handleFilterChange('resourceType', val === 'all' ? '' : val)}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="All Resources" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Resources</SelectItem>
                                            <SelectItem value="User">User</SelectItem>
                                            <SelectItem value="Vendor">Vendor</SelectItem>
                                            <SelectItem value="Assessment">Assessment</SelectItem>
                                            <SelectItem value="Questionnaire">Questionnaire</SelectItem>
                                            <SelectItem value="Attribute">Attribute</SelectItem>
                                            <SelectItem value="AttributeGroup">Attribute Group</SelectItem>
                                            <SelectItem value="Tenant">Tenant</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="md:col-span-2">
                                    <Input
                                        type="date"
                                        value={filters.startDate}
                                        onChange={(e) => handleFilterChange('startDate', e.target.value)}
                                        className="w-full"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <Input
                                        type="date"
                                        value={filters.endDate}
                                        onChange={(e) => handleFilterChange('endDate', e.target.value)}
                                        className="w-full"
                                    />
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Logs Table */}
                    <Card className="flex-1 overflow-hidden flex flex-col min-h-0">
                        <CardContent className="p-0 flex-1 overflow-auto relative">
                            <Table>
                                <TableHeader className="sticky top-0 bg-background z-10 shadow-sm">
                                    <TableRow>
                                        <TableHead className="cursor-pointer hover:text-primary transition-colors select-none w-[200px]" onClick={() => handleSort('timestamp')}>
                                            <div className="flex items-center gap-1">
                                                Timestamp
                                                <SortIcon columnKey="timestamp" />
                                            </div>
                                        </TableHead>
                                        <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('user')}>
                                            <div className="flex items-center gap-1">
                                                User
                                                <SortIcon columnKey="user" />
                                            </div>
                                        </TableHead>
                                        <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('action')}>
                                            <div className="flex items-center gap-1">
                                                Action
                                                <SortIcon columnKey="action" />
                                            </div>
                                        </TableHead>
                                        <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('resource')}>
                                            <div className="flex items-center gap-1">
                                                Resource
                                                <SortIcon columnKey="resource" />
                                            </div>
                                        </TableHead>
                                        <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('status')}>
                                            <div className="flex items-center gap-1">
                                                Status
                                                <SortIcon columnKey="status" />
                                            </div>
                                        </TableHead>
                                        <TableHead className="text-right">Details</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {loading ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="text-center h-24">Loading...</TableCell>
                                        </TableRow>
                                    ) : logs.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="text-center h-24">
                                                <TypographyMuted>No logs found</TypographyMuted>
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        sortedLogs.map((log, index) => (
                                            <TableRow key={log._id || index}>
                                                <TableCell className="text-muted-foreground text-sm">
                                                    {new Date(log.createdAt).toLocaleString()}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="font-medium text-sm">{log.userId?.name || log.userEmail || 'System'}</div>
                                                    {log.userRole && <div className="text-xs text-muted-foreground">{log.userRole}</div>}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="outline" className={cn("font-medium border", getActionColor(log.action))}>
                                                        {log.action}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="secondary" className="font-normal">{log.resourceType}</Badge>
                                                </TableCell>
                                                <TableCell className="text-sm max-w-[300px] truncate" title={log.description}>
                                                    {log.description}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="outline" className={cn(
                                                        "border",
                                                        log.isSuccess
                                                            ? "bg-green-50 text-green-700 border-green-200"
                                                            : "bg-red-50 text-red-700 border-red-200"
                                                    )}>
                                                        {log.isSuccess ? 'Success' : 'Failed'}
                                                    </Badge>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </VStack>
            </Container>
        </div>
    );
};

export default AuditLogs;
