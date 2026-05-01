/**
 * =============================================================================
 * Public Trust Card View — Email-gated access for shared trust cards
 * =============================================================================
 */

import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { Separator } from '../components/ui/separator';
import {
    Shield,
    CheckCircle,
    Building2,
    Download,
    Loader2,
    Lock,
    Mail,
    FileText
} from 'lucide-react';
import { trustCardApi } from '../services/trustCardApi';
import { TrustCard } from '../types';

const TrustCardPublic: React.FC = () => {
    const { publicToken } = useParams<{ publicToken: string }>();
    const [searchParams] = useSearchParams();

    const [card, setCard] = useState<TrustCard | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [emailInput, setEmailInput] = useState(searchParams.get('email') || '');
    const [accessToken] = useState(searchParams.get('token') || '');
    const [verifying, setVerifying] = useState(false);

    const fetchCard = async (email?: string) => {
        if (!publicToken) return;
        setLoading(true);
        setError(null);
        try {
            const res = await trustCardApi.getPublic(
                publicToken,
                accessToken,
                email || emailInput
            );
            setCard(res.data.data);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Unable to access this trust card.');
            setCard(null);
        } finally {
            setLoading(false);
            setVerifying(false);
        }
    };

    useEffect(() => {
        if (accessToken && searchParams.get('email')) {
            fetchCard(searchParams.get('email')!);
        } else {
            setLoading(false);
        }
    }, [publicToken]);

    const handleVerify = () => {
        if (!emailInput.trim()) return;
        setVerifying(true);
        fetchCard(emailInput.trim());
    };

    const handlePrint = () => {
        window.print();
    };

    const tierColor = (tier: string | null) => {
        const colors: Record<string, string> = {
            Critical: 'text-red-600',
            High: 'text-orange-600',
            Medium: 'text-yellow-600',
            Low: 'text-green-600',
        };
        return colors[tier || ''] || 'text-gray-500';
    };

    // Email verification gate
    if (!card && !loading) {
        return (
            <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center p-4">
                <Card className="w-full max-w-md">
                    <CardContent className="p-8 text-center">
                        <Lock className="h-12 w-12 mx-auto mb-4 text-primary opacity-60" />
                        <h2 className="text-xl font-bold mb-2">Vendor Trust Card</h2>
                        <p className="text-sm text-muted-foreground mb-6">
                            {error || 'Enter your email address to access this trust card.'}
                        </p>
                        <div className="space-y-3">
                            <Input
                                type="email"
                                placeholder="your@email.com"
                                value={emailInput}
                                onChange={(e) => setEmailInput(e.target.value)}
                                onKeyPress={(e) => e.key === 'Enter' && handleVerify()}
                            />
                            <Button className="w-full" onClick={handleVerify} disabled={verifying || !emailInput.trim()}>
                                {verifying ? (
                                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                ) : (
                                    <Mail className="h-4 w-4 mr-2" />
                                )}
                                Access Card
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    if (!card) return null;

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
            {/* Header bar */}
            <div className="bg-white dark:bg-gray-900 border-b sticky top-0 z-10 print:hidden">
                <div className="max-w-4xl mx-auto px-6 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Shield className="h-5 w-5 text-primary" />
                        <span className="font-bold text-sm">Vendor Trust Card</span>
                        <span className="text-xs text-muted-foreground">{card.cardNumber}</span>
                    </div>
                    <Button variant="outline" size="sm" onClick={handlePrint}>
                        <Download className="h-4 w-4 mr-1" /> Download PDF
                    </Button>
                </div>
            </div>

            <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
                {/* Card Header */}
                <Card>
                    <CardContent className="p-6">
                        <div className="flex items-start justify-between">
                            <div>
                                <div className="flex items-center gap-3 mb-2">
                                    <Building2 className="h-6 w-6 text-primary" />
                                    <h1 className="text-2xl font-bold">{card.vendorName}</h1>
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

                {/* Footer */}
                <div className="text-center text-xs text-muted-foreground py-6">
                    <p>Assessed by <strong>{card.assessedBy}</strong> on {new Date(card.assessedAt).toLocaleDateString()}</p>
                    <p className="mt-1">Card {card.cardNumber} | Version {card.version}</p>
                    <p className="mt-2 italic">It is up to the receiving organization to validate and trust this assessment.</p>
                </div>
            </div>
        </div>
    );
};

export default TrustCardPublic;
