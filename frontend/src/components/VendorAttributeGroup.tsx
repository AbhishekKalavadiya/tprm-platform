/**
 * VendorAttributeGroup - Collapsible section for vendor attributes
 */

import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';

interface VendorAttributeGroupProps {
    title: string;
    icon?: React.ReactNode;
    defaultOpen?: boolean;
    children: React.ReactNode;
    className?: string;
    isEmpty?: boolean;
}

export const VendorAttributeGroup: React.FC<VendorAttributeGroupProps> = ({
    title,
    icon,
    defaultOpen = true,
    children,
    className,
    isEmpty = false
}) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);

    if (isEmpty) return null;

    return (
        <div className={cn("border rounded-lg bg-white overflow-hidden", className)}>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between px-4 py-3 bg-slate-50/80 hover:bg-slate-100/80 transition-colors text-left"
            >
                <div className="flex items-center gap-2">
                    {icon && <span className="text-muted-foreground">{icon}</span>}
                    <span className="font-medium text-sm text-slate-700">{title}</span>
                </div>
                {isOpen ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
            </button>
            {isOpen && (
                <div className="px-4 py-3 border-t border-slate-100">
                    {children}
                </div>
            )}
        </div>
    );
};

// Compact attribute row for displaying key-value pairs
interface AttributeRowProps {
    label: string;
    value?: React.ReactNode;
    className?: string;
}

export const AttributeRow: React.FC<AttributeRowProps> = ({ label, value, className }) => {
    if (!value && value !== 0) return null;

    return (
        <div className={cn("flex items-start gap-2 py-1.5", className)}>
            <span className="text-xs text-muted-foreground min-w-[100px] shrink-0">{label}</span>
            <span className="text-sm text-foreground">{value}</span>
        </div>
    );
};

// Grid layout for multiple attributes
export const AttributeGrid: React.FC<{ children: React.ReactNode; cols?: 2 | 3 }> = ({
    children,
    cols = 2
}) => (
    <div className={cn(
        "grid gap-x-6 gap-y-1",
        cols === 2 ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1 md:grid-cols-3"
    )}>
        {children}
    </div>
);
