import React from 'react';
import { Badge } from './ui/badge';
import { getDueDateStatus } from '../utils/dueDateUtils';

interface DueDateBadgeProps {
    dueDate: string | Date | null;
    status?: string;
    className?: string;
}

export const DueDateBadge: React.FC<DueDateBadgeProps> = ({ dueDate, status, className }) => {
    const dueDateStatus = getDueDateStatus(dueDate, status);

    return (
        <Badge
            variant={dueDateStatus.variant}
            className={`${dueDateStatus.className} ${className || ''}`}
        >
            {dueDateStatus.icon && <span className="mr-1">{dueDateStatus.icon}</span>}
            {dueDateStatus.label}
        </Badge>
    );
};
