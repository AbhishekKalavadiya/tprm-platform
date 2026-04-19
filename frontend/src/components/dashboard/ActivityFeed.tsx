/**
 * =============================================================================
 * Activity Feed Widget — Recent actions across the platform
 * =============================================================================
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import {
    UserCheck,
    ClipboardList,
    ShieldAlert,
    Users,
    CheckCircle2,
    XCircle,
    Send,
    Plus,
    Shield,
    ArrowRightLeft
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

interface ActivityItem {
    _id: string;
    action: string;
    description: string;
    userEmail: string;
    userName: string;
    resourceType: string;
    resourceId: string;
    createdAt: string;
}

const ACTION_CONFIG: Record<string, { icon: React.ReactNode; color: string; verb: string }> = {
    VENDOR_CREATE:        { icon: <Plus size={14} />,          color: 'text-emerald-500', verb: 'created vendor' },
    VENDOR_STATUS_CHANGE: { icon: <ArrowRightLeft size={14} />,color: 'text-blue-500',    verb: 'updated vendor status' },
    VENDOR_OFFBOARDED:    { icon: <XCircle size={14} />,       color: 'text-slate-500',   verb: 'offboarded vendor' },
    ASSESSMENT_CREATE:    { icon: <Plus size={14} />,          color: 'text-blue-500',    verb: 'created assessment' },
    ASSESSMENT_SUBMIT:    { icon: <Send size={14} />,          color: 'text-indigo-500',  verb: 'submitted assessment' },
    ASSESSMENT_APPROVE:   { icon: <CheckCircle2 size={14} />,  color: 'text-emerald-500', verb: 'approved assessment' },
    ASSESSMENT_REJECT:    { icon: <XCircle size={14} />,       color: 'text-red-500',     verb: 'rejected assessment' },
    RISK_CREATE:          { icon: <ShieldAlert size={14} />,   color: 'text-orange-500',  verb: 'raised risk' },
    RISK_APPROVE:         { icon: <CheckCircle2 size={14} />,  color: 'text-emerald-500', verb: 'approved risk' },
    RISK_REJECT:          { icon: <XCircle size={14} />,       color: 'text-red-500',     verb: 'rejected risk' },
    RISK_VALIDATION:      { icon: <Shield size={14} />,        color: 'text-blue-500',    verb: 'validated risk' },
    USER_CREATE:          { icon: <Users size={14} />,         color: 'text-violet-500',  verb: 'created user' },
    USER_INVITE:          { icon: <Users size={14} />,         color: 'text-violet-500',  verb: 'invited user' },
};

const getResourceLink = (resourceType: string, resourceId: string): string | null => {
    if (!resourceId) return null;
    switch (resourceType) {
        case 'Vendor': return `/vendors/${resourceId}`;
        case 'Assessment': return `/assessments/${resourceId}`;
        case 'Risk': return `/risks/${resourceId}`;
        default: return null;
    }
};

const timeAgo = (dateStr: string): string => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(dateStr).toLocaleDateString();
};

const ActivityFeed: React.FC = () => {
    const [items, setItems] = useState<ActivityItem[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchActivity = async () => {
            try {
                const res = await api.get('/dashboard/activity?limit=10');
                setItems(res.data.data || []);
            } catch {
                // Silent fail — activity feed is non-critical
            } finally {
                setLoading(false);
            }
        };
        fetchActivity();
    }, []);

    return (
        <Card>
            <CardHeader className="pb-3">
                <CardTitle className="text-base">Recent Activity</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
                {loading ? (
                    <div className="flex justify-center py-6">
                        <div className="w-5 h-5 border-2 border-slate-200 dark:border-slate-700 border-t-primary rounded-full animate-spin" />
                    </div>
                ) : items.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-6">No recent activity</p>
                ) : (
                    <div className="space-y-1">
                        {items.map(item => {
                            const config = ACTION_CONFIG[item.action] || { icon: <ClipboardList size={14} />, color: 'text-slate-500', verb: item.action.toLowerCase().replace(/_/g, ' ') };
                            const link = getResourceLink(item.resourceType, item.resourceId);
                            const firstName = item.userName?.split(' ')[0] || item.userEmail?.split('@')[0] || 'Someone';

                            return (
                                <div key={item._id} className="flex items-start gap-3 py-2 group">
                                    <div className={`mt-0.5 shrink-0 w-6 h-6 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 ${config.color}`}>
                                        {config.icon}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm text-foreground leading-snug">
                                            <span className="font-medium">{firstName}</span>
                                            {' '}{config.verb}
                                            {item.description && link ? (
                                                <>
                                                    {' — '}
                                                    <Link to={link} className="text-primary hover:underline truncate">
                                                        {item.description.length > 60 ? item.description.slice(0, 60) + '...' : item.description}
                                                    </Link>
                                                </>
                                            ) : item.description ? (
                                                <span className="text-muted-foreground"> — {item.description.length > 60 ? item.description.slice(0, 60) + '...' : item.description}</span>
                                            ) : null}
                                        </p>
                                        <p className="text-[10px] text-muted-foreground mt-0.5">
                                            {timeAgo(item.createdAt)}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                <Link
                    to="/audit-logs"
                    className="block text-center text-xs font-medium text-primary hover:underline mt-3 pt-3 border-t border-slate-100 dark:border-slate-800"
                >
                    View all activity
                </Link>
            </CardContent>
        </Card>
    );
};

export default ActivityFeed;
