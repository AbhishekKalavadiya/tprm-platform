/**
 * =============================================================================
 * Reports & Analytics Page
 * =============================================================================
 *
 * Dedicated analytics page with tabs:
 *   1. Risk Heatmap — 5×5 impact × likelihood matrix
 *   2. Vendor Trends — score over time from CM
 *   3. Assessment Analytics — cycle time & bottlenecks
 *   4. Compliance Coverage — LLM validation results
 *   5. Executive Summary — PDF export
 */

import React, { useState, useEffect } from 'react';
import PageHeader from '../components/PageHeader';
import { Container, VStack } from '../components/ui/layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import {
    Grid3X3, TrendingUp, Clock, ShieldCheck, FileDown, Loader2,
    AlertTriangle, CheckCircle2, Search, BarChart3
} from 'lucide-react';
import {
    Chart as ChartJS, CategoryScale, LinearScale, BarElement, PointElement,
    LineElement, ArcElement, Title, Tooltip, Legend, Filler
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import api from '../services/api';
import { useToast } from '../context/ToastContext';

ChartJS.register(
    CategoryScale, LinearScale, BarElement, PointElement,
    LineElement, ArcElement, Title, Tooltip, Legend, Filler
);

// =============================================================================
// Risk Heatmap Component (5×5 grid)
// =============================================================================

interface HeatmapCell {
    impact: number;
    likelihood: number;
    count: number;
    risks: { _id: string; title: string; riskLevel: string; vendor: string }[];
}

const RiskHeatmapTab: React.FC = () => {
    const [data, setData] = useState<{ matrix: HeatmapCell[]; summary: Record<string, number>; totalRisks: number } | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get('/reports/risk-heatmap').then(res => {
            if (res.data.success) setData(res.data.data);
        }).catch(() => {}).finally(() => setLoading(false));
    }, []);

    if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>;
    if (!data) return <p className="text-sm text-slate-500 text-center py-8">No risk data available.</p>;

    const getCell = (impact: number, likelihood: number) =>
        data.matrix.find(c => c.impact === impact && c.likelihood === likelihood);

    const getCellColor = (impact: number, likelihood: number) => {
        const score = impact * likelihood;
        if (score >= 15) return 'bg-red-500 dark:bg-red-600 text-white';
        if (score >= 10) return 'bg-orange-400 dark:bg-orange-500 text-white';
        if (score >= 5) return 'bg-yellow-400 dark:bg-yellow-500 text-slate-900';
        return 'bg-green-400 dark:bg-green-500 text-white';
    };

    const impactLabels = ['', 'Negligible', 'Minor', 'Moderate', 'Major', 'Catastrophic'];
    const likelihoodLabels = ['', 'Rare', 'Unlikely', 'Possible', 'Likely', 'Almost Certain'];

    return (
        <VStack gap={6}>
            {/* Summary cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {(['Critical', 'High', 'Medium', 'Low'] as const).map(level => (
                    <Card key={level}>
                        <CardContent className="p-4 flex items-center justify-between">
                            <div>
                                <p className="text-2xl font-bold">{data.summary[level] || 0}</p>
                                <p className="text-xs text-slate-500">{level} Risks</p>
                            </div>
                            <Badge className={
                                level === 'Critical' ? 'bg-red-100 text-red-800' :
                                level === 'High' ? 'bg-orange-100 text-orange-800' :
                                level === 'Medium' ? 'bg-yellow-100 text-yellow-800' :
                                'bg-blue-100 text-blue-800'
                            }>{level}</Badge>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* 5×5 Grid */}
            <Card>
                <CardHeader>
                    <CardTitle>Risk Heatmap — Impact × Likelihood</CardTitle>
                    <CardDescription>{data.totalRisks} open risks plotted across the 5×5 matrix</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse">
                            <thead>
                                <tr>
                                    <th className="w-24 p-2 text-xs text-slate-500 text-right">Impact ↓ / Likelihood →</th>
                                    {[1, 2, 3, 4, 5].map(l => (
                                        <th key={l} className="p-2 text-xs text-center text-slate-600 font-medium">
                                            {likelihoodLabels[l]}<br /><span className="text-slate-400">({l})</span>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {[5, 4, 3, 2, 1].map(impact => (
                                    <tr key={impact}>
                                        <td className="p-2 text-xs text-right text-slate-600 font-medium">
                                            {impactLabels[impact]} ({impact})
                                        </td>
                                        {[1, 2, 3, 4, 5].map(likelihood => {
                                            const cell = getCell(impact, likelihood);
                                            const count = cell?.count || 0;
                                            return (
                                                <td key={likelihood} className="p-1">
                                                    <div
                                                        className={`rounded-md p-3 text-center min-h-[60px] flex flex-col items-center justify-center transition-all ${
                                                            count > 0 ? getCellColor(impact, likelihood) : 'bg-slate-100 dark:bg-slate-800'
                                                        }`}
                                                        title={cell?.risks.map(r => `${r.vendor}: ${r.title}`).join('\n') || ''}
                                                    >
                                                        <span className={`text-lg font-bold ${count === 0 ? 'text-slate-300 dark:text-slate-600' : ''}`}>
                                                            {count}
                                                        </span>
                                                        {count > 0 && (
                                                            <span className="text-[10px] opacity-80">
                                                                risk{count !== 1 ? 's' : ''}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="flex items-center gap-4 mt-4 text-xs text-slate-500 justify-center">
                        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-green-400"></span> Low (1-4)</span>
                        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-yellow-400"></span> Medium (5-9)</span>
                        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-orange-400"></span> High (10-14)</span>
                        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-500"></span> Critical (15-25)</span>
                    </div>
                </CardContent>
            </Card>
        </VStack>
    );
};

// =============================================================================
// Vendor Trends Component
// =============================================================================

const VendorTrendsTab: React.FC = () => {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get('/reports/vendor-trends').then(res => {
            if (res.data.success) setData(res.data.data);
        }).catch(() => {}).finally(() => setLoading(false));
    }, []);

    if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>;
    if (!data || data.vendors.length === 0) return (
        <Card><CardContent className="p-8 text-center text-sm text-slate-500">
            No Continuous Monitoring vendors configured. Add vendors in the CM module to see risk trends.
        </CardContent></Card>
    );

    const colors = ['#3b82f6', '#ef4444', '#f59e0b', '#10b981', '#8b5cf6', '#ec4899'];

    const chartData = {
        labels: data.vendors[0]?.history.map((h: any) =>
            new Date(h.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
        ) || [],
        datasets: data.vendors.map((v: any, i: number) => ({
            label: v.name,
            data: v.history.map((h: any) => h.score),
            borderColor: colors[i % colors.length],
            backgroundColor: colors[i % colors.length] + '20',
            tension: 0.3,
            fill: false,
            pointRadius: 2
        }))
    };

    return (
        <VStack gap={6}>
            <Card>
                <CardHeader>
                    <CardTitle>Vendor Risk Score Trends</CardTitle>
                    <CardDescription>Risk scores over time from Continuous Monitoring scans</CardDescription>
                </CardHeader>
                <CardContent className="h-[400px]">
                    <Line data={chartData} options={{
                        responsive: true, maintainAspectRatio: false,
                        scales: {
                            y: { min: 0, max: 100, title: { display: true, text: 'Risk Score' } },
                            x: { title: { display: true, text: 'Date' } }
                        },
                        plugins: { legend: { position: 'bottom' } }
                    }} />
                </CardContent>
            </Card>

            {/* Current scores table */}
            <Card>
                <CardHeader>
                    <CardTitle>Current Vendor Scores</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="space-y-2">
                        {data.vendors.map((v: any) => (
                            <div key={v.vendorId} className="flex items-center justify-between py-2 border-b last:border-0">
                                <span className="text-sm font-medium">{v.name}</span>
                                <div className="flex items-center gap-2">
                                    <div className="w-32 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                        <div
                                            className={`h-full rounded-full ${
                                                (v.currentScore || 0) >= 75 ? 'bg-red-500' :
                                                (v.currentScore || 0) >= 50 ? 'bg-orange-400' :
                                                (v.currentScore || 0) >= 25 ? 'bg-yellow-400' : 'bg-green-400'
                                            }`}
                                            style={{ width: `${v.currentScore || 0}%` }}
                                        />
                                    </div>
                                    <Badge variant="outline" className="text-xs w-12 justify-center">
                                        {v.currentScore ?? 'N/A'}
                                    </Badge>
                                </div>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>
        </VStack>
    );
};

// =============================================================================
// Assessment Analytics Component
// =============================================================================

const AssessmentAnalyticsTab: React.FC = () => {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get('/reports/assessment-analytics').then(res => {
            if (res.data.success) setData(res.data.data);
        }).catch(() => {}).finally(() => setLoading(false));
    }, []);

    if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>;
    if (!data) return <p className="text-sm text-slate-500 text-center py-8">No assessment data available.</p>;

    // Bottleneck bar chart
    const stages = Object.values(data.bottleneck) as any[];
    const bottleneckChart = {
        labels: stages.map((s: any) => s.label),
        datasets: [{
            label: 'Avg Days',
            data: stages.map((s: any) => s.avgDays || 0),
            backgroundColor: ['#3b82f6', '#f59e0b', '#ef4444', '#10b981'],
            borderRadius: 6
        }]
    };

    // Monthly completions
    const months = Object.keys(data.monthlyCompletions);
    const completionChart = {
        labels: months.map(m => {
            const [y, mo] = m.split('-');
            return new Date(+y, +mo - 1).toLocaleDateString('en-US', { month: 'short' });
        }),
        datasets: [{
            label: 'Completed',
            data: months.map(m => data.monthlyCompletions[m]),
            backgroundColor: '#3b82f680',
            borderColor: '#3b82f6',
            borderWidth: 2,
            borderRadius: 4
        }]
    };

    return (
        <VStack gap={6}>
            {/* Summary cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card>
                    <CardContent className="p-4">
                        <p className="text-2xl font-bold">{data.totalAssessments}</p>
                        <p className="text-xs text-slate-500">Total Assessments</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="p-4">
                        <p className="text-2xl font-bold">{data.avgCycleTimeDays ?? '—'}<span className="text-sm font-normal text-slate-500"> days</span></p>
                        <p className="text-xs text-slate-500">Avg Cycle Time</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="p-4">
                        <p className="text-2xl font-bold text-red-600">{data.overdueCount}</p>
                        <p className="text-xs text-slate-500">Currently Overdue</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="p-4">
                        <p className="text-2xl font-bold">{data.statusCounts['Completed'] || 0}</p>
                        <p className="text-xs text-slate-500">Completed</p>
                    </CardContent>
                </Card>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
                {/* Bottleneck analysis */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Stage Duration (Bottleneck Analysis)</CardTitle>
                        <CardDescription>Average days spent in each assessment stage</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[280px]">
                        <Bar data={bottleneckChart} options={{
                            responsive: true, maintainAspectRatio: false, indexAxis: 'y' as const,
                            plugins: { legend: { display: false } },
                            scales: { x: { title: { display: true, text: 'Days' } } }
                        }} />
                    </CardContent>
                </Card>

                {/* Monthly completions */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Monthly Completions (12 months)</CardTitle>
                    </CardHeader>
                    <CardContent className="h-[280px]">
                        <Bar data={completionChart} options={{
                            responsive: true, maintainAspectRatio: false,
                            plugins: { legend: { display: false } },
                            scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }
                        }} />
                    </CardContent>
                </Card>
            </div>

            {/* Status distribution */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Assessment Status Distribution</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-wrap gap-2">
                        {Object.entries(data.statusCounts).sort((a, b) => (b[1] as number) - (a[1] as number)).map(([status, count]) => (
                            <Badge key={status} variant="outline" className="text-sm py-1 px-3">
                                {status}: <span className="font-bold ml-1">{count as number}</span>
                            </Badge>
                        ))}
                    </div>
                </CardContent>
            </Card>
        </VStack>
    );
};

// =============================================================================
// Compliance Coverage Component
// =============================================================================

const ComplianceCoverageTab: React.FC = () => {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get('/reports/compliance-coverage').then(res => {
            if (res.data.success) setData(res.data.data);
        }).catch(() => {}).finally(() => setLoading(false));
    }, []);

    if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>;
    if (!data || data.totalQuestions === 0) return (
        <Card><CardContent className="p-8 text-center text-sm text-slate-500">
            No LLM validation results yet. Run validation on an assessment to see compliance coverage.
        </CardContent></Card>
    );

    const doughnutData = {
        labels: ['Consistent', 'Conflicting', 'Not Found', 'Pending'],
        datasets: [{
            data: [data.consistent, data.conflicting, data.notFound, data.pending],
            backgroundColor: ['#10b981', '#ef4444', '#f59e0b', '#94a3b8'],
            borderWidth: 0
        }]
    };

    const findingsChart = {
        labels: ['Critical', 'High', 'Medium', 'Low'],
        datasets: [{
            data: [
                data.findingsBySeverity.Critical,
                data.findingsBySeverity.High,
                data.findingsBySeverity.Medium,
                data.findingsBySeverity.Low
            ],
            backgroundColor: ['#ef4444', '#f97316', '#f59e0b', '#3b82f6'],
            borderWidth: 0
        }]
    };

    return (
        <VStack gap={6}>
            {/* Summary cards */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <Card>
                    <CardContent className="p-4 text-center">
                        <p className="text-2xl font-bold text-blue-600">{data.coverageRate}%</p>
                        <p className="text-xs text-slate-500">Coverage Rate</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="p-4 text-center">
                        <p className="text-2xl font-bold text-green-600">{data.consistencyRate}%</p>
                        <p className="text-xs text-slate-500">Consistency Rate</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="p-4 text-center">
                        <p className="text-2xl font-bold">{data.consistent}</p>
                        <p className="text-xs text-slate-500">Verified</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="p-4 text-center">
                        <p className="text-2xl font-bold text-red-600">{data.conflicting}</p>
                        <p className="text-xs text-slate-500">Conflicts</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="p-4 text-center">
                        <p className="text-2xl font-bold text-amber-600">{data.notFound}</p>
                        <p className="text-xs text-slate-500">Not Found</p>
                    </CardContent>
                </Card>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
                {/* Validation results doughnut */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Validation Results</CardTitle>
                        <CardDescription>{data.validated} of {data.totalQuestions} questions validated across {data.assessmentsAnalyzed} assessments</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[280px] flex justify-center">
                        <Doughnut data={doughnutData} options={{
                            responsive: true, maintainAspectRatio: false,
                            plugins: { legend: { position: 'bottom' } }
                        }} />
                    </CardContent>
                </Card>

                {/* Findings by severity */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Findings by Severity</CardTitle>
                    </CardHeader>
                    <CardContent className="h-[280px] flex justify-center">
                        <Doughnut data={findingsChart} options={{
                            responsive: true, maintainAspectRatio: false,
                            plugins: { legend: { position: 'bottom' } }
                        }} />
                    </CardContent>
                </Card>
            </div>

            {/* Controls coverage table */}
            {data.controlsList.length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">SOC Controls Coverage</CardTitle>
                        <CardDescription>Controls identified during LLM validation</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-2">
                            {data.controlsList.slice(0, 15).map((ctrl: any) => (
                                <div key={ctrl.name} className="flex items-center justify-between py-1.5 border-b last:border-0">
                                    <span className="text-sm font-medium">{ctrl.name}</span>
                                    <div className="flex items-center gap-3">
                                        <span className="text-xs text-green-600">{ctrl.validated} validated</span>
                                        {ctrl.issues > 0 && (
                                            <span className="text-xs text-red-600">{ctrl.issues} issues</span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}
        </VStack>
    );
};

// =============================================================================
// Executive Summary (PDF Export)
// =============================================================================

const ExecSummaryTab: React.FC = () => {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);
    const { showToast } = useToast();

    useEffect(() => {
        api.get('/reports/executive-summary').then(res => {
            if (res.data.success) setData(res.data.data);
        }).catch(() => {}).finally(() => setLoading(false));
    }, []);

    const handleExportPdf = async () => {
        if (!data) return;
        setExporting(true);
        try {
            const { generateExecutiveSummaryPdf } = await import('../utils/executiveSummaryPdf');
            generateExecutiveSummaryPdf(data);
            showToast('PDF exported successfully', 'success');
        } catch (err) {
            showToast('Failed to generate PDF', 'error');
        } finally {
            setExporting(false);
        }
    };

    if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>;
    if (!data) return <p className="text-sm text-slate-500 text-center py-8">No data available.</p>;

    return (
        <VStack gap={6}>
            <div className="flex justify-end">
                <Button onClick={handleExportPdf} disabled={exporting}>
                    {exporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileDown className="mr-2 h-4 w-4" />}
                    Export PDF
                </Button>
            </div>

            {/* Preview of what the PDF will contain */}
            <Card>
                <CardHeader>
                    <CardTitle>Executive Summary Preview</CardTitle>
                    <CardDescription>Generated {new Date(data.generatedAt).toLocaleDateString()}</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="grid md:grid-cols-3 gap-6">
                        {/* Vendors */}
                        <div className="space-y-3">
                            <h3 className="font-semibold text-sm flex items-center gap-2">
                                <BarChart3 className="h-4 w-4 text-blue-600" /> Vendor Portfolio
                            </h3>
                            <p className="text-3xl font-bold">{data.vendors.total}</p>
                            <div className="space-y-1 text-sm">
                                {Object.entries(data.vendors.byTier).map(([tier, count]) => (
                                    <div key={tier} className="flex justify-between">
                                        <span className="text-slate-600">{tier}</span>
                                        <span className="font-medium">{count as number}</span>
                                    </div>
                                ))}
                            </div>
                            {data.vendors.avgRiskScore != null && (
                                <p className="text-xs text-slate-500 pt-1">Avg Risk Score: {data.vendors.avgRiskScore}</p>
                            )}
                        </div>

                        {/* Risks */}
                        <div className="space-y-3">
                            <h3 className="font-semibold text-sm flex items-center gap-2">
                                <AlertTriangle className="h-4 w-4 text-red-600" /> Risk Posture
                            </h3>
                            <p className="text-3xl font-bold">{data.risks.open} <span className="text-base font-normal text-slate-500">open</span></p>
                            <div className="space-y-1 text-sm">
                                {Object.entries(data.risks.byLevel).map(([level, count]) => (
                                    <div key={level} className="flex justify-between">
                                        <span className="text-slate-600">{level}</span>
                                        <span className="font-medium">{count as number}</span>
                                    </div>
                                ))}
                            </div>
                            <p className="text-xs text-slate-500 pt-1">Total lifetime: {data.risks.total}</p>
                        </div>

                        {/* Assessments */}
                        <div className="space-y-3">
                            <h3 className="font-semibold text-sm flex items-center gap-2">
                                <CheckCircle2 className="h-4 w-4 text-green-600" /> Assessments
                            </h3>
                            <p className="text-3xl font-bold">{data.assessments.completed} <span className="text-base font-normal text-slate-500">completed</span></p>
                            <div className="space-y-1 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-slate-600">Total</span>
                                    <span className="font-medium">{data.assessments.total}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-600">Questions Validated (AI)</span>
                                    <span className="font-medium">{data.assessments.validatedQuestions}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </VStack>
    );
};

// =============================================================================
// Main Reports Page
// =============================================================================

const Reports: React.FC = () => {
    return (
        <div className="flex flex-col h-full">
            <Container>
                <PageHeader title="Reports & Analytics" subtitle="Risk insights, trends, and compliance analytics" breadcrumbs={[{ label: 'Reports & Analytics' }]} />
            </Container>
            <div className="flex-1 overflow-auto">
                <Container className="pb-8">
                    <Tabs defaultValue="heatmap" className="w-full">
                        <TabsList className="mb-6">
                            <TabsTrigger value="heatmap" className="gap-1.5">
                                <Grid3X3 className="h-4 w-4" /> Risk Heatmap
                            </TabsTrigger>
                            <TabsTrigger value="trends" className="gap-1.5">
                                <TrendingUp className="h-4 w-4" /> Vendor Trends
                            </TabsTrigger>
                            <TabsTrigger value="assessments" className="gap-1.5">
                                <Clock className="h-4 w-4" /> Assessment Analytics
                            </TabsTrigger>
                            <TabsTrigger value="compliance" className="gap-1.5">
                                <ShieldCheck className="h-4 w-4" /> Compliance Coverage
                            </TabsTrigger>
                            <TabsTrigger value="executive" className="gap-1.5">
                                <FileDown className="h-4 w-4" /> Executive Summary
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="heatmap"><RiskHeatmapTab /></TabsContent>
                        <TabsContent value="trends"><VendorTrendsTab /></TabsContent>
                        <TabsContent value="assessments"><AssessmentAnalyticsTab /></TabsContent>
                        <TabsContent value="compliance"><ComplianceCoverageTab /></TabsContent>
                        <TabsContent value="executive"><ExecSummaryTab /></TabsContent>
                    </Tabs>
                </Container>
            </div>
        </div>
    );
};

export default Reports;
