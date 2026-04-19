import React, { useEffect, useRef } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import Sidebar, { SidebarContent } from './Sidebar';
import Navbar from './Navbar';
import CommandPalette from './CommandPalette';
import { cn } from '../lib/utils';
import { Sheet, SheetContent, SheetTrigger } from './ui/sheet';
import { Button } from './ui/button';
import { Menu } from 'lucide-react';

// Keyboard shortcut map: G then <key> → navigate
const GO_SHORTCUTS: Record<string, string> = {
    d: '/dashboard',
    v: '/vendors',
    a: '/assessments',
    r: '/risks',
    q: '/questionnaires',
    s: '/settings',
    u: '/users',
};

const Layout: React.FC = () => {
    const [isSidebarExpanded, setIsSidebarExpanded] = React.useState(true);
    const [isMobileOpen, setIsMobileOpen] = React.useState(false);
    const navigate = useNavigate();
    const gPressedRef = useRef(false);
    const gTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    // G+<key> navigation shortcuts
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Skip if user is typing in an input/textarea
            const tag = (e.target as HTMLElement)?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
            if (e.metaKey || e.ctrlKey || e.altKey) return;

            if (e.key === 'g' && !gPressedRef.current) {
                gPressedRef.current = true;
                if (gTimeoutRef.current) clearTimeout(gTimeoutRef.current);
                gTimeoutRef.current = setTimeout(() => { gPressedRef.current = false; }, 500);
                return;
            }

            if (gPressedRef.current) {
                const dest = GO_SHORTCUTS[e.key];
                if (dest) {
                    e.preventDefault();
                    navigate(dest);
                }
                gPressedRef.current = false;
                if (gTimeoutRef.current) clearTimeout(gTimeoutRef.current);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [navigate]);

    const toggleSidebar = () => {
        setIsSidebarExpanded(!isSidebarExpanded);
    };

    return (
        <div className="h-screen overflow-hidden bg-slate-50/50 dark:bg-background flex flex-col">
            {/* Global Command Palette */}
            <CommandPalette />

            {/* Desktop Sidebar */}
            <Sidebar isExpanded={isSidebarExpanded} toggleSidebar={toggleSidebar} />

            <div
                className={cn(
                    "flex-1 flex flex-col transition-[margin] duration-300 ease-in-out overflow-hidden",
                    // Desktop: respect sidebar width, Mobile: no margin (overlay)
                    isSidebarExpanded ? "md:ml-[var(--sidebar-width)] ml-0" : "md:ml-[80px] ml-0"
                )}
            >
                <Navbar
                    mobileMenuTrigger={
                        <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
                            <SheetTrigger asChild>
                                <Button variant="ghost" size="icon" className="md:hidden">
                                    <Menu className="h-5 w-5" />
                                    <span className="sr-only">Toggle menu</span>
                                </Button>
                            </SheetTrigger>
                            <SheetContent side="left" className="p-0 w-[280px] bg-slate-900 border-r-slate-800 text-slate-100">
                                <SidebarContent
                                    isExpanded={true}
                                    isMobile={true}
                                    toggleSidebar={() => setIsMobileOpen(false)}
                                />
                            </SheetContent>
                        </Sheet>
                    }
                />
                <main className="flex-1 overflow-y-auto  w-full max-w-[1600px] mx-auto flex flex-col">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default Layout;
