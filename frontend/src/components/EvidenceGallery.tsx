import React, { useEffect, useState } from 'react';
import { remediationApi, Evidence } from '../services/remediationApi';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { Badge } from './ui/badge';
import { useAuth } from '../context/AuthContext';

interface Props { riskId: string; canUpload: boolean; canValidate: boolean; }

export default function EvidenceGallery({ riskId, canUpload, canValidate }: Props) {
    const [items, setItems] = useState<Evidence[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const { user } = useAuth();

    const load = async () => {
        setLoading(true);
        try {
            const res = await remediationApi.listEvidence(riskId);
            setItems(res.data || []);
        } finally { setLoading(false); }
    };

    useEffect(() => { load(); }, [riskId]); // eslint-disable-line react-hooks/exhaustive-deps

    const onUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0];
        if (!f) return;
        setUploading(true);
        try {
            const fd = new FormData();
            fd.append('file', f);
            fd.append('evidenceType', 'document');
            fd.append('description', '');
            await remediationApi.uploadEvidence(riskId, fd);
            await load();
        } catch (err: any) {
            alert('Upload failed: ' + (err.response?.data?.error?.message || err.message));
        } finally { setUploading(false); e.target.value = ''; }
    };

    const onValidate = async (evId: string, status: 'approved' | 'rejected') => {
        const notes = prompt(`${status} notes (optional):`) || '';
        await remediationApi.validateEvidence(riskId, evId, status, notes);
        await load();
    };

    const onDelete = async (evId: string) => {
        if (!window.confirm('Delete this evidence?')) return;
        await remediationApi.deleteEvidence(riskId, evId);
        await load();
    };

    const canDelete = (ev: Evidence) =>
        user?.role === 'Administrator' ||
        user?.role === 'Risk Manager' ||
        user?.role === 'Business Owner' ||
        (user?.role === 'Vendor' && ev.uploadedBy?._id === (user as any)._id);

    return (
        <div className="space-y-4">
            {canUpload && (
                <div>
                    <label className="inline-block">
                        <input type="file" onChange={onUpload} disabled={uploading} className="hidden" />
                        <Button asChild disabled={uploading}>
                            <span>{uploading ? 'Uploading...' : 'Upload Evidence'}</span>
                        </Button>
                    </label>
                </div>
            )}
            {loading && <p>Loading evidence...</p>}
            {!loading && items.length === 0 && <p className="text-sm text-muted-foreground">No evidence uploaded yet.</p>}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map(ev => (
                    <Card key={ev._id}>
                        <CardContent className="p-4 space-y-2">
                            <div className="flex justify-between items-start">
                                <div className="truncate">
                                    <a href={ev.fileUrl} target="_blank" rel="noreferrer" className="font-medium underline">{ev.fileName}</a>
                                    <p className="text-xs text-muted-foreground">{ev.evidenceType} · {(ev.fileSize / 1024).toFixed(1)} KB</p>
                                </div>
                                <Badge variant={
                                    ev.validationStatus === 'approved' ? 'default'
                                        : ev.validationStatus === 'rejected' ? 'destructive'
                                            : 'secondary'
                                }>{ev.validationStatus}</Badge>
                            </div>
                            {ev.description && <p className="text-sm">{ev.description}</p>}
                            <p className="text-xs text-muted-foreground">By {ev.uploadedBy?.name}</p>
                            <div className="flex gap-2 pt-2">
                                {canValidate && ev.validationStatus === 'pending' && (
                                    <>
                                        <Button size="sm" onClick={() => onValidate(ev._id, 'approved')}>Approve</Button>
                                        <Button size="sm" variant="destructive" onClick={() => onValidate(ev._id, 'rejected')}>Reject</Button>
                                    </>
                                )}
                                {canDelete(ev) && (
                                    <Button size="sm" variant="outline" onClick={() => onDelete(ev._id)}>Delete</Button>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}
