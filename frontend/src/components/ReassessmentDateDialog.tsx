import React, { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogDescription,
} from './ui/dialog';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';
import { RefreshCw, Calendar, Zap, Clock, ArrowRight, AlertCircle } from 'lucide-react';
import { cn } from '../lib/utils';

interface ReassessmentDateDialogProps {
    isOpen: boolean;
    onClose: () => void;
    vendorName: string;
    currentReassessmentDate?: string | null;
    onConfirm: (date: string | null, immediate: boolean) => Promise<void>;
}

export const ReassessmentDateDialog: React.FC<ReassessmentDateDialogProps> = ({
    isOpen,
    onClose,
    vendorName,
    currentReassessmentDate,
    onConfirm
}) => {
    const [date, setDate] = useState(
        currentReassessmentDate
            ? new Date(currentReassessmentDate).toISOString().split('T')[0]
            : ''
    );
    const [submitting, setSubmitting] = useState(false);
    const [mode, setMode] = useState<'schedule' | 'immediate' | null>(null);

    const handleSchedule = async () => {
        if (!date) return;
        try {
            setSubmitting(true);
            await onConfirm(date, false);
            onClose();
        } catch (err) {
            console.error(err);
        } finally {
            setSubmitting(false);
        }
    };

    const handleImmediate = async () => {
        try {
            setSubmitting(true);
            await onConfirm(null, true);
            onClose();
        } catch (err) {
            console.error(err);
        } finally {
            setSubmitting(false);
        }
    };

    const handleClose = () => {
        setMode(null);
        onClose();
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => { if (!open) handleClose(); }}>
            <DialogContent className="max-w-lg p-0 gap-0">
                <DialogHeader className="p-6 pb-4">
                    <DialogTitle className="flex items-center gap-2 text-xl">
                        <RefreshCw className="h-5 w-5 text-primary" />
                        Reassess Vendor
                    </DialogTitle>
                    <DialogDescription>
                        Initiate a periodic reassessment for <strong>{vendorName}</strong>. This will create a new Inherent Risk Assessment.
                    </DialogDescription>
                </DialogHeader>

                <div className="px-6 pb-2">
                    {/* Vendor Info Bar */}
                    <div className="bg-slate-50 border rounded-lg p-3 flex items-center justify-between mb-5">
                        <div className="flex items-center gap-2">
                            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-xs">
                                Active
                            </Badge>
                            <span className="text-sm font-medium">{vendorName}</span>
                        </div>
                        {currentReassessmentDate && (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <Clock className="h-3 w-3" />
                                Next due: {new Date(currentReassessmentDate).toLocaleDateString()}
                            </div>
                        )}
                    </div>

                    {/* Mode Selection */}
                    {!mode ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                            <button
                                className="h-auto p-5 flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 transition-all group text-center"
                                onClick={() => setMode('schedule')}
                            >
                                <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center group-hover:scale-110 transition-transform">
                                    <Calendar className="h-5 w-5 text-blue-600" />
                                </div>
                                <div>
                                    <p className="font-semibold text-sm text-slate-900">Schedule for Later</p>
                                    <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                                        Set a future date for automatic reassessment
                                    </p>
                                </div>
                            </button>

                            <button
                                className="h-auto p-5 flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-slate-200 hover:border-orange-300 hover:bg-orange-50/50 transition-all group text-center"
                                onClick={() => setMode('immediate')}
                            >
                                <div className="h-10 w-10 rounded-full bg-orange-100 flex items-center justify-center group-hover:scale-110 transition-transform">
                                    <Zap className="h-5 w-5 text-orange-600" />
                                </div>
                                <div>
                                    <p className="font-semibold text-sm text-slate-900">Start Immediately</p>
                                    <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                                        Begin the reassessment process right now
                                    </p>
                                </div>
                            </button>
                        </div>
                    ) : mode === 'schedule' ? (
                        <div className="space-y-4 mb-4 animate-in fade-in slide-in-from-bottom-2">
                            <div className="flex items-center justify-between">
                                <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100 text-xs px-3 py-1">
                                    <Calendar className="h-3 w-3 mr-1.5" />
                                    Schedule for Later
                                </Badge>
                                <Button variant="ghost" size="sm" className="text-xs" onClick={() => setMode(null)}>
                                    Change
                                </Button>
                            </div>

                            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                <p className="text-xs text-blue-800 font-medium mb-3">
                                    Select a date for the next reassessment. A new Inherent Risk Assessment will be automatically triggered on this date.
                                </p>
                                <input
                                    type="date"
                                    value={date}
                                    onChange={(e) => setDate(e.target.value)}
                                    min={new Date(Date.now() + 86400000).toISOString().split('T')[0]}
                                    className="flex h-10 w-full rounded-md border border-blue-200 bg-white px-3 py-2 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                                />
                            </div>

                            {date && (
                                <div className="bg-slate-50 p-3 rounded-lg border text-xs text-slate-700 flex items-start gap-2">
                                    <ArrowRight className="h-3.5 w-3.5 mt-0.5 shrink-0 text-blue-600" />
                                    <span>
                                        Reassessment will be auto-triggered on <strong>{new Date(date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</strong>. Vendor status will change to <strong>In Assessment</strong>.
                                    </span>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-4 mb-4 animate-in fade-in slide-in-from-bottom-2">
                            <div className="flex items-center justify-between">
                                <Badge className="bg-orange-100 text-orange-800 hover:bg-orange-100 text-xs px-3 py-1">
                                    <Zap className="h-3 w-3 mr-1.5" />
                                    Start Immediately
                                </Badge>
                                <Button variant="ghost" size="sm" className="text-xs" onClick={() => setMode(null)}>
                                    Change
                                </Button>
                            </div>

                            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                                <div className="flex items-start gap-2">
                                    <AlertCircle className="h-4 w-4 text-orange-600 mt-0.5 shrink-0" />
                                    <div className="text-xs text-orange-800 space-y-2">
                                        <p className="font-medium">This will immediately:</p>
                                        <ul className="list-disc pl-4 space-y-1">
                                            <li>Create a new <strong>Periodic Inherent Risk Assessment</strong></li>
                                            <li>Change vendor status from <strong>Approved - Active</strong> to <strong>In Assessment</strong></li>
                                            <li>Notify the assigned business owner</li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <DialogFooter className="p-6 pt-4 border-t flex justify-between sm:justify-between items-center bg-slate-50/50">
                    <Button variant="ghost" onClick={handleClose} disabled={submitting}>
                        Cancel
                    </Button>
                    {mode === 'schedule' && (
                        <Button
                            onClick={handleSchedule}
                            disabled={!date || submitting}
                            className="bg-blue-600 hover:bg-blue-700"
                        >
                            {submitting ? 'Scheduling...' : 'Schedule Reassessment'}
                            <Calendar className="ml-2 h-4 w-4" />
                        </Button>
                    )}
                    {mode === 'immediate' && (
                        <Button
                            onClick={handleImmediate}
                            disabled={submitting}
                            className="bg-orange-600 hover:bg-orange-700"
                        >
                            {submitting ? 'Starting...' : 'Start Reassessment Now'}
                            <Zap className="ml-2 h-4 w-4" />
                        </Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
