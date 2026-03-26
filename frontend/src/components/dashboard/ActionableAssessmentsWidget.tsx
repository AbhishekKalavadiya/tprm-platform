import React from 'react';
import { Assessment } from '../../types';
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription
} from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import {
    ClipboardList,
    AlertCircle,
    CheckCircle2,
    Clock,
    ChevronRight,
    Users,
    FileText
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface ActionableAssessmentsWidgetProps {
    assessments: Assessment[];
    loading?: boolean;
}

export const ActionableAssessmentsWidget: React.FC<ActionableAssessmentsWidgetProps> = ({ assessments, loading }) => {

    // 1. Pending Admin Approval (Status = 'Pending Approval')
    const pendingApproval = assessments.filter(a => a.status === 'Pending Approval');

    // 2. In Review (Status = 'Under Review' or 'Submitted')
    // 'Submitted' usually means ready for review but not yet picked up, or inherent specific flow.
    // 'Under Review' is the explicit review stage.
    const inReview = assessments.filter(a => ['Under Review', 'Submitted'].includes(a.status));

    // 3. Vendor Questionnaires Pending (Status = 'Sent' or 'In Progress')
    // These are waiting for vendor action.
    const vendorPending = assessments.filter(a => ['Sent', 'In Progress'].includes(a.status));

    if (loading) {
        return (
            <Card className="h-full border-l-4 border-l-primary">
                <CardHeader className="pb-2">
                    <CardTitle className="text-lg font-medium flex items-center gap-2">
                        <ActivityIcon className="h-5 w-5 text-primary animate-pulse" />
                        Assessments Requiring Action
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        <div className="h-20 bg-slate-100 animate-pulse rounded-md" />
                        <div className="h-20 bg-slate-100 animate-pulse rounded-md" />
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="h-full border-l-4 border-l-primary shadow-sm">
            <CardHeader className="pb-3 border-b bg-slate-50/50">
                <div className="flex items-center justify-between">
                    <CardTitle className="text-lg font-bold flex items-center gap-2 text-slate-800">
                        <ClipboardList className="h-5 w-5 text-primary" />
                        ASSESSMENTS REQUIRING ACTION
                    </CardTitle>
                    <Badge variant="outline" className="bg-white">
                        {pendingApproval.length + inReview.length + vendorPending.length} Total
                    </Badge>
                </div>
            </CardHeader>
            <CardContent className="p-0">
                <div className="divide-y">
                    {/* Section 1: Pending Approval (Highest Priority) */}
                    <div className="p-4 bg-amber-50/30">
                        <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                                <div className="p-1.5 bg-amber-100 text-amber-700 rounded-full">
                                    <AlertCircle className="h-4 w-4" />
                                </div>
                                <h4 className="font-semibold text-amber-900">Pending Approval</h4>
                                <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-200 border-amber-200">
                                    {pendingApproval.length}
                                </Badge>
                            </div>
                            <Button variant="ghost" size="sm" className="h-7 text-xs text-amber-700 hover:text-amber-800 hover:bg-amber-100" asChild>
                                <Link to="/assessments?status=Pending Approval">Review All <ChevronRight className="ml-1 h-3 w-3" /></Link>
                            </Button>
                        </div>

                        {pendingApproval.length > 0 ? (
                            <div className="space-y-2">
                                {pendingApproval.slice(0, 3).map(assessment => (
                                    <Link
                                        key={assessment._id}
                                        to={`/assessments/${assessment._id}`}
                                        className="block p-2.5 rounded-md bg-white border border-amber-100 hover:border-amber-300 hover:shadow-sm transition-all group"
                                    >
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <div className="font-medium text-sm group-hover:text-primary transition-colors">
                                                    {(assessment.vendorId as any)?.name || 'Unknown Vendor'}
                                                </div>
                                                <div className="text-xs text-muted-foreground mt-0.5">
                                                    {assessment.name} • Awaiting your approval
                                                </div>
                                            </div>
                                            <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-primary" />
                                        </div>
                                    </Link>
                                ))}
                                {pendingApproval.length > 3 && (
                                    <p className="text-xs text-center text-muted-foreground pt-1">
                                        + {pendingApproval.length - 3} more awaiting approval
                                    </p>
                                )}
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground italic pl-9">No assessments pending approval.</p>
                        )}
                    </div>

                    {/* Section 2: In Review */}
                    <div className="p-4 bg-blue-50/30">
                        <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                                <div className="p-1.5 bg-blue-100 text-blue-700 rounded-full">
                                    <Users className="h-4 w-4" />
                                </div>
                                <h4 className="font-semibold text-blue-900">In Review</h4>
                                <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-200 border-blue-200">
                                    {inReview.length}
                                </Badge>
                            </div>
                            <Button variant="ghost" size="sm" className="h-7 text-xs text-blue-700 hover:text-blue-800 hover:bg-blue-100" asChild>
                                <Link to="/assessments?status=Under Review">View Tasks <ChevronRight className="ml-1 h-3 w-3" /></Link>
                            </Button>
                        </div>
                        {inReview.length > 0 ? (
                            <div className="pl-9 text-sm text-slate-600">
                                <p>You have <span className="font-semibold text-slate-900">{inReview.length}</span> assessments currently in the review stage.</p>
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground italic pl-9">No assessments currently in review.</p>
                        )}
                    </div>

                    {/* Section 3: Vendor Pending */}
                    <div className="p-4">
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                                <div className="p-1.5 bg-slate-100 text-slate-700 rounded-full">
                                    <FileText className="h-4 w-4" />
                                </div>
                                <h4 className="font-semibold text-slate-900">Vendor Questionnaires Pending</h4>
                                <Badge variant="secondary">
                                    {vendorPending.length}
                                </Badge>
                            </div>
                            <Button variant="ghost" size="sm" className="h-7 text-xs" asChild>
                                <Link to="/assessments?status=In Progress">View All <ChevronRight className="ml-1 h-3 w-3" /></Link>
                            </Button>
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
};

const ActivityIcon = ({ className }: { className?: string }) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
    >
        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </svg>
);
