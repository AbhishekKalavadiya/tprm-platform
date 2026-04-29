import React from 'react';

interface EvidenceScoreBadgeProps {
    score: number | null;
    size?: 'sm' | 'md' | 'lg';
    showLabel?: boolean;
}

function getScoreColor(score: number): string {
    if (score >= 80) return 'text-green-500 border-green-500/30 bg-green-500/10';
    if (score >= 60) return 'text-yellow-500 border-yellow-500/30 bg-yellow-500/10';
    if (score >= 40) return 'text-orange-500 border-orange-500/30 bg-orange-500/10';
    return 'text-red-500 border-red-500/30 bg-red-500/10';
}

function getScoreLabel(score: number): string {
    if (score >= 80) return 'High Confidence';
    if (score >= 60) return 'Moderate';
    if (score >= 40) return 'Low Confidence';
    return 'Very Low';
}

const sizeClasses = {
    sm: 'w-10 h-10 text-sm',
    md: 'w-14 h-14 text-lg',
    lg: 'w-20 h-20 text-2xl',
};

export const EvidenceScoreBadge: React.FC<EvidenceScoreBadgeProps> = ({
    score,
    size = 'md',
    showLabel = true,
}) => {
    if (score === null || score === undefined) {
        return (
            <div className="flex flex-col items-center gap-1">
                <div className={`${sizeClasses[size]} rounded-full border-2 border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center text-gray-400`}>
                    —
                </div>
                {showLabel && <span className="text-xs text-gray-400">No data</span>}
            </div>
        );
    }

    const colorClass = getScoreColor(score);
    const label = getScoreLabel(score);

    return (
        <div className="flex flex-col items-center gap-1">
            <div className={`${sizeClasses[size]} rounded-full border-2 flex items-center justify-center font-bold ${colorClass}`}>
                {score}
            </div>
            {showLabel && <span className="text-xs text-gray-500 dark:text-gray-400">{label}</span>}
        </div>
    );
};
