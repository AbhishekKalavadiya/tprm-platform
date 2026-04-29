import React, { useState } from 'react';
import { Badge } from '../ui/badge';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { ExtractedFinding } from '../../services/evidenceApi';

interface FindingsTableProps {
    findings: ExtractedFinding[];
}

const resultBadge: Record<string, { label: string; class: string }> = {
    no_exceptions: { label: 'Pass', class: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' },
    exception_noted: { label: 'Exception', class: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' },
    not_tested: { label: 'Not Tested', class: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400' },
    qualified: { label: 'Qualified', class: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400' },
};

const severityColors: Record<string, string> = {
    Critical: 'text-red-600 dark:text-red-400',
    High: 'text-orange-600 dark:text-orange-400',
    Medium: 'text-yellow-600 dark:text-yellow-400',
    Low: 'text-blue-600 dark:text-blue-400',
    Info: 'text-gray-500 dark:text-gray-400',
};

export const FindingsTable: React.FC<FindingsTableProps> = ({ findings }) => {
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [filter, setFilter] = useState<string>('all');

    const filtered = filter === 'all'
        ? findings
        : findings.filter(f => f.result === filter);

    const exceptionCount = findings.filter(f => f.result === 'exception_noted').length;

    return (
        <div>
            {/* Filter tabs */}
            <div className="flex items-center gap-2 mb-4">
                <button
                    className={`text-sm px-3 py-1 rounded-md ${filter === 'all' ? 'bg-gray-200 dark:bg-gray-700 font-medium' : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800'}`}
                    onClick={() => setFilter('all')}
                >
                    All ({findings.length})
                </button>
                <button
                    className={`text-sm px-3 py-1 rounded-md ${filter === 'exception_noted' ? 'bg-red-100 dark:bg-red-900/30 font-medium text-red-700 dark:text-red-400' : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800'}`}
                    onClick={() => setFilter('exception_noted')}
                >
                    Exceptions ({exceptionCount})
                </button>
                <button
                    className={`text-sm px-3 py-1 rounded-md ${filter === 'no_exceptions' ? 'bg-green-100 dark:bg-green-900/30 font-medium text-green-700 dark:text-green-400' : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800'}`}
                    onClick={() => setFilter('no_exceptions')}
                >
                    Passed ({findings.filter(f => f.result === 'no_exceptions').length})
                </button>
            </div>

            {/* Table */}
            <div className="border rounded-lg dark:border-gray-700 overflow-hidden">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="bg-gray-50 dark:bg-gray-800/50 border-b dark:border-gray-700">
                            <th className="text-left p-3 font-medium text-gray-600 dark:text-gray-400">Control</th>
                            <th className="text-left p-3 font-medium text-gray-600 dark:text-gray-400">Objective</th>
                            <th className="text-left p-3 font-medium text-gray-600 dark:text-gray-400">Result</th>
                            <th className="text-left p-3 font-medium text-gray-600 dark:text-gray-400">Severity</th>
                            <th className="w-10 p-3"></th>
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.map((finding) => {
                            const isExpanded = expandedId === finding._id;
                            const badge = resultBadge[finding.result] || resultBadge.not_tested;

                            return (
                                <React.Fragment key={finding._id}>
                                    <tr
                                        className="border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/30 cursor-pointer"
                                        onClick={() => setExpandedId(isExpanded ? null : finding._id)}
                                    >
                                        <td className="p-3 font-mono text-xs">{finding.controlId || '—'}</td>
                                        <td className="p-3">{finding.controlObjective || finding.description.substring(0, 60)}</td>
                                        <td className="p-3">
                                            <Badge className={badge.class}>{badge.label}</Badge>
                                        </td>
                                        <td className={`p-3 font-medium ${severityColors[finding.severity] || ''}`}>
                                            {finding.severity}
                                        </td>
                                        <td className="p-3">
                                            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                        </td>
                                    </tr>
                                    {isExpanded && (
                                        <tr className="bg-gray-50/50 dark:bg-gray-800/20">
                                            <td colSpan={5} className="p-4">
                                                <div className="space-y-3">
                                                    <div>
                                                        <p className="text-xs font-medium text-gray-500 mb-1">Description</p>
                                                        <p className="text-sm">{finding.description}</p>
                                                    </div>
                                                    {finding.evidenceQuote && (
                                                        <div className="border-l-2 border-gray-300 pl-3">
                                                            <p className="text-xs text-gray-500 mb-1">Evidence Quote</p>
                                                            <p className="text-sm italic text-gray-600 dark:text-gray-400">&ldquo;{finding.evidenceQuote}&rdquo;</p>
                                                        </div>
                                                    )}
                                                    {finding.managementResponse && (
                                                        <div className="bg-yellow-50 dark:bg-yellow-900/10 rounded-md p-3">
                                                            <p className="text-xs font-medium text-yellow-700 dark:text-yellow-400 mb-1">Management Response</p>
                                                            <p className="text-sm">{finding.managementResponse}</p>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </React.Fragment>
                            );
                        })}
                        {filtered.length === 0 && (
                            <tr>
                                <td colSpan={5} className="p-6 text-center text-gray-400">
                                    No findings match the current filter
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};
