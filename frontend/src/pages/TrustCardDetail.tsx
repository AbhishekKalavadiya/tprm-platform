/**
 * =============================================================================
 * Trust Card Detail Page — View, share, and export a Vendor Trust Card
 * =============================================================================
 */

import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Container } from '../components/ui/layout';
import PageHeader from '../components/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Separator } from '../components/ui/separator';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '../components/ui/dialog';
import {
    ArrowLeft,
    Share2,
    Download,
    Loader2,
    Copy,
    Trash2,
    Shield,
    CheckCircle,
    Clock,
    Building2,
    FileText,
    ExternalLink,
    Mail,
    RefreshCw
} from 'lucide-react';
import { trustCardApi } from '../services/trustCardApi';
import { TrustCard } from '../types';
import { useToast } from '../context/ToastContext';

const TrustCardDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { showToast } = useToast();
    const printRef = useRef<HTMLDivElement>(null);

    const [card, setCard] = useState<TrustCard | null>(null);
    const [loading, setLoading] = useState(true);
    const [shareDialogOpen, setShareDialogOpen] = useState(false);
    const [shareEmail, setShareEmail] = useState('');
    const [sharing, setSharing] = useState(false);

    const fetchCard = async () => {
        if (!id) return;
        try {
            const res = await trustCardApi.get(id);
            setCard(res.data.data);
        } catch {
            showToast('Failed to load trust card', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchCard(); }, [id]);

    // Poll while generating
    useEffect(() => {
        if (!card || card.status !== 'generating') return;
        const interval = setInterval(async () => {
            try {
                const res = await trustCardApi.get(card._id);
                setCard(res.data.data);
                if (res.data.data.status !== 'generating') clearInterval(interval);
            } catch { /* ignore */ }
        }, 3000);
        return () => clearInterval(interval);
    }, [card?.status]);

    const handleShare = async () => {
        if (!card || !shareEmail.trim()) return;
        setSharing(true);
        try {
            const res = await trustCardApi.share(card._id, shareEmail.trim());
            showToast(`Shared with ${shareEmail}`, 'success');
            setShareEmail('');
            fetchCard();
        } catch (err: any) {
            showToast(err.response?.data?.message || 'Failed to share', 'error');
        } finally {
            setSharing(false);
        }
    };

    const handleRevokeAccess = async (accessId: string) => {
        if (!card) return;
        try {
            await trustCardApi.revokeAccess(card._id, accessId);
            showToast('Access revoked', 'success');
            fetchCard();
        } catch {
            showToast('Failed to revoke', 'error');
        }
    };

    const handleCopyLink = (accessToken: string, email: string) => {
        const url = `${window.location.origin}/trust-cards/public/${card?.publicToken}?token=${accessToken}&email=${encodeURIComponent(email)}`;
        navigator.clipboard.writeText(url);
        showToast('Link copied to clipboard', 'success');
    };

    const handlePrint = () => {
        window.print();
    };

    const tierColor = (tier: string | null) => {
        const colors: Record<string, string> = {
            Critical: 'text-red-600 dark:text-red-400',
            High: 'text-orange-600 dark:text-orange-400',
            Medium: 'text-yellow-600 dark:text-yellow-400',
            Low: 'text-green-600 dark:text-green-400',
        };
        return colors[tier || ''] || 'text-gray-500';
    };

    if (loading) {
        return (
            <Container className="py-12 text-center">
                <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
            </Container>
        );
    }

    if (!card) {
        return (
            <Container className="py-12 text-center text-muted-foreground">
                Trust card not found.
            </Container>
        );
    }

    if (card.status === 'generating') {
        return (
            <Container className="py-12">
                <Card>
                    <CardContent className="p-12 text-center">
                        <Loader2 className="h-10 w-10 animate-spin mx-auto text-primary mb-4" />
                        <p className="text-lg font-medium">Generating Trust Card...</p>
                        <p className="text-sm text-muted-foreground mt-1">
                            The AI is summarizing vendor responses for each security domain. This may take a minute.
                        </p>
                    </CardContent>
                </Card>
            </Container>
        );
    }

    if (card.status === 'failed') {
        return (
            <Container className="py-12">
                <Card>
                    <CardContent className="p-12 text-center">
                        <p className="text-lg font-medium text-red-500">Generation Failed</p>
                        <p className="text-sm text-muted-foreground mt-1">{card.error}</p>
                        <Button variant="outline" className="mt-4" onClick={() => navigate('/trust-cards')}>
                            <ArrowLeft className="h-4 w-4 mr-2" /> Back to Trust Cards
                        </Button>
                    </CardContent>
                </Card>
            </Container>
        );
    }

    return (
        <div className="h-full overflow-hidden flex flex-col">
            <Container className="py-6">
                <div className="flex items-center justify-between">
                    <PageHeader
                        title={`Trust Card — ${card.vendorName}`}
                        subtitle={`${card.cardNumber} | v${card.version}`}
                        breadcrumbs={[{ label: 'Home' }, { label: 'Trust Cards', href: '/trust-cards' }, { label: card.vendorName }]}
                    />
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => setShareDialogOpen(true)}>
                            <Share2 className="h-4 w-4 mr-1" /> Share
                        </Button>
                        <Button variant="outline" size="sm" onClick={handlePrint}>
                            <Download className="h-4 w-4 mr-1" /> Export PDF
                        </Button>
                    </div>
                </div>
            </Container>

            <div className="flex-1 overflow-auto min-h-0">
                <Container className="pb-8">
                    <div ref={printRef} className="print-area space-y-6">
                        {/* Card Header */}
                        <Card>
                            <CardContent className="p-6">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <div className="flex items-center gap-3 mb-2">
                                            <Building2 className="h-6 w-6 text-primary" />
                                            <h2 className="text-2xl font-bold">{card.vendorName}</h2>
                                        </div>
                                        {card.vendorDescription && (
                                            <p className="text-sm text-muted-foreground max-w-2xl">{card.vendorDescription}</p>
                                        )}
                                        {card.vendorIndustry && (
                                            <Badge variant="outline" className="mt-2">{card.vendorIndustry}</Badge>
                                        )}
                                    </div>
                                    <div className="text-right">
                                        {card.riskTier && (
                                            <div className="mb-2">
                                                <span className="text-xs text-muted-foreground">Risk Tier</span>
                                                <p className={`text-xl font-bold ${tierColor(card.riskTier)}`}>{card.riskTier}</p>
                                            </div>
                                        )}
                                        {card.riskScore != null && (
                                            <div>
                                                <span className="text-xs text-muted-foreground">Risk Score</span>
                                                <p className="text-lg font-semibold">{card.riskScore}</p>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <Separator className="my-4" />

                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                    <div>
                                        <p className="text-xs text-muted-foreground">Assessed By</p>
                                        <p className="font-medium">{card.assessedBy}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-muted-foreground">Assessment Date</p>
                                        <p className="font-medium">{new Date(card.assessedAt).toLocaleDateString()}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-muted-foreground">Questionnaire</p>
                                        <p className="font-medium">{card.questionnaireName}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-muted-foreground">Completion Rate</p>
                                        <p className="font-medium">{card.completionRate}%</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Domain Summaries */}
                        {card.domainSummaries.map((ds, idx) => (
                            <Card key={idx}>
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-base flex items-center gap-2">
                                        <Shield className="h-4 w-4 text-primary" />
                                        {ds.domainName}
                                        <Badge variant="outline" className="text-xs ml-auto">
                                            {ds.questionCount} questions
                                        </Badge>
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <ul className="space-y-2">
                                        {ds.summary.map((point, pi) => (
                                            <li key={pi} className="flex items-start gap-2 text-sm">
                                                <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                                                <span>{point}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </CardContent>
                            </Card>
                        ))}

                        {card.domainSummaries.length === 0 && (
                            <Card>
                                <CardContent className="p-8 text-center text-muted-foreground">
                                    <FileText className="h-8 w-8 mx-auto mb-2 opacity-30" />
                                    <p>No domain summaries available. Questions may not be tagged with security domains.</p>
                                </CardContent>
                            </Card>
                        )}

                        {/* Footer */}
                        <div className="text-center text-xs text-muted-foreground py-4">
                            <p>Assessed by <strong>{card.assessedBy}</strong> on {new Date(card.assessedAt).toLocaleDateString()}</p>
                            <p className="mt-1">Card {card.cardNumber} | Version {card.version} | Generated {new Date(card.createdAt).toLocaleDateString()}</p>
                            <p className="mt-1">It is up to the receiving organization to validate and trust this assessment.</p>
                        </div>
                    </div>

                    {/* Shared Access Management (not printed) */}
                    <div className="mt-6 print:hidden">
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base flex items-center gap-2">
                                    <Share2 className="h-4 w-4" />
                                    Shared Access ({card.sharedAccess?.length || 0})
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {(!card.sharedAccess || card.sharedAccess.length === 0) ? (
                                    <p className="text-sm text-muted-foreground">Not shared with anyone yet. Click "Share" to invite access.</p>
                                ) : (
                                    <div className="space-y-2">
                                        {card.sharedAccess.map(access => (
                                            <div key={access._id} className="flex items-center justify-between p-2 rounded border">
                                                <div className="flex items-center gap-2">
                                                    <Mail className="h-4 w-4 text-muted-foreground" />
                                                    <span className="text-sm">{access.email}</span>
                                                    {access.lastAccessedAt && (
                                                        <span className="text-xs text-muted-foreground">
                                                            Last viewed: {new Date(access.lastAccessedAt).toLocaleDateString()}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleCopyLink(access.accessToken, access.email)}>
                                                        <Copy className="h-3.5 w-3.5" />
                                                    </Button>
                                                    <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500" onClick={() => handleRevokeAccess(access._id)}>
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </Container>
            </div>

            {/* Share Dialog */}
            <Dialog open={shareDialogOpen} onOpenChange={setShareDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Share Trust Card</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <p className="text-sm text-muted-foreground">
                            Enter an email address to share this trust card. They'll receive a unique link to view and download it.
                        </p>
                        <Input
                            type="email"
                            placeholder="recipient@company.com"
                            value={shareEmail}
                            onChange={(e) => setShareEmail(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleShare()}
                        />
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShareDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleShare} disabled={sharing || !shareEmail.trim()}>
                            {sharing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Share2 className="h-4 w-4 mr-2" />}
                            Share
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default TrustCardDetail;
