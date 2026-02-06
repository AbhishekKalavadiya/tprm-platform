import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Key, Save, RefreshCw, CheckCircle, AlertCircle } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';

/**
 * Integration Center
 * Allows Super Admin to configure API Keys for the CM Connectors
 */

interface SystemKeys {
    OTX_API_KEY?: string;
    SAFE_BROWSING_API_KEY?: string;
    GOOGLE_SEARCH_API_KEY?: string;
    GOOGLE_SEARCH_CX?: string;
    ABUSE_CH_API_KEY?: string;
    NEWS_API_KEY?: string;
    [key: string]: string | undefined;
}

const IntegrationCenter: React.FC = () => {
    const { showToast } = useToast();
    const [keys, setKeys] = useState<SystemKeys>({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        fetchKeys();
    }, []);

    const fetchKeys = async () => {
        try {
            setLoading(true);
            const response = await api.get('/admin/config/keys');
            setKeys(response.data.data || {});
        } catch (error) {
            console.error('Error fetching keys:', error);
            showToast('Failed to load system keys', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            // Replace masked values (********1234) with undefined so we don't overwrite with stars
            const cleanKeys: SystemKeys = {};

            Object.entries(keys).forEach(([k, v]) => {
                if (v && !v.startsWith('********')) {
                    cleanKeys[k] = v;
                }
            });

            if (Object.keys(cleanKeys).length === 0) {
                showToast('No changes to save', 'info');
                return;
            }

            await api.put('/admin/config/keys', { keys: cleanKeys });
            showToast('API Keys updated successfully', 'success');
            await fetchKeys(); // Reload to get masked versions
        } catch (error) {
            console.error('Save error:', error);
            showToast('Failed to save keys', 'error');
        } finally {
            setSaving(false);
        }
    };

    const isConfigured = (keyName: string) => {
        const val = keys[keyName];
        return val && val.length > 0;
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-xl font-semibold">Integration Center</h2>
                    <p className="text-sm text-muted-foreground">Manage connections to external Threat Intelligence providers</p>
                </div>
                <Button onClick={fetchKeys} variant="ghost" size="sm">
                    <RefreshCw className="h-4 w-4 mr-2" /> Refresh
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                {/* 1. Threat Intelligence */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Key className="h-5 w-5 text-indigo-500" />
                            Threat Intelligence APIs
                        </CardTitle>
                        <CardDescription>Keys for discovering malware and threat pulses</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-sm font-medium flex justify-between">
                                AlienVault OTX Key
                                {isConfigured('OTX_API_KEY') ?
                                    <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50"><CheckCircle className="w-3 h-3 mr-1" /> Configured</Badge> :
                                    <Badge variant="outline" className="text-amber-600 border-amber-200 bg-amber-50">Not Configured</Badge>
                                }
                            </label>
                            <Input
                                type="password"
                                placeholder="Enter OTX API Key..."
                                value={keys.OTX_API_KEY || ''}
                                onChange={(e) => setKeys({ ...keys, OTX_API_KEY: e.target.value })}
                            />
                            <p className="text-xs text-muted-foreground">Used for Layer D (Threat Detection) - <a href="https://otx.alienvault.com/" target="_blank" rel="noreferrer" className="underline text-indigo-600">Get Free Key</a></p>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium flex justify-between">
                                Google Safe Browsing Key
                                {isConfigured('SAFE_BROWSING_API_KEY') ?
                                    <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50"><CheckCircle className="w-3 h-3 mr-1" /> Configured</Badge> :
                                    <Badge variant="outline" className="text-amber-600 border-amber-200 bg-amber-50">Not Configured</Badge>
                                }
                            </label>
                            <Input
                                type="password"
                                placeholder="Enter Google Safe Browsing API Key..."
                                value={keys.SAFE_BROWSING_API_KEY || ''}
                                onChange={(e) => setKeys({ ...keys, SAFE_BROWSING_API_KEY: e.target.value })}
                            />
                            <p className="text-xs text-muted-foreground">Used for Layer B (Vulnerability/Reputation) - <a href="https://developers.google.com/safe-browsing/v4/get-started" target="_blank" rel="noreferrer" className="underline text-indigo-600">Get Free Key</a></p>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium flex justify-between">
                                Google Search API Key (Dorks)
                                {isConfigured('GOOGLE_SEARCH_API_KEY') ?
                                    <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50"><CheckCircle className="w-3 h-3 mr-1" /> Configured</Badge> :
                                    <Badge variant="outline" className="text-amber-600 border-amber-200 bg-amber-50">Not Configured</Badge>
                                }
                            </label>
                            <Input
                                type="password"
                                placeholder="Enter Google Custom Search API Key..."
                                value={keys.GOOGLE_SEARCH_API_KEY || ''}
                                onChange={(e) => setKeys({ ...keys, GOOGLE_SEARCH_API_KEY: e.target.value })}
                            />
                            <p className="text-xs text-muted-foreground">Used for Layer C (Breach Detection) - <a href="https://developers.google.com/custom-search/v1/overview" target="_blank" rel="noreferrer" className="underline text-indigo-600">Get Key</a></p>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium flex justify-between">
                                Google Search Engine ID (CX)
                                {isConfigured('GOOGLE_SEARCH_CX') ?
                                    <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50"><CheckCircle className="w-3 h-3 mr-1" /> Configured</Badge> :
                                    <Badge variant="outline" className="text-amber-600 border-amber-200 bg-amber-50">Not Configured</Badge>
                                }
                            </label>
                            <Input
                                type="text"
                                placeholder="Enter Search Engine ID (cx)..."
                                value={keys.GOOGLE_SEARCH_CX || ''}
                                onChange={(e) => setKeys({ ...keys, GOOGLE_SEARCH_CX: e.target.value })}
                            />
                            <p className="text-xs text-muted-foreground">Required for Google Dorks. Create a search engine that searches the entire web or specific sites (Pastebin, etc).</p>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium flex justify-between">
                                Abuse.ch Auth Key
                                {isConfigured('ABUSE_CH_API_KEY') ?
                                    <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50"><CheckCircle className="w-3 h-3 mr-1" /> Configured</Badge> :
                                    <Badge variant="outline" className="text-amber-600 border-amber-200 bg-amber-50">Not Configured</Badge>
                                }
                            </label>
                            <Input
                                type="password"
                                placeholder="Enter Abuse.ch Auth Key..."
                                value={keys.ABUSE_CH_API_KEY || ''}
                                onChange={(e) => setKeys({ ...keys, ABUSE_CH_API_KEY: e.target.value })}
                            />
                            <p className="text-xs text-muted-foreground">Used for Layer D (Malware) - <a href="https://urlhaus.abuse.ch/api/" target="_blank" rel="noreferrer" className="underline text-indigo-600">Get Free Key</a></p>
                        </div>

                        {/* Other Integrations Section could follow */}
                    </CardContent>
                </Card>

                {/* 2. Other/Future Integrations */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Other Integrations</CardTitle>
                        <CardDescription>Additional services for enrichment</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-sm font-medium flex justify-between">
                                News API Key
                                {isConfigured('NEWS_API_KEY') ?
                                    <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50"><CheckCircle className="w-3 h-3 mr-1" /> Configured</Badge> :
                                    <Badge variant="outline" className="text-amber-600 border-amber-200 bg-amber-50">Not Configured</Badge>
                                }
                            </label>
                            <Input
                                type="password"
                                placeholder="Enter News API Key..."
                                value={keys.NEWS_API_KEY || ''}
                                onChange={(e) => setKeys({ ...keys, NEWS_API_KEY: e.target.value })}
                            />
                            <p className="text-xs text-muted-foreground">Used for Sentiment Analysis (Experimental)</p>
                        </div>
                    </CardContent>
                </Card>

            </div>

            <div className="flex justify-end pt-4">
                <Button onClick={handleSave} disabled={saving} className="bg-indigo-600 hover:bg-indigo-700">
                    <Save className="h-4 w-4 mr-2" />
                    {saving ? 'Saving...' : 'Save Configuration'}
                </Button>
            </div>
        </div>
    );
};

export default IntegrationCenter;
