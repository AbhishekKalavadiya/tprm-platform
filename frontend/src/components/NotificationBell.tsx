import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check } from 'lucide-react';
import api from '../services/api';
import { cn } from '../lib/utils';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { ScrollArea } from "./ui/scroll-area";

interface Notification {
    _id: string;
    title: string;
    message: string;
    read: boolean; // Backend uses 'read', frontend used 'isRead'
    createdAt: string;
    vendorId?: string;
}

const NotificationBell: React.FC = () => {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [unreadCount, setUnreadCount] = useState<number>(0);
    const navigate = useNavigate();

    const fetchNotifications = async () => {
        try {
            const res = await api.get('/notifications');
            if (res.data.success) {
                setNotifications(res.data.data.notifications);
                setUnreadCount(res.data.data.unreadCount);
            }
        } catch (error) {
            console.error('Failed to fetch notifications', error);
        }
    };

    useEffect(() => {
        // Initial fetch
        fetchNotifications();

        // Poll every 30 seconds
        const interval = setInterval(fetchNotifications, 30000);
        return () => clearInterval(interval);
    }, []);

    const markAsRead = async (id: string, vendorId?: string) => {
        try {
            await api.put(`/notifications/${id}/read`);
            fetchNotifications();
            if (vendorId) {
                navigate(`/vendors/${vendorId}`); // Fix navigation to Core Vendor route
            }
        } catch (error) {
            console.error('Error marking as read', error);
        }
    };

    const markAllRead = async (e: React.MouseEvent) => {
        e.preventDefault();
        try {
            await api.put('/notifications/read-all');
            fetchNotifications();
        } catch (error) {
            console.error('Error marking all read', error);
        }
    };

    return (
        <DropdownMenu onOpenChange={(open: boolean) => open && fetchNotifications()}>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="relative h-10 w-10 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800">
                    <Bell className="h-5 w-5 text-slate-600 dark:text-slate-300" />
                    {unreadCount > 0 && (
                        <span className="absolute top-2 right-2 flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                        </span>
                    )}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-80" align="end" forceMount>
                <div className="flex items-center justify-between px-4 py-3">
                    <p className="font-semibold text-sm">Notifications</p>
                    {unreadCount > 0 && (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-auto px-2 py-0.5 text-xs text-primary hover:text-primary/80"
                            onClick={markAllRead}
                        >
                            Mark all read
                        </Button>
                    )}
                </div>
                <DropdownMenuSeparator />
                <ScrollArea className="h-[300px]">
                    {notifications.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-8 text-center text-slate-500">
                            <Bell className="h-8 w-8 mb-2 opacity-20" />
                            <p className="text-xs">No new notifications</p>
                        </div>
                    ) : (
                        <div className="py-1">
                            {notifications.map((notif) => (
                                <DropdownMenuItem
                                    key={notif._id}
                                    className={cn(
                                        "flex flex-col items-start px-4 py-3 cursor-pointer focus:bg-slate-50 dark:focus:bg-slate-800/50",
                                        !notif.read && "bg-slate-50/50 dark:bg-slate-800/20"
                                    )}
                                    onClick={() => markAsRead(notif._id, notif.vendorId)}
                                >
                                    <div className="flex w-full justify-between items-start mb-1">
                                        <p className={cn("text-sm font-medium leading-none", !notif.read && "text-primary")}>
                                            {notif.title}
                                        </p>
                                        <span className="text-[10px] text-slate-400 shrink-0 ml-2">
                                            {new Date(notif.createdAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-500 line-clamp-2 w-full">
                                        {notif.message}
                                    </p>
                                    {!notif.read && (
                                        <div className="mt-2 h-1.5 w-1.5 rounded-full bg-primary" />
                                    )}
                                </DropdownMenuItem>
                            ))}
                        </div>
                    )}
                </ScrollArea>
                <DropdownMenuSeparator />
                <div className="p-2 text-center">
                    <Button variant="ghost" className="w-full text-xs h-8">
                        View previous notifications
                    </Button>
                </div>
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

export default NotificationBell;
