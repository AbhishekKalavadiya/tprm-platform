/**
 * Inline SOC validation result rendered below each question in assessor review mode.
 * Shows whether the vendor's answer is supported, conflicting, or not found in the SOC report.
 */

import React, { useState } from 'react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Card, CardContent } from '../ui/card';
import { Bot, Check, X, AlertTriangle, Search, FileText } from 'lucide-react';
import { LlmSuggestion } from '../../services/llmValidationApi';
import { DismissSuggestionDialog } from './DismissSuggestionDialog';

interface SuggestionChipProps {
    suggestion: LlmSuggestion;
    onAccept: () => void;
    onDismiss: (reason: string) => void;
    loading?: boolean;
}

const severityColors: Record<string, string> = {
    Critical: 'bg-red-100 text-red-800 border-red-200',
    High: 'bg-orange-100 text-orange-800 border-orange-200',
    Medium: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    Low: 'bg-blue-100 text-blue-800 border-blue-200'
};

export const SuggestionChip: React.FC<SuggestionChipProps> = ({
    suggestion,
    onAccept,
    onDismiss,
    loading
}) => {
    const [showDismissDialog, setShowDismissDialog] = useState(false);
    const [expanded, setExpanded] = useState(true);

    if (!suggestion || !suggestion.description) {
        return null;
    }

    // Already accepted
    if (suggestion.status === 'accepted') {
        return (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-green-50 border border-green-200 rounded-md text-sm text-green-700">
                <Check className="h-4 w-4" />
                AI suggestion applied
            </div>
        );
    }

    // Already dismissed
    if (suggestion.status === 'dismissed') {
        return (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-md text-sm text-gray-500">
                <X className="h-4 w-4" />
                AI suggestion dismissed
            </div>
        );
    }

    const socStatus = (suggestion as any).socStatus || 'not_found';
    const evidenceQuote = suggestion.evidenceQuote || (suggestion as any).evidence_quote;
    const socSection = (suggestion as any).socSection;
    const conflictDetail = (suggestion as any).conflictDetail;

    // --- FOUND & CONSISTENT ---
    if (socStatus === 'found_consistent') {
        return (
            <Card className="border border-emerald-200 bg-emerald-50/50 mb-2">
                <CardContent className="p-3">
                    <div className="flex items-start gap-2 cursor-pointer" onClick={() => setExpanded(!expanded)}>
                        <Check className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                        <div className="flex-1">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-medium text-emerald-800">Verified in SOC Report</span>
                                {socSection && (
                                    <Badge variant="outline" className="text-xs text-emerald-600 border-emerald-300">
                                        <FileText className="h-3 w-3 mr-1" />
                                        {socSection}
                                    </Badge>
                                )}
                            </div>
                            {expanded && (
                                <>
                                    <p className="text-sm text-emerald-700 mt-1">{suggestion.description}</p>
                                    {evidenceQuote && (
                                        <div className="mt-2 p-2 bg-white rounded border border-emerald-200">
                                            <p className="text-xs text-gray-500 mb-1 font-medium">SOC Report Evidence:</p>
                                            <p className="text-xs text-gray-700 italic">"{evidenceQuote}"</p>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </CardContent>
            </Card>
        );
    }

    // --- FOUND & CONFLICTING ---
    if (socStatus === 'found_conflicting') {
        const findingLabel = suggestion.findingType === 'contradiction' ? 'Contradiction'
            : suggestion.findingType === 'evidence_insufficient' ? 'Insufficient Evidence'
            : suggestion.findingType === 'control_missing' ? 'Missing Control'
            : 'Conflict';

        return (
            <>
                <Card className={`border ${severityColors[suggestion.severity || ''] || 'border-red-200'} mb-2`}>
                    <CardContent className="p-3">
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1 cursor-pointer" onClick={() => setExpanded(!expanded)}>
                                    <AlertTriangle className="h-4 w-4 text-red-500" />
                                    <span className="text-sm font-medium text-red-800">Conflicts with SOC Report</span>
                                    <Badge variant="outline" className="text-xs">
                                        {findingLabel}
                                    </Badge>
                                    <Badge className={`text-xs ${severityColors[suggestion.severity || ''] || ''}`}>
                                        {suggestion.severity}
                                    </Badge>
                                    {socSection && (
                                        <Badge variant="outline" className="text-xs">
                                            <FileText className="h-3 w-3 mr-1" />
                                            {socSection}
                                        </Badge>
                                    )}
                                </div>
                                {expanded && (
                                    <>
                                        <p className="text-sm text-gray-700 mt-1">{suggestion.description}</p>
                                        {conflictDetail && (
                                            <div className="mt-2 p-2 bg-red-50 rounded border border-red-200">
                                                <p className="text-xs text-red-600 font-medium mb-1">Conflict Detail:</p>
                                                <p className="text-xs text-red-700">{conflictDetail}</p>
                                            </div>
                                        )}
                                        {evidenceQuote && (
                                            <div className="mt-2 p-2 bg-white rounded border border-gray-200">
                                                <p className="text-xs text-gray-500 mb-1 font-medium">SOC Report Evidence:</p>
                                                <p className="text-xs text-gray-700 italic">"{evidenceQuote}"</p>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                            <div className="flex gap-1 shrink-0">
                                <Button
                                    size="sm"
                                    variant="default"
                                    onClick={onAccept}
                                    disabled={loading}
                                    className="h-7 text-xs"
                                >
                                    Accept
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setShowDismissDialog(true)}
                                    disabled={loading}
                                    className="h-7 text-xs"
                                >
                                    Dismiss
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <DismissSuggestionDialog
                    open={showDismissDialog}
                    onClose={() => setShowDismissDialog(false)}
                    onConfirm={(reason) => {
                        onDismiss(reason);
                        setShowDismissDialog(false);
                    }}
                />
            </>
        );
    }

    // --- NOT FOUND IN SOC ---
    return (
        <Card className="border border-amber-200 bg-amber-50/50 mb-2">
            <CardContent className="p-3">
                <div className="flex items-start gap-2 cursor-pointer" onClick={() => setExpanded(!expanded)}>
                    <Search className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                    <div className="flex-1">
                        <span className="text-sm font-medium text-amber-800">Not Found in SOC Report</span>
                        {expanded && (
                            <p className="text-sm text-amber-700 mt-1">{suggestion.description}</p>
                        )}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
};
