import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Plug, CheckCircle, Lock } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { Container, Grid, VStack } from '../components/ui/layout';

interface Connector {
    _id: string;
    name: string;
    description: string;
    connectorKey: string;
    status: string;
}

interface ConnectorField {
    key: string;
    label: string;
    type: string;
    description: string;
}

interface CMIntegrationsProps {
    embedded?: boolean;
}

const CMIntegrations: React.FC<CMIntegrationsProps> = ({ embedded = false }) => {
    const { showToast } = useToast();
    const [available, setAvailable] = useState<Connector[]>([]);
    const [active, setActive] = useState<string[]>([]);
    const [selectedConnector, setSelectedConnector] = useState<Connector | null>(null);
    const [fields, setFields] = useState<ConnectorField[]>([]);
    const [configValues, setConfigValues] = useState<Record<string, string>>({});

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [availRes, activeRes] = await Promise.all([
                api.get('/cm-connectors/available'),
                api.get('/cm-connectors/active')
            ]);
            setAvailable(availRes.data.data.available);
            setActive(activeRes.data.data.active.map((kc: any) => kc.connectorId)); // Keep simple
        } catch (error) {
            console.error('Error loading integrations:', error);
        }
    };

    const handleConnectClick = async (connector: Connector) => {
        try {
            const res = await api.get(`/cm-connectors/${connector._id}/fields`);
            setFields(res.data.data.fields);
            setSelectedConnector(connector);
            setConfigValues({});
        } catch (error) {
            showToast('Failed to load configuration fields', 'error');
        }
    };

    const handleEnable = async () => {
        if (!selectedConnector) return;
        try {
            await api.post(`/cm-connectors/${selectedConnector._id}/enable`, {
                config: configValues
            });
            showToast(`${selectedConnector.name} enabled successfully`, 'success');
            setSelectedConnector(null);
            fetchData();
        } catch (error) {
            console.error('Enable failed:', error);
            showToast('Failed to enable integration', 'error');
        }
    };

    const Content = (
        <VStack gap={8} className={embedded ? "" : "py-8"}>
            {!embedded && (
                <div>
                    <h1 className="text-3xl font-bold">Integrations Marketplace</h1>
                    <p className="text-muted-foreground">Connect external data sources to enhance your continuous monitoring.</p>
                </div>
            )}

            <Grid cols={3} gap={6}>
                {available.map(c => {
                    const isEnabled = active.includes(c._id);
                    return (
                        <Card key={c._id} className={isEnabled ? "border-green-200 bg-green-50/10" : ""}>
                            <CardHeader>
                                <div className="flex justify-between items-start">
                                    <div className="bg-blue-100 p-2 rounded-lg">
                                        <Plug className="h-6 w-6 text-blue-600" />
                                    </div>
                                    {isEnabled && <Badge variant="outline" className="bg-green-100 text-green-700">Active</Badge>}
                                </div>
                                <CardTitle className="mt-4">{c.name}</CardTitle>
                                <CardDescription>{c.description || "External Intelligence Provider"}</CardDescription>
                            </CardHeader>
                            <CardFooter>
                                {isEnabled ? (
                                    <Button variant="outline" className="w-full" disabled>
                                        <CheckCircle className="h-4 w-4 mr-2" /> Connected
                                    </Button>
                                ) : (
                                    <Button className="w-full" onClick={() => handleConnectClick(c)}>
                                        Connect
                                    </Button>
                                )}
                            </CardFooter>
                        </Card>
                    );
                })}
            </Grid>

            {/* Config Dialog (Inline Simplification) */}
            {selectedConnector && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                    <Card className="w-full max-w-md bg-background">
                        <CardHeader>
                            <CardTitle>Configure {selectedConnector.name}</CardTitle>
                            <CardDescription>Enter your API credentials to enable this integration.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {fields.map(f => (
                                <div key={f.key} className="space-y-2">
                                    <label className="text-sm font-medium">{f.label}</label>
                                    <div className="relative">
                                        <Input
                                            type={f.type === 'password' ? 'password' : 'text'}
                                            placeholder={f.description || 'Enter value'}
                                            value={configValues[f.key] || ''}
                                            onChange={e => setConfigValues({ ...configValues, [f.key]: e.target.value })}
                                        />
                                        {f.type === 'password' && <Lock className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />}
                                    </div>
                                </div>
                            ))}
                            {fields.length === 0 && <p className="text-sm text-muted-foreground">No configuration required.</p>}
                        </CardContent>
                        <CardFooter className="flex justify-end gap-2">
                            <Button variant="ghost" onClick={() => setSelectedConnector(null)}>Cancel</Button>
                            <Button onClick={handleEnable}>Enable Integration</Button>
                        </CardFooter>
                    </Card>
                </div>
            )}
        </VStack>
    );

    if (embedded) return Content;

    return (
        <Container>
            {Content}
        </Container>
    );
};

export default CMIntegrations;
