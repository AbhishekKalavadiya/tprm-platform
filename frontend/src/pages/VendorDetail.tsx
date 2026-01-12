/**
 * =============================================================================
 * Vendor Detail Page - Shows vendor info and related assessments
 * =============================================================================
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import {
    ArrowLeft,
    User,
    Mail,
    Phone,
    Globe,
    CheckCircle,
    Clock,
    Circle,
    ClipboardList,
    AlertCircle
} from 'lucide-react';
import api from '../services/api';
import { Vendor, Assessment } from '../types';
import { cn } from '../lib/utils';

import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Separator } from '../components/ui/separator';
import {
    TypographyH1,
    TypographyH2,
    TypographyH3,
    TypographyH4,
    TypographyP,
    TypographyMuted,
    TypographySmall
} from '../components/ui/typography';

// Risk tier badge
const RiskBadge: React.FC<{ tier: string }> = ({ tier }) => {
    const styles: Record<string, string> = {
        'Critical': 'bg-red-100 text-red-800 border-red-200 hover:bg-red-200',
        'High': 'bg-orange-100 text-orange-800 border-orange-200 hover:bg-orange-200',
        'Medium': 'bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-200',
        'Low': 'bg-green-100 text-green-800 border-green-200 hover:bg-green-200'
    };
    return <Badge variant="outline" className={cn("px-2.5 py-0.5 font-medium border", styles[tier] || 'bg-secondary text-secondary-foreground')}>{tier}</Badge>;
};

// Status badge for assessments
const AssessmentStatusBadge: React.FC<{ status: string }> = ({ status }) => {
    const styles: Record<string, string> = {
        'Draft': 'bg-secondary text-secondary-foreground',
        'Sent': 'bg-blue-100 text-blue-800 border-blue-200',
        'In Progress': 'bg-blue-100 text-blue-800 border-blue-200',
        'Submitted': 'bg-yellow-100 text-yellow-800 border-yellow-200',
        'Approved': 'bg-green-100 text-green-800 border-green-200',
        'Rejected': 'bg-red-100 text-red-800 border-red-200',
        'Completed': 'bg-green-100 text-green-800 border-green-200',
        'Under Review': 'bg-purple-100 text-purple-800 border-purple-200'
    };
    return <Badge variant="outline" className={cn("border font-normal", styles[status] || 'bg-secondary')}>{status}</Badge>;
};

// Vendor status badge
const VendorStatusBadge: React.FC<{ status: string }> = ({ status }) => {
    const styles: Record<string, string> = {
        'Onboarding': 'bg-secondary text-secondary-foreground',
        'Inherent Assessment': 'bg-blue-50 text-blue-700 border-blue-200',
        'Vendor In-Progress': 'bg-blue-100 text-blue-800 border-blue-200',
        'Under Review': 'bg-yellow-100 text-yellow-800 border-yellow-200',
        'Completed': 'bg-green-100 text-green-800 border-green-200',
        'Active': 'bg-green-100 text-green-800 border-green-200',
        'On Hold': 'bg-gray-100 text-gray-800 border-gray-200',
        'Rejected': 'bg-red-100 text-red-800 border-red-200',
        'Offboarded': 'bg-gray-800 text-gray-100 border-gray-700'
    };
    return <Badge variant="outline" className={cn("px-2.5 py-0.5 text-sm font-medium border", styles[status])}>{status}</Badge>;
};

// Vendor Lifecycle Stepper
const VendorLifecycle: React.FC<{ currentStatus: string }> = ({ currentStatus }) => {
    const stages = [
        { id: 'Onboarding', label: 'Onboarding' },
        { id: 'Inherent Assessment', label: 'Inherent Assessment' },
        { id: 'Vendor In-Progress', label: 'Vendor In-Progress' },
        { id: 'Under Review', label: 'Under Review' },
        { id: 'Completed', label: 'Completed' }
    ];

    const getCurrentStageIndex = () => {
        const index = stages.findIndex(s => s.id === currentStatus);
        // If status is Active, treat as Completed for stepper
        if (currentStatus === 'Active') return stages.length - 1;
        return index === -1 ? 0 : index;
    };

    const activeIndex = getCurrentStageIndex();

    return (
        <Card className="mb-6 overflow-hidden">
            <CardContent className="p-6">
                <div className="relative">
                    {/* Progress Bar Background */}
                    <div className="absolute top-[15px] left-0 w-full h-1 bg-muted rounded-full z-0"></div>

                    {/* Progress Bar Active */}
                    <div
                        className="absolute top-[15px] left-0 h-1 bg-primary rounded-full z-0 transition-all duration-500 ease-in-out"
                        style={{ width: `${(activeIndex / (stages.length - 1)) * 100}%` }}
                    ></div>

                    <div className="flex justify-between items-start relative z-10 w-full">
                        {stages.map((stage, index) => {
                            let icon;
                            let textColorClass;
                            let iconBgClass;

                            if (index < activeIndex || (currentStatus === 'Completed' && stage.id === 'Completed') || (currentStatus === 'Active' && stage.id === 'Completed')) {
                                // Completed stages
                                icon = <CheckCircle className="h-5 w-5 text-primary-foreground" />;
                                textColorClass = 'text-primary font-medium';
                                iconBgClass = 'bg-primary border-primary';
                            } else if (index === activeIndex) {
                                // Current stage
                                icon = <Clock className="h-5 w-5 text-primary" />;
                                textColorClass = 'text-primary font-bold';
                                iconBgClass = 'bg-background border-2 border-primary';
                            } else {
                                // Future stages
                                icon = <Circle className="h-5 w-5 text-muted-foreground" />;
                                textColorClass = 'text-muted-foreground';
                                iconBgClass = 'bg-background border-2 border-muted';
                            }

                            return (
                                <div key={stage.id} className="flex flex-col items-center flex-1 min-w-[80px]">
                                    <div className={cn("flex items-center justify-center w-8 h-8 rounded-full mb-2 transition-colors", iconBgClass)}>
                                        {icon}
                                    </div>
                                    <span className={cn("text-xs text-center px-1 transition-colors", textColorClass)}>
                                        {stage.label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
};

const VendorDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    const [vendor, setVendor] = useState<Vendor | null>(null);
    const [assessments, setAssessments] = useState<Assessment[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');

    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);
                // Fetch vendor details
                const vendorRes = await api.get(`/vendors/${id}`);
                setVendor(vendorRes.data.data.vendor);

                // Fetch assessments for this vendor
                const assessmentsRes = await api.get(`/assessments?vendorId=${id}`);
                setAssessments(assessmentsRes.data.data.assessments || []);
            } catch (err) {
                setError('Failed to load vendor details');
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [id]);

    if (loading) {
        return <div className="p-10 text-center text-muted-foreground">Loading vendor details...</div>;
    }

    if (error) {
        return (
            <div className="p-4 bg-destructive/15 text-destructive rounded-md border border-destructive/20 flex flex-col items-start gap-2">
                <div className="flex items-center gap-2 font-medium"><AlertCircle className="h-4 w-4" /> Error</div>
                <p>{error}</p>
                <Button variant="link" className="p-0 h-auto text-destructive underline" onClick={() => navigate('/vendors')}>Back to Vendors</Button>
            </div>
        );
    }

    if (!vendor) {
        return <div className="p-4 bg-yellow-50 text-yellow-800 rounded-md border border-yellow-200">Vendor not found</div>;
    }

    return (
        <div className="h-full overflow-auto space-y-6 pb-10 px-1">
            {/* Page Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="flex items-start md:items-center gap-4">
                    <Button variant="outline" size="sm" onClick={() => navigate('/vendors')}>
                        <ArrowLeft className="h-4 w-4 mr-1" /> Back
                    </Button>
                    <div>
                        <TypographyH1 className="border-none pb-0 text-2xl font-bold tracking-tight">{vendor.name}</TypographyH1>
                        <TypographyMuted>{vendor.industry}</TypographyMuted>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <VendorStatusBadge status={vendor.status} />
                    <RiskBadge tier={vendor.riskTier || 'Unassessed'} />
                </div>
            </div>

            {/* Lifecycle Progress */}
            {vendor.status !== 'Rejected' && vendor.status !== 'Offboarded' && vendor.status !== 'On Hold' && (
                <VendorLifecycle currentStatus={vendor.status} />
            )}

            {/* Vendor Info Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="h-full">
                    <CardHeader className="pb-3 border-b">
                        <CardTitle className="tracking-tight">
                            <TypographyH4 className="text-base font-medium">Vendor PoC Information</TypographyH4>
                        </CardTitle>
                    </CardHeader>
                    <Separator />
                    <CardContent className="pt-4 space-y-3">
                        <div className="flex items-center gap-2 text-sm">
                            <User className="h-4 w-4 text-muted-foreground" />
                            <span className="font-medium">{vendor.contactName}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                            <Mail className="h-4 w-4 text-muted-foreground" />
                            <a href={`mailto:${vendor.contactEmail}`} className="text-primary hover:underline">{vendor.contactEmail}</a>
                        </div>
                        {vendor.contactPhone && (
                            <div className="flex items-center gap-2 text-sm">
                                <Phone className="h-4 w-4 text-muted-foreground" />
                                <span>{vendor.contactPhone}</span>
                            </div>
                        )}
                        {vendor.website && (
                            <div className="flex items-center gap-2 text-sm">
                                <Globe className="h-4 w-4 text-muted-foreground" />
                                <a href={vendor.website} target="_blank" rel="noreferrer" className="text-primary hover:underline">{vendor.website}</a>
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card className="h-full">
                    <CardHeader className="pb-3 border-b">
                        <CardTitle className="tracking-tight">
                            <TypographyH4 className="text-base font-medium">Internal Owner</TypographyH4>
                        </CardTitle>
                    </CardHeader>
                    <Separator />
                    <CardContent className="pt-4">
                        {typeof vendor.internalOwner === 'object' && vendor.internalOwner ? (
                            <div className="space-y-1">
                                <div className="font-medium text-sm">{vendor.internalOwner.name}</div>
                                <div className="text-sm text-muted-foreground">{vendor.internalOwner.email}</div>
                            </div>
                        ) : (
                            <span className="text-sm text-muted-foreground italic">Not assigned</span>
                        )}
                    </CardContent>
                </Card>

                <Card className="h-full">
                    <CardHeader className="pb-3 border-b">
                        <CardTitle className="tracking-tight">
                            <TypographyH4 className="text-base font-medium">Assessor</TypographyH4>
                        </CardTitle>
                    </CardHeader>
                    <Separator />
                    <CardContent className="pt-4">
                        {typeof vendor.assessorId === 'object' && vendor.assessorId ? (
                            <div className="space-y-1">
                                <div className="font-medium text-sm">{vendor.assessorId.name}</div>
                                <div className="text-sm text-muted-foreground">{vendor.assessorId.email}</div>
                            </div>
                        ) : (
                            <span className="text-sm text-muted-foreground italic">Not assigned</span>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Description */}
            {vendor.description && (
                <Card>
                    <CardHeader className="pb-3 border-b">
                        <CardTitle className="tracking-tight">
                            <TypographyH4 className="text-base font-medium">Description</TypographyH4>
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-4">
                        <TypographyP className="text-sm text-muted-foreground leading-relaxed">{vendor.description}</TypographyP>
                    </CardContent>
                </Card>
            )}

            {/* Assessments Section */}
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <TypographyH3 className="text-lg font-semibold tracking-tight flex items-center gap-2 border-none pb-0">
                        <ClipboardList className="h-5 w-5" />
                        Assessments ({assessments.length})
                    </TypographyH3>
                </div>

                <Card>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Questionnaire</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Risk Level</TableHead>
                                    <TableHead>Due Date</TableHead>
                                    <TableHead>Created</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {assessments.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={6} className="text-center h-24">
                                            <TypographyMuted>No assessments found for this vendor</TypographyMuted>
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    assessments.map(assessment => (
                                        <TableRow key={assessment._id}>
                                            <TableCell>
                                                <Link
                                                    to={`/assessments/${assessment._id}`}
                                                    state={{ from: 'vendor-detail', vendorId: id }}
                                                    className="font-medium hover:underline hover:text-primary"
                                                >
                                                    {(typeof assessment.questionnaireId === 'object' && assessment.questionnaireId) ? (assessment.questionnaireId.title || assessment.questionnaireId.name || 'Unknown Questionnaire') : 'Unknown Questionnaire'}
                                                </Link>
                                            </TableCell>
                                            <TableCell><AssessmentStatusBadge status={assessment.status} /></TableCell>
                                            <TableCell>
                                                {assessment.riskLevel ? (
                                                    <RiskBadge tier={assessment.riskLevel} />
                                                ) : (
                                                    <span className="text-muted-foreground">-</span>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {assessment.dueDate ? (
                                                    new Date(assessment.dueDate).toLocaleDateString()
                                                ) : (
                                                    <span className="text-muted-foreground">No due date</span>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-muted-foreground">
                                                {new Date(assessment.createdAt).toLocaleDateString()}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Button size="sm" variant="outline" asChild>
                                                    <Link
                                                        to={`/assessments/${assessment._id}`}
                                                        state={{ from: 'vendor-detail', vendorId: id }}
                                                    >
                                                        View
                                                    </Link>
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};

export default VendorDetail;
