import React, { useState } from 'react';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { AlertTriangle, CheckCircle, X, ChevronDown, ChevronUp, MessageSquare } from 'lucide-react';
import { Contradiction } from '../../services/evidenceApi';

interface ContradictionCardProps {
    contradiction: Contradiction;
    onUpdateStatus: (id: string, status: string, note?: string) => void;
}

const severityColors: Record<string, string> = {
    Critical: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
    High: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
    Medium: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
    Low: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
};

const categoryLabels: Record<string, string> = {
    direct_contradiction: 'Direct Contradiction',
    scope_mismatch: 'Scope Mismatch',
    temporal_gap: 'Temporal Gap',
    partial_implementation: 'Partial Implementation',
    missing_evidence: 'Missing Evidence',
};

export const ContradictionCard: React.FC<ContradictionCardProps> = ({
    contradiction,
    onUpdateStatus,
}) => {
    const [expanded, setExpanded] = useState(false);
    const [resolveNote, setResolveNote] = useState('');
    const [showResolveInput, setShowResolveInput] = useState(false);

    const isResolved = contradiction.status === 'resolved' || contradiction.status === 'dismissed';

    return (
        <Card className={`${isResolved ? 'opacity-60' : ''}`}>
            <CardContent className="p-4">
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2 flex-1">
                        <AlertTriangle className={`h-4 w-4 mt-0.5 flex-shrink-0 ${
                            contradiction.severity === 'Critical' ? 'text-red-500' :
                            contradiction.severity === 'High' ? 'text-orange-500' :
                            contradiction.severity === 'Medium' ? 'text-yellow-500' : 'text-blue-500'
                        }`} />
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                                <Badge className={severityColors[contradiction.severity]}>
                                    {contradiction.severity}
                                </Badge>
                                <Badge variant="outline" className="text-xs">
                                    {categoryLabels[contradiction.category] || contradiction.category}
                                </Badge>
                                {contradiction.status !== 'open' && (
                                    <Badge variant="outline" className="text-xs text-green-600">
                                        {contradiction.status}
                                    </Badge>
                                )}
                            </div>
                            <p className="text-sm font-medium">{contradiction.questionText}</p>
                        </div>
                    </div>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setExpanded(!expanded)}
                        className="flex-shrink-0"
                    >
                        {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </Button>
                </div>

                {/* Summary */}
                <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-md bg-red-50 dark:bg-red-900/10 p-3">
                        <p className="text-xs font-medium text-red-700 dark:text-red-400 mb-1">Vendor Claims</p>
                        <p className="text-sm">{contradiction.vendorClaim}</p>
                    </div>
                    <div className="rounded-md bg-green-50 dark:bg-green-900/10 p-3">
                        <p className="text-xs font-medium text-green-700 dark:text-green-400 mb-1">Evidence Shows</p>
                        <p className="text-sm">{contradiction.evidenceReality}</p>
                    </div>
                </div>

                {/* Expanded details */}
                {expanded && (
                    <div className="mt-3 space-y-3">
                        {contradiction.vendorQuote && (
                            <div className="border-l-2 border-red-300 pl-3">
                                <p className="text-xs text-gray-500 mb-1">Vendor&apos;s exact words:</p>
                                <p className="text-sm italic text-gray-600 dark:text-gray-400">&ldquo;{contradiction.vendorQuote}&rdquo;</p>
                            </div>
                        )}
                        {contradiction.evidenceQuote && (
                            <div className="border-l-2 border-green-300 pl-3">
                                <p className="text-xs text-gray-500 mb-1">Document evidence:</p>
                                <p className="text-sm italic text-gray-600 dark:text-gray-400">&ldquo;{contradiction.evidenceQuote}&rdquo;</p>
                            </div>
                        )}
                        {contradiction.suggestedFollowUp && (
                            <div className="flex items-start gap-2 bg-blue-50 dark:bg-blue-900/10 rounded-md p-3">
                                <MessageSquare className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                                <div>
                                    <p className="text-xs font-medium text-blue-700 dark:text-blue-400 mb-1">Suggested Follow-Up</p>
                                    <p className="text-sm">{contradiction.suggestedFollowUp}</p>
                                </div>
                            </div>
                        )}
                        {contradiction.resolutionNote && (
                            <div className="bg-gray-50 dark:bg-gray-800 rounded-md p-3">
                                <p className="text-xs text-gray-500 mb-1">Resolution note:</p>
                                <p className="text-sm">{contradiction.resolutionNote}</p>
                            </div>
                        )}
                    </div>
                )}

                {/* Actions */}
                {!isResolved && (
                    <div className="mt-3 flex items-center gap-2">
                        {!showResolveInput ? (
                            <>
                                {contradiction.status === 'open' && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => onUpdateStatus(contradiction._id, 'acknowledged')}
                                    >
                                        Acknowledge
                                    </Button>
                                )}
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setShowResolveInput(true)}
                                >
                                    <CheckCircle className="h-3 w-3 mr-1" /> Resolve
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => onUpdateStatus(contradiction._id, 'dismissed', 'Not applicable')}
                                >
                                    <X className="h-3 w-3 mr-1" /> Dismiss
                                </Button>
                            </>
                        ) : (
                            <div className="flex items-center gap-2 w-full">
                                <input
                                    type="text"
                                    placeholder="Resolution note..."
                                    value={resolveNote}
                                    onChange={e => setResolveNote(e.target.value)}
                                    className="flex-1 text-sm border rounded-md px-2 py-1 dark:bg-gray-800 dark:border-gray-700"
                                />
                                <Button
                                    size="sm"
                                    onClick={() => {
                                        onUpdateStatus(contradiction._id, 'resolved', resolveNote);
                                        setShowResolveInput(false);
                                    }}
                                >
                                    Save
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setShowResolveInput(false)}
                                >
                                    Cancel
                                </Button>
                            </div>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
};
