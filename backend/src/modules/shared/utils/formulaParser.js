/**
 * =============================================================================
 * Formula Parser Utility (Backend)
 * =============================================================================
 * Handles parsing and execution of risk formulas on the server side.
 * Ported from frontend/src/utils/formulaParser.ts
 */

/**
 * Convert tokens array to expression string
 */
const tokensToExpression = (tokens) => {
    if (!tokens || !Array.isArray(tokens)) return '';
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
 * Execute formula with provided context values
 * @param {Array} tokens - Formula tokens
 * @param {Object} context - Key-value map of variable names to numbers
 * @returns {Object} { success: boolean, result: number, error: string }
 */
const executeFormula = (tokens, context = {}) => {
    try {
        const expression = tokensToExpression(tokens);
        if (!expression) return { success: false, error: 'Empty formula' };

        // Replace variables with context values
        let evalExpr = expression;
        const varRegex = /\[([^\]]+)\]/g;
        let match;

        while ((match = varRegex.exec(expression)) !== null) {
            const varName = match[1];
            // Default to 0 if variable not found in context, to prevent NaN
            const value = context[varName] !== undefined ? context[varName] : 0;
            evalExpr = evalExpr.replace(`[${varName}]`, value.toString());
        }

        // Safety check: ensure only safe characters are present
        // Allow digits, operators (+-*/%), pars, spaces, and decimal points
        if (!/^[\d\s\+\-\*\/\%\(\)\.]+$/.test(evalExpr)) {
            // If there are leftover characters (like text), it failed variable substitution
            return { success: false, error: 'Unresolved variables or invalid characters in expression' };
        }

        // Execute safe math
        // Using Function constructor is safer than eval() but still allows arbitrary code if not sanitized
        // The regex check above ensures only math characters are present
        const result = Function(`"use strict"; return (${evalExpr})`)();

        if (typeof result === 'number' && !isNaN(result)) {
            // Round to 2 decimal places
            return { success: true, result: Math.round(result * 100) / 100 };
        }

        return { success: false, error: 'Result was NaN' };

    } catch (err) {
        return {
            success: false,
            error: err.message || 'Formula execution failed'
        };
    }
};

module.exports = {
    tokensToExpression,
    executeFormula
};
