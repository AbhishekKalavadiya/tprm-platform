import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
    Home,
    Users,
    UserCheck,
    FileText,
    ClipboardList,
    Activity,
    LogOut,
    Shield,
    BarChart3,
    ChevronLeft,
    ChevronRight,
    PanelLeft,
    Settings as SettingsIcon
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from './ui/button';
import { Separator } from './ui/separator';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';

interface SidebarProps {
    isExpanded: boolean;
    toggleSidebar: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ isExpanded, toggleSidebar }) => {
    const { user, logout, hasPermission } = useAuth();
    const navigate = useNavigate();

    // Handle logout
    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    const menuItems = [
        {
            path: '/dashboard',
            icon: <Home size={20} />,
            label: 'Dashboard',
            requiredPermission: 'dashboard_view'
        },
        {
            path: '/vendors',
            icon: <UserCheck size={20} />,
            label: 'Vendors',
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
            path: '/settings',
            icon: <SettingsIcon size={20} />, // Need to import SettingsIcon
            label: 'Settings',
            requiredPermission: 'users_manage'
        }
    ];

    if (!user) return null;

    return (
        <div
            className={cn(
                "h-screen bg-slate-900 text-slate-100 flex flex-col fixed left-0 top-0 border-r border-slate-800 shadow-xl z-50 transition-all duration-300 ease-in-out",
                isExpanded ? "w-64" : "w-20"
            )}
        >
            {/* Header */}
            <div className="p-4 h-20 flex items-center justify-between">
                <div className="flex items-center space-x-3 text-primary-foreground min-w-[3rem] overflow-hidden">
                    <div className="bg-primary p-2 rounded-lg shadow-lg shadow-primary/20 shrink-0">
                        <Shield className="w-6 h-6 text-white" />
                    </div>
                    <div
                        className={cn(
                            "transition-opacity duration-300",
                            isExpanded ? "opacity-100" : "opacity-0 hidden"
                        )}
                    >
                        <h1 className="font-bold text-lg leading-tight tracking-tight text-white">TPRM</h1>
                        <p className="text-xs text-slate-400 font-medium tracking-wide">ENTERPRISE</p>
                    </div>
                </div>
                {isExpanded && (
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={toggleSidebar}
                        className="text-slate-400 hover:text-white hover:bg-slate-800 hidden md:flex"
                    >
                        <PanelLeft size={18} />
                    </Button>
                )}
            </div>

            {/* Toggle Button (Visible when collapsed) */}
            {!isExpanded && (
                <div className="flex justify-center mb-2">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={toggleSidebar}
                        className="text-slate-400 hover:text-white hover:bg-slate-800"
                    >
                        <ChevronRight size={20} />
                    </Button>
                </div>
            )}

            <Separator className="bg-slate-800 mx-4 w-auto mb-4" />

            {/* Navigation */}
            <div className="flex-1 px-3 py-2 overflow-y-auto overflow-x-hidden custom-scrollbar">
                <nav className="space-y-2">
                    {menuItems.map((item) => (
                        hasPermission(item.requiredPermission) && (
                            <NavLink
                                key={item.path}
                                to={item.path}
                                className={({ isActive }) =>
                                    cn(
                                        "flex items-center px-3 py-3 rounded-lg text-sm font-medium transition-all duration-200 relative whitespace-nowrap overflow-hidden group",
                                        isActive
                                            ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25"
                                            : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                                    )
                                }
                                title={!isExpanded ? item.label : undefined}
                            >
                                <span className="shrink-0">{item.icon}</span>
                                <span
                                    className={cn(
                                        "ml-3 transition-all duration-300",
                                        isExpanded ? "opacity-100 translate-x-0" : "opacity-0 translate-x-[-10px] absolute"
                                    )}
                                >
                                    {item.label}
                                </span>

                                {/* Tooltip for collapsed state (optional check) */}
                                {!isExpanded && (
                                    <div className="absolute left-full ml-2 px-2 py-1 bg-slate-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 whitespace-nowrap hidden group-hover:block border border-slate-700 shadow-md">
                                        {item.label}
                                    </div>
                                )}
                            </NavLink>
                        )
                    ))}
                </nav>
            </div>

            {/* User Profile */}
            <div className="px-3 py-4 border-t border-slate-800 bg-slate-900/50 overflow-hidden whitespace-nowrap">
                <div className="flex items-center space-x-3 p-2 rounded-xl hover:bg-slate-800/50 transition-colors">
                    <Avatar className="h-9 w-9 border border-slate-700 shrink-0">
                        <AvatarImage src={`https://ui-avatars.com/api/?name=${user.name}&background=6366f1&color=fff`} />
                        <AvatarFallback className="bg-primary text-primary-foreground">{user.name.charAt(0)}</AvatarFallback>
                    </Avatar>
                    <div
                        className={cn(
                            "overflow-hidden transition-opacity duration-300",
                            isExpanded ? "opacity-100" : "opacity-0 hidden"
                        )}
                    >
                        <p className="font-medium text-sm text-white truncate w-32">{user.name}</p>
                        <p className="text-xs text-slate-400 truncate capitalize w-32">{user.role}</p>
                    </div>
                </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-800 bg-slate-900/50 overflow-hidden whitespace-nowrap">
                <Button
                    variant="ghost"
                    className={cn(
                        "w-full justify-start text-slate-400 hover:text-red-400 hover:bg-red-950/30 group/btn",
                        !isExpanded && "justify-center px-0"
                    )}
                    onClick={handleLogout}
                    title={!isExpanded ? "Sign Out" : undefined}
                >
                    <LogOut className={cn("h-4 w-4 shrink-0", isExpanded && "mr-2")} />
                    <span
                        className={cn(
                            "transition-opacity duration-300",
                            isExpanded ? "opacity-100" : "opacity-0 hidden"
                        )}
                    >
                        Sign Out
                    </span>
                </Button>
            </div>
        </div>
    );
};

export default Sidebar;
