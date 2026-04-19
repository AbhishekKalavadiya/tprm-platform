import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import NotificationBell from './NotificationBell';
import { cn } from '../lib/utils';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { LogOut, User, Settings, ChevronDown, Sun, Moon, Laptop, Check, Search, Command } from 'lucide-react';
import { useTheme } from "./ThemeProvider";

interface NavbarProps {
    mobileMenuTrigger?: React.ReactNode;
}

const Navbar: React.FC<NavbarProps> = ({ mobileMenuTrigger }) => {
    const { user, logout } = useAuth();
    const { setTheme, theme } = useTheme();

    const navigate = useNavigate();

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };



    return (
        <nav className={cn(
            "sticky top-0 z-40 w-full bg-slate-50/50 dark:bg-slate-900/50 backdrop-blur-lg border-b border-slate-200 dark:border-slate-800 shadow-sm h-16",
            "flex items-center justify-between px-6 transition-all duration-300"
        )}>
            {/* Left Side - Breadcrumbs or Page Title */}
            {/* Left Side - Empty for now, can be Breadcrumbs later */}
            <div className="flex items-center gap-4">
                {mobileMenuTrigger}
            </div>

            {/* Right Side - Actions */}
            <div className="flex items-center gap-4">
                {/* Search trigger */}
                <button
                    onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))}
                    className="hidden sm:flex items-center gap-2 px-3 py-1.5 text-sm text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 transition-colors cursor-pointer"
                >
                    <Search className="w-3.5 h-3.5" />
                    <span>Search...</span>
                    <kbd className="flex items-center gap-0.5 ml-2 text-[10px] font-medium">
                        <Command className="w-3 h-3" />K
                    </kbd>
                </button>

                <NotificationBell />

                <div className="h-6 w-px bg-slate-200 dark:bg-slate-700 mx-1" />

                <DropdownMenu>
                    <DropdownMenuTrigger className="focus:outline-none">
                        <div className="flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full pl-1 pr-3 py-1 transition-colors">
                            <Avatar className="h-8 w-8 border border-slate-200 dark:border-slate-700">
                                <AvatarImage src={`https://ui-avatars.com/api/?name=${user?.name || 'User'}&background=6366f1&color=fff`} />
                                <AvatarFallback className="bg-primary text-primary-foreground">
                                    {user?.name?.charAt(0) || 'U'}
                                </AvatarFallback>
                            </Avatar>
                            <div className="flex flex-col items-start text-sm">
                                <span className="font-medium text-slate-700 dark:text-slate-200 leading-none">
                                    {user?.name || 'User'}
                                </span>
                            </div>
                            <ChevronDown className="h-4 w-4 text-slate-500" />
                        </div>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                        <DropdownMenuLabel>My Account</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => navigate('/profile')}>
                            <User className="mr-2 h-4 w-4" />
                            <span>Profile</span>
                        </DropdownMenuItem>

                        <DropdownMenuSeparator />
                        <DropdownMenuLabel>Theme</DropdownMenuLabel>
                        <DropdownMenuItem onClick={() => setTheme("light")}>
                            {theme === 'light' && <Check className="mr-2 h-4 w-4" />}
                            <Sun className={cn("mr-2 h-4 w-4", theme !== 'light' && "ml-6")} />
                            <span>Light</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setTheme("dark")}>
                            {theme === 'dark' && <Check className="mr-2 h-4 w-4" />}
                            <Moon className={cn("mr-2 h-4 w-4", theme !== 'dark' && "ml-6")} />
                            <span>Dark</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setTheme("system")}>
                            {theme === 'system' && <Check className="mr-2 h-4 w-4" />}
                            <Laptop className={cn("mr-2 h-4 w-4", theme !== 'system' && "ml-6")} />
                            <span>System</span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-red-600 focus:text-red-600 focus:bg-red-50 dark:focus:bg-red-900/10" onClick={handleLogout}>
                            <LogOut className="mr-2 h-4 w-4" />
                            <span>Sign out</span>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </nav>
    );
};

export default Navbar;
