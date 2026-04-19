/**
 * =============================================================================
 * Command Palette (Cmd+K / Ctrl+K)
 * =============================================================================
 *
 * Global search across vendors, risks, assessments + quick navigation.
 * Keyboard-driven: arrow keys to navigate, Enter to select, Esc to close.
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Search,
    UserCheck,
    ClipboardList,
    ShieldAlert,
    Home,
    FileText,
    Users,
    Settings,
    Activity,
    Tags,
    ArrowRight,
    Command,
    CornerDownLeft
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';

interface SearchResult {
    id: string;
    label: string;
    sublabel?: string;
    icon: React.ReactNode;
    href: string;
    category: string;
}

// Quick navigation items
const getNavItems = (hasPermission: (p: string) => boolean | null): SearchResult[] => {
    const items: SearchResult[] = [
        { id: 'nav-dashboard', label: 'Dashboard', sublabel: 'G then D', icon: <Home size={16} />, href: '/dashboard', category: 'Pages' },
        { id: 'nav-vendors', label: 'Vendors', sublabel: 'G then V', icon: <UserCheck size={16} />, href: '/vendors', category: 'Pages' },
        { id: 'nav-assessments', label: 'Assessments', sublabel: 'G then A', icon: <ClipboardList size={16} />, href: '/assessments', category: 'Pages' },
        { id: 'nav-risks', label: 'Risk Register', sublabel: 'G then R', icon: <ShieldAlert size={16} />, href: '/risks', category: 'Pages' },
        { id: 'nav-questionnaires', label: 'Questionnaires', sublabel: '', icon: <FileText size={16} />, href: '/questionnaires', category: 'Pages' },
        { id: 'nav-users', label: 'User Management', sublabel: '', icon: <Users size={16} />, href: '/users', category: 'Pages' },
        { id: 'nav-audit', label: 'Audit Logs', sublabel: '', icon: <Activity size={16} />, href: '/audit-logs', category: 'Pages' },
        { id: 'nav-attributes', label: 'Attribute Manager', sublabel: '', icon: <Tags size={16} />, href: '/attribute-manager', category: 'Pages' },
        { id: 'nav-settings', label: 'Settings', sublabel: '', icon: <Settings size={16} />, href: '/settings', category: 'Pages' },
    ];
    return items;
};

const CommandPalette: React.FC = () => {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<SearchResult[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const navigate = useNavigate();
    const { hasPermission } = useAuth();
    const debounceRef = useRef<NodeJS.Timeout | null>(null);

    // Cmd+K / Ctrl+K to open
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
                e.preventDefault();
                setOpen(prev => !prev);
            }
            if (e.key === 'Escape' && open) {
                setOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [open]);

    // Focus input when opened
    useEffect(() => {
        if (open) {
            setQuery('');
            setResults(getNavItems(hasPermission));
            setSelectedIndex(0);
            setTimeout(() => inputRef.current?.focus(), 50);
        }
    }, [open, hasPermission]);

    // Search API on query change
    useEffect(() => {
        if (!open) return;

        if (!query.trim()) {
            setResults(getNavItems(hasPermission));
            setSelectedIndex(0);
            return;
        }

        // Filter nav items
        const navMatches = getNavItems(hasPermission).filter(item =>
            item.label.toLowerCase().includes(query.toLowerCase())
        );

        // Debounced API search
        if (debounceRef.current) clearTimeout(debounceRef.current);

        if (query.trim().length >= 2) {
            setLoading(true);
            debounceRef.current = setTimeout(async () => {
                try {
                    const res = await api.get(`/search?q=${encodeURIComponent(query.trim())}`);
                    const data = res.data.data;

                    const apiResults: SearchResult[] = [
                        ...data.vendors.map((v: any) => ({
                            id: `vendor-${v._id}`,
                            label: v.name,
                            sublabel: [v.industry, v.riskTier, v.status].filter(Boolean).join(' · '),
                            icon: <UserCheck size={16} className="text-emerald-500" />,
                            href: `/vendors/${v._id}`,
                            category: 'Vendors'
                        })),
                        ...data.assessments.map((a: any) => ({
                            id: `assessment-${a._id}`,
                            label: a.name,
                            sublabel: [a.vendor, a.status].filter(Boolean).join(' · '),
                            icon: <ClipboardList size={16} className="text-blue-500" />,
                            href: `/assessments/${a._id}`,
                            category: 'Assessments'
                        })),
                        ...data.risks.map((r: any) => ({
                            id: `risk-${r._id}`,
                            label: r.title,
                            sublabel: [r.riskId, r.priority, r.vendor].filter(Boolean).join(' · '),
                            icon: <ShieldAlert size={16} className="text-orange-500" />,
                            href: `/risks/${r._id}`,
                            category: 'Risks'
                        }))
                    ];

                    setResults([...navMatches, ...apiResults]);
                    setSelectedIndex(0);
                } catch {
                    setResults(navMatches);
                } finally {
                    setLoading(false);
                }
            }, 250);
        } else {
            setResults(navMatches);
            setSelectedIndex(0);
            setLoading(false);
        }

        return () => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
        };
    }, [query, open, hasPermission]);

    // Keyboard navigation
    const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedIndex(prev => Math.min(prev + 1, results.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedIndex(prev => Math.max(prev - 1, 0));
        } else if (e.key === 'Enter' && results[selectedIndex]) {
            e.preventDefault();
            navigate(results[selectedIndex].href);
            setOpen(false);
        }
    }, [results, selectedIndex, navigate]);

    // Scroll selected item into view
    useEffect(() => {
        const el = listRef.current?.children[selectedIndex] as HTMLElement;
        el?.scrollIntoView({ block: 'nearest' });
    }, [selectedIndex]);

    const selectItem = (item: SearchResult) => {
        navigate(item.href);
        setOpen(false);
    };

    if (!open) return null;

    // Group results by category
    const grouped: Record<string, SearchResult[]> = {};
    for (const r of results) {
        (grouped[r.category] ??= []).push(r);
    }

    return (
        <>
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-black/50 dark:bg-black/70 z-[100] animate-in fade-in duration-150"
                onClick={() => setOpen(false)}
            />

            {/* Palette */}
            <div className="fixed inset-0 z-[101] flex items-start justify-center pt-[15vh] px-4 pointer-events-none">
                <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 pointer-events-auto animate-in slide-in-from-top-2 duration-200 overflow-hidden">
                    {/* Search input */}
                    <div className="flex items-center gap-3 px-4 border-b border-slate-200 dark:border-slate-700">
                        <Search className="w-4 h-4 text-slate-400 shrink-0" />
                        <input
                            ref={inputRef}
                            type="text"
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Search vendors, risks, assessments..."
                            className="flex-1 py-3 text-sm bg-transparent outline-none placeholder:text-slate-400 dark:text-slate-100"
                        />
                        {loading && (
                            <div className="w-4 h-4 border-2 border-slate-300 dark:border-slate-600 border-t-primary rounded-full animate-spin" />
                        )}
                        <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 bg-slate-100 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-600">
                            ESC
                        </kbd>
                    </div>

                    {/* Results */}
                    <div ref={listRef} className="max-h-[320px] overflow-y-auto py-1">
                        {results.length === 0 && (
                            <div className="px-4 py-8 text-center text-sm text-slate-400">
                                No results found for "{query}"
                            </div>
                        )}

                        {Object.entries(grouped).map(([category, items]) => (
                            <div key={category}>
                                <div className="px-4 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                                    {category}
                                </div>
                                {items.map(item => {
                                    const globalIndex = results.indexOf(item);
                                    return (
                                        <button
                                            key={item.id}
                                            onClick={() => selectItem(item)}
                                            className={cn(
                                                "flex items-center gap-3 w-full px-4 py-2 text-left text-sm transition-colors",
                                                globalIndex === selectedIndex
                                                    ? "bg-primary/10 dark:bg-primary/20 text-primary"
                                                    : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                                            )}
                                        >
                                            <span className="shrink-0 w-5 h-5 flex items-center justify-center">
                                                {item.icon}
                                            </span>
                                            <span className="flex-1 truncate font-medium">{item.label}</span>
                                            {item.sublabel && (
                                                <span className="text-xs text-slate-400 dark:text-slate-500 truncate max-w-[180px]">
                                                    {item.sublabel}
                                                </span>
                                            )}
                                            {globalIndex === selectedIndex && (
                                                <CornerDownLeft className="w-3 h-3 text-slate-400 shrink-0" />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        ))}
                    </div>

                    {/* Footer hints */}
                    <div className="flex items-center justify-between px-4 py-2 border-t border-slate-200 dark:border-slate-700 text-[10px] text-slate-400">
                        <div className="flex items-center gap-3">
                            <span className="flex items-center gap-1">
                                <kbd className="px-1 py-0.5 bg-slate-100 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-600 font-medium">↑↓</kbd>
                                Navigate
                            </span>
                            <span className="flex items-center gap-1">
                                <kbd className="px-1 py-0.5 bg-slate-100 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-600 font-medium">↵</kbd>
                                Open
                            </span>
                            <span className="flex items-center gap-1">
                                <kbd className="px-1 py-0.5 bg-slate-100 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-600 font-medium">Esc</kbd>
                                Close
                            </span>
                        </div>
                        <span className="flex items-center gap-1">
                            <Command className="w-3 h-3" />K to toggle
                        </span>
                    </div>
                </div>
            </div>
        </>
    );
};

export default CommandPalette;
