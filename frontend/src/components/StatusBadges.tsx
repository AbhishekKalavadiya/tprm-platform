import React from 'react';
import { Badge } from './ui/badge';
import { cn } from '../lib/utils';
import {
    Clock,
    ClipboardList,
    Timer,
    CheckCircle2,
    XCircle,
    Lock,
    AlertTriangle,
    ShieldAlert,
    AlertCircle,
    Loader2,
    Circle,
    Send,
    FileCheck
} from 'lucide-react';

// ─── Vendor Lifecycle Status Badge ───────────────────────────────────────────
// Uses the vendor_status field: Pending Onboarding | In Assessment | Pending Approval | Approved - Active | Rejected | Offboarded

interface VendorStatusBadgeProps {
    status: string;
    size?: 'sm' | 'md';
    showIcon?: boolean;
}

const vendorStatusConfig: Record<string, { className: string; icon: React.ReactNode; label?: string }> = {
    'Pending Onboarding': {
        className: 'bg-slate-100 text-slate-700 border-slate-300',
        icon: <Clock className="h-3 w-3" />,
    },
    'In Assessment': {
        className: 'bg-blue-100 text-blue-800 border-blue-300',
        icon: <ClipboardList className="h-3 w-3" />,
    },
    'Pending Approval': {
        className: 'bg-amber-100 text-amber-800 border-amber-300',
        icon: <Timer className="h-3 w-3" />,
    },
    'Approved - Active': {
        className: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        icon: <CheckCircle2 className="h-3 w-3" />,
    },
    'Rejected': {
        className: 'bg-red-100 text-red-800 border-red-300',
        icon: <XCircle className="h-3 w-3" />,
    },
    'Offboarded': {
        className: 'bg-gray-700 text-gray-100 border-gray-600',
        icon: <Lock className="h-3 w-3" />,
    },
    // Legacy status mappings (old status field → same visual)
    'Onboarding': {
        className: 'bg-slate-100 text-slate-700 border-slate-300',
        icon: <Clock className="h-3 w-3" />,
    },
    'Inherent Assessment': {
        className: 'bg-blue-100 text-blue-800 border-blue-300',
        icon: <ClipboardList className="h-3 w-3" />,
    },
    'Vendor In-Progress': {
        className: 'bg-blue-100 text-blue-800 border-blue-300',
        icon: <ClipboardList className="h-3 w-3" />,
    },
    'Under Review': {
        className: 'bg-amber-100 text-amber-800 border-amber-300',
        icon: <Timer className="h-3 w-3" />,
    },
    'Risk Management': {
        className: 'bg-orange-100 text-orange-800 border-orange-300',
        icon: <ShieldAlert className="h-3 w-3" />,
    },
    'Completed': {
        className: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        icon: <CheckCircle2 className="h-3 w-3" />,
    },
    'Active': {
        className: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        icon: <CheckCircle2 className="h-3 w-3" />,
    },
    'On Hold': {
        className: 'bg-amber-100 text-amber-800 border-amber-200',
        icon: <Timer className="h-3 w-3" />,
    },
    'Pending Questionnaire': {
        className: 'bg-orange-100 text-orange-800 border-orange-200',
        icon: <Timer className="h-3 w-3" />,
    },
};

const defaultVendorStyle = { className: 'bg-slate-100 text-slate-700 border-slate-200', icon: <Clock className="h-3 w-3" /> };

export const VendorStatusBadge: React.FC<VendorStatusBadgeProps> = ({ status, size = 'md', showIcon = true }) => {
    const config = vendorStatusConfig[status] || defaultVendorStyle;
    const sizeClass = size === 'sm' ? 'text-[10px] px-1.5 h-5 gap-0.5' : 'text-xs px-2 py-0.5 gap-1';

    return (
        <Badge variant="outline" className={cn('font-medium border inline-flex items-center', sizeClass, config.className)}>
            {showIcon && config.icon}
            {config.label || status}
        </Badge>
    );
};


// ─── Assessment Status Badge ─────────────────────────────────────────────────
// Uses assessment.status: Draft | Sent | In Progress | Submitted | Under Review | Pending Approval | Approved | Rejected | Completed

interface AssessmentStatusBadgeProps {
    status: string;
}

const assessmentStatusStyles: Record<string, string> = {
    'Draft': 'bg-secondary text-secondary-foreground',
    'Sent': 'bg-blue-50 text-blue-700 border-blue-200',
    'In Progress': 'bg-blue-100 text-blue-800 border-blue-200',
    'Submitted': 'bg-purple-100 text-purple-800 border-purple-200',
    'Under Review': 'bg-indigo-100 text-indigo-800 border-indigo-200',
    'Pending Approval': 'bg-amber-100 text-amber-800 border-amber-300',
    'Approved': 'bg-emerald-100 text-emerald-800 border-emerald-200',
    'Rejected': 'bg-red-100 text-red-800 border-red-200',
    'Completed': 'bg-emerald-100 text-emerald-800 border-emerald-200',
};

export const AssessmentStatusBadge: React.FC<AssessmentStatusBadgeProps> = ({ status }) => {
    const getStatusConfig = (status: string) => {
        switch (status) {
            case 'Completed':
            case 'Approved':
            case 'Closed':
                return { className: 'bg-emerald-100 text-emerald-800 border-emerald-200', icon: CheckCircle2 };
            case 'In Progress':
            case 'In Remediation':
                return { className: 'bg-blue-100 text-blue-800 border-blue-200', icon: Loader2 };
            case 'Under Review':
                return { className: 'bg-indigo-100 text-indigo-800 border-indigo-200', icon: FileCheck };
            case 'Pending Approval':
                return { className: 'bg-amber-100 text-amber-800 border-amber-300', icon: AlertCircle };
            case 'Rejected':
                return { className: 'bg-red-100 text-red-800 border-red-200', icon: XCircle };
            case 'Draft':
            case 'Not Started':
                return { className: 'bg-secondary text-secondary-foreground', icon: Circle };
            case 'Sent':
                return { className: 'bg-blue-50 text-blue-700 border-blue-200', icon: Send };
            case 'Submitted':
                return { className: 'bg-purple-100 text-purple-800 border-purple-200', icon: FileCheck };
            default:
                return { className: 'bg-secondary text-secondary-foreground', icon: Circle };
        }
    };

    const config = getStatusConfig(status);
    const Icon = config.icon;

    return (
        <Badge variant="outline" className={cn('border text-xs font-medium gap-1.5 pl-1.5 pr-2.5', config.className)}>
            <Icon className="h-3.5 w-3.5" />
            {status}
        </Badge>
    );
};


// ─── Approval Decision Badge ─────────────────────────────────────────────────
// Uses assessment.approval_decision: Approved | Approved with Conditions | Rejected | null (Pending)

interface ApprovalDecisionBadgeProps {
    decision: string | null | undefined;
}

const approvalDecisionConfig: Record<string, { className: string; icon?: React.ReactNode }> = {
    'Pending Approval': {
        className: 'bg-amber-100 text-amber-800 border-amber-300',
    },
    'Approved': {
        className: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        icon: <CheckCircle2 className="h-3 w-3" />,
    },
    'Approved with Conditions': {
        className: 'bg-orange-100 text-orange-800 border-orange-300',
        icon: <AlertTriangle className="h-3 w-3" />,
    },
    'Rejected': {
        className: 'bg-red-100 text-red-800 border-red-300',
        icon: <XCircle className="h-3 w-3" />,
    },
};

export const ApprovalDecisionBadge: React.FC<ApprovalDecisionBadgeProps> = ({ decision }) => {
    const label = decision || 'Pending Approval';
    const config = approvalDecisionConfig[label] || approvalDecisionConfig['Pending Approval'];

    return (
        <Badge variant="outline" className={cn('border text-xs font-medium inline-flex items-center gap-1', config.className)}>
            {config.icon}
            {label}
        </Badge>
    );
};
