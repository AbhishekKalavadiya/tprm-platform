/**
 * Modal to review sanitized document text, entity stats, confidence score, and warnings.
 * Assessor must approve sanitization before running LLM validation.
 */

import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Checkbox } from '../ui/checkbox';
import { Label } from '../ui/label';
import { ShieldCheck, AlertTriangle, Loader2 } from 'lucide-react';
import { llmValidationApi, SanitizedDocPreview } from '../../services/llmValidationApi';


interface SanitizationReviewModalProps {
    open: boolean;
    onClose: () => void;
    assessmentId: string;
    docId: string | null;
    onApproved: () => void;
}

export const SanitizationReviewModal: React.FC<SanitizationReviewModalProps> = ({
    open,
    onClose,
    assessmentId,
    docId,
    onApproved
}) => {
    const [doc, setDoc] = useState<SanitizedDocPreview | null>(null);
    const [loading, setLoading] = useState(false);
    const [approving, setApproving] = useState(false);
    const [warningsAcked, setWarningsAcked] = useState(false);

    useEffect(() => {
        if (!open || !docId) return;
        setLoading(true);
        llmValidationApi.getSanitizedDocument(assessmentId, docId)
            .then((res: any) => setDoc(res.data.data))
            .catch(() => setDoc(null))
            .finally(() => setLoading(false));
    }, [open, docId, assessmentId]);

    const handleApprove = async () => {
        if (!docId) return;
        setApproving(true);
        try {
            await llmValidationApi.approveSanitization(assessmentId, docId);
            onApproved();
            onClose();
        } catch (err: any) {
            console.error('Approve failed:', err);
        } finally {
            setApproving(false);
        }
    };

    const confidence = doc?.statistics?.confidenceScore ?? 1;
    const hasWarnings = (doc?.statistics?.warnings?.length ?? 0) > 0;
    const needsAck = confidence < 0.9 && hasWarnings;
    const canApprove = !needsAck || warningsAcked;

    return (
        <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="max-w-3xl max-h-[80vh] overflow-hidden flex flex-col">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <ShieldCheck className="h-5 w-5 text-indigo-500" />
                        Sanitization Review
                    </DialogTitle>
                </DialogHeader>

                {loading ? (
                    <div className="flex items-center justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
                    </div>
                ) : doc ? (
                    <div className="flex flex-col gap-4 overflow-y-auto pr-2">
                        {/* Stats bar */}
                        <div className="flex items-center gap-4 flex-wrap">
                            <div className="flex items-center gap-2">
                                <span className="text-sm text-gray-500">Confidence:</span>
                                <Badge variant={confidence >= 0.9 ? 'default' : 'destructive'}>
                                    {(confidence * 100).toFixed(0)}%
                                </Badge>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-sm text-gray-500">Entities masked:</span>
                                <Badge variant="outline">{doc.statistics.totalEntities}</Badge>
                            </div>
                            {Object.entries(doc.statistics.byType || {}).map(([type, count]) => (
                                <Badge key={type} variant="secondary" className="text-xs">
                                    {type}: {count as number}
                                </Badge>
                            ))}
                        </div>

                        {/* Warnings */}
                        {hasWarnings && (
                            <div className="bg-red-50 border border-red-200 rounded-md p-3">
                                <div className="flex items-center gap-2 mb-1">
                                    <AlertTriangle className="h-4 w-4 text-red-600" />
                                    <span className="text-sm font-medium text-red-700">Warnings</span>
                                </div>
                                <ul className="text-sm text-red-600 list-disc pl-5">
                                    {doc.statistics.warnings.map((w: string, i: number) => (
                                        <li key={i}>{w}</li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* Sanitized text preview */}
                        <div className="bg-gray-50 rounded-md p-3 max-h-[40vh] overflow-y-auto">
                            <pre className="text-xs font-mono whitespace-pre-wrap text-gray-700">
                                {(doc.sanitizedText || '(Text unavailable — file may have expired)').split(/(\[[A-Z_]+(?:_\d+)?\])/g).map((part: string, idx: number) =>
                                    /^\[[A-Z_]+(?:_\d+)?\]$/.test(part)
                                        ? <span key={idx} className="bg-indigo-100 text-indigo-800 px-0.5 rounded font-semibold">{part}</span>
                                        : part
                                )}
                            </pre>
                        </div>

                        {/* Warning acknowledgement checkbox */}
                        {needsAck && (
                            <div className="flex items-center gap-2">
                                <Checkbox
                                    id="ackWarnings"
                                    checked={warningsAcked}
                                    onCheckedChange={(checked) => setWarningsAcked(!!checked)}
                                />
                                <Label htmlFor="ackWarnings" className="text-sm text-gray-600">
                                    I acknowledge the warnings above and confirm the sanitized text is safe to send to the AI model
                                </Label>
                            </div>
                        )}
                    </div>
                ) : (
                    <p className="text-sm text-gray-500 py-4">Document not found.</p>
                )}

                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <Button
                        onClick={handleApprove}
                        disabled={!canApprove || approving || !doc || doc.approved}
                    >
                        {approving ? 'Approving...' : doc?.approved ? 'Already Approved' : 'Approve Sanitization'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
