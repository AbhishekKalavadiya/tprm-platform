import React, { useEffect, useState } from 'react';
import { remediationApi } from '../services/remediationApi';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Switch } from '../components/ui/switch';

const LEVELS = ['critical', 'high', 'medium', 'low'] as const;

export default function AdminSLAConfig() {
    const [cfg, setCfg] = useState<any>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        remediationApi.getSla().then(r => setCfg(r.data));
    }, []);

    const setLevelField = (lvl: string, field: string, value: any) => {
        setCfg((prev: any) => ({ ...prev, [lvl]: { ...prev[lvl], [field]: value } }));
    };

    const addReminder = (lvl: string) => {
        setCfg((prev: any) => ({
            ...prev,
            [lvl]: {
                ...prev[lvl],
                reminderSchedule: [
                    ...(prev[lvl].reminderSchedule || []),
                    { daysBeforeDeadline: 1, notificationType: 'both', message: '' }
                ]
            }
        }));
    };

    const removeReminder = (lvl: string, idx: number) => {
        setCfg((prev: any) => ({
            ...prev,
            [lvl]: {
                ...prev[lvl],
                reminderSchedule: prev[lvl].reminderSchedule.filter((_: any, i: number) => i !== idx)
            }
        }));
    };

    const updateReminder = (lvl: string, idx: number, field: string, value: any) => {
        setCfg((prev: any) => ({
            ...prev,
            [lvl]: {
                ...prev[lvl],
                reminderSchedule: prev[lvl].reminderSchedule.map((r: any, i: number) => i === idx ? { ...r, [field]: value } : r)
            }
        }));
    };

    const save = async () => {
        setSaving(true);
        try {
            await remediationApi.updateSla(cfg);
            alert('Saved');
        } catch (e: any) { alert('Save failed: ' + e.message); }
        finally { setSaving(false); }
    };

    if (!cfg) return <p>Loading...</p>;

    return (
        <div className="p-6 space-y-4 max-w-4xl">
            <h1 className="text-2xl font-bold">Remediation SLA Configuration</h1>
            <Card>
                <CardContent className="p-4 flex items-center gap-3">
                    <Switch checked={cfg.escalationEnabled} onCheckedChange={(v: boolean) => setCfg({ ...cfg, escalationEnabled: v })} />
                    <Label>Escalation enabled globally</Label>
                </CardContent>
            </Card>
            {LEVELS.map(lvl => (
                <Card key={lvl}>
                    <CardHeader><CardTitle className="capitalize">{lvl}</CardTitle></CardHeader>
                    <CardContent className="space-y-3">
                        <div>
                            <Label>Response deadline (days)</Label>
                            <Input type="number" value={cfg[lvl]?.responseDeadlineDays || 0}
                                onChange={e => setLevelField(lvl, 'responseDeadlineDays', parseInt(e.target.value, 10))} />
                        </div>
                        <div className="flex items-center gap-2">
                            <Switch checked={cfg[lvl]?.escalationEnabled !== false}
                                onCheckedChange={(v: boolean) => setLevelField(lvl, 'escalationEnabled', v)} />
                            <Label>Escalation enabled for {lvl}</Label>
                        </div>
                        <div className="space-y-2">
                            <Label>Reminder schedule</Label>
                            {(cfg[lvl]?.reminderSchedule || []).map((r: any, i: number) => (
                                <div key={i} className="flex gap-2 items-center">
                                    <Input type="number" value={r.daysBeforeDeadline} onChange={e => updateReminder(lvl, i, 'daysBeforeDeadline', parseInt(e.target.value, 10))} className="w-24" />
                                    <span>days before</span>
                                    <select value={r.notificationType} onChange={e => updateReminder(lvl, i, 'notificationType', e.target.value)} className="border rounded p-1">
                                        <option value="both">both</option>
                                        <option value="email">email</option>
                                        <option value="in_app">in_app</option>
                                    </select>
                                    <Button variant="ghost" onClick={() => removeReminder(lvl, i)}>×</Button>
                                </div>
                            ))}
                            <Button variant="outline" size="sm" onClick={() => addReminder(lvl)}>+ Add reminder</Button>
                        </div>
                    </CardContent>
                </Card>
            ))}
            <Button onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save SLA Config'}</Button>
        </div>
    );
}
