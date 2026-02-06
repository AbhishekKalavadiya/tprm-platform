import React from 'react';
import { Badge } from './ui/badge';
import { getDueDateStatus } from '../utils/dueDateUtils';

interface DueDateBadgeProps {
    dueDate: string | Date | null;
    className?: string;
}

export const DueDateBadge: React.FC<DueDateBadgeProps> = ({ dueDate, className }) => {
    const status = getDueDateStatus(dueDate);

    return (
        <Badge
            variant={status.variant}
            className={`${status.className} ${className || ''}`}
        >
            {status.icon && <span className="mr-1">{status.icon}</span>}
            {status.label}
        </Badge>
    );
};
