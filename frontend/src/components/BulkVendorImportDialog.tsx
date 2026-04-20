/**
 * Bulk Vendor Import Dialog
 * Upload CSV/Excel → preview with validation → confirm import.
 */

import React, { useState, useRef } from 'react';
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle
} from './ui/dialog';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Alert, AlertDescription } from './ui/Alert';
import {
    Upload, FileSpreadsheet, Download, CheckCircle2, AlertTriangle, XCircle, Loader2, Info
} from 'lucide-react';
import api from '../services/api';

interface PreviewRow {
    rowNumber: number;
    data: Record<string, any>;
    errors: string[];
    valid: boolean;
}

interface PreviewResult {
    totalRows: number;
    validRows: number;
    errorRows: number;
    columnMapping: Record<string, string>;
    unmappedColumns: string[];
    preview: PreviewRow[];
}

interface ImportResult {
    created: number;
    errors: { row: number; name: string; error: string }[];
}

interface BulkVendorImportDialogProps {
    open: boolean;
    onClose: () => void;
    onImportComplete: () => void;
}

type Step = 'upload' | 'preview' | 'importing' | 'done';

const DISPLAY_COLUMNS = ['name', 'contactName', 'contactEmail', 'industry', 'riskTier', 'website'];
const COLUMN_LABELS: Record<string, string> = {
    name: 'Name',
    contactName: 'Contact',
    contactEmail: 'Email',
    industry: 'Industry',
    riskTier: 'Risk Tier',
    website: 'Website',
};

export const BulkVendorImportDialog: React.FC<BulkVendorImportDialogProps> = ({
    open, onClose, onImportComplete
}) => {
    const [step, setStep] = useState<Step>('upload');
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [preview, setPreview] = useState<PreviewResult | null>(null);
    const [importResult, setImportResult] = useState<ImportResult | null>(null);
    const [skipErrors, setSkipErrors] = useState(true);
    const fileRef = useRef<HTMLInputElement>(null);

    const reset = () => {
        setStep('upload');
        setUploading(false);
        setError(null);
        setPreview(null);
        setImportResult(null);
        setSkipErrors(true);
        if (fileRef.current) fileRef.current.value = '';
    };

    const handleClose = () => {
        reset();
        onClose();
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const ext = file.name.split('.').pop()?.toLowerCase();
        if (!['csv', 'xlsx', 'xls'].includes(ext || '')) {
            setError('Please upload a CSV or Excel file (.csv, .xlsx, .xls)');
            return;
        }

        setUploading(true);
        setError(null);

        try {
            const formData = new FormData();
            formData.append('file', file);

            const res = await api.post('/vendors/bulk-import/preview', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            if (res.data.success) {
                setPreview(res.data.data);
                setStep('preview');
            } else {
                setError(res.data.message || 'Failed to parse file');
            }
        } catch (err: any) {
            const msg = err.response?.data?.message || err.message || 'Upload failed';
            const detectedCols = err.response?.data?.detectedColumns;
            setError(msg + (detectedCols ? `\n\nDetected columns: ${detectedCols.join(', ')}` : ''));
        } finally {
            setUploading(false);
        }
    };

    const handleConfirmImport = async () => {
        if (!preview) return;

        const vendorsToImport = preview.preview
            .filter(r => r.valid)
            .map(r => r.data);

        if (vendorsToImport.length === 0) {
            setError('No valid rows to import. Fix errors and re-upload.');
            return;
        }

        setStep('importing');
        setError(null);

        try {
            const res = await api.post('/vendors/bulk-import/confirm', {
                vendors: vendorsToImport
            });

            if (res.data.success) {
                setImportResult(res.data.data);
                setStep('done');
                onImportComplete();
            } else {
                setError(res.data.message);
                setStep('preview');
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Import failed');
            setStep('preview');
        }
    };

    const handleDownloadTemplate = async () => {
        try {
            const res = await api.get('/vendors/bulk-import/template', { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.download = 'vendor_import_template.csv';
            link.click();
            window.URL.revokeObjectURL(url);
        } catch {
            setError('Failed to download template');
        }
    };

    return (
        <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
            <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <FileSpreadsheet className="h-5 w-5" />
                        Bulk Vendor Import
                    </DialogTitle>
                    <DialogDescription>
                        {step === 'upload' && 'Upload a CSV or Excel file to import multiple vendors at once.'}
                        {step === 'preview' && 'Review the parsed data below. Fix any errors and confirm.'}
                        {step === 'importing' && 'Creating vendors...'}
                        {step === 'done' && 'Import complete.'}
                    </DialogDescription>
                </DialogHeader>

                {error && (
                    <Alert variant="destructive" className="mx-1">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription className="whitespace-pre-wrap">{error}</AlertDescription>
                    </Alert>
                )}

                {/* ---- STEP: Upload ---- */}
                {step === 'upload' && (
                    <div className="flex-1 flex flex-col items-center justify-center gap-6 py-8">
                        <div
                            className="border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-lg p-10 text-center cursor-pointer hover:border-primary/50 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors w-full max-w-md"
                            onClick={() => fileRef.current?.click()}
                        >
                            {uploading ? (
                                <Loader2 className="h-10 w-10 mx-auto text-primary animate-spin mb-3" />
                            ) : (
                                <Upload className="h-10 w-10 mx-auto text-slate-400 mb-3" />
                            )}
                            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                                {uploading ? 'Parsing file...' : 'Click to upload CSV or Excel file'}
                            </p>
                            <p className="text-xs text-slate-500 mt-1">
                                .csv, .xlsx, .xls — max 500 rows, 5MB
                            </p>
                            <input
                                ref={fileRef}
                                type="file"
                                accept=".csv,.xlsx,.xls"
                                className="hidden"
                                onChange={handleFileUpload}
                                disabled={uploading}
                            />
                        </div>

                        <div className="flex items-center gap-3 text-sm text-slate-500">
                            <Info className="h-4 w-4" />
                            <span>Required columns: <strong>Name</strong>, <strong>Contact Name</strong>, <strong>Contact Email</strong></span>
                        </div>

                        <Button variant="outline" size="sm" onClick={handleDownloadTemplate}>
                            <Download className="mr-2 h-4 w-4" />
                            Download Template
                        </Button>
                    </div>
                )}

                {/* ---- STEP: Preview ---- */}
                {step === 'preview' && preview && (
                    <div className="flex-1 flex flex-col gap-3 min-h-0">
                        {/* Summary badges */}
                        <div className="flex items-center gap-3 flex-wrap">
                            <Badge variant="outline" className="text-sm">
                                {preview.totalRows} total rows
                            </Badge>
                            <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                                <CheckCircle2 className="h-3 w-3 mr-1" />
                                {preview.validRows} valid
                            </Badge>
                            {preview.errorRows > 0 && (
                                <Badge className="bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">
                                    <XCircle className="h-3 w-3 mr-1" />
                                    {preview.errorRows} errors
                                </Badge>
                            )}
                            {preview.unmappedColumns.length > 0 && (
                                <Badge variant="outline" className="text-xs text-amber-600">
                                    Ignored columns: {preview.unmappedColumns.join(', ')}
                                </Badge>
                            )}
                        </div>

                        {/* Preview table */}
                        <div className="flex-1 overflow-auto border rounded-md min-h-0">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-12 sticky top-0 bg-slate-50 dark:bg-slate-900">#</TableHead>
                                        <TableHead className="w-16 sticky top-0 bg-slate-50 dark:bg-slate-900">Status</TableHead>
                                        {DISPLAY_COLUMNS.map(col => (
                                            <TableHead key={col} className="sticky top-0 bg-slate-50 dark:bg-slate-900">
                                                {COLUMN_LABELS[col]}
                                            </TableHead>
                                        ))}
                                        <TableHead className="sticky top-0 bg-slate-50 dark:bg-slate-900">Issues</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {preview.preview.map((row) => (
                                        <TableRow
                                            key={row.rowNumber}
                                            className={row.valid ? '' : 'bg-red-50/50 dark:bg-red-900/10'}
                                        >
                                            <TableCell className="text-xs text-slate-500">{row.rowNumber}</TableCell>
                                            <TableCell>
                                                {row.valid ? (
                                                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                                                ) : (
                                                    <XCircle className="h-4 w-4 text-red-500" />
                                                )}
                                            </TableCell>
                                            {DISPLAY_COLUMNS.map(col => (
                                                <TableCell key={col} className="text-sm max-w-[180px] truncate">
                                                    {Array.isArray(row.data[col])
                                                        ? row.data[col].join(', ')
                                                        : String(row.data[col] || '-')}
                                                </TableCell>
                                            ))}
                                            <TableCell className="text-xs text-red-600 max-w-[250px]">
                                                {row.errors.length > 0 && row.errors.join('; ')}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                )}

                {/* ---- STEP: Importing ---- */}
                {step === 'importing' && (
                    <div className="flex-1 flex flex-col items-center justify-center py-12">
                        <Loader2 className="h-10 w-10 text-primary animate-spin mb-4" />
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                            Creating {preview?.validRows} vendors...
                        </p>
                    </div>
                )}

                {/* ---- STEP: Done ---- */}
                {step === 'done' && importResult && (
                    <div className="flex-1 flex flex-col items-center justify-center gap-4 py-8">
                        <CheckCircle2 className="h-12 w-12 text-green-500" />
                        <p className="text-lg font-medium">
                            {importResult.created} vendor{importResult.created !== 1 ? 's' : ''} imported successfully
                        </p>
                        {importResult.errors.length > 0 && (
                            <div className="w-full max-w-md">
                                <p className="text-sm text-red-600 font-medium mb-2">
                                    {importResult.errors.length} failed:
                                </p>
                                <div className="text-xs text-red-600 space-y-1 max-h-32 overflow-auto">
                                    {importResult.errors.map((e, i) => (
                                        <p key={i}>{e.name}: {e.error}</p>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* ---- Footer ---- */}
                <DialogFooter>
                    {step === 'upload' && (
                        <Button variant="outline" onClick={handleClose}>Cancel</Button>
                    )}
                    {step === 'preview' && (
                        <>
                            <Button variant="outline" onClick={reset}>
                                Re-upload
                            </Button>
                            <Button
                                onClick={handleConfirmImport}
                                disabled={!preview || preview.validRows === 0}
                            >
                                Import {preview?.validRows} Vendor{preview?.validRows !== 1 ? 's' : ''}
                                {preview && preview.errorRows > 0 && ` (skip ${preview.errorRows} errors)`}
                            </Button>
                        </>
                    )}
                    {step === 'done' && (
                        <Button onClick={handleClose}>Done</Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
