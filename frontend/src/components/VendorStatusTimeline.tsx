import React from 'react';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';
import { Clock, CheckCircle2, Circle, User } from 'lucide-react';
import { Vendor } from '../types';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

interface VendorStatusTimelineProps {
    history?: Vendor['statusHistory'];
    currentStatus: string;
}

const VendorStatusTimeline: React.FC<VendorStatusTimelineProps> = ({ history, currentStatus }) => {
    const { user } = useAuth();

    // RBAC: Hide detailed timeline from Vendor users
    if (user?.role === 'Vendor') {
        return null;
    }

    // Sort history by date descending (newest first)
    const sortedHistory = [...(history || [])].sort((a, b) =>
        new Date(b.changedAt).getTime() - new Date(a.changedAt).getTime()
    );

    // If no history, show current status as the only "event"
    if (sortedHistory.length === 0) {
        return (
            <Card>
                <CardHeader className="py-3 px-4 border-b bg-slate-50/50">
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        Status History
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-4 text-sm text-muted-foreground text-center italic">
                    No history events recorded since implementation.
                </CardContent>
            </Card>
        );
    }

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric'
        });
    };

    return (
        <Card>
            <CardHeader className="py-3 px-4 border-b bg-slate-50/50">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Status History
                </CardTitle>
            </CardHeader>
            <CardContent className="p-4 max-h-[300px] overflow-y-auto">
                <div className="space-y-6 relative pl-2">
                    {/* Vertical Line */}
                    <div className="absolute left-[15px] top-2 bottom-2 w-px bg-slate-200" />

                    {sortedHistory.map((event, index) => {
                        const isLatest = index === 0;

                        return (
                            <div key={index} className="relative flex gap-3">
                                {/* Bullet */}
                                <div className={cn(
                                    "relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ring-4 ring-white",
                                    isLatest ? "bg-blue-600 border-blue-600 text-white" : "bg-slate-100 border-slate-200 text-slate-500"
                                )}>
                                    {isLatest ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-2 w-2 fill-current" />}
                                </div>

                                {/* Content */}
                                <div className="flex flex-col pt-1 w-full min-w-0">
                                    <span className="text-sm font-semibold text-slate-900 leading-none">
                                        {event.status}
                                    </span>

                                    {event.reason && (
                                        <p className="mt-1 text-xs text-slate-600 bg-slate-50 p-1.5 rounded border">
                                            "{event.reason}"
                                        </p>
                                    )}

                                    <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
                                        <span>{formatDate(event.changedAt)}</span>
                                        {typeof event.changedBy === 'object' && event.changedBy?.name && (
                                            <>
                                                <span>•</span>
                                                <span className="flex items-center gap-0.5">
                                                    <User className="h-2.5 w-2.5" />
                                                    {event.changedBy.name}
                                                </span>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </CardContent>
        </Card>
    );
};

export default VendorStatusTimeline;
