
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '../components/ui/table';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '../components/ui/select';
import { Badge } from '../components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Search, Filter, Briefcase, AlertTriangle, ShieldCheck, ChevronRight, AlertCircle, RefreshCw } from 'lucide-react';
import { Vendor } from '../types';
import { cn } from '../lib/utils';
import { TypographyH2, TypographyP } from '../components/ui/typography';
import { ReassessmentDateDialog } from '../components/ReassessmentDateDialog';

const ActiveVendors: React.FC = () => {
    const navigate = useNavigate();
    const { user, hasPermission } = useAuth();
    const { showToast } = useToast();
    const [vendors, setVendors] = useState<Vendor[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    // Filters
    const [riskFilter, setRiskFilter] = useState<string>('all');
    const [ownerFilter, setOwnerFilter] = useState<string>('all'); // simplified owner filter for now
    const [hasRisksFilter, setHasRisksFilter] = useState<string>('all');
    const [reassessVendor, setReassessVendor] = useState<Vendor | null>(null);

    // Permission checks
    const canManageCM = hasPermission('cm_manage'); // Full access (Admin, Risk Manager)
    const canViewCM = hasPermission('cm_view');     // Read-only (+ Business Owner)

    useEffect(() => {
        fetchActiveVendors();
    }, []);

    const fetchActiveVendors = async () => {
        try {
            setLoading(true);
            // Use the dedicated /vendors/active endpoint (handles Business Owner RBAC server-side)
            const res = await api.get('/vendors/active');
            if (res.data.success) {
                setVendors(res.data.data.vendors);
            }
        } catch (error) {
            console.error(error);
            showToast('Failed to load active vendors', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleReassess = async (date: string | null, immediate: boolean) => {
        if (!reassessVendor) return;
        try {
            await api.post(`/vendors/${reassessVendor._id}/reassess`, {
                reassessment_date: date,
                immediate
            });
            showToast(
                immediate
                    ? `Reassessment started for ${reassessVendor.name}`
                    : `Reassessment scheduled for ${reassessVendor.name}`,
                'success'
            );
            fetchActiveVendors();
        } catch (err: any) {
            showToast(err.response?.data?.message || 'Failed to trigger reassessment', 'error');
        }
    };

    // Client-side filtering for specific requirements not yet fully optimized in backend API
    const filteredVendors = vendors.filter(vendor => {
        const matchesSearch =
            vendor.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            vendor.contactName.toLowerCase().includes(searchTerm.toLowerCase());

        const matchesRisk = riskFilter === 'all' || vendor.riskTier === riskFilter;

        // Handle "My Vendors" filter if Business Owner
        const matchesOwner = ownerFilter === 'all' || (ownerFilter === 'my' && (
            (typeof vendor.businessOwnerId === 'object' && (vendor.businessOwnerId as any)._id === user?.id) ||
            vendor.businessOwnerId === user?.id ||
            (typeof vendor.internalOwner === 'object' && (vendor.internalOwner as any)._id === user?.id) ||
            vendor.internalOwner === user?.id
        ));

        const matchesHasRisks = hasRisksFilter === 'all'
            ? true
            : hasRisksFilter === 'yes' ? (vendor.openRisksCount && vendor.openRisksCount > 0)
                : (!vendor.openRisksCount || vendor.openRisksCount === 0);

        return matchesSearch && matchesRisk && matchesOwner && matchesHasRisks;
    });

    const getRiskIndicator = (vendor: any) => {
        const critical = vendor.criticalRisksCount || 0;
        const high = vendor.highRisksCount || 0;
        const medium = (vendor.openRisksCount || 0) - critical - high; // Approximation if medium/low not explicitly split

        if (critical > 0 || high > 0) return { color: 'bg-red-500', icon: AlertCircle, label: 'Critical/High Risks' };
        if (medium > 0) return { color: 'bg-yellow-500', icon: AlertTriangle, label: 'Medium/Low Risks' };
        return { color: 'bg-green-500', icon: ShieldCheck, label: 'No Major Risks' };
    };

    return (
        <div className="container mx-auto py-8 space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <div className="flex items-center gap-3 mb-1">
                        <Briefcase className="h-8 w-8 text-primary" />
                        <TypographyH2>Active Vendor Dashboard</TypographyH2>
                    </div>
                    <TypographyP className="text-muted-foreground">
                        Manage and monitor vendors currently in the "Approved - Active" status.
                    </TypographyP>
                </div>
                <div className="bg-primary/10 text-primary px-4 py-2 rounded-lg font-medium flex items-center gap-2">
                    <span className="text-2xl font-bold">{vendors.length}</span>
                    <span className="text-sm opacity-80">Live Vendors</span>
                </div>
            </div>

            {/* Filters */}
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="text-base font-medium flex items-center gap-2">
                        <Filter className="h-4 w-4" /> Filters
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="relative">
                            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search vendors..."
                                className="pl-9"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>

                        <Select value={riskFilter} onValueChange={setRiskFilter}>
                            <SelectTrigger>
                                <SelectValue placeholder="Risk Rating" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Risk Ratings</SelectItem>
                                <SelectItem value="Critical">Critical</SelectItem>
                                <SelectItem value="High">High</SelectItem>
                                <SelectItem value="Medium">Medium</SelectItem>
                                <SelectItem value="Low">Low</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select value={hasRisksFilter} onValueChange={setHasRisksFilter}>
                            <SelectTrigger>
                                <SelectValue placeholder="Risk Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Statuses</SelectItem>
                                <SelectItem value="yes">Has Open Risks</SelectItem>
                                <SelectItem value="no">No Open Risks</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select value={ownerFilter} onValueChange={setOwnerFilter}>
                            <SelectTrigger>
                                <SelectValue placeholder="Ownership" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Vendors</SelectItem>
                                <SelectItem value="my">My Vendors Only</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </CardContent>
            </Card>

            {/* Vendors Table */}
            <div className="bg-white rounded-md border shadow-sm overflow-hidden">
                <Table>
                    <TableHeader className="bg-slate-50">
                        <TableRow>
                            <TableHead className="w-[50px]"></TableHead>
                            <TableHead>Vendor Name</TableHead>
                            <TableHead>Business Owner</TableHead>
                            <TableHead>Approval info</TableHead>
                            <TableHead>Risk Rating</TableHead>
                            <TableHead className="text-center">Open Risks</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {loading ? (
                            <TableRow>
                                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                                    Loading active vendors...
                                </TableCell>
                            </TableRow>
                        ) : filteredVendors.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                                    No active vendors found matching filters.
                                </TableCell>
                            </TableRow>
                        ) : (
                            filteredVendors.map((vendor) => {
                                const indicator = getRiskIndicator(vendor);
                                const IndicatorIcon = indicator.icon;
                                const ownerName = (typeof vendor.internalOwner === 'object' ? (vendor.internalOwner as any)?.name : null) || 
                                                  (typeof vendor.businessOwnerId === 'object' ? (vendor.businessOwnerId as any)?.name : 'Unassigned');
                                const approvalDate = vendor.statusHistory?.find((h: any) => h.status === 'Approved - Active')?.changedAt;

                                return (
                                    <TableRow key={vendor._id} className="hover:bg-slate-50/50">
                                        <TableCell>
                                            <div className={cn("w-3 h-3 rounded-full", indicator.color)} title={indicator.label} />
                                        </TableCell>
                                        <TableCell className="font-medium">
                                            <div>{vendor.name}</div>
                                            <div className="text-xs text-muted-foreground truncate max-w-[200px]">{vendor.industry}</div>
                                        </TableCell>
                                        <TableCell>{ownerName}</TableCell>
                                        <TableCell>
                                            <div className="text-sm">
                                                {approvalDate ? new Date(approvalDate).toLocaleDateString() : '-'}
                                            </div>
                                            <div className="text-xs text-muted-foreground">Last Approval</div>
                                        </TableCell>
                                        <TableCell>
                                            {vendor.riskTier ? (
                                                <Badge variant="outline" className={cn(
                                                    vendor.riskTier === 'Critical' ? 'border-red-500 text-red-600 bg-red-50' :
                                                        vendor.riskTier === 'High' ? 'border-orange-500 text-orange-600 bg-orange-50' :
                                                            vendor.riskTier === 'Medium' ? 'border-yellow-500 text-yellow-600 bg-yellow-50' :
                                                                'border-green-500 text-green-600 bg-green-50'
                                                )}>
                                                    {vendor.riskTier}
                                                </Badge>
                                            ) : <span className="text-muted-foreground text-sm">-</span>}
                                        </TableCell>
                                        <TableCell className="text-center">
                                            {vendor.openRisksCount && vendor.openRisksCount > 0 ? (
                                                <Badge variant="secondary" className="bg-slate-200 text-slate-800 hover:bg-slate-300">
                                                    {vendor.openRisksCount} Open
                                                </Badge>
                                            ) : (
                                                <span className="text-muted-foreground text-sm">-</span>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => navigate(`/vendors/${vendor._id}`)}
                                                >
                                                    Details
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => navigate(`/risks?vendorId=${vendor._id}&status=open`)}
                                                    className="gap-1 flex"
                                                >
                                                    <ShieldCheck className="h-3 w-3" /> Risks
                                                </Button>
                                                {(user?.role === 'Administrator' || user?.role === 'Risk Manager') && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="gap-1 flex text-blue-600 border-blue-200 hover:bg-blue-50"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setReassessVendor(vendor);
                                                        }}
                                                    >
                                                        <RefreshCw className="h-3 w-3" /> Reassess
                                                    </Button>
                                                )}
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => navigate(`/vendors/${vendor._id}`)}
                                                >
                                                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
            </div>

            {/* Reassessment Dialog */}
            <ReassessmentDateDialog
                isOpen={!!reassessVendor}
                onClose={() => setReassessVendor(null)}
                vendorName={reassessVendor?.name || ''}
                currentReassessmentDate={(reassessVendor as any)?.next_reassessment_due}
                onConfirm={handleReassess}
            />
        </div>
    );
};

export default ActiveVendors;
