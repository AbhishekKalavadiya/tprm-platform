import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../ui/tabs';
import { Brain, AlertTriangle, FileSearch, RefreshCw, Loader2 } from 'lucide-react';
import { evidenceApi, EvidenceIntelligence } from '../../services/evidenceApi';
import { EvidenceScoreBadge } from './EvidenceScoreBadge';
import { ContradictionCard } from './ContradictionCard';
import { FindingsTable } from './FindingsTable';

interface EvidenceIntelligencePanelProps {
    assessmentId: string;
    vendorId: string;
    hasValidationJob: boolean;
}

export const EvidenceIntelligencePanel: React.FC<EvidenceIntelligencePanelProps> = ({
    assessmentId,
    vendorId,
    hasValidationJob,
}) => {
    const [intel, setIntel] = useState<EvidenceIntelligence | null>(null);
    const [loading, setLoading] = useState(true);
    const [extracting, setExtracting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchIntelligence = useCallback(async () => {
        try {
            const res = await evidenceApi.getIntelligence(assessmentId);
            setIntel(res.data.data);
            setError(null);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to load evidence intelligence');
        } finally {
            setLoading(false);
        }
    }, [assessmentId]);

    useEffect(() => {
        fetchIntelligence();
    }, [fetchIntelligence]);

    // Poll while extracting
    useEffect(() => {
        if (!intel || !['extracting', 'extracted', 'detecting_contradictions'].includes(intel.status)) return;

        setExtracting(true);
        const interval = setInterval(async () => {
            try {
                const res = await evidenceApi.getIntelligence(assessmentId);
                const updated = res.data.data;
                setIntel(updated);
                if (updated && (updated.status === 'completed' || updated.status === 'failed')) {
                    setExtracting(false);
                    clearInterval(interval);
                }
            } catch {
                // ignore polling errors
            }
        }, 5000);

        return () => clearInterval(interval);
    }, [intel?.status, assessmentId]);

    const handleReset = async () => {
        try {
            await evidenceApi.reset(assessmentId);
            setIntel(null);
            setExtracting(false);
            setError(null);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to reset');
        }
    };

    const handleExtract = async () => {
        try {
            setExtracting(true);
            setError(null);
            await evidenceApi.extract(assessmentId);
            setTimeout(fetchIntelligence, 2000);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to start extraction');
            setExtracting(false);
        }
    };

    const handleUpdateContradiction = async (contradictionId: string, status: string, note?: string) => {
        try {
            await evidenceApi.updateContradiction(assessmentId, contradictionId, status, note);
            fetchIntelligence();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to update contradiction');
        }
    };

    if (loading) {
        return (
            <Card>
                <CardContent className="p-6 flex items-center justify-center">
                    <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
                </CardContent>
            </Card>
        );
    }

    // No intelligence yet
    if (!intel) {
        return (
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                        <Brain className="h-4 w-4 text-purple-500" />
                        Evidence Intelligence
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    {!hasValidationJob ? (
                        <p className="text-sm text-gray-500">
                            Upload and validate a compliance document first to enable evidence intelligence.
                        </p>
                    ) : (
                        <div className="space-y-3">
                            <p className="text-sm text-gray-600 dark:text-gray-400">
                                Extract structured findings from the compliance document and detect contradictions with vendor answers.
                            </p>
                            <Button
                                onClick={handleExtract}
                                disabled={extracting}
                                className="w-full"
                                size="sm"
                            >
                                {extracting ? (
                                    <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Extracting...</>
                                ) : (
                                    <><FileSearch className="h-4 w-4 mr-2" /> Run Evidence Analysis</>
                                )}
                            </Button>
                        </div>
                    )}
                    {error && <p className="text-sm text-red-500 mt-2">{error}</p>}
                </CardContent>
            </Card>
        );
    }

    // Extracting in progress
    if (extracting || ['extracting', 'extracted', 'detecting_contradictions'].includes(intel.status)) {
        const statusMessages: Record<string, string> = {
            extracting: 'Extracting structured findings from document...',
            extracted: 'Detecting contradictions with vendor answers...',
            detecting_contradictions: 'Analyzing vendor claims against evidence...',
        };

        return (
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                        <Brain className="h-4 w-4 text-purple-500" />
                        Evidence Intelligence
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <Loader2 className="h-5 w-5 animate-spin text-purple-500" />
                            <p className="text-sm text-gray-600 dark:text-gray-400">
                                {statusMessages[intel.status] || 'Processing...'}
                            </p>
                        </div>
                        <Button
                            onClick={handleReset}
                            size="sm"
                            variant="outline"
                            className="text-red-500 border-red-300 hover:bg-red-50 dark:hover:bg-red-900/20"
                        >
                            Cancel
                        </Button>
                    </div>
                </CardContent>
            </Card>
        );
    }

    // Failed
    if (intel.status === 'failed') {
        return (
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                        <Brain className="h-4 w-4 text-red-500" />
                        Evidence Intelligence
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                    <p className="text-sm text-red-500">Extraction failed: {intel.error}</p>
                    <Button onClick={handleExtract} size="sm" variant="outline">
                        <RefreshCw className="h-4 w-4 mr-2" /> Retry
                    </Button>
                </CardContent>
            </Card>
        );
    }

    // Completed — show full results
    const openContradictions = intel.contradictions.filter(c => c.status === 'open').length;
    const exceptions = intel.findings.filter(f => f.result === 'exception_noted').length;

    return (
        <Card>
            <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                    <CardTitle className="text-sm flex items-center gap-2">
                        <Brain className="h-4 w-4 text-purple-500" />
                        Evidence Intelligence
                    </CardTitle>
                    <div className="flex items-center gap-3">
                        {intel.documentMeta?.documentType && (
                            <Badge variant="outline" className="text-xs">
                                {intel.documentMeta.documentType.replace(/_/g, ' ').toUpperCase()}
                            </Badge>
                        )}
                        <EvidenceScoreBadge score={intel.evidenceScore?.score ?? null} size="sm" />
                    </div>
                </div>
            </CardHeader>
            <CardContent>
                {/* Summary stats */}
                <div className="grid grid-cols-4 gap-3 mb-4">
                    <div className="text-center">
                        <p className="text-2xl font-bold">{intel.findings.length}</p>
                        <p className="text-xs text-gray-500">Findings</p>
                    </div>
                    <div className="text-center">
                        <p className={`text-2xl font-bold ${exceptions > 0 ? 'text-red-500' : 'text-green-500'}`}>{exceptions}</p>
                        <p className="text-xs text-gray-500">Exceptions</p>
                    </div>
                    <div className="text-center">
                        <p className={`text-2xl font-bold ${openContradictions > 0 ? 'text-orange-500' : 'text-green-500'}`}>{openContradictions}</p>
                        <p className="text-xs text-gray-500">Contradictions</p>
                    </div>
                    <div className="text-center">
                        <p className="text-2xl font-bold">{intel.evidenceScore?.score ?? '—'}</p>
                        <p className="text-xs text-gray-500">Evidence Score</p>
                    </div>
                </div>

                {/* Tabs */}
                <Tabs defaultValue="contradictions">
                    <TabsList className="w-full">
                        <TabsTrigger value="contradictions" className="flex-1">
                            Contradictions
                            {openContradictions > 0 && (
                                <Badge className="ml-2 bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 text-xs">
                                    {openContradictions}
                                </Badge>
                            )}
                        </TabsTrigger>
                        <TabsTrigger value="findings" className="flex-1">
                            Findings ({intel.findings.length})
                        </TabsTrigger>
                        <TabsTrigger value="meta" className="flex-1">
                            Document Info
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="contradictions" className="mt-4 space-y-3">
                        {intel.contradictions.length === 0 ? (
                            <div className="text-center py-6 text-gray-400">
                                <AlertTriangle className="h-8 w-8 mx-auto mb-2 opacity-30" />
                                <p className="text-sm">No contradictions found — vendor answers are consistent with evidence.</p>
                            </div>
                        ) : (
                            intel.contradictions.map(c => (
                                <ContradictionCard
                                    key={c._id}
                                    contradiction={c}
                                    onUpdateStatus={handleUpdateContradiction}
                                />
                            ))
                        )}
                    </TabsContent>

                    <TabsContent value="findings" className="mt-4">
                        <FindingsTable findings={intel.findings} />
                    </TabsContent>

                    <TabsContent value="meta" className="mt-4">
                        <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                                <p className="text-xs text-gray-500 mb-1">Document Type</p>
                                <p className="font-medium">{(intel.documentMeta?.documentType || 'Unknown').replace(/_/g, ' ')}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500 mb-1">Auditor</p>
                                <p className="font-medium">{intel.documentMeta?.auditorFirm || '—'}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500 mb-1">Audit Period</p>
                                <p className="font-medium">
                                    {intel.documentMeta?.auditPeriodStart
                                        ? `${new Date(intel.documentMeta.auditPeriodStart).toLocaleDateString()} — ${intel.documentMeta.auditPeriodEnd ? new Date(intel.documentMeta.auditPeriodEnd).toLocaleDateString() : 'Present'}`
                                        : '—'}
                                </p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500 mb-1">Opinion</p>
                                <p className="font-medium capitalize">{intel.documentMeta?.opinionType || '—'}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500 mb-1">Controls Tested</p>
                                <p className="font-medium">{intel.documentMeta?.totalControlsTested ?? '—'}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500 mb-1">Total Exceptions</p>
                                <p className="font-medium">{intel.documentMeta?.totalExceptions ?? '—'}</p>
                            </div>
                            {intel.documentMeta?.trustServiceCategories?.length > 0 && (
                                <div className="col-span-2">
                                    <p className="text-xs text-gray-500 mb-1">Trust Service Categories</p>
                                    <div className="flex gap-1 flex-wrap">
                                        {intel.documentMeta.trustServiceCategories.map((cat: string, i: number) => (
                                            <Badge key={i} variant="outline" className="text-xs">{cat}</Badge>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {intel.documentMeta?.subserviceOrganizations?.length > 0 && (
                                <div className="col-span-2">
                                    <p className="text-xs text-gray-500 mb-1">Subservice Organizations</p>
                                    {intel.documentMeta.subserviceOrganizations.map((org: { name: string; method: string }, i: number) => (
                                        <div key={i} className="flex items-center gap-2">
                                            <span>{org.name}</span>
                                            <Badge variant="outline" className="text-xs">{org.method.replace('_', '-')}</Badge>
                                        </div>
                                    ))}
                                </div>
                            )}
                            <div className="col-span-2 pt-2 border-t dark:border-gray-700">
                                <p className="text-xs text-gray-500 mb-1">Analysis Cost</p>
                                <p className="text-xs text-gray-400">
                                    {intel.cost.inputTokens.toLocaleString()} input + {intel.cost.outputTokens.toLocaleString()} output tokens (${intel.cost.estimatedUsd.toFixed(4)})
                                </p>
                            </div>
                        </div>
                    </TabsContent>
                </Tabs>

                {/* Score breakdown */}
                {intel.evidenceScore?.breakdown && (
                    <div className="mt-4 pt-4 border-t dark:border-gray-700">
                        <p className="text-xs font-medium text-gray-500 mb-2">Evidence Score Breakdown</p>
                        <div className="grid grid-cols-4 gap-2">
                            {[
                                { label: 'Freshness', value: intel.evidenceScore.breakdown.documentFreshness, weight: '25%' },
                                { label: 'Completeness', value: intel.evidenceScore.breakdown.documentCompleteness, weight: '25%' },
                                { label: 'No Contradictions', value: intel.evidenceScore.breakdown.contradictionPenalty, weight: '30%' },
                                { label: 'Coverage', value: intel.evidenceScore.breakdown.evidenceCoverage, weight: '20%' },
                            ].map(item => (
                                <div key={item.label} className="text-center">
                                    <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden mb-1">
                                        <div
                                            className={`h-full rounded-full ${item.value >= 70 ? 'bg-green-500' : item.value >= 40 ? 'bg-yellow-500' : 'bg-red-500'}`}
                                            style={{ width: `${item.value}%` }}
                                        />
                                    </div>
                                    <p className="text-xs text-gray-500">{item.label}</p>
                                    <p className="text-xs text-gray-400">{item.value}/100 ({item.weight})</p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
};
