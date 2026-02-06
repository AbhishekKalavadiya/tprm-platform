import React, { useState, useEffect } from 'react';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { RefreshCw, TrendingUp, ChevronDown, ChevronRight } from 'lucide-react';
import api from '../services/api';
import { cn } from '../lib/utils';

interface RiskBreakdown {
    totalScore: number;
    tier: string;
    breakdown: {
        industry: number;
        dataElements: number;
        assessmentScore: number;
        contractValue: number;
        compliance: number;
    };
    weights: {
        industry: number;
        dataElements: number;
        assessmentScore: number;
        contractValue: number;
        compliance: number;
    };
    recommendations?: string[];
}

interface VendorRiskCardProps {
    vendorId: string;
    initialScore?: number;
    initialTier?: string;
    onScoreUpdate?: (score: number, tier: string) => void;
}

export const VendorRiskCard: React.FC<VendorRiskCardProps> = ({
    vendorId,
    initialScore,
    initialTier,
    onScoreUpdate
}) => {
    const [breakdown, setBreakdown] = useState<RiskBreakdown | null>(null);
    const [loading, setLoading] = useState(false);
    const [calculating, setCalculating] = useState(false);
    const [showBreakdown, setShowBreakdown] = useState(false);

    useEffect(() => {
        loadRiskBreakdown();
    }, [vendorId]);

    const loadRiskBreakdown = async () => {
        try {
            setLoading(true);
            const res = await api.get(`/vendors/${vendorId}/risk-breakdown`);
            setBreakdown(res.data.data);
        } catch (err) {
            console.error('Failed to load risk breakdown:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleCalculateRisk = async () => {
        try {
            setCalculating(true);
            const res = await api.post(`/vendors/${vendorId}/calculate-risk`);
            const { totalScore, tier } = res.data.data;
            await loadRiskBreakdown();
            if (onScoreUpdate) onScoreUpdate(totalScore, tier);
        } catch (err) {
            console.error('Failed to calculate risk:', err);
        } finally {
            setCalculating(false);
        }
    };

    const getRiskColor = (score: number) => {
        if (score >= 80) return { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-200', bar: 'bg-red-500' };
        if (score >= 60) return { bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-200', bar: 'bg-orange-500' };
        if (score >= 40) return { bg: 'bg-yellow-100', text: 'text-yellow-700', border: 'border-yellow-200', bar: 'bg-yellow-500' };
        return { bg: 'bg-green-100', text: 'text-green-700', border: 'border-green-200', bar: 'bg-green-500' };
    };

    const factorLabels: Record<string, string> = {
        industry: 'Industry',
        dataElements: 'Data Sensitivity',
        assessmentScore: 'Assessment',
        contractValue: 'Contract',
        compliance: 'Compliance'
    };

    if (loading) {
        return (
            <div className="border rounded-lg bg-white p-4">
                <p className="text-sm text-muted-foreground">Loading risk data...</p>
            </div>
        );
    }

    const score = breakdown?.totalScore ?? initialScore ?? 0;
    const tier = breakdown?.tier ?? initialTier ?? 'Unknown';
    const colors = getRiskColor(score);

    return (
        <div className="border rounded-lg bg-white overflow-hidden">
            {/* Compact Header with Score */}
            <div className="flex items-center justify-between px-4 py-3 bg-slate-50/80">
                <div className="flex items-center gap-3">
                    <TrendingUp className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium text-sm text-slate-700">Risk Score</span>

                    {/* Inline Score Display */}
                    <div className="flex items-center gap-2">
                        <span className={cn("text-2xl font-bold", colors.text)}>{score}</span>
                        <Badge variant="outline" className={cn("text-xs px-2 py-0.5", colors.bg, colors.text, colors.border)}>
                            {tier}
                        </Badge>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs group hover:px-3 transition-all duration-200"
                        onClick={handleCalculateRisk}
                        disabled={calculating}
                        title="Recalculate Risk Score"
                    >
                        <RefreshCw className={cn("h-3.5 w-3.5", calculating && "animate-spin")} />
                        <span className="max-w-0 overflow-hidden group-hover:max-w-[80px] group-hover:ml-1.5 transition-all duration-200">
                            {calculating ? 'Calculating...' : 'Recalculate'}
                        </span>
                    </Button>
                </div>
            </div>

            {/* Permanent Risk Factor Stack (Vertical) */}
            <div className="px-3 py-3 bg-white border-t border-slate-100">
                {breakdown ? (
                    <div className="flex flex-col gap-2">
                        {Object.entries(breakdown.breakdown).map(([factor, factorScore]) => {
                            const weight = breakdown.weights[factor as keyof typeof breakdown.weights];
                            const factorColors = getRiskColor(factorScore);
                            const label = factorLabels[factor] || factor;

                            return (
                                <div key={factor} className="flex flex-col gap-0.5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-medium text-slate-600">{label}</span>
                                        <span className={cn("text-xs font-bold", factorColors.text)}>{factorScore}</span>
                                    </div>

                                    <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                            className={cn("h-full rounded-full transition-all duration-500", factorColors.bar)}
                                            style={{ width: `${factorScore}%` }}
                                        />
                                    </div>

                                    <span className="text-[9px] text-muted-foreground text-right">
                                        {weight}% weight
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="flex items-center justify-center py-2 text-xs text-muted-foreground">
                        Loading risk factors...
                    </div>
                )}
            </div>

            {/* Recommendations Section */}
            {breakdown?.recommendations && breakdown.recommendations.length > 0 && (
                <div className="px-4 py-3 bg-blue-50 border-t border-blue-200">
                    <h4 className="text-xs font-semibold text-blue-800 mb-2 flex items-center">
                        <span className="bg-blue-200 text-blue-700 rounded-full w-4 h-4 flex items-center justify-center text-[10px] mr-2">i</span>
                        Recommended Actions
                    </h4>
                    <ul className="space-y-1">
                        {breakdown.recommendations.map((rec, idx) => (
                            <li key={idx} className="text-xs text-slate-700 flex items-start">
                                <span className="mr-1.5">•</span>
                                {rec}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};
