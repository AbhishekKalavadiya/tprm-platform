import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { ArrowLeft, Shield, AlertTriangle, CheckCircle, Globe, Server, Activity, FileText, Newspaper, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { CMVendor, CMFinding } from '../types';
import { useToast } from '../context/ToastContext';
import { Container, Grid, VStack, HStack } from '../components/ui/layout';

import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title as ChartTitle,
    Tooltip,
    Legend
} from 'chart.js';
import { Line } from 'react-chartjs-2';

// Register ChartJS components
ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    ChartTitle,
    Tooltip,
    Legend
);

const CMVendorDetails: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { showToast } = useToast();
    const [vendor, setVendor] = useState<CMVendor | null>(null);
    const [findings, setFindings] = useState<CMFinding[]>([]);
    const [history, setHistory] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchData = async () => {
        try {
            const [vendorRes, findingsRes, historyRes] = await Promise.all([
                api.get(`/cm/vendors/${id}`),
                api.get(`/cm/vendors/${id}/findings`),
                api.get(`/cm/vendors/${id}/score-history`)
            ]);

            if (vendorRes.data.success) {
                setVendor(vendorRes.data.data);
            }
            if (findingsRes.data.success) {
                setFindings(findingsRes.data.data);
            }
            if (historyRes.data.success) {
                setHistory(historyRes.data.data);
            }
        } catch (error) {
            console.error('Error fetching vendor details:', error);
            showToast('Failed to load vendor details', 'error');
            // Don't redirect on error to allow debugging
            // navigate('/cm/vendors');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (id) {
            fetchData();
        }
    }, [id]);

    const [scanning, setScanning] = useState(false);

    const handleScan = async () => {
        setScanning(true);
        try {
            const res = await api.post(`/cm/vendors/${id}/scan`, {}, {
                timeout: 60000 // Allow up to 60s for the scan to complete
            });
            if (res.data.success) {
                showToast(`Scan complete: Found ${res.data.data.findingsCount} issues`, 'success');
                fetchData(); // Refresh all data including history
            }
        } catch (error) {
            console.error('Scan failed:', error);
            showToast('Scan failed to start', 'error');
        } finally {
            setScanning(false);
        }
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (!vendor) return null;

    // Chart Configuration
    const chartData = {
        labels: history.map(h => new Date(h.recordedAt).toLocaleDateString()),
        datasets: [
            {
                label: 'Risk Score',
                data: history.map(h => h.score),
                borderColor: 'rgb(59, 130, 246)',
                backgroundColor: 'rgba(59, 130, 246, 0.5)',
                tension: 0.3
            }
        ]
    };

    const chartOptions = {
        responsive: true,
        plugins: {
            legend: {
                display: false
            },
            title: {
                display: true,
                text: 'Risk Score Trend (30 Days)'
            }
        },
        scales: {
            y: {
                min: 0,
                max: 100
            }
        }
    };

    const getSeverityColor = (severity: string) => {
        switch (severity.toUpperCase()) {
            case 'CRITICAL': return 'bg-red-100 text-red-800 border-red-200';
            case 'HIGH': return 'bg-orange-100 text-orange-800 border-orange-200';
            case 'MEDIUM': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
            case 'LOW': return 'bg-blue-100 text-blue-800 border-blue-200';
            default: return 'bg-gray-100 text-gray-800 border-gray-200';
        }
    };

    // Import helper
    const { generateVendorReport } = require('../utils/pdfGenerator');

    const handleDownloadReport = () => {
        if (vendor) {
            generateVendorReport(vendor, findings, history);
            showToast('Report generated successfully', 'success');
        }
    };

    return (
        <Container className="py-8">
            <VStack gap={8}>
                {/* Header / Navigation */}
                <div className="flex items-center justify-between">
                    <Button variant="ghost" onClick={() => navigate('/cm/vendors')}>
                        <ArrowLeft className="h-4 w-4 mr-2" /> Back to Vendors
                    </Button>
                    <div className="flex gap-2">
                        <Button variant="outline" onClick={handleDownloadReport}>
                            <FileText className="h-4 w-4 mr-2" /> Export Report
                        </Button>
                        <Button onClick={handleScan} disabled={scanning}>
                            {scanning ? (
                                <>
                                    <Activity className="h-4 w-4 mr-2 animate-spin" /> Scanning...
                                </>
                            ) : (
                                <>
                                    <Activity className="h-4 w-4 mr-2" /> Scan Now
                                </>
                            )}
                        </Button>
                    </div>
                </div>

                <Grid cols={3} gap={6}>
                    {/* Vendor Overview Card */}
                    <Card className="md:col-span-2">
                        <CardHeader className="pb-2">
                            <div className="flex justify-between items-start">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <CardTitle className="text-2xl">{vendor.name}</CardTitle>
                                        <Badge variant="outline" className="capitalize">
                                            {vendor.monitoringStatus}
                                        </Badge>
                                    </div>
                                    <CardDescription>{vendor.primaryDomain}</CardDescription>
                                </div>
                                <div className="flex flex-col items-end">
                                    <span className="text-sm text-muted-foreground mb-1">Risk Score</span>
                                    <div className="flex items-baseline">
                                        <span className="text-4xl font-bold text-slate-900">{vendor.currentRiskScore ?? vendor.riskScore ?? 'N/A'}</span>
                                        <span className="text-sm text-slate-500 ml-1">/ 100</span>
                                    </div>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <Grid cols={2} gap={4} className="mt-4">
                                <div className="flex items-center text-sm text-muted-foreground">
                                    <Globe className="h-4 w-4 mr-2" />
                                    {vendor.primaryDomain}
                                </div>
                                <div className="flex items-center text-sm text-muted-foreground">
                                    <Activity className="h-4 w-4 mr-2" />
                                    Last Scan: {vendor.stats?.lastScan ? new Date(vendor.stats.lastScan).toLocaleDateString() : 'Never'}
                                </div>
                                <div className="flex items-center text-sm text-muted-foreground">
                                    <Server className="h-4 w-4 mr-2" />
                                    Assets Discovered: {vendor.stats?.assetsDiscovered || 0}
                                </div>
                            </Grid>

                            {/* Tags */}
                            {vendor.tags && vendor.tags.length > 0 && (
                                <div className="flex flex-wrap gap-2 mt-4">
                                    {vendor.tags.map(tag => (
                                        <Badge key={tag} variant="secondary">{tag}</Badge>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Score History Chart */}
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-lg">Risk Trend</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {history.length > 0 ? (
                                <Line options={chartOptions} data={chartData} />
                            ) : (
                                <div className="h-40 flex items-center justify-center text-muted-foreground text-sm border-2 border-dashed rounded-lg">
                                    No history data available
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </Grid>

                {/* Findings & News Tabs */}
                <Tabs defaultValue="findings" className="w-full">
                    <TabsList className="mb-4">
                        <TabsTrigger value="findings" className="flex items-center gap-2">
                            <Shield className="h-4 w-4" />
                            Security Findings
                            <Badge variant="secondary" className="ml-1">
                                {findings.filter(f => f.type !== 'NEWS_EVENT').length}
                            </Badge>
                        </TabsTrigger>
                        <TabsTrigger value="news" className="flex items-center gap-2">
                            <Newspaper className="h-4 w-4" />
                            News
                            <Badge variant="secondary" className="ml-1">
                                {findings.filter(f => f.type === 'NEWS_EVENT').length}
                            </Badge>
                        </TabsTrigger>
                    </TabsList>

                    {/* Security Findings Tab */}
                    <TabsContent value="findings">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center">
                                    <Shield className="h-5 w-5 mr-2 text-blue-600" />
                                    Security Findings
                                </CardTitle>
                                <CardDescription>
                                    Detected vulnerabilities and exposures from continuous monitoring.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {findings.filter(f => f.type !== 'NEWS_EVENT').length === 0 ? (
                                    <div className="text-center py-12 text-slate-500">
                                        <CheckCircle className="h-12 w-12 mx-auto text-green-500 mb-3" />
                                        <h3 className="text-lg font-medium text-slate-900">No Security Findings</h3>
                                        <p>No security issues found for this vendor yet.</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {findings.filter(f => f.type !== 'NEWS_EVENT').map((finding) => (
                                            <div key={finding._id} className="flex items-start justify-between p-4 border rounded-lg hover:bg-slate-50 transition-colors">
                                                <div className="space-y-1">
                                                    <div className="flex items-center space-x-2">
                                                        <Badge className={`${getSeverityColor(finding.severity)}`}>
                                                            {finding.severity}
                                                        </Badge>
                                                        <span className="font-medium text-slate-900">{finding.title || finding.type}</span>
                                                    </div>
                                                    <p className="text-sm text-slate-600 mt-1 max-w-3xl">
                                                        {finding.description}
                                                    </p>
                                                    <div className="flex items-center space-x-4 text-xs text-slate-500 mt-2">
                                                        <span>Detected: {new Date(finding.observedAt || finding.createdAt).toLocaleDateString()}</span>
                                                        <span>Source: {typeof finding.source === 'string' ? finding.source : (finding.source?.sourceName || 'Unknown')}</span>
                                                    </div>
                                                </div>
                                                <Badge variant={finding.status === 'OPEN' ? 'default' : 'secondary'}>
                                                    {finding.status}
                                                </Badge>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* News Tab */}
                    <TabsContent value="news">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center">
                                    <Newspaper className="h-5 w-5 mr-2 text-purple-600" />
                                    Security News
                                </CardTitle>
                                <CardDescription>
                                    News articles mentioning this vendor from security intelligence sources.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {findings.filter(f => f.type === 'NEWS_EVENT').length === 0 ? (
                                    <div className="text-center py-12 text-slate-500">
                                        <Newspaper className="h-12 w-12 mx-auto text-slate-300 mb-3" />
                                        <h3 className="text-lg font-medium text-slate-900">No News Found</h3>
                                        <p>No security-related news articles found for this vendor.</p>
                                        <p className="text-xs mt-2">Run a scan to check for recent news mentions.</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {findings.filter(f => f.type === 'NEWS_EVENT').map((news) => {
                                            const articleUrl = news.technicalDetails?.articleUrl;
                                            const sourceName = news.technicalDetails?.source || 'Unknown Source';
                                            const publishedDate = news.technicalDetails?.publishedDate
                                                ? new Date(news.technicalDetails.publishedDate).toLocaleDateString()
                                                : new Date(news.createdAt).toLocaleDateString();

                                            return (
                                                <div key={news._id} className="p-4 border rounded-lg hover:bg-slate-50 transition-colors">
                                                    <div className="flex items-start justify-between">
                                                        <div className="space-y-2 flex-1">
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                <Badge className={`${getSeverityColor(news.severity)}`}>
                                                                    {news.severity}
                                                                </Badge>
                                                                <Badge variant="outline" className="text-purple-700 border-purple-200 bg-purple-50">
                                                                    {sourceName}
                                                                </Badge>
                                                            </div>

                                                            {/* Clickable Article Title */}
                                                            {articleUrl ? (
                                                                <a
                                                                    href={articleUrl}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="text-lg font-medium text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-1 group"
                                                                >
                                                                    {(news.description || 'News Article').replace(`${sourceName}: `, '')}
                                                                    <ExternalLink className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                                                                </a>
                                                            ) : (
                                                                <p className="text-lg font-medium text-slate-900">
                                                                    {news.description}
                                                                </p>
                                                            )}

                                                            {/* Snippet from article */}
                                                            {news.technicalDetails?.snippet && (
                                                                <p className="text-sm text-slate-600 line-clamp-2">
                                                                    {news.technicalDetails.snippet}
                                                                </p>
                                                            )}

                                                            <div className="flex items-center gap-4 text-xs text-slate-500">
                                                                <span>📅 {publishedDate}</span>
                                                                {news.technicalDetails?.matchedKeyword && (
                                                                    <span className="text-red-600">
                                                                        🔍 Matched: "{news.technicalDetails.matchedKeyword}"
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </VStack>
        </Container>
    );
};

export default CMVendorDetails;
