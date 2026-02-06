
import React from 'react';
import { cn } from '../../lib/utils';

// ============================================================================
// Layout Primitives for Design Uniformity
// ============================================================================

/**
 * Container
 * Restrains content width and applies consistent horizontal padding.
 * Usage: Wraps the main page content.
 */
export const Container = ({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) => {
    return (
        <div
            className={cn(
                "container mx-auto px-4 md:px-6 lg:px-8 ",
                className
            )}
            {...props}
        >
            {children}
        </div>
    );
};

/**
 * Section
 * Applies consistent vertical spacing for page sections.
 * Usage: Separates major blocks of content.
 */
export const Section = ({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) => {
    return (
        <section
            className={cn(
                "py-6 md:py-8 lg:py-10",
                className
            )}
            {...props}
        >
            {children}
        </section>
    );
};

/**
 * VStack (Vertical Stack)
 * Lays out children vertically with consistent spacing.
 * Usage: Forms, Card lists, Content blocks.
 */
export interface VStackProps extends React.HTMLAttributes<HTMLDivElement> {
    gap?: 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 | 12;
    align?: 'start' | 'center' | 'end' | 'stretch';
}

export const VStack = ({ children, className, gap = 4, align = 'stretch', ...props }: VStackProps) => {
    const gapClass = {
        1: 'gap-1', 2: 'gap-2', 3: 'gap-3', 4: 'gap-4', 5: 'gap-5', 6: 'gap-6', 8: 'gap-8', 10: 'gap-10', 12: 'gap-12'
    }[gap];

    const alignClass = {
        start: 'items-start',
        center: 'items-center',
        end: 'items-end',
        stretch: 'items-stretch'
    }[align];

    return (
        <div className={cn("flex flex-col", gapClass, alignClass, className)} {...props}>
            {children}
        </div>
    );
};

/**
 * HStack (Horizontal Stack)
 * Lays out children horizontally with consistent spacing.
 * Usage: Button groups, Navbars, Tags, Metadata.
 */
export interface HStackProps extends React.HTMLAttributes<HTMLDivElement> {
    gap?: 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 | 12;
    align?: 'start' | 'center' | 'end' | 'baseline';
    justify?: 'start' | 'center' | 'end' | 'between';
    wrap?: boolean;
}

export const HStack = ({ children, className, gap = 4, align = 'center', justify = 'start', wrap = false, ...props }: HStackProps) => {
    const gapClass = {
        1: 'gap-1', 2: 'gap-2', 3: 'gap-3', 4: 'gap-4', 5: 'gap-5', 6: 'gap-6', 8: 'gap-8', 10: 'gap-10', 12: 'gap-12'
    }[gap];

    const alignClass = {
        start: 'items-start',
        center: 'items-center',
        end: 'items-end',
        baseline: 'items-baseline'
    }[align];

    const justifyClass = {
        start: 'justify-start',
        center: 'justify-center',
        end: 'justify-end',
        between: 'justify-between'
    }[justify];

    return (
        <div
            className={cn(
                "flex flex-row",
                gapClass,
                alignClass,
                justifyClass,
                wrap && "flex-wrap",
                className
            )}
            {...props}
        >
            {children}
        </div>
    );
};

/**
 * Grid
 * Responsive grid layout helper.
 * Usage: Card grids, Dashboard stats.
 */
export interface GridProps extends React.HTMLAttributes<HTMLDivElement> {
    cols?: 1 | 2 | 3 | 4; // Desktop columns
    gap?: 4 | 6 | 8;
}

export const Grid = ({ children, className, cols = 3, gap = 6, ...props }: GridProps) => {
    const colsClass = {
        1: 'lg:grid-cols-1',
        2: 'lg:grid-cols-2',
        3: 'lg:grid-cols-3',
        4: 'lg:grid-cols-4'
    }[cols];

    const gapClass = {
        4: 'gap-4',
        6: 'gap-6',
        8: 'gap-8'
    }[gap];

    return (
        <div
            className={cn(
                "grid grid-cols-1 md:grid-cols-2", // Mobile/Tablet default
                colsClass,
                gapClass,
                className
            )}
            {...props}
        >
            {children}
        </div>
    );
};
