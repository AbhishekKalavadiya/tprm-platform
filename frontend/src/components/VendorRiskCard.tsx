import React, { useState, useEffect } from 'react';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { RefreshCw, TrendingUp } from 'lucide-react';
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
    breakdownDetail?: {
        industry?: string;
        dataElements?: string;
        assessmentScore?: string;
        contractValue?: string;
        compliance?: string;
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
        if (score >= 80) return { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200', bar: 'bg-red-500', gradient: 'from-red-500/10 to-red-500/5', ring: 'ring-red-200' };
        if (score >= 60) return { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200', bar: 'bg-orange-500', gradient: 'from-orange-500/10 to-orange-500/5', ring: 'ring-orange-200' };
        if (score >= 40) return { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', bar: 'bg-amber-500', gradient: 'from-amber-500/10 to-amber-500/5', ring: 'ring-amber-200' };
        return { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', bar: 'bg-emerald-500', gradient: 'from-emerald-500/10 to-emerald-500/5', ring: 'ring-emerald-200' };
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
        <div className={cn("border rounded-lg overflow-hidden bg-gradient-to-b", colors.gradient)}>
            {/* Header with Score - Enhanced */}
            <div className="flex items-center justify-between px-4 py-4">
                <div className="flex items-center gap-3">
                    <div className={cn("flex items-center justify-center w-8 h-8 rounded-lg", colors.bg)}>
                        <TrendingUp className={cn("h-4 w-4", colors.text)} />
                    </div>
                    <div>
                        <span className="font-semibold text-sm text-slate-800 block">Risk Score</span>
                        <div className="flex items-center gap-2 mt-0.5">
                            <span className={cn("text-2xl font-bold tracking-tight", colors.text)}>{score}</span>
                            <Badge variant="outline" className={cn("text-xs px-2 py-0.5 font-semibold", colors.bg, colors.text, colors.border)}>
                                {tier}
                            </Badge>
                        </div>
                    </div>
                </div>

                <Button
                    size="sm"
                    variant="outline"
                    className={cn("h-8 px-3 text-xs bg-white/80 hover:bg-white", colors.border)}
                    onClick={handleCalculateRisk}
                    disabled={calculating}
                    title="Recalculate Risk Score"
                >
                    <RefreshCw className={cn("h-3.5 w-3.5 mr-1.5", calculating && "animate-spin")} />
                    {calculating ? 'Calculating...' : 'Recalculate'}
                </Button>
            </div>

            {/* Risk Factor Bars */}
            <div className="px-4 py-3 bg-white/60 border-t border-slate-100/80">
                {breakdown ? (
                    <div className="flex flex-col gap-2.5">
                        {Object.entries(breakdown.breakdown).map(([factor, factorScore]) => {
                            const weight = breakdown.weights[factor as keyof typeof breakdown.weights];
                            const factorColors = getRiskColor(factorScore);
                            const label = factorLabels[factor] || factor;
                            const detail = breakdown.breakdownDetail?.[factor as keyof typeof breakdown.breakdownDetail];

                            return (
                                <div key={factor} className="flex flex-col gap-0.5 group">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-medium text-slate-600">{label}</span>
                                        <div className="flex items-center gap-1.5">
                                            <span className={cn("text-xs font-bold", factorColors.text)}>{factorScore}</span>
                                            <span className="text-[9px] text-slate-400">({weight}%)</span>
                                        </div>
                                    </div>
                                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                            className={cn("h-full rounded-full transition-all duration-700 ease-out", factorColors.bar)}
                                            style={{ width: `${factorScore}%` }}
                                        />
                                    </div>
                                    {detail && (
                                        <p className="text-[10px] text-slate-400 italic hidden group-hover:block transition-all">{detail}</p>
                                    )}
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
                <div className="px-4 py-3 bg-blue-50/80 border-t border-blue-100">
                    <h4 className="text-xs font-semibold text-blue-800 mb-2 flex items-center">
                        <span className="bg-blue-200 text-blue-700 rounded-full w-4 h-4 flex items-center justify-center text-[10px] mr-2">i</span>
                        Recommended Actions
                    </h4>
                    <ul className="space-y-1">
                        {breakdown.recommendations.map((rec, idx) => (
                            <li key={idx} className="text-xs text-slate-700 flex items-start">
                                <span className="mr-1.5 text-blue-400">•</span>
                                {rec}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};
