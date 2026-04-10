/**
 * Compliance document upload panel with drag-drop support.
 */

import React, { useState, useCallback } from 'react';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import { Upload, FileText, Loader2 } from 'lucide-react';
import { llmValidationApi, UploadResult } from '../../services/llmValidation.api';

interface UploadComplianceDocumentProps {
    assessmentId: string;
    onUploadComplete: (result: UploadResult) => void;
    disabled?: boolean;
}

export const UploadComplianceDocument: React.FC<UploadComplianceDocumentProps> = ({
    assessmentId,
    onUploadComplete,
    disabled
}) => {
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [dragOver, setDragOver] = useState(false);

    const handleFile = useCallback(async (file: File) => {
        const allowedTypes = [
            'application/pdf',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        ];
        if (!allowedTypes.includes(file.type)) {
            setError('Only PDF and DOCX files are supported.');
            return;
        }
        if (file.size > 25 * 1024 * 1024) {
            setError('File size must be under 25MB.');
            return;
        }

        setError(null);
        setUploading(true);
        try {
            const response = await llmValidationApi.upload(assessmentId, file);
            onUploadComplete(response.data.data);
        } catch (err: any) {
            setError(err.response?.data?.message || err.message || 'Upload failed');
        } finally {
            setUploading(false);
        }
    }, [assessmentId, onUploadComplete]);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files.length > 0) {
            handleFile(e.dataTransfer.files[0]);
        }
    }, [handleFile]);

    return (
        <Card className="border-dashed">
            <CardContent className="p-4">
                <div
                    className={`flex flex-col items-center justify-center gap-2 p-4 rounded-md transition-colors cursor-pointer
                        ${dragOver ? 'bg-indigo-50 border-indigo-300' : 'hover:bg-gray-50'}
                        ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                    onClick={() => {
                        if (uploading || disabled) return;
                        const input = document.createElement('input');
                        input.type = 'file';
                        input.accept = '.pdf,.docx';
                        input.onchange = (e) => {
                            const file = (e.target as HTMLInputElement).files?.[0];
                            if (file) handleFile(file);
                        };
                        input.click();
                    }}
                >
                    {uploading ? (
                        <>
                            <Loader2 className="h-8 w-8 text-indigo-500 animate-spin" />
                            <p className="text-sm text-gray-600">Uploading & sanitizing...</p>
                        </>
                    ) : (
                        <>
                            <Upload className="h-8 w-8 text-gray-400" />
                            <p className="text-sm text-gray-600">
                                Drop a compliance document here or click to browse
                            </p>
                            <p className="text-xs text-gray-400">PDF or DOCX, max 25MB</p>
                        </>
                    )}
                </div>
                {error && (
                    <p className="text-sm text-red-600 mt-2">{error}</p>
                )}
            </CardContent>
        </Card>
    );
};
