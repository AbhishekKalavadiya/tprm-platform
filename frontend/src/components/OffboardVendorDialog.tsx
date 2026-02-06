import React, { useState, useEffect } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from './ui/dialog';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Checkbox } from './ui/checkbox';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from './ui/select';
import { AlertCircle, Archive, ClipboardList, Loader2 } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from './ui/Alert';
import api from '../services/api';

interface Questionnaire {
    _id: string;
    title: string;
    questions: any[];
}

interface OffboardVendorDialogProps {
    vendorId: string;
    vendorName: string;
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

export const OffboardVendorDialog: React.FC<OffboardVendorDialogProps> = ({
    vendorId,
    vendorName,
    isOpen,
    onClose,
    onSuccess
}) => {
    const [reason, setReason] = useState<string>('');
    const [notes, setNotes] = useState('');
    const [notifyStakeholders, setNotifyStakeholders] = useState(true);
    const [requiresQuestionnaire, setRequiresQuestionnaire] = useState(false);
    const [selectedQuestionnaireId, setSelectedQuestionnaireId] = useState<string>('');
    const [questionnaires, setQuestionnaires] = useState<Questionnaire[]>([]);
    const [loadingQuestionnaires, setLoadingQuestionnaires] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Fetch offboard questionnaires when dialog opens
    useEffect(() => {
        if (isOpen) {
            fetchOffboardQuestionnaires();
        }
    }, [isOpen]);

    const fetchOffboardQuestionnaires = async () => {
        try {
            setLoadingQuestionnaires(true);
            const response = await api.get('/questionnaires?usageType=Offboard&isActive=true');
            setQuestionnaires(response.data.data?.questionnaires || []);
        } catch (err) {
            console.error('Failed to fetch offboard questionnaires:', err);
            setQuestionnaires([]);
        } finally {
            setLoadingQuestionnaires(false);
        }
    };

    const handleOffboard = async () => {
        if (!reason) {
            setError('Please select an offboarding reason');
            return;
        }

        if (requiresQuestionnaire && !selectedQuestionnaireId) {
            setError('Please select an offboarding questionnaire');
            return;
        }

        try {
            setLoading(true);
            setError('');

            await api.post(`/automation/offboard-vendor/${vendorId}`, {
                reason,
                notes,
                notifyStakeholders,
                questionnaireId: requiresQuestionnaire ? selectedQuestionnaireId : undefined
            });

            onSuccess();
            onClose();
            // Reset form
            setReason('');
            setNotes('');
            setRequiresQuestionnaire(false);
            setSelectedQuestionnaireId('');
        } catch (err: any) {
            console.error('Offboarding failed:', err);
            setError(err.response?.data?.message || 'Failed to offboard vendor');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !loading && !open && onClose()}>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-destructive">
                        <Archive className="h-5 w-5" />
                        Offboard Vendor
                    </DialogTitle>
                    <DialogDescription>
                        {requiresQuestionnaire
                            ? <>This will initiate an offboarding workflow for <strong>{vendorName}</strong>. The vendor contact will need to complete the questionnaire before final approval.</>
                            : <>This action will archive <strong>{vendorName}</strong> and close all open assessments. You cannot undo this action easily.</>
                        }
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 py-4">
                    {error && (
                        <Alert variant="destructive">
                            <AlertCircle className="h-4 w-4" />
                            <AlertTitle>Error</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    )}

                    <div className="grid gap-2">
                        <Label htmlFor="reason">Reason for Offboarding <span className="text-destructive">*</span></Label>
                        <Select value={reason} onValueChange={setReason}>
                            <SelectTrigger id="reason">
                                <SelectValue placeholder="Select a reason" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Contract Terminated">Contract Terminated</SelectItem>
                                <SelectItem value="Project Completed">Project Completed</SelectItem>
                                <SelectItem value="Vendor Consolidation">Vendor Consolidation</SelectItem>
                                <SelectItem value="Performance Issues">Performance Issues</SelectItem>
                                <SelectItem value="Compliance Violation">Compliance Violation</SelectItem>
                                <SelectItem value="Strategic Shift">Strategic Shift</SelectItem>
                                <SelectItem value="Other">Other</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="notes">Additional Notes</Label>
                        <Textarea
                            id="notes"
                            placeholder="Enter any additional details about this offboarding..."
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            rows={3}
                        />
                    </div>

                    {/* Questionnaire Option */}
                    <div className="flex items-center space-x-2 border p-3 rounded-md bg-blue-50/50 border-blue-100">
                        <Checkbox
                            id="requiresQuestionnaire"
                            checked={requiresQuestionnaire}
                            onCheckedChange={(checked) => {
                                setRequiresQuestionnaire(checked as boolean);
                                if (!checked) setSelectedQuestionnaireId('');
                            }}
                        />
                        <div className="grid gap-1.5 leading-none">
                            <Label
                                htmlFor="requiresQuestionnaire"
                                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                            >
                                <span className="flex items-center gap-1.5">
                                    <ClipboardList className="h-4 w-4 text-blue-600" />
                                    Require Offboarding Questionnaire
                                </span>
                            </Label>
                            <p className="text-xs text-muted-foreground">
                                Vendor contact must complete a questionnaire before offboarding is finalized.
                            </p>
                        </div>
                    </div>

                    {/* Questionnaire Selection */}
                    {requiresQuestionnaire && (
                        <div className="grid gap-2 pl-4 border-l-2 border-blue-200">
                            <Label htmlFor="questionnaire">Select Offboarding Questionnaire <span className="text-destructive">*</span></Label>
                            {loadingQuestionnaires ? (
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Loading questionnaires...
                                </div>
                            ) : questionnaires.length === 0 ? (
                                <p className="text-sm text-amber-600 bg-amber-50 p-2 rounded border border-amber-200">
                                    No offboard questionnaires found. Create one in the Questionnaires page with "Offboard Assessment" usage type.
                                </p>
                            ) : (
                                <Select value={selectedQuestionnaireId} onValueChange={setSelectedQuestionnaireId}>
                                    <SelectTrigger id="questionnaire">
                                        <SelectValue placeholder="Select a questionnaire" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {questionnaires.map(q => (
                                            <SelectItem key={q._id} value={q._id}>
                                                {q.title} ({q.questions?.length || 0} questions)
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                        </div>
                    )}

                    <div className="flex items-center space-x-2 border p-3 rounded-md bg-muted/20">
                        <Checkbox
                            id="notify"
                            checked={notifyStakeholders}
                            onCheckedChange={(checked) => setNotifyStakeholders(checked as boolean)}
                        />
                        <div className="grid gap-1.5 leading-none">
                            <Label
                                htmlFor="notify"
                                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                            >
                                Notify Stakeholders
                            </Label>
                            <p className="text-xs text-muted-foreground">
                                Send email notifications to Business Owner, Internal Owner, and Assessor.
                            </p>
                        </div>
                    </div>
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={onClose} disabled={loading}>
                        Cancel
                    </Button>
                    <Button
                        variant={requiresQuestionnaire ? "default" : "destructive"}
                        onClick={handleOffboard}
                        disabled={loading || (requiresQuestionnaire && questionnaires.length === 0)}
                    >
                        {loading ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                {requiresQuestionnaire ? 'Initiating...' : 'Offboarding...'}
                            </>
                        ) : requiresQuestionnaire ? (
                            'Start Offboarding Workflow'
                        ) : (
                            'Confirm Offboarding'
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
