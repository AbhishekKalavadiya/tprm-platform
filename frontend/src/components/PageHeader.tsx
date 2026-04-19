/**
 * =============================================================================
 * Page Header Component
 * =============================================================================
 * 
 * Reusable page header with breadcrumbs, title, and actions.
 * Standardizes the layout across all pages to match VendorDetail design.
 * =============================================================================
 */

import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { Button } from './ui/button';
import { cn } from '../lib/utils';

export interface BreadcrumbItem {
    label: string;
    href?: string;
}

interface PageHeaderProps {
    title: string;
    breadcrumbs: BreadcrumbItem[];
    actions?: React.ReactNode;
    subtitle?: string;
    children?: React.ReactNode; // For additional header content like badges
    className?: string;
    showBackButton?: boolean;
}

const PageHeader: React.FC<PageHeaderProps> = ({
    title,
    breadcrumbs,
    actions,
    subtitle,
    children,
    className,
    showBackButton = false
}) => {
    const navigate = useNavigate();

    return (
        <div className={cn("flex flex-col sm:flex-row justify-between items-start sm:items-center gap-100 mb-100", className)}>
            <div className="flex flex-col gap-050">
                {/* Breadcrumbs & Back Button Row */}
                <div className="flex items-center gap-100 mb-050">
                    {showBackButton && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate(-1)}
                            className="h-6 w-6 p-0 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full"
                        >
                            <ArrowLeft className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                        </Button>
                    )}

                    <div className="flex items-center text-xs text-muted-foreground">
                        {breadcrumbs.map((item, index) => (
                            <React.Fragment key={index}>
                                {index > 0 && <ChevronRight className="h-3 w-3 mx-1" />}
                                {item.href ? (
                                    <Link to={item.href} className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
                                        {item.label}
                                    </Link>
                                ) : (
                                    <span className="font-medium text-foreground">{item.label}</span>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                </div>

                {/* Title and Badges */}
                <div className="flex items-center gap-2">
                    <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">{title}</h1>
                    {children}
                </div>

                {/* Subtitle */}
                {subtitle && (
                    <p className="text-[10px] text-muted-foreground font-medium -mt-0.5 ml-0.5">
                        {subtitle}
                    </p>
                )}
            </div>

            {/* Actions */}
            {actions && (
                <div className="flex items-center gap-100">
                    {actions}
                </div>
            )}
        </div>
    );
};

export default PageHeader;
