/**
 * =============================================================================
 * Formula Parser Utility
 * =============================================================================
 * Handles parsing, validation, and conversion of visual formula tokens
 */

import { FormulaToken } from '../types';

// Token color scheme
export const TOKEN_COLORS = {
    variable: '#3b82f6',    // Blue
    operator: '#10b981',    // Green
    function: '#8b5cf6',    // Purple
    value: '#6b7280',       // Gray
    parenthesis: '#f59e0b', // Amber
};

// Supported operators
export const OPERATORS = {
    logical: ['IF', 'AND', 'OR', 'IN', 'NOT IN'],
    comparison: ['=', '!=', '>', '<', '>=', '<='],
    math: ['+', '-', '*', '/', '%'],
};

// Supported aggregate functions
export const FUNCTIONS = ['SUM', 'AVG', 'MAX', 'MIN'];

/**
 * Generate a unique ID for tokens
 */
export const generateTokenId = (): string => {
    return `token_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * Create a new token
 */
export const createToken = (
    type: FormulaToken['type'],
    value: string,
    label?: string
): FormulaToken => {
    return {
        id: generateTokenId(),
        type,
        value,
        label: label || value,
        color: TOKEN_COLORS[type],
    };
};

/**
 * Convert tokens array to expression string
 */
export const tokensToExpression = (tokens: FormulaToken[]): string => {
    return tokens.map(token => {
        switch (token.type) {
            case 'variable':
                return `[${token.value}]`;
            case 'function':
                return token.value;
            case 'operator':
                return ` ${token.value} `;
            case 'parenthesis':
                return token.value;
            case 'value':
                return token.value;
            default:
                return token.value;
        }
    }).join('').replace(/\s+/g, ' ').trim();
};

/**
 * Parse expression string into tokens (for migration/backward compatibility)
 */
export const expressionToTokens = (expression: string): FormulaToken[] => {
    if (!expression) return [];

    const tokens: FormulaToken[] = [];
    let remaining = expression.trim();

    while (remaining.length > 0) {
        remaining = remaining.trimStart();
        if (remaining.length === 0) break;

        // Match variable [VarName]
        const varMatch = remaining.match(/^\[([^\]]+)\]/);
        if (varMatch) {
            tokens.push(createToken('variable', varMatch[1], varMatch[1]));
            remaining = remaining.slice(varMatch[0].length);
            continue;
        }

        // Match functions (SUM, AVG, MAX, MIN)
        const funcMatch = remaining.match(/^(SUM|AVG|MAX|MIN)\b/i);
        if (funcMatch) {
            tokens.push(createToken('function', funcMatch[1].toUpperCase()));
            remaining = remaining.slice(funcMatch[0].length);
            continue;
        }

        // Match logical operators (multi-word first)
        const logicalMatch = remaining.match(/^(NOT\s+IN|AND|OR|IF|IN)\b/i);
        if (logicalMatch) {
            const op = logicalMatch[1].toUpperCase().replace(/\s+/g, ' ');
            tokens.push(createToken('operator', op));
            remaining = remaining.slice(logicalMatch[0].length);
            continue;
        }

        // Match comparison operators
        const compMatch = remaining.match(/^(!=|>=|<=|=|>|<)/);
        if (compMatch) {
            tokens.push(createToken('operator', compMatch[1]));
            remaining = remaining.slice(compMatch[0].length);
            continue;
        }

        // Match math operators
        const mathMatch = remaining.match(/^([+\-*/%])/);
        if (mathMatch) {
            tokens.push(createToken('operator', mathMatch[1]));
            remaining = remaining.slice(mathMatch[0].length);
            continue;
        }

        // Match parentheses
        const parenMatch = remaining.match(/^([()])/);
        if (parenMatch) {
            tokens.push(createToken('parenthesis', parenMatch[1]));
            remaining = remaining.slice(1);
            continue;
        }

        // Match numbers (including decimals)
        const numMatch = remaining.match(/^(\d+\.?\d*)/);
        if (numMatch) {
            tokens.push(createToken('value', numMatch[1]));
            remaining = remaining.slice(numMatch[0].length);
            continue;
        }

        // Match comma
        if (remaining[0] === ',') {
            tokens.push(createToken('operator', ','));
            remaining = remaining.slice(1);
            continue;
        }

        // Skip unknown single character
        remaining = remaining.slice(1);
    }

    return tokens;
};

/**
 * Validation result interface
 */
export interface ValidationResult {
    isValid: boolean;
    message: string;
    errors: string[];
}

/**
 * Validate formula tokens
 */
export const validateFormula = (tokens: FormulaToken[]): ValidationResult => {
    const errors: string[] = [];

    if (tokens.length === 0) {
        return { isValid: false, message: 'Formula is empty', errors: ['Formula is empty'] };
    }

    // Check balanced parentheses
    let parenCount = 0;
    for (const token of tokens) {
        if (token.value === '(') parenCount++;
        if (token.value === ')') parenCount--;
        if (parenCount < 0) {
            errors.push('Unmatched closing parenthesis');
            break;
        }
    }
    if (parenCount > 0) {
        errors.push('Unmatched opening parenthesis');
    }

    // Check for consecutive operators
    for (let i = 0; i < tokens.length - 1; i++) {
        const current = tokens[i];
        const next = tokens[i + 1];

        if (current.type === 'operator' && next.type === 'operator' &&
            !['(', ')'].includes(current.value) && !['(', ')'].includes(next.value)) {
            errors.push(`Consecutive operators: ${current.value} ${next.value}`);
        }
    }

    // Check formula doesn't start with math operator (except opening paren or function)
    const firstToken = tokens[0];
    if (firstToken.type === 'operator' && ['+', '-', '*', '/', '%'].includes(firstToken.value) && firstToken.value !== '-') {
        errors.push('Formula cannot start with a math operator');
    }

    // Check formula doesn't end with operator (except closing paren)
    const lastToken = tokens[tokens.length - 1];
    if (lastToken.type === 'operator' && lastToken.value !== ')') {
        errors.push('Formula cannot end with an operator');
    }

    // Must contain at least one variable or value
    const hasOperand = tokens.some(t => t.type === 'variable' || t.type === 'value');
    if (!hasOperand) {
        errors.push('Formula must contain at least one variable or value');
    }

    return {
        isValid: errors.length === 0,
        message: errors.length === 0 ? 'Valid formula' : errors[0],
        errors,
    };
};

/**
 * Test formula with sample values
 */
export const testFormula = (
    tokens: FormulaToken[],
    sampleValues: Record<string, number> = {}
): { success: boolean; result?: number; error?: string } => {
    try {
        const expression = tokensToExpression(tokens);

        // Replace variables with sample values
        let evalExpr = expression;
        const varRegex = /\[([^\]]+)\]/g;
        let match;

        while ((match = varRegex.exec(expression)) !== null) {
            const varName = match[1];
            const value = sampleValues[varName] ?? 1; // Default to 1 if not provided
            evalExpr = evalExpr.replace(`[${varName}]`, value.toString());
        }

        // Simple math evaluation (safe - only for numeric expressions)
        // Only evaluate if expression contains valid math characters
        if (!/[a-zA-Z]/.test(evalExpr.replace(/\s/g, ''))) {
            // This is a simplified evaluator - in production use mathjs
            const result = Function(`"use strict"; return (${evalExpr})`)();
            if (typeof result === 'number' && !isNaN(result)) {
                return { success: true, result: Math.round(result * 100) / 100 };
            }
        }

        return { success: true, result: undefined };
    } catch (err) {
        return {
            success: false,
            error: err instanceof Error ? err.message : 'Invalid formula'
        };
    }
};
