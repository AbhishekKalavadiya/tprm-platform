import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Plus, Settings, Save, X, Database } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';

interface ConnectorField {
    key: string;
    label: string;
    type: string;
    required: boolean;
}

interface Connector {
    _id: string;
    name: string;
    connectorKey: string;
    type: string;
    status: string;
    supportedTiers: string[];
}

const AdminConnectorManager: React.FC = () => {
    const { showToast } = useToast();
    const [connectors, setConnectors] = useState<Connector[]>([]);
    const [showForm, setShowForm] = useState(false);

    // New Connector Form State
    const [formData, setFormData] = useState({
        name: '',
        connectorKey: '',
        type: 'PULL_API',
        baseUrl: '',
        authType: 'API_KEY',
        supportedTiers: ['growth', 'enterprise']
    });

    const [fields, setFields] = useState<ConnectorField[]>([]);
    const [newField, setNewField] = useState<ConnectorField>({ key: '', label: '', type: 'text', required: true });

    useEffect(() => {
        fetchConnectors();
    }, []);

    const fetchConnectors = async () => {
        try {
            const res = await api.get('/cm-connectors/admin'); // API Base /api + /cm-connectors + /admin
            if (res.data.success) {
                setConnectors(res.data.data);
            }
        } catch (error) {
            console.error('Error fetching connectors:', error);
        }
    };

    const handleCreate = async () => {
        try {
            // 1. Create Connector Definition
            const res = await api.post('/cm-connectors/admin', formData);
            const connectorId = res.data.data._id;

            // 2. Create Fields
            for (const field of fields) {
                await api.post(`/cm-connectors/admin/${connectorId}/fields`, field);
            }

            showToast('Connector created successfully', 'success');
            setShowForm(false);
            fetchConnectors();
            setFields([]);
            setFormData({ name: '', connectorKey: '', type: 'PULL_API', baseUrl: '', authType: 'API_KEY', supportedTiers: ['growth', 'enterprise'] });
        } catch (error) {
            console.error('Creation failed:', error);
            showToast('Failed to create connector', 'error');
        }
    };

    const addField = () => {
        if (!newField.key || !newField.label) return;
        setFields([...fields, newField]);
        setNewField({ key: '', label: '', type: 'text', required: true });
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-semibold">Connector Registry</h2>
                <Button onClick={() => setShowForm(!showForm)}>
                    {showForm ? <X className="h-4 w-4 mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
                    {showForm ? 'Cancel' : 'Register New Connector'}
                </Button>
            </div>

            {/* Creation Form */}
            {showForm && (
                <Card className="border-blue-200 bg-blue-50/50">
                    <CardHeader>
                        <CardTitle>Define New Connector</CardTitle>
                        <CardDescription>Register a new 3rd-party integration source.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Name</label>
                                <Input
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="e.g. Shodan Intelligence"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Internal Key (Unique)</label>
                                <Input
                                    value={formData.connectorKey}
                                    onChange={e => setFormData({ ...formData, connectorKey: e.target.value })}
                                    placeholder="e.g. shodan_v1"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Type</label>
                                <select
                                    className="w-full p-2 border rounded-md"
                                    value={formData.type}
                                    onChange={e => setFormData({ ...formData, type: e.target.value })}
                                >
                                    <option value="PULL_API">Pull API</option>
                                    <option value="STREAM">Stream</option>
                                    <option value="SCRAPER">Scraper</option>
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Auth Type</label>
                                <select
                                    className="w-full p-2 border rounded-md"
                                    value={formData.authType}
                                    onChange={e => setFormData({ ...formData, authType: e.target.value })}
                                >
                                    <option value="API_KEY">API Key</option>
                                    <option value="OAUTH2">OAuth2</option>
                                    <option value="NONE">None</option>
                                </select>
                            </div>
                        </div>

                        {/* Field Builder */}
                        <div className="border-t pt-4">
                            <h3 className="font-medium mb-3">Configuration Fields (User Inputs)</h3>
                            <div className="flex gap-2 mb-2">
                                <Input
                                    placeholder="Key (e.g. api_key)"
                                    value={newField.key}
                                    onChange={e => setNewField({ ...newField, key: e.target.value })}
                                />
                                <Input
                                    placeholder="Label (e.g. API Key)"
                                    value={newField.label}
                                    onChange={e => setNewField({ ...newField, label: e.target.value })}
                                />
                                <Button size="sm" variant="outline" onClick={addField}>Add Field</Button>
                            </div>

                            {/* Field List */}
                            <div className="flex gap-2 flex-wrap">
                                {fields.map((f, idx) => (
                                    <Badge key={idx} variant="secondary" className="px-3 py-1">
                                        {f.label} ({f.key})
                                    </Badge>
                                ))}
                            </div>
                        </div>

                        <div className="flex justify-end pt-4">
                            <Button onClick={handleCreate} disabled={!formData.name || !formData.connectorKey}>
                                <Save className="h-4 w-4 mr-2" /> Register Connector
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Connector List */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {connectors.map(c => (
                    <Card key={c._id}>
                        <CardHeader className="pb-2">
                            <div className="flex justify-between">
                                <CardTitle className="text-lg">{c.name}</CardTitle>
                                <Badge>{c.status}</Badge>
                            </div>
                            <CardDescription className="font-mono text-xs">{c.connectorKey}</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="text-sm text-muted-foreground flex items-center gap-4">
                                <span>Type: {c.type}</span>
                                <span>Tiers: {c.supportedTiers.join(', ')}</span>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
};

export default AdminConnectorManager;
