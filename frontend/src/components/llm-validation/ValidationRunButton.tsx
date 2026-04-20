/**
 * Button to trigger and monitor LLM validation run.
 * Polls /status every 3s while job is running.
 */

import React, { useState, useEffect, useRef } from 'react';
import { Button } from '../ui/button';
import { Progress } from '../ui/progress';
import { Badge } from '../ui/badge';
import { Bot, Loader2, CheckCircle, AlertTriangle, DollarSign } from 'lucide-react';
import { llmValidationApi, ValidationJobStatus } from '../../services/llmValidationApi';

interface ValidationRunButtonProps {
    assessmentId: string;
    sanitizationApproved: boolean;
    onJobComplete: () => void;
}

export const ValidationRunButton: React.FC<ValidationRunButtonProps> = ({
    assessmentId,
    sanitizationApproved,
    onJobComplete
}) => {
    const [job, setJob] = useState<ValidationJobStatus | null>(null);
    const [starting, setStarting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const intervalRef = useRef<NodeJS.Timeout | null>(null);

    // Poll status
    const pollStatus = async () => {
        try {
            const res = await llmValidationApi.getStatus(assessmentId);
            const data = res.data.data;
            setJob(data);

            if (data && ['completed', 'completed_partial', 'failed', 'aborted_budget'].includes(data.status)) {
                stopPolling();
                onJobComplete();
            }
        } catch { /* ignore polling errors */ }
    };

    const startPolling = () => {
        stopPolling();
        intervalRef.current = setInterval(pollStatus, 3000);
    };

    const stopPolling = () => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
    };

    // Initial load
    useEffect(() => {
        pollStatus();
        return () => stopPolling();
    }, [assessmentId]);

    // Auto-poll when running
    useEffect(() => {
        if (job && ['pending', 'sanitizing', 'running'].includes(job.status)) {
            startPolling();
        }
        return () => stopPolling();
    }, [job?.status]);

    const handleRun = async () => {
        setError(null);
        setStarting(true);
        try {
            await llmValidationApi.runValidation(assessmentId);
            startPolling();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to start validation');
        } finally {
            setStarting(false);
        }
    };

    const isRunning = job?.status === 'running';
    const isTerminal = job && ['completed', 'completed_partial', 'failed', 'aborted_budget'].includes(job.status);
    const progress = job?.progress ? Math.round((job.progress.questionsDone / Math.max(job.progress.questionsTotal, 1)) * 100) : 0;

    return (
        <div className="space-y-2">
            {/* Run button */}
            {!isRunning && (
                <Button
                    onClick={handleRun}
                    disabled={!sanitizationApproved || starting}
                    className="w-full"
                    variant={isTerminal ? 'outline' : 'default'}
                >
                    {starting ? (
                        <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Starting...</>
                    ) : isTerminal ? (
                        <><Bot className="h-4 w-4 mr-2" /> Re-run AI Validation</>
                    ) : (
                        <><Bot className="h-4 w-4 mr-2" /> Run AI Validation</>
                    )}
                </Button>
            )}

            {/* Progress */}
            {isRunning && job && (
                <div className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-1 text-indigo-600">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Analyzing questions...
                        </span>
                        <span className="text-gray-500">
                            {job.progress.questionsDone}/{job.progress.questionsTotal}
                        </span>
                    </div>
                    <Progress value={progress} className="h-2" />
                </div>
            )}

            {/* Terminal status banner */}
            {isTerminal && job && (
                <div className={`text-xs rounded-md p-2 flex items-center gap-2 ${
                    job.status === 'completed' ? 'bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400' :
                    job.status === 'completed_partial' ? 'bg-yellow-50 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' :
                    job.status === 'aborted_budget' ? 'bg-orange-50 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400' :
                    'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                }`}>
                    {job.status === 'completed' ? <CheckCircle className="h-3.5 w-3.5" /> :
                     job.status === 'aborted_budget' ? <DollarSign className="h-3.5 w-3.5" /> :
                     <AlertTriangle className="h-3.5 w-3.5" />}
                    <span>
                        {job.status === 'completed' && `Done — ${job.suggestionsCreated} suggestion(s) found`}
                        {job.status === 'completed_partial' && `Partial — ${job.progress.questionsDone}/${job.progress.questionsTotal} processed`}
                        {job.status === 'aborted_budget' && `Budget cap reached — ${job.progress.questionsDone}/${job.progress.questionsTotal} processed`}
                        {job.status === 'failed' && `Failed: ${job.error || 'Unknown error'}`}
                    </span>
                    {job.cost.estimatedUsd > 0 && (
                        <Badge variant="outline" className="ml-auto text-xs">
                            ${job.cost.estimatedUsd.toFixed(4)}
                        </Badge>
                    )}
                </div>
            )}

            {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
    );
};
