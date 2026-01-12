import React from 'react';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';
import { cn } from '../lib/utils';

const Navbar: React.FC = () => {
    const { user } = useAuth();

    return (
        <nav className={cn(
            "sticky top-0 z-40 w-full bg-slate-50/50 dark:bg-slate-900/50 backdrop-blur-lg border-b border-slate-200 dark:border-slate-800",
            "flex items-center justify-between px-6 py-4 transition-all duration-300"
        )}>
            {/* Left Side - Breadcrumbs or Page Title (Placeholder for now) */}
            <div className="flex items-center">
                <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                    Dashboard
                </h2>
                {/* Future: Dynamic Breadcrumbs can go here */}
            </div>

            {/* Right Side - Actions */}
            <div className="flex items-center gap-4">
                <NotificationBell />

                {/* Divider */}
                <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" />

                {/* User Info */}
                <div className="flex flex-col text-right">
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-none">
                        {user?.name}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 capitalize mt-1">
                        {user?.role}
                    </span>
                </div>
            </div>
        </nav>
    );
};

export default Navbar;
