/**
 * =============================================================================
 * Trust Cards Page — List and manage Vendor Trust Cards
 * =============================================================================
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Container } from '../components/ui/layout';
import PageHeader from '../components/PageHeader';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '../components/ui/table';
import { CreditCard, Eye, Trash2, Share2, Loader2, Search, ExternalLink } from 'lucide-react';
import { trustCardApi } from '../services/trustCardApi';
import { TrustCard } from '../types';
import { useToast } from '../context/ToastContext';

const TrustCards: React.FC = () => {
    const [cards, setCards] = useState<TrustCard[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const navigate = useNavigate();
    const { showToast } = useToast();

    const fetchCards = async () => {
        try {
            const res = await trustCardApi.list();
            setCards(res.data.data);
        } catch {
            showToast('Failed to load trust cards', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchCards(); }, []);

    const handleDelete = async (id: string) => {
        if (!window.confirm('Delete this trust card? Shared links will stop working.')) return;
        try {
            await trustCardApi.remove(id);
            showToast('Trust card deleted', 'success');
            fetchCards();
        } catch {
            showToast('Failed to delete', 'error');
        }
    };

    const filtered = cards.filter(c =>
        c.vendorName.toLowerCase().includes(search.toLowerCase()) ||
        c.cardNumber?.toLowerCase().includes(search.toLowerCase())
    );

    const statusBadge = (status: string) => {
        switch (status) {
            case 'completed': return <Badge className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">Completed</Badge>;
            case 'generating': return <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">Generating</Badge>;
            case 'failed': return <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">Failed</Badge>;
            default: return <Badge variant="outline">{status}</Badge>;
        }
    };

    const tierBadge = (tier: string | null) => {
        if (!tier) return <span className="text-gray-400">—</span>;
        const colors: Record<string, string> = {
            Critical: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
            High: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
            Medium: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
            Low: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
        };
        return <Badge className={colors[tier] || ''}>{tier}</Badge>;
    };

    return (
        <div className="h-full overflow-hidden flex flex-col">
            <Container className="py-6">
                <PageHeader
                    title="Vendor Trust Cards"
                    subtitle="Standardized, shareable security posture cards generated from completed assessments."
                    breadcrumbs={[{ label: 'Home' }, { label: 'Trust Cards' }]}
                />
            </Container>

            <div className="flex-1 overflow-auto flex flex-col min-h-0">
                <Container className="pb-8">
                    <Card>
                        <CardContent className="p-6">
                            {/* Search */}
                            <div className="flex items-center gap-3 mb-4">
                                <div className="relative flex-1 max-w-sm">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search by vendor or card number..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        className="pl-9"
                                    />
                                </div>
                            </div>

                            {loading ? (
                                <div className="flex items-center justify-center py-12">
                                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                </div>
                            ) : filtered.length === 0 ? (
                                <div className="text-center py-12 text-muted-foreground">
                                    <CreditCard className="h-12 w-12 mx-auto mb-3 opacity-30" />
                                    <p className="text-lg font-medium">No Trust Cards Yet</p>
                                    <p className="text-sm mt-1">
                                        Generate a trust card from a completed assessment's detail page.
                                    </p>
                                </div>
                            ) : (
                                <div className="border rounded-lg overflow-hidden">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Card #</TableHead>
                                                <TableHead>Vendor</TableHead>
                                                <TableHead>Risk Tier</TableHead>
                                                <TableHead>Domains</TableHead>
                                                <TableHead>Shared With</TableHead>
                                                <TableHead>Status</TableHead>
                                                <TableHead>Generated</TableHead>
                                                <TableHead className="w-24">Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filtered.map(card => (
                                                <TableRow key={card._id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/trust-cards/${card._id}`)}>
                                                    <TableCell className="font-mono text-xs">{card.cardNumber}</TableCell>
                                                    <TableCell>
                                                        <div>
                                                            <p className="font-medium">{card.vendorName}</p>
                                                            <p className="text-xs text-muted-foreground">{card.questionnaireName}</p>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>{tierBadge(card.riskTier)}</TableCell>
                                                    <TableCell>
                                                        <span className="text-sm">{card.domainSummaries?.length || 0}</span>
                                                    </TableCell>
                                                    <TableCell>
                                                        <span className="text-sm">{card.sharedAccess?.length || 0}</span>
                                                    </TableCell>
                                                    <TableCell>{statusBadge(card.status)}</TableCell>
                                                    <TableCell className="text-xs text-muted-foreground">
                                                        {new Date(card.createdAt).toLocaleDateString()}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                                                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate(`/trust-cards/${card._id}`)}>
                                                                <Eye className="h-4 w-4" />
                                                            </Button>
                                                            <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500" onClick={() => handleDelete(card._id)}>
                                                                <Trash2 className="h-4 w-4" />
                                                            </Button>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </Container>
            </div>
        </div>
    );
};

export default TrustCards;
