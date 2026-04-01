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
import { Label } from './ui/label';
import { Separator } from './ui/separator';
import { RefreshCw, Calendar, Zap } from 'lucide-react';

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

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <RefreshCw className="h-5 w-5 text-blue-600" />
                        Reassess Vendor
                    </DialogTitle>
                    <DialogDescription>
                        Schedule or immediately start a reassessment for <strong>{vendorName}</strong>.
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 py-4">
                    {/* Schedule for future date */}
                    <div className="p-4 border rounded-lg bg-slate-50">
                        <Label className="text-sm font-semibold flex items-center gap-2 mb-2">
                            <Calendar className="h-4 w-4 text-slate-600" />
                            Schedule Reassessment
                        </Label>
                        <p className="text-xs text-muted-foreground mb-3">
                            A new Inherent Risk Assessment will be auto-triggered on this date.
                        </p>
                        <input
                            type="date"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            min={new Date(Date.now() + 86400000).toISOString().split('T')[0]}
                            className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        />
                        <Button
                            className="w-full mt-3"
                            onClick={handleSchedule}
                            disabled={!date || submitting}
                        >
                            {submitting ? 'Scheduling...' : 'Schedule Reassessment'}
                        </Button>
                    </div>

                    <div className="flex items-center gap-3">
                        <Separator className="flex-1" />
                        <span className="text-xs text-muted-foreground font-medium">OR</span>
                        <Separator className="flex-1" />
                    </div>

                    {/* Start immediately */}
                    <Button
                        variant="outline"
                        className="w-full h-auto py-3 flex items-center gap-3 border-blue-200 hover:bg-blue-50 hover:border-blue-300"
                        onClick={handleImmediate}
                        disabled={submitting}
                    >
                        <Zap className="h-4 w-4 text-blue-600" />
                        <div className="text-left">
                            <p className="text-sm font-medium">Start Reassessment Now</p>
                            <p className="text-[11px] text-muted-foreground">
                                Immediately create a new Inherent Risk Assessment
                            </p>
                        </div>
                    </Button>
                </div>

                <DialogFooter>
                    <Button variant="ghost" onClick={onClose} disabled={submitting}>
                        Cancel
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
