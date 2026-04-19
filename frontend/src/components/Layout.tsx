import React from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar, { SidebarContent } from './Sidebar';
import Navbar from './Navbar';
import { cn } from '../lib/utils';
import { Sheet, SheetContent, SheetTrigger } from './ui/sheet';
import { Button } from './ui/button';
import { Menu } from 'lucide-react';

const Layout: React.FC = () => {
    const [isSidebarExpanded, setIsSidebarExpanded] = React.useState(true);
    const [isMobileOpen, setIsMobileOpen] = React.useState(false);

    const toggleSidebar = () => {
        setIsSidebarExpanded(!isSidebarExpanded);
    };

    return (
        <div className="h-screen overflow-hidden bg-slate-50/50 dark:bg-background flex flex-col">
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
