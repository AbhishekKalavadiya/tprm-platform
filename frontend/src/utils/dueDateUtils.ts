/**
 * Due Date Utilities
 * Helper functions for calculating and displaying due date status
 */

export interface DueDateStatus {
    label: string;
    variant: 'default' | 'secondary' | 'destructive' | 'outline';
    className: string;
    urgency: 'overdue' | 'today' | 'soon' | 'upcoming' | 'none';
    icon?: string;
}

/**
 * Calculate due date status for an assessment
 */
export function getDueDateStatus(dueDate: string | Date | null, status?: string): DueDateStatus {
    if (!dueDate) {
        return {
            label: 'No due date',
            variant: 'outline',
            className: 'text-muted-foreground border-muted',
            urgency: 'none'
        };
    }

    const due = new Date(dueDate);

    // If assessment is in a completed/terminal status, do not mark as overdue or urgent
    const completedStatuses = ['Approved', 'Completed', 'Closed', 'Rejected', 'Cancelled', 'Approved with Conditions'];
    if (status && completedStatuses.includes(status)) {
        return {
            label: `Due ${due.toLocaleDateString()}`,
            variant: 'outline',
            className: 'text-muted-foreground border-muted',
            urgency: 'none'
        };
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    due.setHours(0, 0, 0, 0);

    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
        // Overdue
        const daysOverdue = Math.abs(diffDays);
        return {
            label: `${daysOverdue} day${daysOverdue > 1 ? 's' : ''} overdue`,
            variant: 'destructive',
            className: 'bg-red-100 text-red-800 hover:bg-red-200 border-red-300 font-medium',
            urgency: 'overdue',
            icon: '⚠️'
        };
    } else if (diffDays === 0) {
        // Due today
        return {
            label: 'Due today',
            variant: 'destructive',
            className: 'bg-orange-100 text-orange-800 hover:bg-orange-200 border-orange-300 font-medium',
            urgency: 'today',
            icon: '⏰'
        };
    } else if (diffDays <= 3) {
        // Due in 1-3 days
        return {
            label: `Due in ${diffDays} day${diffDays > 1 ? 's' : ''}`,
            variant: 'secondary',
            className: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200 border-yellow-300',
            urgency: 'soon',
            icon: '⏳'
        };
    } else if (diffDays <= 7) {
        // Due in 4-7 days
        return {
            label: `Due in ${diffDays} days`,
            variant: 'outline',
            className: 'bg-blue-50 text-blue-700 border-blue-200',
            urgency: 'upcoming'
        };
    } else {
        // Due in more than 7 days
        return {
            label: `Due ${due.toLocaleDateString()}`,
            variant: 'outline',
            className: 'text-muted-foreground border-muted',
            urgency: 'none'
        };
    }
}

/**
 * Format due date for display
 */
export function formatDueDate(dueDate: string | Date | null): string {
    if (!dueDate) return 'No due date';

    const date = new Date(dueDate);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Reset hours for comparison
    const resetTime = (d: Date) => {
        d.setHours(0, 0, 0, 0);
        return d;
    };

    if (resetTime(new Date(date)).getTime() === resetTime(new Date(today)).getTime()) {
        return 'Today';
    } else if (resetTime(new Date(date)).getTime() === resetTime(new Date(tomorrow)).getTime()) {
        return 'Tomorrow';
    }

    return date.toLocaleDateString();
}
