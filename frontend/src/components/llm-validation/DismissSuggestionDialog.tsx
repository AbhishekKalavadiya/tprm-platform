/**
 * Dialog for dismissing an LLM suggestion with a required reason.
 */

import React, { useState } from 'react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';

interface DismissSuggestionDialogProps {
    open: boolean;
    onClose: () => void;
    onConfirm: (reason: string) => void;
}

export const DismissSuggestionDialog: React.FC<DismissSuggestionDialogProps> = ({
    open,
    onClose,
    onConfirm
}) => {
    const [reason, setReason] = useState('');

    const handleConfirm = () => {
        if (!reason.trim()) return;
        onConfirm(reason.trim());
        setReason('');
    };

    return (
        <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>Dismiss AI Suggestion</DialogTitle>
                </DialogHeader>
                <div className="grid gap-3 py-2">
                    <Label htmlFor="dismissReason">Reason for dismissal *</Label>
                    <Textarea
                        id="dismissReason"
                        placeholder="Why is this suggestion not applicable?"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        rows={3}
                    />
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <Button onClick={handleConfirm} disabled={!reason.trim()}>
                        Dismiss Suggestion
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
