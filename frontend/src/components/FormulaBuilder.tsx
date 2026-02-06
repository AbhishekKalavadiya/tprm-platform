/**
 * =============================================================================
 * Visual Formula Builder Component - V3 Debug Fix
 * =============================================================================
 */

import React, { useState, useRef } from 'react';
import { FormulaToken } from '../types';
import {
    createToken,
    TOKEN_COLORS,
    OPERATORS,
    FUNCTIONS,
    validateFormula,
    testFormula,
    tokensToExpression
} from '../utils/formulaParser';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Check, AlertCircle, Trash2, Play } from 'lucide-react';

interface FormulaBuilderProps {
    tokens: FormulaToken[];
    onTokensChange: (tokens: FormulaToken[]) => void;
    onExpressionChange?: (expression: string) => void;
}

export const FormulaBuilder: React.FC<FormulaBuilderProps> = ({
    tokens,
    onTokensChange,
    onExpressionChange,
}) => {
    const [valueInput, setValueInput] = useState('');
    const [isFocused, setIsFocused] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    // Update tokens and expression
    const updateTokens = (newTokens: FormulaToken[]) => {
        console.log('[FormulaBuilder] Updating tokens:', newTokens.length);
        onTokensChange(newTokens);
        if (onExpressionChange) {
            onExpressionChange(tokensToExpression(newTokens));
        }
    };

    // Add a token
    const addToken = (token: FormulaToken) => {
        console.log('[FormulaBuilder] Adding token:', token.value);
        updateTokens([...tokens, token]);
    };

    // Remove token by ID
    const removeTokenById = (id: string) => {
        console.log('[FormulaBuilder] Removing token:', id);
        const filtered = tokens.filter(t => t.id !== id);
        console.log('[FormulaBuilder] Tokens after filter:', filtered.length);
        updateTokens(filtered);
    };

    // Remove last token
    const removeLastToken = () => {
        console.log('[FormulaBuilder] Removing last token');
        if (tokens.length > 0) {
            updateTokens(tokens.slice(0, -1));
        }
    };

    // Clear all
    const clearAll = () => {
        console.log('[FormulaBuilder] Clearing all');
        updateTokens([]);
    };

    // Handle keyboard
    const handleKeyDown = (e: React.KeyboardEvent) => {
        console.log('[FormulaBuilder] Key pressed:', e.key);
        if (e.key === 'Backspace' || e.key === 'Delete') {
            e.preventDefault();
            removeLastToken();
        }
    };

    // Add custom value
    const handleAddValue = () => {
        if (valueInput.trim()) {
            addToken(createToken('value', valueInput.trim()));
            setValueInput('');
        }
    };

    // Get token color
    const getColor = (token: FormulaToken) => {
        return token.color || TOKEN_COLORS[token.type] || '#6b7280';
    };

    return (
        <div className="space-y-4">
            {/* Formula Display Area */}
            <div
                ref={containerRef}
                tabIndex={0}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                onKeyDown={handleKeyDown}
                style={{ outline: 'none' }}
                className={`min-h-[80px] p-3 rounded-lg border-2 cursor-text ${isFocused
                    ? 'border-blue-500 bg-blue-50/30'
                    : 'border-dashed border-gray-300 bg-gray-50/50'
                    }`}
            >
                <div className="flex flex-wrap gap-2 items-center">
                    {tokens.length === 0 && (
                        <span className="text-gray-400 text-sm">
                            Click operators below or variables on the right...
                        </span>
                    )}

                    {tokens.map((token, index) => (
                        <div
                            key={token.id || `token-${index}`}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium select-none"
                            style={{
                                backgroundColor: `${getColor(token)}15`,
                                border: `1px solid ${getColor(token)}`,
                                color: getColor(token),
                            }}
                        >
                            <span>{token.label}</span>
                            <button
                                type="button"
                                className="ml-1 w-4 h-4 flex items-center justify-center rounded-full hover:bg-black/20 transition-colors"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    console.log('[FormulaBuilder] X clicked for:', token.id);
                                    removeTokenById(token.id);
                                }}
                                aria-label={`Remove ${token.label}`}
                            >
                                <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor">
                                    <path d="M1.5 1.5L8.5 8.5M8.5 1.5L1.5 8.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                                </svg>
                            </button>
                        </div>
                    ))}

                    {isFocused && <span className="w-0.5 h-5 bg-blue-500 animate-pulse" />}
                </div>
            </div>

            {/* Help Text - More Visible */}
            <div className="flex items-center gap-2 text-sm text-gray-600 bg-blue-50 border border-blue-200 rounded-md px-3 py-2">
                <span>💡 Click the formula area above, then press</span>
                <kbd className="px-2 py-1 bg-white border border-gray-300 rounded font-mono text-xs font-semibold shadow-sm text-black">Backspace</kbd>
                <span>to delete tokens</span>
            </div>

            {/* Operators Panel */}
            <div className="p-4 border rounded-lg bg-gray-50 space-y-3">
                <div className="text-sm font-medium text-gray-700">Operators & Functions</div>

                {/* Logical + Math */}
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-gray-500 w-14">Logical</span>
                    {OPERATORS.logical.map((op) => (
                        <Button key={op} type="button" variant="outline" size="sm" onClick={() => addToken(createToken('operator', op))} className="h-8 px-2 text-xs">{op}</Button>
                    ))}
                    <span className="text-xs text-gray-500 ml-4 w-10">Math</span>
                    {OPERATORS.math.map((op) => (
                        <Button key={op} type="button" variant="outline" size="sm" onClick={() => addToken(createToken('operator', op))} className="h-8 w-8 px-0 text-xs">{op}</Button>
                    ))}
                </div>

                {/* Comparison */}
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-gray-500 w-14">Compare</span>
                    {OPERATORS.comparison.map((op) => (
                        <Button key={op} type="button" variant="outline" size="sm" onClick={() => addToken(createToken('operator', op))} className="h-8 px-2 text-xs">{op}</Button>
                    ))}
                </div>

                {/* Functions + Parens + Value */}
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-gray-500 w-14">Functions</span>
                    {FUNCTIONS.map((fn) => (
                        <Button key={fn} type="button" variant="outline" size="sm" onClick={() => addToken(createToken('function', fn))} className="h-8 px-2 text-xs">{fn}</Button>
                    ))}
                    <Button type="button" variant="outline" size="sm" onClick={() => addToken(createToken('parenthesis', '('))} className="h-8 w-8 px-0 text-xs ml-2">(</Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => addToken(createToken('parenthesis', ')'))} className="h-8 w-8 px-0 text-xs">)</Button>
                    <Input
                        type="text"
                        placeholder="Value..."
                        value={valueInput}
                        onChange={(e) => setValueInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAddValue()}
                        className="h-8 w-20 text-xs ml-2"
                    />
                    <Button type="button" variant="outline" size="sm" onClick={handleAddValue} disabled={!valueInput.trim()} className="h-8 w-8 px-0">+</Button>
                </div>

                {/* Clear */}
                {tokens.length > 0 && (
                    <div className="flex justify-end">
                        <Button type="button" variant="ghost" size="sm" onClick={clearAll} className="h-8 text-xs text-red-500 hover:text-red-700">
                            <Trash2 size={14} className="mr-1" />Clear All
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
};

// Validator Component
interface FormulaValidatorProps {
    tokens: FormulaToken[];
    sampleValues?: Record<string, number>;
}

export const FormulaValidator: React.FC<FormulaValidatorProps> = ({ tokens, sampleValues = {} }) => {
    const [testResult, setTestResult] = useState<{ tested: boolean; success: boolean; result?: number; error?: string }>({ tested: false, success: false });
    const validation = validateFormula(tokens);
    const expression = tokens.length > 0 ? tokensToExpression(tokens) : '';

    const handleTest = () => {
        const result = testFormula(tokens, sampleValues);
        setTestResult({ tested: true, success: result.success, result: result.result, error: result.error });
    };

    return (
        <div className="mt-4 space-y-3">
            {expression && (
                <div className="p-2 bg-gray-100 rounded border text-xs font-mono text-gray-600">{expression}</div>
            )}
            <div className="flex items-center gap-4 flex-wrap">
                <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded text-sm ${tokens.length === 0 ? 'bg-gray-100 text-gray-500' : validation.isValid ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                    }`}>
                    {tokens.length === 0 ? <span>Build your formula</span> : validation.isValid ? <><Check size={16} /><span>Valid formula</span></> : <><AlertCircle size={16} /><span>{validation.message}</span></>}
                </div>
                <Button type="button" variant="outline" size="sm" onClick={handleTest} disabled={tokens.length === 0 || !validation.isValid}>
                    <Play size={14} className="mr-1" />Test Validation
                </Button>
                {testResult.tested && (
                    <span className={`text-sm ${testResult.success ? 'text-blue-600' : 'text-red-600'}`}>
                        {testResult.success ? `✓ Result: ${testResult.result ?? 'OK'}` : `✗ ${testResult.error}`}
                    </span>
                )}
            </div>
        </div>
    );
};

export default FormulaBuilder;
