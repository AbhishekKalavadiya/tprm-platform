/**
 * Offboarded Vendors Dialog
 * Shows list of offboarded vendors with details and questionnaire responses
 */

import React, { useState, useEffect } from 'react';
import api from '../services/api';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from './ui/dialog';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from './ui/table';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { ScrollArea } from './ui/scroll-area';
import { Separator } from './ui/separator';
import {
    Archive,
    Calendar,
    User,
    FileText,
    Building2,
    ChevronRight,
    ArrowLeft,
    Loader2,
    CheckCircle,
    X,
    Clock,
    MessageSquare,
} from 'lucide-react';

interface OffboardedVendor {
    _id: string;
    name: string;
    status: string;
    offboardedAt?: string;
    offboardedBy?: {
        _id: string;
        name: string;
        email: string;
    };
    offboardingReason?: string;
    offboardingNotes?: string;
    offboardingStatus?: string;
    offboardingAssessmentId?: string;
    businessOwnerId?: {
        _id: string;
        name: string;
        email: string;
    };
    internalOwner?: {
        _id: string;
        name: string;
        email: string;
    };
    category?: string;
    riskTier?: string;
    contactName?: string;
    contactEmail?: string;
    createdAt?: string;
}

interface AssessmentResponse {
    questionId: string;
    question: string;
    answer: string;
    comment?: string;
}

interface Assessment {
    _id: string;
    name: string;
    status: string;
    submittedDate?: string;
    responses: AssessmentResponse[];
    questionnaireId?: {
        title: string;
    };
}

interface OffboardedVendorsDialogProps {
    isOpen: boolean;
    onClose: () => void;
}

export const OffboardedVendorsDialog: React.FC<OffboardedVendorsDialogProps> = ({
    isOpen,
    onClose,
}) => {
    const [vendors, setVendors] = useState<OffboardedVendor[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedVendor, setSelectedVendor] = useState<OffboardedVendor | null>(null);
    const [assessment, setAssessment] = useState<Assessment | null>(null);
    const [loadingAssessment, setLoadingAssessment] = useState(false);

    useEffect(() => {
        if (isOpen) {
            fetchOffboardedVendors();
        } else {
            setSelectedVendor(null);
            setAssessment(null);
        }
    }, [isOpen]);

    const fetchOffboardedVendors = async () => {
        try {
            setLoading(true);
            const response = await api.get('/vendors?status=Offboarded');
            setVendors(response.data.data?.vendors || []);
        } catch (err) {
            console.error('Failed to fetch offboarded vendors:', err);
            setVendors([]);
        } finally {
            setLoading(false);
        }
    };

    const fetchAssessment = async (assessmentId: string) => {
        try {
            setLoadingAssessment(true);
            const response = await api.get(`/assessments/${assessmentId}`);
            setAssessment(response.data.data?.assessment || null);
        } catch (err) {
            console.error('Failed to fetch assessment:', err);
            setAssessment(null);
        } finally {
            setLoadingAssessment(false);
        }
    };

    const handleVendorSelect = async (vendor: OffboardedVendor) => {
        setSelectedVendor(vendor);
        if (vendor.offboardingAssessmentId) {
            await fetchAssessment(vendor.offboardingAssessmentId);
        }
    };

    const handleBack = () => {
        setSelectedVendor(null);
        setAssessment(null);
    };

    const formatDate = (dateString?: string) => {
        if (!dateString) return 'N/A';
        try {
            const date = new Date(dateString);
            return date.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: '2-digit'
            });
        } catch {
            return 'N/A';
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={() => onClose()}>
            <DialogContent className="max-w-4xl max-h-[85vh] overflow-hidden flex flex-col">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Archive className="h-5 w-5 text-slate-600" />
                        {selectedVendor ? (
                            <>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleBack}
                                    className="mr-2 -ml-2"
                                >
                                    <ArrowLeft className="h-4 w-4" />
                                </Button>
                                {selectedVendor.name} - Offboarding Details
                            </>
                        ) : (
                            'Offboarded Vendors'
                        )}
                    </DialogTitle>
                    <DialogDescription>
                        {selectedVendor
                            ? 'View offboarding details and questionnaire responses.'
                            : 'List of vendors that have been offboarded from the system.'}
                    </DialogDescription>
                </DialogHeader>

                <ScrollArea className="flex-1 -mx-6 px-6">
                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
                        </div>
                    ) : selectedVendor ? (
                        // Detailed View
                        <div className="space-y-6 pb-6">
                            {/* Vendor Summary Card */}
                            <Card className="bg-slate-50 border-slate-200">
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-lg flex items-center gap-2">
                                        <Building2 className="h-5 w-5" />
                                        Vendor Information
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <span className="text-muted-foreground">Name:</span>
                                        <p className="font-medium">{selectedVendor.name}</p>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground">Category:</span>
                                        <p className="font-medium">{selectedVendor.category || 'N/A'}</p>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground">Risk Tier:</span>
                                        <Badge variant="outline" className="ml-1">
                                            {selectedVendor.riskTier || 'N/A'}
                                        </Badge>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground">Contact:</span>
                                        <p className="font-medium">
                                            {selectedVendor.contactName || 'N/A'}
                                            {selectedVendor.contactEmail && (
                                                <span className="text-xs text-muted-foreground ml-1">
                                                    ({selectedVendor.contactEmail})
                                                </span>
                                            )}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground">Business Owner:</span>
                                        <p className="font-medium">
                                            {selectedVendor.internalOwner?.name || selectedVendor.businessOwnerId?.name || 'N/A'}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground">Onboarded:</span>
                                        <p className="font-medium">{formatDate(selectedVendor.createdAt)}</p>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Offboarding Details Card */}
                            <Card className="bg-amber-50 border-amber-200">
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-lg flex items-center gap-2 text-amber-800">
                                        <Archive className="h-5 w-5" />
                                        Offboarding Details
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <span className="text-muted-foreground">Offboarded On:</span>
                                        <p className="font-medium flex items-center gap-1">
                                            <Calendar className="h-3.5 w-3.5" />
                                            {formatDate(selectedVendor.offboardedAt)}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground">Offboarded By:</span>
                                        <p className="font-medium flex items-center gap-1">
                                            <User className="h-3.5 w-3.5" />
                                            {selectedVendor.offboardedBy?.name || 'N/A'}
                                        </p>
                                    </div>
                                    <div className="col-span-2">
                                        <span className="text-muted-foreground">Reason:</span>
                                        <p className="font-medium">
                                            {selectedVendor.offboardingReason || 'Not specified'}
                                        </p>
                                    </div>
                                    {selectedVendor.offboardingNotes && (
                                        <div className="col-span-2">
                                            <span className="text-muted-foreground">Notes:</span>
                                            <p className="font-medium">{selectedVendor.offboardingNotes}</p>
                                        </div>
                                    )}
                                    <div>
                                        <span className="text-muted-foreground">Status:</span>
                                        <Badge className="ml-2 bg-amber-100 text-amber-800 border-amber-300">
                                            {selectedVendor.offboardingStatus || 'Completed'}
                                        </Badge>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Questionnaire Responses */}
                            {selectedVendor.offboardingAssessmentId && (
                                <Card>
                                    <CardHeader className="pb-2">
                                        <CardTitle className="text-lg flex items-center gap-2">
                                            <FileText className="h-5 w-5" />
                                            Offboarding Questionnaire Responses
                                            {assessment?.questionnaireId?.title && (
                                                <Badge variant="outline" className="ml-2 text-xs font-normal">
                                                    {assessment.questionnaireId.title}
                                                </Badge>
                                            )}
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        {loadingAssessment ? (
                                            <div className="flex items-center justify-center py-8">
                                                <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                                            </div>
                                        ) : assessment && assessment.responses?.length > 0 ? (
                                            <div className="space-y-4">
                                                {assessment.responses.map((response, index) => (
                                                    <div
                                                        key={response.questionId || index}
                                                        className="p-4 rounded-lg border bg-slate-50"
                                                    >
                                                        <div className="flex items-start gap-3">
                                                            <div className="flex-shrink-0 w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center text-xs font-medium">
                                                                {index + 1}
                                                            </div>
                                                            <div className="flex-1 space-y-2">
                                                                <p className="font-medium text-sm">
                                                                    {response.question}
                                                                </p>
                                                                <div className="flex items-start gap-2">
                                                                    <MessageSquare className="h-4 w-4 text-blue-500 mt-0.5" />
                                                                    <p className="text-sm text-slate-700">
                                                                        {response.answer || (
                                                                            <span className="italic text-muted-foreground">
                                                                                No answer provided
                                                                            </span>
                                                                        )}
                                                                    </p>
                                                                </div>
                                                                {response.comment && (
                                                                    <p className="text-xs text-muted-foreground ml-6 italic">
                                                                        Comment: {response.comment}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="text-center py-8 text-muted-foreground">
                                                <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                                                <p>No questionnaire responses available.</p>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            )}

                            {/* Read-only notice */}
                            <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
                                <X className="h-4 w-4" />
                                <span>This vendor is archived and cannot be edited.</span>
                            </div>
                        </div>
                    ) : vendors.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                            <Archive className="h-12 w-12 mb-4 opacity-50" />
                            <p className="text-lg font-medium">No offboarded vendors</p>
                            <p className="text-sm">Vendors that are offboarded will appear here.</p>
                        </div>
                    ) : (
                        // Vendor List
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Vendor Name</TableHead>
                                    <TableHead>Reason</TableHead>
                                    <TableHead>Offboarded On</TableHead>
                                    <TableHead>Offboarded By</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {vendors.map((vendor) => (
                                    <TableRow
                                        key={vendor._id}
                                        className="cursor-pointer hover:bg-slate-50"
                                        onClick={() => handleVendorSelect(vendor)}
                                    >
                                        <TableCell>
                                            <div className="flex items-center gap-2">
                                                <Building2 className="h-4 w-4 text-slate-400" />
                                                <span className="font-medium">{vendor.name}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant="outline" className="text-xs">
                                                {vendor.offboardingReason || 'Not specified'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                                                <Calendar className="h-3.5 w-3.5" />
                                                {formatDate(vendor.offboardedAt)}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-1 text-sm">
                                                <User className="h-3.5 w-3.5 text-slate-400" />
                                                {vendor.offboardedBy?.name || 'N/A'}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <Button variant="ghost" size="sm">
                                                View Details
                                                <ChevronRight className="h-4 w-4 ml-1" />
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </ScrollArea>
            </DialogContent>
        </Dialog>
    );
};

export default OffboardedVendorsDialog;
