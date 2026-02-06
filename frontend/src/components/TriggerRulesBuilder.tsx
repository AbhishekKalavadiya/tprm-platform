/**
 * =============================================================================
 * Trigger Rules Builder Component
 * Allows admins to configure conditional rules for inherent questionnaires
 * =============================================================================
 */

import React, { useState, useEffect } from 'react';
import { Plus, Trash, X, Save } from 'lucide-react';
import api from '../services/api';
import { TriggerRule, RuleCondition, Question, Questionnaire } from '../types';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader } from './ui/card';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { useToast } from '../context/ToastContext';

interface TriggerRulesBuilderProps {
    questionnaireId: string;
    questions: Question[];
    triggerRules: TriggerRule[];
    onSave: (rules: TriggerRule[]) => void;
}

const ALL_OPERATORS = [
    { value: 'equals', label: 'Equals' },
    { value: 'not_equals', label: 'Not Equals' },
    { value: 'contains', label: 'Contains' },
    { value: 'greater_than', label: 'Greater Than' },
    { value: 'less_than', label: 'Less Than' },
    { value: 'in', label: 'In List' },
    { value: 'not_in', label: 'Not In List' }
];

export const TriggerRulesBuilder: React.FC<TriggerRulesBuilderProps> = ({
    questionnaireId,
    questions,
    triggerRules,
    onSave
}) => {
    const [rules, setRules] = useState<TriggerRule[]>(triggerRules || []);
    const [vendorQuestionnaires, setVendorQuestionnaires] = useState<Questionnaire[]>([]);
    const [loading, setLoading] = useState(false);
    const { showToast } = useToast();

    // Fetch available vendor questionnaires
    useEffect(() => {
        fetchVendorQuestionnaires();
    }, []);

    const fetchVendorQuestionnaires = async () => {
        try {
            const response = await api.get('/questionnaires?limit=100');
            // Filter for vendor questionnaires only
            const vendorQuests = response.data.data.questionnaires.filter(
                (q: Questionnaire) => q.usageType === 'Vendor' && q.isActive
            );
            setVendorQuestionnaires(vendorQuests);
        } catch (error) {
            console.error('Error fetching vendor questionnaires:', error);
            showToast('Failed to load vendor questionnaires', 'error');
        }
    };

    const generateId = () => `rule_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const addRule = () => {
        setRules([...rules, {
            id: generateId(),
            name: '',
            vendorQuestionnaireId: '',
            conditions: [],
            logicalOperator: 'AND'
        }]);
    };

    const deleteRule = (ruleId: string) => {
        setRules(rules.filter(rule => rule.id !== ruleId));
    };

    const updateRuleName = (ruleId: string, name: string) => {
        setRules(rules.map(rule =>
            rule.id === ruleId ? { ...rule, name } : rule
        ));
    };

    const updateVendorQuestionnaire = (ruleId: string, questionnaireId: string) => {
        setRules(rules.map(rule =>
            rule.id === ruleId ? { ...rule, vendorQuestionnaireId: questionnaireId } : rule
        ));
    };

    const updateLogicalOperator = (ruleId: string, operator: 'AND' | 'OR') => {
        setRules(rules.map(rule =>
            rule.id === ruleId ? { ...rule, logicalOperator: operator } : rule
        ));
    };

    const addCondition = (ruleId: string) => {
        setRules(rules.map(rule => {
            if (rule.id === ruleId) {
                return {
                    ...rule,
                    conditions: [...rule.conditions, {
                        questionId: '',
                        operator: 'equals' as const,
                        value: ''
                    }]
                };
            }
            return rule;
        }));
    };

    const deleteCondition = (ruleId: string, conditionIndex: number) => {
        setRules(rules.map(rule => {
            if (rule.id === ruleId) {
                return {
                    ...rule,
                    conditions: rule.conditions.filter((_, idx) => idx !== conditionIndex)
                };
            }
            return rule;
        }));
    };

    const updateConditionQuestion = (ruleId: string, conditionIndex: number, questionId: string) => {
        setRules(rules.map(rule => {
            if (rule.id === ruleId) {
                const newConditions = [...rule.conditions];
                // Reset operator and value when question changes to avoid type mismatches
                newConditions[conditionIndex] = {
                    questionId,
                    operator: 'equals',
                    value: ''
                };
                return { ...rule, conditions: newConditions };
            }
            return rule;
        }));
    };

    const updateConditionOperator = (ruleId: string, conditionIndex: number, operator: string) => {
        setRules(rules.map(rule => {
            if (rule.id === ruleId) {
                const newConditions = [...rule.conditions];
                newConditions[conditionIndex] = { ...newConditions[conditionIndex], operator: operator as any };
                return { ...rule, conditions: newConditions };
            }
            return rule;
        }));
    };

    const updateConditionValue = (ruleId: string, conditionIndex: number, value: string) => {
        setRules(rules.map(rule => {
            if (rule.id === ruleId) {
                const newConditions = [...rule.conditions];
                newConditions[conditionIndex] = { ...newConditions[conditionIndex], value };
                return { ...rule, conditions: newConditions };
            }
            return rule;
        }));
    };

    const getQuestionType = (questionId: string) => {
        const question = questions.find(q => q.questionId === questionId);
        return question?.type || 'Free Text';
    };

    const getOperatorsForType = (type: string) => {
        switch (type) {
            case 'Numeric':
            case 'Date':
                return ALL_OPERATORS.filter(op => ['equals', 'not_equals', 'greater_than', 'less_than'].includes(op.value));
            case 'Multiple-Select':
            case 'Multiple Select':
            case 'Multiple Choice':
                return ALL_OPERATORS.filter(op => ['contains', 'not_equals', 'equals'].includes(op.value));
            case 'Yes/No':
            case 'Single Select':
            case 'Single-Select':
            case 'Select':
                return ALL_OPERATORS.filter(op => ['equals', 'not_equals'].includes(op.value));
            default: // Free Text, etc.
                return ALL_OPERATORS.filter(op => ['equals', 'not_equals', 'contains'].includes(op.value));
        }
    };

    const renderConditionInput = (ruleId: string, conditionIndex: number, condition: RuleCondition) => {
        const question = questions.find(q => q.questionId === condition.questionId);
        if (!question) return <Input disabled placeholder="Select a question first" />;

        const type = question.type;

        if (type === 'Yes/No') {
            return (
                <Select
                    value={condition.value}
                    onValueChange={(val) => updateConditionValue(ruleId, conditionIndex, val)}
                >
                    <SelectTrigger>
                        <SelectValue placeholder="Select Answer" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="Yes">Yes</SelectItem>
                        <SelectItem value="No">No</SelectItem>
                    </SelectContent>
                </Select>
            );
        }

        if (['Single Select', 'Single-Select', 'Multiple Select', 'Multiple-Select', 'Multiple Choice', 'Select'].includes(type)) {
            return (
                <Select
                    value={condition.value}
                    onValueChange={(val) => updateConditionValue(ruleId, conditionIndex, val)}
                >
                    <SelectTrigger>
                        <SelectValue placeholder="Select Option" />
                    </SelectTrigger>
                    <SelectContent>
                        {question.options?.map((opt, idx) => (
                            <SelectItem key={idx} value={opt.value}>
                                {opt.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            );
        }

        if (type === 'Numeric') {
            return (
                <Input
                    type="number"
                    placeholder="Enter number"
                    value={condition.value}
                    onChange={(e) => updateConditionValue(ruleId, conditionIndex, e.target.value)}
                />
            );
        }

        if (type === 'Date') {
            return (
                <Input
                    type="date"
                    value={condition.value}
                    onChange={(e) => updateConditionValue(ruleId, conditionIndex, e.target.value)}
                />
            );
        }

        // Default Free Text
        return (
            <Input
                placeholder="Value"
                value={condition.value}
                onChange={(e) => updateConditionValue(ruleId, conditionIndex, e.target.value)}
            />
        );
    };

    const handleSave = async () => {
        // Validation
        for (const rule of rules) {
            if (!rule.name.trim()) {
                showToast('Please provide a name for all rules', 'error');
                return;
            }
            if (!rule.vendorQuestionnaireId) {
                showToast(`Please select a vendor questionnaire for rule: ${rule.name}`, 'error');
                return;
            }
            if (rule.conditions.length === 0) {
                showToast(`Please add at least one condition for rule: ${rule.name}`, 'error');
                return;
            }
            for (const condition of rule.conditions) {
                if (!condition.questionId || !condition.operator || condition.value === '') {
                    showToast(`Please complete all condition fields for rule: ${rule.name}`, 'error');
                    return;
                }
            }
        }

        setLoading(true);
        try {
            await api.put(`/questionnaires/${questionnaireId}/trigger-rules`, { triggerRules: rules });
            showToast('Trigger rules saved successfully', 'success');
            onSave(rules);
        } catch (error: any) {
            console.error('Error saving trigger rules:', error);
            showToast(error.response?.data?.message || 'Failed to save trigger rules', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="text-lg font-semibold">Conditional Trigger Rules</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                        Define which vendor questionnaires to automatically send based on Business Owner responses
                    </p>
                </div>
                <Button onClick={addRule} variant="default">
                    <Plus className="mr-2 h-4 w-4" /> Add Rule
                </Button>
            </div>

            {rules.length === 0 && (
                <Card className="border-dashed">
                    <CardContent className="p-12 text-center">
                        <p className="text-muted-foreground mb-4">No trigger rules configured</p>
                        <p className="text-sm text-muted-foreground mb-6">
                            Add rules to automatically create vendor assessments based on inherent risk responses
                        </p>
                        <Button onClick={addRule} variant="outline">
                            <Plus className="mr-2 h-4 w-4" /> Add Your First Rule
                        </Button>
                    </CardContent>
                </Card>
            )}

            {rules.map((rule, ruleIndex) => (
                <Card key={rule.id} className="border-l-4 border-l-primary">
                    <CardHeader className="pb-4">
                        <div className="flex justify-between items-start gap-4">
                            <div className="flex-1">
                                <Label className="text-xs text-muted-foreground mb-1">Rule Name</Label>
                                <Input
                                    placeholder="e.g., High Risk Data Processing"
                                    value={rule.name}
                                    onChange={(e) => updateRuleName(rule.id, e.target.value)}
                                    className="font-medium"
                                />
                            </div>
                            <Button variant="ghost" size="icon" onClick={() => deleteRule(rule.id)}>
                                <Trash className="h-4 w-4 text-destructive" />
                            </Button>
                        </div>
                    </CardHeader>

                    <CardContent className="space-y-4">
                        {/* Vendor Questionnaire Selection */}
                        <div>
                            <Label className="text-sm font-medium">Send Vendor Questionnaire</Label>
                            <Select
                                value={rule.vendorQuestionnaireId}
                                onValueChange={(val) => updateVendorQuestionnaire(rule.id, val)}
                            >
                                <SelectTrigger className="mt-1">
                                    <SelectValue placeholder="Select questionnaire to send..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {vendorQuestionnaires.map(q => (
                                        <SelectItem key={q._id} value={q._id}>
                                            {q.title}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Conditions */}
                        <div className="space-y-3">
                            <div className="flex justify-between items-center">
                                <Label className="text-sm font-medium">When these conditions are met:</Label>
                                <RadioGroup
                                    value={rule.logicalOperator}
                                    onValueChange={(val) => updateLogicalOperator(rule.id, val as 'AND' | 'OR')}
                                    className="flex gap-4"
                                >
                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="AND" id={`and-${rule.id}`} />
                                        <Label htmlFor={`and-${rule.id}`} className="font-normal cursor-pointer">
                                            ALL (AND)
                                        </Label>
                                    </div>
                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="OR" id={`or-${rule.id}`} />
                                        <Label htmlFor={`or-${rule.id}`} className="font-normal cursor-pointer">
                                            ANY (OR)
                                        </Label>
                                    </div>
                                </RadioGroup>
                            </div>

                            {rule.conditions.length === 0 && (
                                <div className="border border-dashed rounded-md p-4 text-center">
                                    <p className="text-sm text-muted-foreground mb-3">No conditions added</p>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => addCondition(rule.id)}
                                    >
                                        <Plus className="mr-2 h-3 w-3" /> Add Condition
                                    </Button>
                                </div>
                            )}

                            {rule.conditions.map((condition, condIndex) => {
                                const questionType = getQuestionType(condition.questionId);
                                const availableOperators = getOperatorsForType(questionType);

                                return (
                                    <div key={condIndex} className="flex gap-2 items-start p-3 bg-muted/30 rounded-md">
                                        <div className="flex-1 grid grid-cols-3 gap-2">
                                            {/* Question Selection */}
                                            <Select
                                                value={condition.questionId}
                                                onValueChange={(val) => updateConditionQuestion(rule.id, condIndex, val)}
                                            >
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Select question" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {questions.map(q => (
                                                        <SelectItem key={q.questionId} value={q.questionId}>
                                                            {q.text.substring(0, 50)}{q.text.length > 50 ? '...' : ''}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>

                                            {/* Operator Selection */}
                                            <Select
                                                value={condition.operator}
                                                onValueChange={(val) => updateConditionOperator(rule.id, condIndex, val)}
                                                disabled={!condition.questionId}
                                            >
                                                <SelectTrigger>
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {availableOperators.map(op => (
                                                        <SelectItem key={op.value} value={op.value}>
                                                            {op.label}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>

                                            {/* Value Input */}
                                            {renderConditionInput(rule.id, condIndex, condition)}
                                        </div>

                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => deleteCondition(rule.id, condIndex)}
                                            className="shrink-0"
                                        >
                                            <X className="h-4 w-4" />
                                        </Button>
                                    </div>
                                );
                            })}

                            {rule.conditions.length > 0 && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => addCondition(rule.id)}
                                    className="w-full"
                                >
                                    <Plus className="mr-2 h-3 w-3" /> Add Another Condition
                                </Button>
                            )}
                        </div>
                    </CardContent>
                </Card>
            ))}

            {rules.length > 0 && (
                <div className="flex justify-end gap-2">
                    <Button onClick={handleSave} disabled={loading} className="min-w-[120px]">
                        <Save className="mr-2 h-4 w-4" />
                        {loading ? 'Saving...' : 'Save Rules'}
                    </Button>
                </div>
            )}
        </div>
    );
};
