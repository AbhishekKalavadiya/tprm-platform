import React from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import { cn } from '../lib/utils';

const Layout: React.FC = () => {
    const [isSidebarExpanded, setIsSidebarExpanded] = React.useState(true);

    const toggleSidebar = () => {
        setIsSidebarExpanded(!isSidebarExpanded);
    };

    return (
        <div className="h-screen overflow-hidden bg-slate-50/50 flex flex-col">
            <Sidebar isExpanded={isSidebarExpanded} toggleSidebar={toggleSidebar} />
            <div
                className={cn(
                    "flex-1 flex flex-col transition-[margin] duration-300 ease-in-out overflow-hidden",
                    isSidebarExpanded ? "ml-64" : "ml-20"
                )}
            >
                <Navbar />
                <main className="flex-1 overflow-hidden p-8 w-full max-w-[1600px] mx-auto flex flex-col">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default Layout;
