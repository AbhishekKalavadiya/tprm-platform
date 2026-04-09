import React from 'react';
import { Badge } from './ui/badge';

interface Props { deadline?: string | Date | null; }

export default function SlaCountdown({ deadline }: Props) {
    if (!deadline) return null;
    const d = new Date(deadline);
    const now = new Date();
    const diffMs = d.getTime() - now.getTime();
    const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    let variant: 'default' | 'destructive' | 'secondary' = 'default';
    let label = `${days} days remaining`;
    if (days < 0) {
        variant = 'destructive';
        label = `Overdue by ${Math.abs(days)} days`;
    } else if (days <= 3) {
        variant = 'destructive';
    } else if (days <= 7) {
        variant = 'secondary';
    }

    return (
        <div className="flex items-center gap-2">
            <Badge variant={variant}>{label}</Badge>
            <span className="text-xs text-muted-foreground">Deadline: {d.toLocaleDateString()}</span>
        </div>
    );
}
