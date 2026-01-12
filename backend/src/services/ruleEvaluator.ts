/**
 * =============================================================================
 * Rule Evaluator Service - Evaluate Trigger Rules for Conditional Questionnaires
 * =============================================================================
 */

import { ITriggerRule, IRuleCondition } from '../models/Questionnaire';
import { IResponse } from '../models/Assessment';

export class RuleEvaluator {
    /**
     * Evaluate all trigger rules against assessment responses
     * Returns array of vendor questionnaire IDs to create
     */
    static evaluateRules(
        triggerRules: ITriggerRule[],
        responses: IResponse[]
    ): string[] {
        const triggeredQuestionnaireIds: string[] = [];

        for (const rule of triggerRules) {
            if (this.evaluateRule(rule, responses)) {
                triggeredQuestionnaireIds.push(rule.vendorQuestionnaireId.toString());
            }
        }

        // Remove duplicates (in case multiple rules trigger the same questionnaire)
        return [...new Set(triggeredQuestionnaireIds)];
    }

    /**
     * Evaluate a single trigger rule
     */
    private static evaluateRule(
        rule: ITriggerRule,
        responses: IResponse[]
    ): boolean {
        if (!rule.conditions || rule.conditions.length === 0) {
            return false;
        }

        const conditionResults = rule.conditions.map(condition =>
            this.evaluateCondition(condition, responses)
        );

        if (rule.logicalOperator === 'AND') {
            return conditionResults.every(result => result === true);
        } else {
            return conditionResults.some(result => result === true);
        }
    }

    /**
     * Evaluate a single condition
     */
    private static evaluateCondition(
        condition: IRuleCondition,
        responses: IResponse[]
    ): boolean {
        const response = responses.find(r => r.questionId === condition.questionId);
        if (!response || response.answer === null || response.answer === undefined) {
            return false;
        }

        const answer = response.answer;

        switch (condition.operator) {
            case 'equals':
                return this.compareEquals(answer, condition.value);

            case 'not_equals':
                return !this.compareEquals(answer, condition.value);

            case 'contains':
                return String(answer).toLowerCase().includes(String(condition.value).toLowerCase());

            case 'greater_than':
                return Number(answer) > Number(condition.value);

            case 'less_than':
                return Number(answer) < Number(condition.value);

            case 'in':
                if (!Array.isArray(condition.value)) {
                    return false;
                }
                return condition.value.some(val => this.compareEquals(answer, val));

            case 'not_in':
                if (!Array.isArray(condition.value)) {
                    return true;
                }
                return !condition.value.some(val => this.compareEquals(answer, val));

            default:
                return false;
        }
    }

    /**
     * Compare two values for equality (handles different types)
     */
    private static compareEquals(answer: any, value: any): boolean {
        // Handle case-insensitive string comparison
        if (typeof answer === 'string' && typeof value === 'string') {
            return answer.toLowerCase() === value.toLowerCase();
        }

        // Handle numeric comparison
        if (!isNaN(answer) && !isNaN(value)) {
            return Number(answer) === Number(value);
        }

        // Handle boolean comparison
        if (typeof answer === 'boolean' || typeof value === 'boolean') {
            return Boolean(answer) === Boolean(value);
        }

        // Default comparison
        return answer === value;
    }
}
