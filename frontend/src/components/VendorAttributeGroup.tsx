/**
 * VendorAttributeGroup - Collapsible section for vendor attributes
 * Enhanced with accent colors, smooth animations, and polished design
 */

import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../lib/utils';

interface VendorAttributeGroupProps {
    title: string;
    icon?: React.ReactNode;
    defaultOpen?: boolean;
    children: React.ReactNode;
    className?: string;
    isEmpty?: boolean;
    accentColor?: 'blue' | 'green' | 'purple' | 'amber' | 'red' | 'slate';
}

const accentStyles: Record<string, { border: string; iconBg: string; iconText: string }> = {
    blue: { border: 'border-l-blue-400', iconBg: 'bg-blue-50', iconText: 'text-blue-600' },
    green: { border: 'border-l-emerald-400', iconBg: 'bg-emerald-50', iconText: 'text-emerald-600' },
    purple: { border: 'border-l-purple-400', iconBg: 'bg-purple-50', iconText: 'text-purple-600' },
    amber: { border: 'border-l-amber-400', iconBg: 'bg-amber-50', iconText: 'text-amber-600' },
    red: { border: 'border-l-red-400', iconBg: 'bg-red-50', iconText: 'text-red-600' },
    slate: { border: 'border-l-slate-300', iconBg: 'bg-slate-50', iconText: 'text-slate-500' },
};

export const VendorAttributeGroup: React.FC<VendorAttributeGroupProps> = ({
    title,
    icon,
    defaultOpen = true,
    children,
    className,
    isEmpty = false,
    accentColor = 'slate'
}) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    const contentRef = useRef<HTMLDivElement>(null);
    const [contentHeight, setContentHeight] = useState<number | undefined>(undefined);

    useEffect(() => {
        if (contentRef.current) {
            setContentHeight(contentRef.current.scrollHeight);
        }
    }, [isOpen, children]);

    if (isEmpty) return null;

    const accent = accentStyles[accentColor] || accentStyles.slate;

    return (
        <div className={cn(
            "border rounded-lg bg-white overflow-hidden border-l-[3px] transition-shadow duration-200",
            accent.border,
            isOpen ? "shadow-sm" : "shadow-none hover:shadow-sm",
            className
        )}>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-50/60 transition-colors text-left"
            >
                <div className="flex items-center gap-2.5">
                    {icon && (
                        <span className={cn(
                            "flex items-center justify-center w-7 h-7 rounded-md",
                            accent.iconBg, accent.iconText
                        )}>
                            {icon}
                        </span>
                    )}
                    <span className="font-semibold text-sm text-slate-800">{title}</span>
                </div>
                <ChevronDown className={cn(
                    "h-4 w-4 text-slate-400 transition-transform duration-200",
                    isOpen && "rotate-180"
                )} />
            </button>
            <div
                className="overflow-hidden transition-all duration-200 ease-in-out"
                style={{ maxHeight: isOpen ? (contentHeight ?? 1000) + 'px' : '0px', opacity: isOpen ? 1 : 0 }}
            >
                <div ref={contentRef} className="px-4 py-3 border-t border-slate-100">
                    {children}
                </div>
            </div>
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
