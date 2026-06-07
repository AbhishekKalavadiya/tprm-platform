import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
    Home,
    Users,
    UserCheck,
    FileText,
    ClipboardList,
    Activity,
    BarChart3,
    Columns3,
    Shield,
    ShieldAlert,
    ShieldCheck,
    ChevronLeft,
    ChevronRight,
    PanelLeft,
    Settings as SettingsIcon,
    Tags,
    CreditCard
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from './ui/button';
import { Separator } from './ui/separator';

interface SidebarProps {
    isExpanded: boolean;
    toggleSidebar: () => void;
}

export const SidebarContent: React.FC<{ isExpanded: boolean; toggleSidebar?: () => void; isMobile?: boolean }> = ({ isExpanded, toggleSidebar, isMobile = false }) => {
    const { user, hasPermission, cmEnabled } = useAuth();
    const location = useLocation();
    if (!user) return null;

    const menuItems = [
        {
            path: '/cm',
            icon: <Activity size={20} />,
            label: 'Continuous Monitoring',
            requiredPermission: 'vendors_view',
            hidden: !cmEnabled,
            withSeparator: true
        },
        {
            path: '/dashboard',
            icon: <Home size={20} />,
            label: 'Dashboard',
            requiredPermission: 'dashboard_view'
        },
        {
            path: '/super-admin',
            icon: <Shield size={20} />,
            label: 'Platform Admin',
            requiredPermission: 'super_admin_access'
        },
        {
            path: '/vendors',
            icon: <UserCheck size={20} />,
            label: 'Vendors',
            requiredPermission: 'vendors_view'
        },
        {
            path: '/vendors/active',
            icon: <ShieldCheck size={20} />,
            label: 'Active Vendors',
            requiredPermission: 'vendors_view'
        },
        {
            path: '/vendors/workflow',
            icon: <Columns3 size={20} />,
            label: 'Vendor Workflow',
            requiredPermission: 'vendors_view'
        },
        {
            path: '/questionnaires',
            icon: <FileText size={20} />,
            label: 'Questionnaires',
            requiredPermission: 'questionnaires_manage'
        },
        {
            path: '/assessments',
            icon: <ClipboardList size={20} />,
            label: 'Assessments',
            requiredPermission: 'assessments_view'
        },
        {
            path: '/risks',
            icon: <ShieldAlert size={20} />,
            label: 'Risk Register',
            requiredPermission: 'risks_view'
        },
        {
            path: '/trust-cards',
            icon: <CreditCard size={20} />,
            label: 'Trust Cards',
            requiredPermission: 'assessments_view'
        },
        {
            path: '/reports',
            icon: <BarChart3 size={20} />,
            label: 'Reports & Analytics',
            requiredPermission: 'reports_view'
        },
        {
            path: '/users',
            icon: <Users size={20} />,
            label: 'User Management',
            requiredPermission: 'users_manage'
        },
        {
            path: '/audit-logs',
            icon: <Activity size={20} />,
            label: 'Audit Logs',
            requiredPermission: 'reports_view'
        },
        {
            path: '/attribute-manager',
            icon: <Tags size={20} />,
            label: 'Attribute Manager',
            requiredPermission: 'users_manage',
            withSeparator: true
        },
        {
            path: '/settings',
            icon: <SettingsIcon size={20} />,
            label: 'Settings',
            requiredPermission: 'users_manage'
        }
    ];

    // All sidebar paths — used to prevent parent routes from highlighting
    // when a child route has its own sidebar entry (e.g., /vendors vs /vendors/active)
    const allSidebarPaths = menuItems.map(m => m.path);

    const isItemActive = (itemPath: string): boolean => {
        const currentPath = location.pathname;
        // Exact match always wins
        if (currentPath === itemPath) return true;
        // Check prefix match (e.g., /settings matches /settings/automation)
        if (currentPath.startsWith(itemPath + '/')) {
            // But only if no OTHER sidebar item is a better (longer) match
            const hasBetterMatch = allSidebarPaths.some(
                p => p !== itemPath && p.length > itemPath.length && currentPath.startsWith(p)
            );
            return !hasBetterMatch;
        }
        return false;
    };

    return (
        <div className="flex flex-col h-full">
            {/* Header */}
            <div className="p-4 h-16 flex items-center justify-between border-b border-slate-800 mb-2">
                <div className="flex items-center space-x-3 text-primary-foreground min-w-[3rem] overflow-hidden">
                    <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 shadow-lg shadow-primary/20">
                        <img src="/igris-logo-dark.png" alt="Igris Logo" className="w-full h-full object-cover" />
                    </div>
                    <div
                        className={cn(
                            "transition-opacity duration-300",
                            isExpanded ? "opacity-100" : "opacity-0 hidden"
                        )}
                    >
                        <h1 className="font-bold text-base leading-tight tracking-tight text-white uppercase">Igris</h1>
                        <p className="text-[10px] text-slate-400 font-medium tracking-wide">TPRM</p>
                    </div>
                </div>
                {
                    isExpanded && !isMobile && (
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={toggleSidebar}
                            className="h-8 w-8 text-slate-400 hover:text-white hover:bg-slate-800 hidden md:flex"
                        >
                            <PanelLeft size={16} />
                        </Button>
                    )
                }
            </div>

            {/* Toggle Button (Desktop collapsed only) */}
            {
                !isExpanded && !isMobile && (
                    <div className="flex justify-center mb-2 mt-2">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={toggleSidebar}
                            className="h-8 w-8 text-slate-400 hover:text-white hover:bg-slate-800"
                        >
                            <ChevronRight size={16} />
                        </Button>
                    </div>
                )
            }

            {/* Navigation */}
            <div className="flex-1 px-3 py-2 overflow-y-auto overflow-x-hidden custom-scrollbar">
                <nav className="space-y-1">
                    {menuItems.filter(item => {
                        if ((item as any).hidden) return false;
                        
                        // If user is Super Admin, ONLY show management tools
                        if (user.isSuperAdmin) {
                            return ['/super-admin', '/audit-logs'].includes(item.path);
                        }
                        
                        // Otherwise, hide Super Admin tools from regular users
                        if (item.path === '/super-admin') return false;
                        
                        return true;
                    }).map((item) => {
                        const hasAccess = item.requiredPermission === 'super_admin_access'
                            ? user.isSuperAdmin
                            : hasPermission(item.requiredPermission);

                        return hasAccess && (
                            <React.Fragment key={item.path}>
                                {item.withSeparator && <Separator className="bg-slate-800 mx-2 w-auto my-2 h-[1px]" />}
                                <NavLink
                                    to={item.path}
                                    className={() =>
                                        cn(
                                            "flex items-center px-3 py-2 rounded-md text-sm font-medium transition-all duration-200 relative whitespace-nowrap overflow-hidden group",
                                            isItemActive(item.path)
                                                ? "bg-primary/90 text-white shadow-sm"
                                                : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-100"
                                        )
                                    }
                                    title={!isExpanded ? item.label : undefined}
                                >
                                    <span className="shrink-0">{React.cloneElement(item.icon as any, { size: 18 })}</span>
                                    <span
                                        className={cn(
                                            "ml-3 transition-all duration-300",
                                            isExpanded ? "opacity-100 translate-x-0" : "opacity-0 translate-x-[-10px] absolute"
                                        )}
                                    >
                                        {item.label}
                                    </span>
                                    {!isExpanded && !isMobile && (
                                        <div className="absolute left-full ml-2 px-2 py-1 bg-slate-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 whitespace-nowrap hidden group-hover:block border border-slate-700 shadow-md">
                                            {item.label}
                                        </div>
                                    )}
                                </NavLink>
                            </React.Fragment>
                        );
                    })}
                </nav>
            </div>
        </div>
    );
};

const Sidebar: React.FC<SidebarProps> = ({ isExpanded, toggleSidebar }) => {
    return (
        <div
            className={cn(
                "h-screen bg-slate-900 text-slate-100 hidden md:flex flex-col fixed left-0 top-0 border-r border-slate-800 shadow-xl z-50 transition-all duration-300 ease-in-out",
                isExpanded ? "w-[var(--sidebar-width)]" : "w-[64px]"
            )}
        >
            <SidebarContent isExpanded={isExpanded} toggleSidebar={toggleSidebar} />
        </div>
    );
};

export default Sidebar;
