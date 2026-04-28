/**
 * =============================================================================
 * Dashboard Page - Role-based dashboard with statistics
 * =============================================================================
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
    Users,
    UserCheck,
    ClipboardList,
    CheckCircle2,
    Clock,
    FileText,
    AlertCircle,
    Activity,
    Shield,
    ShieldAlert,
    BarChart3,
    LayoutDashboard,
    PieChart,
    AlertTriangle
} from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import PageHeader from "../components/PageHeader";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { Separator } from "../components/ui/separator";
import {
    TypographyH2,
    TypographyH3,
    TypographyP,
    TypographyMuted,
    TypographySmall,
    TypographyLarge
} from "../components/ui/typography";
import { Container, Grid, VStack, HStack } from "../components/ui/layout";

import {
    Chart as ChartJS,
    ArcElement,
    Tooltip,
    Legend,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    PointElement,
    LineElement,
    Filler
} from 'chart.js';
import { Doughnut, Bar, Line } from 'react-chartjs-2';

ChartJS.register(
    ArcElement,
    Tooltip,
    Legend,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    PointElement,
    LineElement,
    Filler
);

// Dark mode aware chart defaults
const isDark = () => document.documentElement.classList.contains('dark');
ChartJS.defaults.color = isDark() ? '#a0a0a0' : '#666';
ChartJS.defaults.borderColor = isDark() ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)';

// Update chart colors when theme changes
const observer = new MutationObserver(() => {
    ChartJS.defaults.color = isDark() ? '#a0a0a0' : '#666';
    ChartJS.defaults.borderColor = isDark() ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)';
});
observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

// Stat Card Component
interface StatCardProps {
    icon: React.ReactNode;
    value: number | string;
    label: string;
    className?: string;
    iconClassName?: string;
    link?: string;
}

const StatCard: React.FC<StatCardProps> = ({ icon, value, label, className, iconClassName, link }) => (
    <Card className={`h-full hover:shadow-md transition-shadow ${className}`}>
        <CardContent className="p-6 flex items-center space-x-4">
            <div className={`p-3 rounded-xl bg-opacity-10 ${iconClassName}`}>
                {icon}
            </div>
            <div>
                <TypographyLarge className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">{value}</TypographyLarge>
                <TypographyMuted className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-0">{label}</TypographyMuted>
            </div>
        </CardContent>
        {link && (
            <div className="px-6 pb-4 pt-0">
                <Link to={link} className="text-sm font-medium text-primary hover:underline inline-flex items-center">
                    View Details →
                </Link>
            </div>
        )}
    </Card>
);

// Risk Badge Component
const RiskBadge: React.FC<{ tier: string }> = ({ tier }) => {
    const variants: Record<string, "destructive" | "default" | "secondary" | "outline"> = {
        Critical: "destructive",
        High: "destructive", // Using destructive for High too, or could add custom variant
        Medium: "default",   // Blueish
        Low: "secondary"     // Greyish/Greenish depending on theme, using secondary for now
    };

    // Custom styling for specific badge colors if needed beyond standard variants
    let className = "";
    if (tier === 'Low') className = "bg-green-100 text-green-800 hover:bg-green-200 border-green-200";
    if (tier === 'Medium') className = "bg-blue-100 text-blue-800 hover:bg-blue-200 border-blue-200";
    if (tier === 'High') className = "bg-orange-100 text-orange-800 hover:bg-orange-200 border-orange-200";
    if (tier === 'Critical') className = "bg-red-100 text-red-800 hover:bg-red-200 border-red-200";

    return <Badge variant="outline" className={`border ${className}`}>{tier}</Badge>;
};

// Status Badge Component
const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
    let className = "bg-slate-100 text-slate-800 border-slate-200"; // Draft/Default

    if (status === 'Sent') className = "bg-blue-50 text-blue-700 border-blue-200";
    if (status === 'In Progress') className = "bg-amber-50 text-amber-700 border-amber-200";
    if (status === 'Submitted') className = "bg-indigo-50 text-indigo-700 border-indigo-200";
    if (status === 'Under Review') className = "bg-purple-50 text-purple-700 border-purple-200";
    if (status === 'Approved' || status === 'Completed') className = "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (status === 'Rejected') className = "bg-rose-50 text-rose-700 border-rose-200";

    return <Badge variant="outline" className={`border ${className}`}>{status}</Badge>;
};

import ExecutiveSummary from '../components/ExecutiveSummary';
import RiskHeatMap from '../components/RiskHeatMap';
import { ActionableAssessmentsWidget } from '../components/dashboard/ActionableAssessmentsWidget';
import ActivityFeed from '../components/dashboard/ActivityFeed';

const Dashboard: React.FC = () => {
    const { user } = useAuth();
    const [data, setData] = useState<any>(null);
    const [assessments, setAssessments] = useState<any[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [assessmentsLoading, setAssessmentsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');
    const [viewMode, setViewMode] = useState<'operational' | 'executive'>('operational');

    useEffect(() => {
        if (user?.isSuperAdmin) {
            window.location.href = '/super-admin';
            return;
        }

        const fetchDashboard = async () => {
            try {
                const response = await api.get('/dashboard');
                setData(response.data.data);
            } catch (err) {
                setError('Failed to load dashboard data');
            } finally {
                setLoading(false);
            }
        };

        const fetchAssessments = async () => {
            try {
                // Fetch all assessments to filter in widget. 
                // In a real app, might want a specific endpoint or pagination.
                const response = await api.get('/assessments');
                setAssessments(response.data.data);
            } catch (err) {
                console.error('Failed to load assessments for widget', err);
            } finally {
                setAssessmentsLoading(false);
            }
        };

        fetchDashboard();
        fetchAssessments();
    }, []);

    if (loading) {
        return (
            <div className="flex justify-center items-center h-screen">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
        );
    }

    if (error) {
        return (
            <Container className="py-6">
                <div className="p-4 rounded-md bg-destructive/15 text-destructive border border-destructive/20 flex items-center">
                    <AlertCircle className="w-5 h-5 mr-2" />
                    {error}
                </div>
            </Container>
        );
    }

    if (!user) return null;

    // Shared Header Layout for consistency
    const DashboardHeader = ({ title, subtitle, actions }: any) => (
        <Container className="py-6">
            <HStack justify="between" align="center" wrap gap={4}>
                <PageHeader
                    title={title}
                    subtitle={subtitle}
                    breadcrumbs={[{ label: 'Home' }, { label: 'Dashboard' }]}
                />
                {actions && (
                    <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
                        {actions}
                    </div>
                )}
            </HStack>
        </Container>
    );

    // Admin Dashboard
    if (user.role === 'Administrator') {
        return (
            <div className="h-full overflow-hidden flex flex-col">
                <DashboardHeader
                    title={viewMode === 'executive' ? "Executive Overview" : "Admin Dashboard"}
                    subtitle={`Welcome back, ${user.name}`}
                    actions={
                        <>
                            <Button
                                variant={viewMode === 'operational' ? 'default' : 'ghost'}
                                size="sm"
                                className="h-8 text-xs font-medium"
                                onClick={() => setViewMode('operational')}
                            >
                                <LayoutDashboard className="w-3.5 h-3.5 mr-1.5" />
                                Operational
                            </Button>
                            <Button
                                variant={viewMode === 'executive' ? 'default' : 'ghost'}
                                size="sm"
                                className="h-8 text-xs font-medium"
                                onClick={() => setViewMode('executive')}
                            >
                                <PieChart className="w-3.5 h-3.5 mr-1.5" />
                                Executive
                            </Button>
                        </>
                    }
                />

                <div className="flex-1 overflow-y-auto">
                    <Container className="pb-8">
                        {viewMode === 'executive' ? (
                            <VStack gap={6} className="animate-in fade-in duration-300">
                                {/* Executive Summary Tiles */}
                                {data?.vendors && data.vendors.executiveSummary && (
                                    <ExecutiveSummary data={data.vendors.executiveSummary} />
                                )}

                                {/* Risk Heat Map */}
                                <Grid cols={2} gap={6}>
                                    {data?.vendors && data.vendors.heatMapData ? (
                                        <RiskHeatMap data={data.vendors.heatMapData} />
                                    ) : (
                                        <Card className="col-span-2 p-8 text-center text-muted-foreground">
                                            No assessment data available for Heat Map
                                        </Card>
                                    )}

                                    {/* Reuse Risk Trend Chart for Executive View */}
                                    <Card>
                                        <CardHeader>
                                            <CardTitle>Risk Trends (90 Days)</CardTitle>
                                        </CardHeader>
                                        <CardContent className="h-[400px]">
                                            <Line
                                                data={{
                                                    labels: data?.assessments?.riskTrend?.map((i: any) => `Week ${i._id}`) || [],
                                                    datasets: [{
                                                        label: 'High/Critical Risks',
                                                        data: data?.assessments?.riskTrend?.map((i: any) => i.count) || [],
                                                        borderColor: '#ef4444',
                                                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                                        fill: true,
                                                        tension: 0.4
                                                    }]
                                                }}
                                                options={{
                                                    responsive: true,
                                                    maintainAspectRatio: false,
                                                    plugins: { legend: { display: false } },
                                                    scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
                                                }}
                                            />
                                        </CardContent>
                                    </Card>
                                </Grid>
                            </VStack>
                        ) : (
                            <VStack gap={6}>
                                {/* Operational View (Original Content) */}

                                {/* My Pending Tasks */}
                                {data?.myPendingTasks?.length > 0 && (
                                    <Card className="border-primary/20 shadow-md">
                                        <CardHeader className="bg-primary/5 border-b border-primary/10 flex flex-row items-center justify-between pb-4">
                                            <div className="space-y-1">
                                                <CardTitle className="tracking-tight">
                                                    <TypographyH3 className="text-lg font-semibold text-primary">My Pending Tasks</TypographyH3>
                                                </CardTitle>
                                                <CardDescription>
                                                    <TypographyMuted>Tasks requiring your immediate attention</TypographyMuted>
                                                </CardDescription>
                                            </div>
                                            <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20">{data.myPendingTasks.length} Pending</Badge>
                                        </CardHeader>
                                        <CardContent className="p-0">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead>Assessment</TableHead>
                                                        <TableHead>Vendor</TableHead>
                                                        <TableHead>Status</TableHead>
                                                        <TableHead>Due Date</TableHead>
                                                        <TableHead>Action</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {data.myPendingTasks.map((task: any) => (
                                                        <TableRow key={task._id}>
                                                            <TableCell className="font-medium">
                                                                <Link to={`/assessments/${task._id}`} className="hover:underline text-primary">
                                                                    {task.name || task.questionnaireId?.title}
                                                                </Link>
                                                            </TableCell>
                                                            <TableCell>{task.vendorId?.name}</TableCell>
                                                            <TableCell><StatusBadge status={task.status} /></TableCell>
                                                            <TableCell className={new Date(task.dueDate) < new Date() ? 'text-destructive font-medium' : ''}>
                                                                {new Date(task.dueDate).toLocaleDateString()}
                                                            </TableCell>
                                                            <TableCell>
                                                                <Link to={`/assessments/${task._id}`}>
                                                                    <Button size="sm">{task.status === 'In Progress' ? 'Continue' : task.status === 'Sent' ? 'View Status' : 'Start Assessment'}</Button>
                                                                </Link>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </CardContent>
                                    </Card>
                                )}

                                {/* Charts / Lists Grid */}
                                <Grid cols={2} gap={6}>
                                    <Card>
                                        <CardHeader>
                                            <CardTitle>Vendors by Risk Tier</CardTitle>
                                        </CardHeader>
                                        <CardContent className="flex justify-center h-[300px]">
                                            <Doughnut
                                                data={{
                                                    labels: data?.vendors?.byRisk?.map((i: any) => i._id || 'Unrated') || [],
                                                    datasets: [{
                                                        data: data?.vendors?.byRisk?.map((i: any) => i.count) || [],
                                                        backgroundColor: [
                                                            '#DC2626', // Critical (Red)
                                                            '#F97316', // High (Orange)
                                                            '#FCD34D', // Medium (Yellow)
                                                            '#5CF2C2', // Low (Teal)
                                                            '#1A2B24'  // Default/Unrated
                                                        ],
                                                        borderWidth: 0
                                                    }]
                                                }}
                                                options={{
                                                    responsive: true,
                                                    maintainAspectRatio: false,
                                                    plugins: {
                                                        legend: { position: 'right' }
                                                    }
                                                }}
                                            />
                                        </CardContent>
                                    </Card>
                                    <Card>
                                        <CardHeader>
                                            <CardTitle>Assessments by Status</CardTitle>
                                        </CardHeader>
                                        <CardContent className="h-[300px]">
                                            <Bar
                                                data={{
                                                    labels: data?.assessments?.byStatus?.map((i: any) => i._id) || [],
                                                    datasets: [{
                                                        label: 'Count',
                                                        data: data?.assessments?.byStatus?.map((i: any) => i.count) || [],
                                                        backgroundColor: '#5CF2C2',
                                                        borderRadius: 4
                                                    }]
                                                }}
                                                options={{
                                                    responsive: true,
                                                    maintainAspectRatio: false,
                                                    plugins: { legend: { display: false } },
                                                    scales: {
                                                        y: { beginAtZero: true, ticks: { precision: 0 } }
                                                    }
                                                }}
                                            />
                                        </CardContent>
                                    </Card>
                                </Grid>

                                <Grid cols={2} gap={6}>
                                    <Card>
                                        <CardHeader>
                                            <CardTitle>Assessor Workload</CardTitle>
                                        </CardHeader>
                                        <CardContent className="h-[300px]">
                                            <Bar
                                                data={{
                                                    labels: data?.assessments?.workload?.map((i: any) => i.name) || [],
                                                    datasets: [{
                                                        label: 'Active Assessments',
                                                        data: data?.assessments?.workload?.map((i: any) => i.count) || [],
                                                        backgroundColor: '#5CF2C2',
                                                        borderRadius: 4
                                                    }]
                                                }}
                                                options={{
                                                    indexAxis: 'y',
                                                    responsive: true,
                                                    maintainAspectRatio: false,
                                                    plugins: { legend: { display: false } },
                                                    scales: { x: { beginAtZero: true, ticks: { precision: 0 } } }
                                                }}
                                            />
                                        </CardContent>
                                    </Card>

                                    <Card>
                                        <CardHeader>
                                            <CardTitle>Risk Flags (Weekly Trend)</CardTitle>
                                        </CardHeader>
                                        <CardContent className="h-[300px]">
                                            <Line
                                                data={{
                                                    labels: data?.assessments?.riskTrend?.map((i: any) => `Week ${i._id}`) || [],
                                                    datasets: [{
                                                        label: 'High/Critical Risks',
                                                        data: data?.assessments?.riskTrend?.map((i: any) => i.count) || [],
                                                        borderColor: '#ef4444',
                                                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                                        fill: true,
                                                        tension: 0.4
                                                    }]
                                                }}
                                                options={{
                                                    responsive: true,
                                                    maintainAspectRatio: false,
                                                    plugins: { legend: { display: false } },
                                                    scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
                                                }}
                                            />
                                        </CardContent>
                                    </Card>
                                </Grid>

                                <Grid cols={2} gap={6}>
                                    <Card>
                                        <CardHeader>
                                            <CardTitle>Vendors by Industry</CardTitle>
                                        </CardHeader>
                                        <CardContent className="flex justify-center h-[300px]">
                                            <Doughnut
                                                data={{
                                                    labels: data?.vendors?.byIndustry?.map((i: any) => i._id) || [],
                                                    datasets: [{
                                                        data: data?.vendors?.byIndustry?.map((i: any) => i.count) || [],
                                                        backgroundColor: [
                                                            '#5CF2C2', '#34D399', '#10B981', '#059669', '#047857',
                                                            '#FCD34D', '#FBBF24', '#F59E0B', '#D97706', '#B45309'
                                                        ],
                                                        borderWidth: 0
                                                    }]
                                                }}
                                                options={{
                                                    responsive: true,
                                                    maintainAspectRatio: false,
                                                    plugins: { legend: { position: 'right' } }
                                                }}
                                            />
                                        </CardContent>
                                    </Card>

                                    <Card>
                                        <CardHeader>
                                            <CardTitle>Vendors by Internal Owner</CardTitle>
                                        </CardHeader>
                                        <CardContent className="h-[300px]">
                                            <Bar
                                                data={{
                                                    labels: data?.vendors?.byOwner?.map((i: any) => i.name) || [],
                                                    datasets: [{
                                                        label: 'Managed Vendors',
                                                        data: data?.vendors?.byOwner?.map((i: any) => i.count) || [],
                                                        backgroundColor: '#5CF2C2',
                                                        borderRadius: 4
                                                    }]
                                                }}
                                                options={{
                                                    indexAxis: 'y',
                                                    responsive: true,
                                                    maintainAspectRatio: false,
                                                    plugins: { legend: { display: false } },
                                                    scales: { x: { beginAtZero: true, ticks: { precision: 0 } } }
                                                }}
                                            />
                                        </CardContent>
                                    </Card>
                                </Grid>

                                {/* ===== LIFECYCLE METRICS ===== */}

                                {/* Live Vendor Summary Widget */}
                                <Separator />
                                <div className="flex items-center gap-2">
                                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                                    <TypographyH3 className="text-lg font-semibold">Live Vendor Summary</TypographyH3>
                                </div>
                                <Grid cols={3} gap={4}>
                                    <StatCard
                                        icon={<CheckCircle2 className="w-6 h-6 text-emerald-600" />}
                                        value={data?.liveVendorSummary?.activeVendorCount || 0}
                                        label="Active Vendors"
                                        iconClassName="bg-emerald-50 dark:bg-emerald-950/50"
                                        link="/active-vendors"
                                    />
                                    <StatCard
                                        icon={<ShieldAlert className="w-6 h-6 text-orange-600" />}
                                        value={data?.liveVendorSummary?.openRisksForActive || 0}
                                        label="Open Risks (Active)"
                                        iconClassName="bg-orange-50 dark:bg-orange-950/50"
                                        link="/risks"
                                    />
                                    <StatCard
                                        icon={<Clock className="w-6 h-6 text-amber-600" />}
                                        value={data?.liveVendorSummary?.pendingRemediationCount || 0}
                                        label="Pending Remediation"
                                        iconClassName="bg-amber-50 dark:bg-amber-950/50"
                                    />
                                </Grid>

                                {/* Vendor Status Distribution + Approval Metrics */}
                                <Grid cols={2} gap={6}>
                                    <Card>
                                        <CardHeader>
                                            <CardTitle>Vendor Status Distribution</CardTitle>
                                            <CardDescription>Vendors across lifecycle stages</CardDescription>
                                        </CardHeader>
                                        <CardContent className="flex justify-center h-[300px]">
                                            <Doughnut
                                                data={{
                                                    labels: data?.vendors?.byStatus?.map((i: any) => i._id || 'Unknown') || [],
                                                    datasets: [{
                                                        data: data?.vendors?.byStatus?.map((i: any) => i.count) || [],
                                                        backgroundColor: [
                                                            '#FCD34D', // Pending Onboarding – amber/yellow
                                                            '#34D399', // In Assessment – light teal
                                                            '#5CF2C2', // Pending Approval – brand teal
                                                            '#059669', // Approved - Active – deep green
                                                            '#DC2626', // Rejected – red
                                                            '#1A2B24'  // Offboarded – gray/dark
                                                        ],
                                                        borderWidth: 0
                                                    }]
                                                }}
                                                options={{
                                                    responsive: true,
                                                    maintainAspectRatio: false,
                                                    plugins: { legend: { position: 'right' } }
                                                }}
                                            />
                                        </CardContent>
                                    </Card>

                                    <Card>
                                        <CardHeader>
                                            <CardTitle>Assessment Approval Metrics</CardTitle>
                                            <CardDescription>Approval workflow performance</CardDescription>
                                        </CardHeader>
                                        <CardContent className="space-y-6 pt-2">
                                            <div className="flex items-center justify-between p-4 rounded-lg bg-blue-50/60 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900">
                                                <div>
                                                    <TypographyMuted className="text-xs font-medium uppercase tracking-wider text-blue-600 dark:text-blue-400">Avg. Approval Time</TypographyMuted>
                                                    <TypographyLarge className="text-2xl font-bold text-blue-700 dark:text-blue-300 mt-1">
                                                        {data?.approvalMetrics?.avgApprovalTimeDays || 0} <span className="text-sm font-normal">days</span>
                                                    </TypographyLarge>
                                                </div>
                                                <Clock className="w-8 h-8 text-blue-400" />
                                            </div>
                                            <div className="flex items-center justify-between p-4 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900">
                                                <div>
                                                    <TypographyMuted className="text-xs font-medium uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Approval Rate</TypographyMuted>
                                                    <TypographyLarge className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
                                                        {data?.approvalMetrics?.approvalRate || 0}%
                                                    </TypographyLarge>
                                                </div>
                                                <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                                            </div>
                                            <div className="flex items-center justify-between p-4 rounded-lg bg-amber-50/60 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900">
                                                <div>
                                                    <TypographyMuted className="text-xs font-medium uppercase tracking-wider text-amber-600 dark:text-amber-400">Approved w/ Conditions</TypographyMuted>
                                                    <TypographyLarge className="text-2xl font-bold text-amber-700 dark:text-amber-300 mt-1">
                                                        {data?.approvalMetrics?.conditionalCount || 0}
                                                    </TypographyLarge>
                                                </div>
                                                <AlertTriangle className="w-8 h-8 text-amber-400" />
                                            </div>
                                        </CardContent>
                                    </Card>
                                </Grid>

                                {/* Risk Analytics Section */}
                                {data?.risks && (
                                    <>
                                        <Separator />
                                        <div className="flex items-center gap-2">
                                            <ShieldAlert className="h-5 w-5 text-orange-600" />
                                            <TypographyH3 className="text-lg font-semibold">Risk Analytics</TypographyH3>
                                        </div>

                                        <Grid cols={4} gap={4}>
                                            <StatCard
                                                icon={<ShieldAlert className="w-6 h-6 text-orange-600" />}
                                                value={data.risks.totalRisks || 0}
                                                label="Total Risks"
                                                iconClassName="bg-orange-50 dark:bg-orange-950/50"
                                                link="/risks"
                                            />
                                            <StatCard
                                                icon={<AlertTriangle className="w-6 h-6 text-red-600" />}
                                                value={data.risks.openRisks || 0}
                                                label="Open Risks"
                                                iconClassName="bg-red-50 dark:bg-red-950/50"
                                            />
                                            <StatCard
                                                icon={<Clock className="w-6 h-6 text-amber-600" />}
                                                value={data.risks.overdueCount || 0}
                                                label="Overdue"
                                                iconClassName="bg-amber-50 dark:bg-amber-950/50"
                                            />
                                            <StatCard
                                                icon={<Activity className="w-6 h-6 text-blue-600" />}
                                                value={data.risks.avgRiskScore || 0}
                                                label="Avg Risk Score"
                                                iconClassName="bg-blue-50 dark:bg-blue-950/50"
                                            />
                                        </Grid>

                                        <Grid cols={2} gap={6}>
                                            <Card>
                                                <CardHeader>
                                                    <CardTitle>Risks by Type</CardTitle>
                                                </CardHeader>
                                                <CardContent className="flex justify-center h-[300px]">
                                                    <Doughnut
                                                        data={{
                                                            labels: data.risks.byType?.map((i: any) => i._id || 'Unknown') || [],
                                                            datasets: [{
                                                                data: data.risks.byType?.map((i: any) => i.count) || [],
                                                                backgroundColor: [
                                                                    '#DC2626', '#EA580C', '#D97706', '#CA8A04', '#65A30D',
                                                                    '#16A34A', '#0D9488', '#0891B2', '#2563EB', '#7C3AED'
                                                                ],
                                                                borderWidth: 0
                                                            }]
                                                        }}
                                                        options={{
                                                            responsive: true,
                                                            maintainAspectRatio: false,
                                                            plugins: { legend: { position: 'right' } }
                                                        }}
                                                    />
                                                </CardContent>
                                            </Card>

                                            <Card>
                                                <CardHeader>
                                                    <CardTitle>Risks by Priority</CardTitle>
                                                </CardHeader>
                                                <CardContent className="h-[300px]">
                                                    <Bar
                                                        data={{
                                                            labels: data.risks.byPriority?.map((i: any) => i._id || 'None') || [],
                                                            datasets: [{
                                                                label: 'Count',
                                                                data: data.risks.byPriority?.map((i: any) => i.count) || [],
                                                                backgroundColor: (context: any) => {
                                                                    const colors: Record<string, string> = {
                                                                        'Critical': '#DC2626',
                                                                        'High': '#F97316',
                                                                        'Medium': '#FCD34D',
                                                                        'Low': '#5CF2C2'
                                                                    };
                                                                    const label = data.risks.byPriority?.[context.dataIndex]?._id;
                                                                    return colors[label] || '#5CF2C2';
                                                                },
                                                                borderRadius: 4
                                                            }]
                                                        }}
                                                        options={{
                                                            responsive: true,
                                                            maintainAspectRatio: false,
                                                            plugins: { legend: { display: false } },
                                                            scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
                                                        }}
                                                    />
                                                </CardContent>
                                            </Card>
                                        </Grid>

                                        {/* Recent Critical Risks Table */}
                                        {data.risks.recentCritical?.length > 0 && (
                                            <Card>
                                                <CardHeader className="flex flex-row items-center justify-between">
                                                    <CardTitle className="text-base">Recent Critical/High Risks</CardTitle>
                                                    <Link to="/risks?priority=Critical,High">
                                                        <Button variant="outline" size="sm">View All</Button>
                                                    </Link>
                                                </CardHeader>
                                                <CardContent className="p-0">
                                                    <Table>
                                                        <TableHeader>
                                                            <TableRow>
                                                                <TableHead>Risk</TableHead>
                                                                <TableHead>Vendor</TableHead>
                                                                <TableHead>Priority</TableHead>
                                                                <TableHead>Score</TableHead>
                                                                <TableHead>Stage</TableHead>
                                                            </TableRow>
                                                        </TableHeader>
                                                        <TableBody>
                                                            {data.risks.recentCritical.map((risk: any) => (
                                                                <TableRow key={risk._id}>
                                                                    <TableCell className="font-medium">
                                                                        <Link to={`/risks/${risk._id}`} className="hover:underline text-primary">
                                                                            {risk.title}
                                                                        </Link>
                                                                    </TableCell>
                                                                    <TableCell>{risk.vendor}</TableCell>
                                                                    <TableCell>
                                                                        <Badge variant="outline" className={risk.priority === 'Critical' ? 'bg-red-100 text-red-800 border-red-200' : 'bg-orange-100 text-orange-800 border-orange-200'}>
                                                                            {risk.priority}
                                                                        </Badge>
                                                                    </TableCell>
                                                                    <TableCell>
                                                                        <span className={`font-medium ${risk.riskScore >= 15 ? 'text-red-600' : risk.riskScore >= 10 ? 'text-orange-600' : 'text-amber-600'}`}>
                                                                            {risk.riskScore}
                                                                        </span>
                                                                    </TableCell>
                                                                    <TableCell className="capitalize">
                                                                        {risk.stage?.replace(/_/g, ' ')}
                                                                    </TableCell>
                                                                </TableRow>
                                                            ))}
                                                        </TableBody>
                                                    </Table>
                                                </CardContent>
                                            </Card>
                                        )}
                                    </>
                                )}

                                {/* Recent Activity Feed */}
                                <Separator />
                                <ActivityFeed />
                            </VStack>
                        )}
                    </Container>
                </div >
            </div >
        );
    }


    // Risk Manager Dashboard
    if (user.role === 'Risk Manager') {
        return (
            <div className="h-full overflow-hidden flex flex-col">
                <DashboardHeader
                    title="Risk Manager Dashboard"
                    subtitle={`Welcome, ${user.name}`}
                />

                <div className="flex-1 overflow-y-auto">
                    <Container className="pb-8">
                        <VStack gap={6}>
                            {data?.myPendingTasks?.length > 0 && (
                                <Card className="border-primary/20 shadow-md">
                                    <CardHeader className="bg-primary/5 border-b border-primary/10 flex flex-row items-center justify-between pb-4">
                                        <div className="space-y-1">
                                            <CardTitle className="text-lg font-semibold text-primary">My Pending Tasks</CardTitle>
                                            <CardDescription>Tasks requiring your immediate attention</CardDescription>
                                        </div>
                                        <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20">{data.myPendingTasks.length} Pending</Badge>
                                    </CardHeader>
                                    <CardContent className="p-0">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>Assessment</TableHead>
                                                    <TableHead>Vendor</TableHead>
                                                    <TableHead>Status</TableHead>
                                                    <TableHead>Due Date</TableHead>
                                                    <TableHead>Action</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {data.myPendingTasks.map((task: any) => (
                                                    <TableRow key={task._id}>
                                                        <TableCell className="font-medium">
                                                            <Link to={`/assessments/${task._id}`} className="hover:underline text-primary">
                                                                {task.name || task.questionnaireId?.title}
                                                            </Link>
                                                        </TableCell>
                                                        <TableCell>{task.vendorId?.name}</TableCell>
                                                        <TableCell><StatusBadge status={task.status} /></TableCell>
                                                        <TableCell className={new Date(task.dueDate) < new Date() ? 'text-destructive font-medium' : ''}>
                                                            {new Date(task.dueDate).toLocaleDateString()}
                                                        </TableCell>
                                                        <TableCell>
                                                            <Link to={`/assessments/${task._id}`}>
                                                                <Button size="sm">
                                                                    {task.status === 'In Progress' ? 'Continue' : task.status === 'Under Review' ? 'Review' : 'Start Assessment'}
                                                                </Button>
                                                            </Link>
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </CardContent>
                                </Card>
                            )}

                            <Grid cols={4} gap={4}>
                                <StatCard icon={<UserCheck className="w-6 h-6 text-blue-600" />} value={data?.vendors?.total || 0} label="Total Vendors" iconClassName="bg-blue-50 dark:bg-blue-950/50" link="/vendors" />
                                <StatCard icon={<ClipboardList className="w-6 h-6 text-indigo-600" />} value={data?.assessments?.total || 0} label="Total Assessments" iconClassName="bg-indigo-50" link="/assessments" />
                                <StatCard icon={<Clock className="w-6 h-6 text-amber-600" />} value={data?.assessments?.pendingReviews || 0} label="Pending Reviews" iconClassName="bg-amber-50 dark:bg-amber-950/50" />
                                <StatCard icon={<FileText className="w-6 h-6 text-emerald-600" />} value={data?.assessments?.myAssessments || 0} label="My Assessments" iconClassName="bg-emerald-50 dark:bg-emerald-950/50" />
                            </Grid>

                            <Grid cols={2} gap={6}>
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Vendors by Risk Tier</CardTitle>
                                    </CardHeader>
                                    <CardContent className="flex justify-center h-[300px]">
                                        <Doughnut
                                            data={{
                                                labels: data?.vendors?.byRisk?.map((i: any) => i._id || 'Unassigned') || [],
                                                datasets: [{
                                                    data: data?.vendors?.byRisk?.map((i: any) => i.count) || [],
                                                    backgroundColor: (data?.vendors?.byRisk || []).map((i: any) => {
                                                        const colors: Record<string, string> = {
                                                            'Critical': '#ef4444',
                                                            'High': '#f97316',
                                                            'Medium': '#3b82f6',
                                                            'Low': '#10b981',
                                                            'Unassigned': '#94a3b8'
                                                        };
                                                        return colors[i._id] || '#94a3b8';
                                                    }),
                                                    borderWidth: 0
                                                }]
                                            }}
                                            options={{
                                                responsive: true,
                                                maintainAspectRatio: false,
                                                plugins: { legend: { position: 'right' } }
                                            }}
                                        />
                                    </CardContent>
                                </Card>
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Assessments by Status</CardTitle>
                                    </CardHeader>
                                    <CardContent className="h-[300px]">
                                        <Bar
                                            data={{
                                                labels: data?.assessments?.byStatus?.map((i: any) => i._id) || [],
                                                datasets: [{
                                                    label: 'Count',
                                                    data: data?.assessments?.byStatus?.map((i: any) => i.count) || [],
                                                    backgroundColor: '#6366f1',
                                                    borderRadius: 4
                                                }]
                                            }}
                                            options={{
                                                responsive: true,
                                                maintainAspectRatio: false,
                                                plugins: { legend: { display: false } },
                                                scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
                                            }}
                                        />
                                    </CardContent>
                                </Card>
                            </Grid>
                        </VStack>
                    </Container>
                </div>
            </div>
        );
    }

    // Vendor Dashboard
    if (user.role === 'Vendor') {
        return (
            <div className="h-full overflow-hidden flex flex-col">
                <DashboardHeader
                    title="Vendor Portal"
                    subtitle={`Welcome, ${user.name}`}
                />

                <div className="flex-1 overflow-y-auto">
                    <Container className="pb-8">
                        <VStack gap={6}>
                            <Grid cols={3} gap={4}>
                                <StatCard icon={<ClipboardList className="w-6 h-6 text-blue-600" />} value={data?.assessments?.total || 0} label="Total Assessments" iconClassName="bg-blue-50 dark:bg-blue-950/50" />
                                <StatCard icon={<Clock className="w-6 h-6 text-amber-600" />} value={data?.assessments?.pending || 0} label="Pending" iconClassName="bg-amber-50 dark:bg-amber-950/50" />
                                <StatCard icon={<CheckCircle2 className="w-6 h-6 text-emerald-600" />} value={data?.assessments?.completed || 0} label="Completed" iconClassName="bg-emerald-50 dark:bg-emerald-950/50" />
                            </Grid>

                            <Card>
                                <CardHeader>
                                    <CardTitle>Your Assessments</CardTitle>
                                </CardHeader>
                                <CardContent className="p-0">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Assessment</TableHead>
                                                <TableHead>Status</TableHead>
                                                <TableHead>Due Date</TableHead>
                                                <TableHead>Action</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {data?.assessments?.list?.map((assessment: any) => (
                                                <TableRow key={assessment._id}>
                                                    <TableCell className="font-medium">
                                                        <Link to={`/assessments/${assessment._id}`} state={{ from: 'dashboard' }} className="hover:underline text-primary">
                                                            {assessment.name}
                                                        </Link>
                                                    </TableCell>
                                                    <TableCell><StatusBadge status={assessment.status} /></TableCell>
                                                    <TableCell>{new Date(assessment.dueDate).toLocaleDateString()}</TableCell>
                                                    <TableCell>
                                                        <Link to={`/assessments/${assessment._id}`} state={{ from: 'dashboard' }}>
                                                            <Button size="sm">View</Button>
                                                        </Link>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </CardContent>
                            </Card>
                        </VStack>
                    </Container>
                </div>
            </div>
        );
    }

    // Business Owner Dashboard
    if (user.role === 'Business Owner') {
        return (
            <div className="h-full overflow-hidden flex flex-col">
                <DashboardHeader
                    title="Business Owner Dashboard"
                    subtitle={`Welcome, ${user.name}`}
                />

                <div className="flex-1 overflow-y-auto">
                    <Container className="pb-8">
                        <VStack gap={6}>
                            {/* Action Required Banner - only when pending tasks exist */}
                            {data?.myPendingTasks?.length > 0 && (
                                <div className="bg-blue-50 border border-blue-200 text-blue-800 px-4 py-3 rounded-md flex items-center" role="alert">
                                    <ClipboardList className="w-5 h-5 mr-2" />
                                    <p className="font-medium text-sm">Action Required: Please complete the Inherent Risk Assessments below to start the vendor onboarding process.</p>
                                </div>
                            )}

                            {/* Pending Inherent Risk Assessments */}
                            <Card className="border-primary/20 shadow-md">
                                <CardHeader className="bg-primary/5 border-b border-primary/10 flex flex-row items-center justify-between pb-4">
                                    <div className="space-y-1">
                                        <CardTitle className="text-lg font-semibold text-primary">My Pending Inherent Risk Assessments</CardTitle>
                                    </div>
                                    <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20">{data?.myPendingTasks?.length || 0} Pending</Badge>
                                </CardHeader>
                                <CardContent className="p-0">
                                    {data?.myPendingTasks?.length > 0 ? (
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>Assessment</TableHead>
                                                    <TableHead>Vendor</TableHead>
                                                    <TableHead>Status</TableHead>
                                                    <TableHead>Due Date</TableHead>
                                                    <TableHead>Action</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {data.myPendingTasks.map((task: any) => (
                                                    <TableRow key={task._id}>
                                                        <TableCell className="font-medium">
                                                            <Link to={`/assessments/${task._id}`} className="hover:underline text-primary">
                                                                {task.name || task.questionnaireId?.title}
                                                            </Link>
                                                        </TableCell>
                                                        <TableCell>{task.vendorId?.name}</TableCell>
                                                        <TableCell><StatusBadge status={task.status} /></TableCell>
                                                        <TableCell className={new Date(task.dueDate) < new Date() ? 'text-destructive font-medium' : ''}>
                                                            {new Date(task.dueDate).toLocaleDateString()}
                                                        </TableCell>
                                                        <TableCell>
                                                            <Link to={`/assessments/${task._id}`}>
                                                                <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700">
                                                                    {task.status === 'In Progress' ? 'Continue Assessment' : 'Start Assessment'}
                                                                </Button>
                                                            </Link>
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    ) : (
                                        <div className="text-center p-8 text-muted-foreground">
                                            <CheckCircle2 className="w-10 h-10 mb-2 mx-auto text-emerald-500" />
                                            <p>No pending assessments. You're all caught up!</p>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Awaiting Vendor Response Section */}
                            {data?.myAwaitingVendor?.length > 0 && (
                                <Card className="border-amber-200 shadow-md">
                                    <CardHeader className="bg-amber-50 border-b border-amber-100 flex flex-row items-center justify-between pb-4">
                                        <div className="space-y-1">
                                            <CardTitle className="text-lg font-semibold text-amber-700">Awaiting Vendor Response</CardTitle>
                                            <CardDescription>Inherent risk completed — waiting for vendor to fill questionnaire</CardDescription>
                                        </div>
                                        <Badge variant="secondary" className="bg-amber-100 text-amber-700 hover:bg-amber-200">{data.myAwaitingVendor.length} Awaiting</Badge>
                                    </CardHeader>
                                    <CardContent className="p-0">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>Assessment</TableHead>
                                                    <TableHead>Vendor</TableHead>
                                                    <TableHead>Stage</TableHead>
                                                    <TableHead>Due Date</TableHead>
                                                    <TableHead>Action</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {data.myAwaitingVendor.map((task: any) => (
                                                    <TableRow key={task._id}>
                                                        <TableCell className="font-medium">
                                                            <Link to={`/assessments/${task._id}`} className="hover:underline text-primary">
                                                                {task.name || task.questionnaireId?.title}
                                                            </Link>
                                                        </TableCell>
                                                        <TableCell>{task.vendorId?.name}</TableCell>
                                                        <TableCell><Badge variant="outline" className="border bg-blue-50 text-blue-700 border-blue-200">Vendor Questionnaire</Badge></TableCell>
                                                        <TableCell className={new Date(task.dueDate) < new Date() ? 'text-destructive font-medium' : ''}>
                                                            {new Date(task.dueDate).toLocaleDateString()}
                                                        </TableCell>
                                                        <TableCell>
                                                            <Link to={`/assessments/${task._id}`}>
                                                                <Button size="sm" variant="outline">View Details</Button>
                                                            </Link>
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </CardContent>
                                </Card>
                            )}

                            <Grid cols={3} gap={4}>
                                <StatCard icon={<Clock className="w-6 h-6 text-amber-600" />} value={data?.myPendingTasks?.length || 0} label="Pending My Action" iconClassName="bg-amber-50 dark:bg-amber-950/50" />
                                <StatCard icon={<Activity className="w-6 h-6 text-blue-600" />} value={data?.myAwaitingVendor?.length || 0} label="Awaiting Vendor" iconClassName="bg-blue-50 dark:bg-blue-950/50" />
                                <StatCard icon={<CheckCircle2 className="w-6 h-6 text-emerald-600" />} value={data?.myCompletedTasks || 0} label="Completed" iconClassName="bg-emerald-50 dark:bg-emerald-950/50" />
                            </Grid>
                        </VStack>
                    </Container>
                </div>
            </div>
        );
    }

    // Assessor & Reviewer Dashboard
    if (user.role === 'Assessor' || user.role === 'Reviewer') {
        return (
            <div className="h-full overflow-hidden flex flex-col">
                <DashboardHeader
                    title={`${user.role} Dashboard`}
                    subtitle={`Welcome, ${user.name}`}
                />

                <div className="flex-1 overflow-y-auto">
                    <Container className="pb-8">
                        <VStack gap={6}>

                            <Card className="border-primary/20 shadow-md">
                                <CardHeader className="bg-primary/5 border-b border-primary/10 flex flex-row items-center justify-between pb-4">
                                    <div className="space-y-1">
                                        <CardTitle className="text-lg font-semibold text-primary">My Pending Reviews</CardTitle>
                                    </div>
                                    <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20">{data?.myPendingTasks?.length || 0} Pending</Badge>
                                </CardHeader>
                                <CardContent className="p-0">
                                    {data?.myPendingTasks?.length > 0 ? (
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>Assessment</TableHead>
                                                    <TableHead>Vendor</TableHead>
                                                    <TableHead>Status</TableHead>
                                                    <TableHead>Due Date</TableHead>
                                                    <TableHead>Action</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {data.myPendingTasks.map((task: any) => (
                                                    <TableRow key={task._id}>
                                                        <TableCell className="font-medium">
                                                            <Link to={`/assessments/${task._id}`} className="hover:underline text-primary">
                                                                {task.name || task.questionnaireId?.title}
                                                            </Link>
                                                        </TableCell>
                                                        <TableCell>{task.vendorId?.name}</TableCell>
                                                        <TableCell><StatusBadge status={task.status} /></TableCell>
                                                        <TableCell className={new Date(task.dueDate) < new Date() ? 'text-destructive font-medium' : ''}>
                                                            {new Date(task.dueDate).toLocaleDateString()}
                                                        </TableCell>
                                                        <TableCell>
                                                            <Link to={`/assessments/${task._id}`}>
                                                                <Button size="sm">
                                                                    {user.role === 'Assessor' ? 'Review Assessment' : 'Approve/Reject'}
                                                                </Button>
                                                            </Link>
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    ) : (
                                        <div className="text-center p-8 text-muted-foreground">
                                            <p>No pending reviews found.</p>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {data?.reviewedByMe?.length > 0 && (
                                <Card>
                                    <CardHeader className="bg-emerald-50/50 border-b border-emerald-100">
                                        <div className="space-y-1">
                                            <CardTitle className="text-lg font-semibold text-emerald-800">Completed Reviews</CardTitle>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="p-0">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>Assessment</TableHead>
                                                    <TableHead>Vendor</TableHead>
                                                    <TableHead>Status</TableHead>
                                                    <TableHead>Action</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {data.reviewedByMe.map((task: any) => (
                                                    <TableRow key={task._id}>
                                                        <TableCell className="font-medium">
                                                            <Link to={`/assessments/${task._id}`} className="hover:underline text-primary">
                                                                {task.name || task.questionnaireId?.title}
                                                            </Link>
                                                        </TableCell>
                                                        <TableCell>{task.vendorId?.name}</TableCell>
                                                        <TableCell><StatusBadge status={task.status} /></TableCell>
                                                        <TableCell>
                                                            <Link to={`/assessments/${task._id}`}>
                                                                <Button variant="outline" size="sm">View</Button>
                                                            </Link>
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </CardContent>
                                </Card>
                            )}

                            <Grid cols={3} gap={4}>
                                <StatCard icon={<Clock className="w-6 h-6 text-amber-600" />} value={data?.myPendingCount || 0} label="Pending Reviews" iconClassName="bg-amber-50 dark:bg-amber-950/50" />
                                <StatCard icon={<CheckCircle2 className="w-6 h-6 text-emerald-600" />} value={data?.reviewedByMeCount || 0} label="Completed Reviews" iconClassName="bg-emerald-50 dark:bg-emerald-950/50" />
                                <StatCard icon={<Users className="w-6 h-6 text-blue-600" />} value={data?.assignedVendors || 0} label="Assigned Vendors" iconClassName="bg-blue-50 dark:bg-blue-950/50" />
                            </Grid>

                            <Grid cols={2} gap={6}>
                                <Card>
                                    <CardHeader>
                                        <CardTitle>My Workload Status</CardTitle>
                                    </CardHeader>
                                    <CardContent className="flex justify-center h-[300px]">
                                        <Doughnut
                                            data={{
                                                labels: ['Pending Tasks', 'Completed Reviews'],
                                                datasets: [{
                                                    data: [
                                                        data?.myPendingTasks?.length || 0,
                                                        Array.isArray(data?.reviewedByMe) ? data.reviewedByMe.length : (data?.reviewedByMe || 0)
                                                    ],
                                                    backgroundColor: ['#f59e0b', '#10b981'],
                                                    borderWidth: 0
                                                }]
                                            }}
                                            options={{
                                                responsive: true,
                                                maintainAspectRatio: false,
                                                plugins: { legend: { position: 'bottom' } }
                                            }}
                                        />
                                    </CardContent>
                                </Card>
                            </Grid>
                        </VStack>
                    </Container>
                </div>
            </div>
        );
    }


    return (
        <div className="h-full overflow-hidden flex flex-col">
            <DashboardHeader
                title="Dashboard"
                subtitle={`Welcome, ${user.name}`}
            />
            <div className="flex-1 overflow-y-auto">
                <Container className="pb-8">
                    <div className="p-4 rounded-md bg-sky-50 text-sky-800 border border-sky-200 flex items-center">
                        <AlertCircle className="w-5 h-5 mr-2" />
                        Your role-specific dashboard is being prepared.
                    </div>
                </Container>
            </div>
        </div>
    );
};

export default Dashboard;
