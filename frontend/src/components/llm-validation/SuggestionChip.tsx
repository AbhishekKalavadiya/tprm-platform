/**
 * Inline suggestion chip rendered next to each question in assessor review mode.
 * Shows finding type, severity, description, and evidence quote.
 * Accept/Dismiss actions.
 */

import React, { useState } from 'react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Card, CardContent } from '../ui/card';
import { Bot, Check, X } from 'lucide-react';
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

    // Show "no issues" indicator for none/None findings
    if (!suggestion || !suggestion.description) {
        return null;
    }

    if (suggestion.findingType === 'none' || suggestion.severity === 'None') {
        return (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-md text-sm text-emerald-700">
                <Check className="h-4 w-4" />
                <span>AI validated — no issues found</span>
            </div>
        );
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

    const findingLabel = suggestion.findingType === 'contradiction' ? 'Contradiction'
        : suggestion.findingType === 'evidence_insufficient' ? 'Insufficient Evidence'
        : suggestion.findingType === 'control_missing' ? 'Missing Control'
        : 'Finding';

    return (
        <>
            <Card className={`border ${severityColors[suggestion.severity || ''] || 'border-gray-200'} mb-2`}>
                <CardContent className="p-3">
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                                <Bot className="h-4 w-4 text-indigo-500" />
                                <span className="text-sm font-medium">AI Suggestion</span>
                                <Badge variant="outline" className="text-xs">
                                    {findingLabel}
                                </Badge>
                                <Badge className={`text-xs ${severityColors[suggestion.severity || ''] || ''}`}>
                                    {suggestion.severity}
                                </Badge>
                            </div>
                            <p className="text-sm text-gray-700 mt-1">{suggestion.description}</p>
                            {suggestion.evidenceQuote && (
                                <p className="text-xs text-gray-500 mt-1 italic border-l-2 border-gray-300 pl-2">
                                    Evidence: "{suggestion.evidenceQuote}"
                                </p>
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
};
