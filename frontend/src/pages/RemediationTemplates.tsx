import React, { useEffect, useState } from 'react';
import { remediationApi, RemediationTemplate } from '../services/remediationApi';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';

export default function RemediationTemplatesPage() {
    const [items, setItems] = useState<RemediationTemplate[]>([]);
    const [loading, setLoading] = useState(true);

    const load = async () => {
        setLoading(true);
        try {
            const res = await remediationApi.listTemplates();
            setItems(res.data || []);
        } finally { setLoading(false); }
    };
    useEffect(() => { load(); }, []);

    const onDelete = async (id: string) => {
        if (!window.confirm('Deactivate this template?')) return;
        await remediationApi.deleteTemplate(id);
        await load();
    };

    return (
        <div className="p-6 space-y-4">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold">Remediation Templates</h1>
            </div>
            {loading && <p>Loading...</p>}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map(t => (
                    <Card key={t._id}>
                        <CardHeader><CardTitle>{t.name}</CardTitle></CardHeader>
                        <CardContent>
                            <p className="text-sm text-muted-foreground mb-2">{t.description}</p>
                            <p className="text-xs">Steps: {t.remediationSteps.length} · Used {t.usageCount}x</p>
                            <p className="text-xs">Levels: {t.riskLevels.join(', ')}</p>
                            <div className="flex gap-2 mt-3">
                                <Button variant="outline" size="sm" onClick={() => onDelete(t._id)}>Deactivate</Button>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}
