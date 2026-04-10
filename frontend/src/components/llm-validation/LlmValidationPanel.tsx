/**
 * =============================================================================
 * LLM Validation Panel
 * =============================================================================
 *
 * Sidebar panel that integrates upload, sanitization review, and validation run.
 * Shown in AssessmentDetail when:
 *   - LLM_VALIDATION_ENABLED is true
 *   - User has llm_validation_run permission
 *   - Assessment is in Submitted or Under Review status
 */

import React, { useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Bot } from 'lucide-react';
import { UploadComplianceDocument } from './UploadComplianceDocument';
import { SanitizationReviewModal } from './SanitizationReviewModal';
import { ValidationRunButton } from './ValidationRunButton';
import { UploadResult } from '../../services/llmValidation.api';
import { Button } from '../ui/button';

interface LlmValidationPanelProps {
    assessmentId: string;
    onValidationComplete: () => void;
}

export const LlmValidationPanel: React.FC<LlmValidationPanelProps> = ({
    assessmentId,
    onValidationComplete
}) => {
    const [uploadResult, setUploadResult] = useState<UploadResult | null>(null);
    const [showSanitizationModal, setShowSanitizationModal] = useState(false);
    const [sanitizationApproved, setSanitizationApproved] = useState(false);

    const handleUploadComplete = useCallback((result: UploadResult) => {
        setUploadResult(result);
        setSanitizationApproved(false);
        // Auto-open review modal
        setShowSanitizationModal(true);
    }, []);

    const handleSanitizationApproved = useCallback(() => {
        setSanitizationApproved(true);
    }, []);

    return (
        <Card>
            <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                    <Bot className="h-4 w-4 text-indigo-500" />
                    AI Compliance Validation
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
                {/* Step 1: Upload */}
                {!uploadResult && (
                    <UploadComplianceDocument
                        assessmentId={assessmentId}
                        onUploadComplete={handleUploadComplete}
                    />
                )}

                {/* Step 2: Review sanitization */}
                {uploadResult && !sanitizationApproved && (
                    <div className="space-y-2">
                        <div className="text-sm text-gray-600">
                            Document sanitized — confidence: {((uploadResult.statistics?.confidenceScore ?? 1) * 100).toFixed(0)}%
                        </div>
                        <Button
                            variant="outline"
                            size="sm"
                            className="w-full"
                            onClick={() => setShowSanitizationModal(true)}
                        >
                            Review Sanitization
                        </Button>
                    </div>
                )}

                {/* Step 3: Run validation */}
                {uploadResult && (
                    <ValidationRunButton
                        assessmentId={assessmentId}
                        sanitizationApproved={sanitizationApproved}
                        onJobComplete={onValidationComplete}
                    />
                )}

                {/* Re-upload option */}
                {uploadResult && (
                    <Button
                        variant="ghost"
                        size="sm"
                        className="w-full text-xs text-gray-400"
                        onClick={() => {
                            setUploadResult(null);
                            setSanitizationApproved(false);
                        }}
                    >
                        Upload different document
                    </Button>
                )}

                <SanitizationReviewModal
                    open={showSanitizationModal}
                    onClose={() => setShowSanitizationModal(false)}
                    assessmentId={assessmentId}
                    docId={uploadResult?.docId || null}
                    onApproved={handleSanitizationApproved}
                />
            </CardContent>
        </Card>
    );
};
