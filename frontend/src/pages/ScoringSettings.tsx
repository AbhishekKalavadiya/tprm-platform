/**
 * =============================================================================
 * Scoring Settings Page
 * =============================================================================
 * Allows Tenant Admins to configure:
 * 1. Formulations (Weighted Average, etc.) with Ranges
 * 2. View Reference Risk Scale
 */

import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import api from '../services/api';
import { TenantConfig, RiskFormula, FormulaToken, RiskScoreMappings, ContractValueThreshold } from '../types';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Plus, Trash2, Save, Edit2, ChevronRight, Loader2, Info, ChevronDown, Lock } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Link } from 'react-router-dom';
import { TypographyH1, TypographyH2, TypographyMuted } from '../components/ui/typography';
import { FormulaBuilder, FormulaValidator } from '../components/FormulaBuilder';
import { createToken, expressionToTokens, tokensToExpression } from '../utils/formulaParser';
import { Container, Grid, VStack, HStack } from '../components/ui/layout';
import ConfirmationModal from '../components/ConfirmationModal';

interface ScoringSettingsProps {
    embedded?: boolean;
}

export interface ScoringSettingsRef {
    createNewFormula: () => void;
}

const ScoringSettings = forwardRef<ScoringSettingsRef, ScoringSettingsProps>(({ embedded = false }, ref) => {
    const { showToast } = useToast();
    const [loading, setLoading] = useState(true);
    const [config, setConfig] = useState<TenantConfig | null>(null);
    const [activeTab, setActiveTab] = useState(embedded ? 'formulas' : 'weights');

    const [editingFormula, setEditingFormula] = useState<RiskFormula | null>(null);
    const [isNewFormula, setIsNewFormula] = useState(false);
    // State for Inherent Questions
    const [inherentQuestions, setInherentQuestions] = useState<any[]>([]);

    const [deleteConfirmation, setDeleteConfirmation] = useState<{
        show: boolean;
        formulaId: string | null;
        name: string;
    }>({ show: false, formulaId: null, name: '' });

    // Inline "Add new entry" state for the score-mapping grids (Industry, Data
    // Sensitivity, Compliance). Each factor tracks the in-progress key/score
    // before the user clicks Add.
    const [newMappingEntry, setNewMappingEntry] = useState<Record<string, { key: string; score: string }>>({
        industry: { key: '', score: '' },
        dataElements: { key: '', score: '' },
        compliance: { key: '', score: '' },
    });

    useEffect(() => {
        fetchConfig();
        fetchInherentQuestions();
    }, []);

    const fetchInherentQuestions = async () => {
        try {
            const res = await api.get('/questionnaires?usageType=Inherent&isActive=true');
            if (res.data && res.data.data && res.data.data.questionnaires) {
                const allQuestions = res.data.data.questionnaires.flatMap((q: any) =>
                    (q.questions || []).map((qst: any) => ({
                        ...qst,
                        questionnaireTitle: q.title
                    }))
                );
                setInherentQuestions(allQuestions);
            }
        } catch (err) {
            console.error('Failed to fetch inherent questions', err);
        }
    };


    const fetchConfig = async () => {
        try {
            setLoading(true);
            const res = await api.get('/tenant-config');
            setConfig(res.data.data);
        } catch (err) {
            console.error(err);
            showToast('Failed to load settings', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleSaveFormula = async () => {
        if (!config || !editingFormula) return;

        // Validation
        if (!editingFormula.name) {
            showToast('Formula name is required', 'error');
            return;
        }

        try {
            let updatedFormulas = [...(config.riskFormulas || [])];

            // Prepare formula for save - remove temporary _id for new formulas
            const formulaToSave = { ...editingFormula };
            if (isNewFormula) {
                // Remove the temporary _id so MongoDB generates a proper ObjectId
                delete (formulaToSave as any)._id;
                updatedFormulas.push(formulaToSave);
            } else {
                const index = updatedFormulas.findIndex(f => f._id === editingFormula._id);
                if (index !== -1) updatedFormulas[index] = formulaToSave;
            }

            const res = await api.put('/tenant-config/formulas', { riskFormulas: updatedFormulas });
            setConfig(prev => prev ? { ...prev, riskFormulas: res.data.data.riskFormulas } : null);
            setEditingFormula(null);
            setIsNewFormula(false);
            showToast('Formula saved successfully', 'success');
        } catch (err: any) {
            console.error('Save formula error:', err);
            showToast('Failed to save formula', 'error');
        }
    };

    const handleSaveWeights = async () => {
        if (!config || !config.riskFactorWeights) return;
        const total = (config.riskFactorWeights.industry ?? 0) +
                      (config.riskFactorWeights.dataElements ?? 0) +
                      (config.riskFactorWeights.assessmentScore ?? 0) +
                      (config.riskFactorWeights.contractValue ?? 0) +
                      (config.riskFactorWeights.compliance ?? 0);
        if (total !== 100) {
            showToast(`The sum of all risk factor weights must be exactly 100. Current total is ${total}%.`, 'error');
            return;
        }
        try {
            await api.put('/tenant-config/weights', { riskFactorWeights: config.riskFactorWeights });
            showToast('Risk factor weights updated successfully', 'success');
        } catch (err) {
            console.error('Save weights error:', err);
            showToast('Failed to save weights', 'error');
        }
    };

    const handleSaveScoreMappings = async () => {
        if (!config) return;
        try {
            await api.put('/tenant-config/score-mappings', { riskScoreMappings: config.riskScoreMappings || {} });
            showToast('Score mappings saved successfully', 'success');
        } catch (err) {
            console.error('Save score mappings error:', err);
            showToast('Failed to save score mappings', 'error');
        }
    };

    const updateScoreMapping = (factor: string, key: string, value: number) => {
        setConfig(prev => {
            if (!prev) return null;
            const mappings = { ...(prev.riskScoreMappings || {}) };
            const factorMap = { ...(mappings[factor as keyof typeof mappings] as Record<string, number> || {}) };
            factorMap[key] = value;
            (mappings as any)[factor] = factorMap;
            return { ...prev, riskScoreMappings: mappings };
        });
    };

    const addScoreMappingEntry = (factor: string, key: string, value: number) => {
        updateScoreMapping(factor, key, value);
    };

    const commitNewMappingEntry = (factor: 'industry' | 'dataElements' | 'compliance') => {
        const entry = newMappingEntry[factor];
        const key = (entry?.key || '').trim();
        const score = parseInt(entry?.score || '', 10);
        if (!key) {
            showToast('Name is required', 'error');
            return;
        }
        if (Number.isNaN(score)) {
            showToast('Score must be a number', 'error');
            return;
        }
        // Reject duplicates against current mapping
        const currentMap = (config?.riskScoreMappings as any)?.[factor] as Record<string, number> | undefined;
        if (currentMap && Object.prototype.hasOwnProperty.call(currentMap, key)) {
            showToast(`"${key}" already exists`, 'error');
            return;
        }
        updateScoreMapping(factor, key, score);
        setNewMappingEntry(prev => ({ ...prev, [factor]: { key: '', score: '' } }));
    };

    const removeScoreMappingEntry = (factor: string, key: string) => {
        setConfig(prev => {
            if (!prev) return null;
            const mappings = { ...(prev.riskScoreMappings || {}) };
            const factorMap = { ...(mappings[factor as keyof typeof mappings] as Record<string, number> || {}) };
            delete factorMap[key];
            (mappings as any)[factor] = factorMap;
            return { ...prev, riskScoreMappings: mappings };
        });
    };

    const updateContractThreshold = (index: number, field: string, value: number | null) => {
        setConfig(prev => {
            if (!prev) return null;
            const mappings = { ...(prev.riskScoreMappings || {}) };
            const thresholds = [...(mappings.contractValue || [
                { min: 0, max: 49999, score: 30 },
                { min: 50000, max: 99999, score: 45 },
                { min: 100000, max: 499999, score: 60 },
                { min: 500000, max: 999999, score: 75 },
                { min: 1000000, max: null, score: 90 }
            ])];
            (thresholds[index] as any)[field] = value;
            mappings.contractValue = thresholds;
            return { ...prev, riskScoreMappings: mappings };
        });
    };

    const addContractThreshold = () => {
        setConfig(prev => {
            if (!prev) return null;
            const mappings = { ...(prev.riskScoreMappings || {}) };
            const thresholds = [...(mappings.contractValue || [])];
            thresholds.push({ min: 0, max: null, score: 50 });
            mappings.contractValue = thresholds;
            return { ...prev, riskScoreMappings: mappings };
        });
    };

    const removeContractThreshold = (index: number) => {
        setConfig(prev => {
            if (!prev) return null;
            const mappings = { ...(prev.riskScoreMappings || {}) };
            const thresholds = [...(mappings.contractValue || [])];
            thresholds.splice(index, 1);
            mappings.contractValue = thresholds;
            return { ...prev, riskScoreMappings: mappings };
        });
    };

    const updateComplianceBaseScore = (value: number) => {
        setConfig(prev => {
            if (!prev) return null;
            const mappings = { ...(prev.riskScoreMappings || {}) };
            mappings.complianceBaseScore = value;
            return { ...prev, riskScoreMappings: mappings };
        });
    };

    const updateWeight = (factor: string, value: number) => {
        const clampedValue = Math.min(100, Math.max(0, value));
        setConfig(prev => {
            if (!prev) return null;
            return {
                ...prev,
                riskFactorWeights: {
                    ...(prev.riskFactorWeights || {
                        industry: 20,
                        dataElements: 25,
                        assessmentScore: 30,
                        contractValue: 15,
                        compliance: 10
                    }),
                    [factor]: clampedValue
                }
            };
        });
    };

    const handleSaveLevels = async () => {
        if (!config || !config.scoringModels || config.scoringModels.length === 0) return;
        try {
            await api.put('/tenant-config/scoring', { scoringModels: config.scoringModels });
            showToast('Risk level configurations updated successfully', 'success');
        } catch (err) {
            console.error('Save levels error:', err);
            showToast('Failed to save risk levels', 'error');
        }
    };

    const updateLevel = (index: number, field: string, value: any) => {
        setConfig(prev => {
            if (!prev || !prev.scoringModels || prev.scoringModels.length === 0) return null;
            const updatedModels = [...prev.scoringModels];
            const defaultModel = { ...(updatedModels.find(m => m.isDefault) || updatedModels[0]) };
            const updatedLevels = [...(defaultModel.levels || [])];
            updatedLevels[index] = { ...updatedLevels[index], [field]: value };
            defaultModel.levels = updatedLevels;

            const modelIndex = updatedModels.findIndex(m => m.isDefault) || 0;
            updatedModels[modelIndex] = defaultModel;

            return { ...prev, scoringModels: updatedModels };
        });
    };

    const createNewFormula = () => {
        const newFormula: RiskFormula = {
            _id: Date.now().toString(),
            name: 'New Formula',
            type: 'Custom',
            expression: '',
            tokens: [],
            isActive: true, // Default active
            ranges: [
                { min: 0, max: 1, label: 'Low', color: '#10b981' },
                { min: 1.1, max: 2, label: 'Medium', color: '#3b82f6' },
                { min: 2.1, max: 3, label: 'High', color: '#f59e0b' },
                { min: 3.1, max: 4, label: 'Very High', color: '#ef4444' },
                { min: 4.1, max: 5, label: 'Critical', color: '#dc2626' }
            ],
            isDefault: false
        };
        setEditingFormula(newFormula);
        setIsNewFormula(true);
    };

    useImperativeHandle(ref, () => ({
        createNewFormula
    }));

    const handleToggleActive = async (formula: RiskFormula) => {
        if (!config) return;
        try {
            const updatedFormulas = config.riskFormulas.map(f =>
                f._id === formula._id ? { ...f, isActive: !f.isActive } : f
            );

            const res = await api.put('/tenant-config/formulas', { riskFormulas: updatedFormulas });
            setConfig(prev => prev ? { ...prev, riskFormulas: res.data.data.riskFormulas } : null);
            showToast(`Formula marked as ${!formula.isActive ? 'Active' : 'Inactive'}`, 'success');
        } catch (err) {
            console.error('Toggle error:', err);
            showToast('Failed to update status', 'error');
        }
    };

    const handleDeleteFormula = (id: string, name?: string) => {
        setDeleteConfirmation({
            show: true,
            formulaId: id,
            name: name || 'Formula'
        });
    };

    const confirmDeleteFormula = async () => {
        if (!config || !deleteConfirmation.formulaId) return;

        try {
            const id = deleteConfirmation.formulaId;
            const updatedFormulas = config.riskFormulas.filter(f => f._id !== id);

            const res = await api.put('/tenant-config/formulas', { riskFormulas: updatedFormulas });
            setConfig(prev => prev ? { ...prev, riskFormulas: res.data.data.riskFormulas } : null);

            // If editing this one, close editor
            if (editingFormula?._id === id) {
                setEditingFormula(null);
                setIsNewFormula(false);
            }

            showToast('Formula deleted', 'success');
        } catch (err) {
            console.error('Delete error:', err);
            showToast('Failed to delete formula', 'error');
        } finally {
            setDeleteConfirmation({ show: false, formulaId: null, name: '' });
        }
    };

    const renderFormulaEditor = () => {
        if (!editingFormula) return null;

        const addRange = () => {
            setEditingFormula(prev => {
                if (!prev) return null;
                // Auto-increment logic for convenience
                const lastRange = (prev.ranges || [])[(prev.ranges || []).length - 1];
                const newMin = lastRange ? lastRange.max : 0;
                const newMax = newMin + 1;
                return { ...prev, ranges: [...(prev.ranges || []), { min: newMin, max: newMax, label: 'New Level', color: '#3b82f6' }] };
            });
        };

        const updateRange = (index: number, field: string, value: any) => {
            setEditingFormula(prev => {
                if (!prev) return null;
                const ranges = [...(prev.ranges || [])];
                ranges[index] = { ...ranges[index], [field]: value };
                return { ...prev, ranges };
            });
        };

        const removeRange = (index: number) => {
            setEditingFormula(prev => {
                if (!prev) return null;
                const ranges = [...(prev.ranges || [])];
                ranges.splice(index, 1);
                return { ...prev, ranges };
            });
        };

        return (
            <div className="space-y-4 border p-4 rounded-md">
                <div className="flex justify-between items-center">
                    <TypographyH2 className="text-lg">Score Ranges</TypographyH2>
                    <Button size="sm" variant="outline" onClick={addRange}><Plus className="h-4 w-4 mr-2" /> Add Range</Button>
                </div>
                <div className="space-y-3">
                    <div className="grid grid-cols-12 gap-2 text-sm font-medium text-muted-foreground px-2">
                        <div className="col-span-1">Color</div>
                        <div className="col-span-3">Score Range (Min - Max)</div>
                        <div className="col-span-7">Label</div>
                        <div className="col-span-1"></div>
                    </div>
                    {(editingFormula.ranges || []).map((r, i) => (
                        <div key={i} className="grid grid-cols-12 gap-2 items-center p-2 bg-secondary/20 rounded border">
                            <div className="col-span-1 flex items-center justify-center">
                                <Input
                                    type="color"
                                    className="h-9 w-14 p-1 cursor-pointer"
                                    value={r.color || '#808080'}
                                    onChange={e => updateRange(i, 'color', e.target.value)}
                                    title="Pick Color"
                                />
                            </div>

                            <div className="col-span-3 flex items-center gap-1">
                                <input
                                    type="number"
                                    className="h-8 w-16 text-center text-sm border rounded-md px-2 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                    placeholder="Min"
                                    value={r.min ?? ''}
                                    onChange={e => updateRange(i, 'min', parseFloat(e.target.value) || 0)}
                                />
                                <span className="text-muted-foreground">-</span>
                                <input
                                    type="number"
                                    className="h-8 w-16 text-center text-sm border rounded-md px-2 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                    placeholder="Max"
                                    value={r.max ?? ''}
                                    onChange={e => updateRange(i, 'max', parseFloat(e.target.value) || 0)}
                                />
                            </div>

                            <div className="col-span-7">
                                <Input className="h-8" placeholder="Label (e.g. Critical)" value={r.label} onChange={e => updateRange(i, 'label', e.target.value)} />
                            </div>

                            <div className="col-span-1 flex justify-end">
                                <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => removeRange(i)}><Trash2 className="h-4 w-4 text-red-500" /></Button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    };

    // if (loading) return <div className="p-10">Loading settings...</div>; // Removed for non-blocking render

    // Formula Builder UI - Insert variable as token
    const insertVariable = (variableId: string, label: string) => {
        if (!editingFormula) return;

        // Create new token for the variable
        const newToken = createToken('variable', variableId, variableId);

        // Get existing tokens or convert from expression
        const existingTokens = editingFormula.tokens ||
            (editingFormula.expression ? expressionToTokens(editingFormula.expression) : []);

        const newTokens = [...existingTokens, newToken];

        // Track variable usage
        const newVariables = [...(editingFormula.variables || [])];
        if (!newVariables.find(v => v.id === variableId)) {
            newVariables.push({ id: variableId, type: 'System', label });
        }

        setEditingFormula({
            ...editingFormula,
            tokens: newTokens,
            expression: tokensToExpression(newTokens),
            variables: newVariables
        });
    };

    if (editingFormula) {
        return (
            <div className="space-y-6 container mx-auto py-8 max-w-5xl">
                <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <Button variant="outline" onClick={() => { setEditingFormula(null); setIsNewFormula(false); }}>Cancel</Button>
                        <TypographyH1>Edit Formula</TypographyH1>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Main Editor */}
                    <div className="lg:col-span-2 space-y-6">
                        <Card>
                            <CardHeader><CardTitle>Formula Logic</CardTitle></CardHeader>
                            <CardContent className="space-y-4">
                                <div className="space-y-2">
                                    <Label>Formula Name</Label>
                                    <Input
                                        value={editingFormula.name}
                                        onChange={e => setEditingFormula({ ...editingFormula, name: e.target.value })}
                                        placeholder="e.g., Total Vendor Risk Score"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label>Formula Expression</Label>
                                    <FormulaBuilder
                                        tokens={editingFormula.tokens || []}
                                        onTokensChange={(newTokens) => {
                                            setEditingFormula(prev => prev ? {
                                                ...prev,
                                                tokens: newTokens,
                                                expression: tokensToExpression(newTokens)
                                            } : null);
                                        }}
                                    />
                                    <FormulaValidator
                                        tokens={editingFormula.tokens || []}
                                        sampleValues={{
                                            'InherentRiskScore': 5.5,
                                            'QuestionnaireScore': 0.8
                                        }}
                                    />
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader><CardTitle>Output Output Scoring Ranges</CardTitle></CardHeader>
                            <CardContent>
                                {renderFormulaEditor()}
                            </CardContent>
                        </Card>

                        <div className="flex justify-end">
                            <Button onClick={handleSaveFormula} size="lg"><Save className="mr-2 h-4 w-4" /> Save Formula</Button>
                        </div>
                    </div>

                    {/* Sidebar: Variable Picker */}
                    <div className="lg:col-span-1">
                        <Card className="h-full">
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base">Variables</CardTitle>
                                <CardDescription>Select metrics to use</CardDescription>
                            </CardHeader>
                            <CardContent className="p-0">
                                <Tabs defaultValue="system" className="w-full">
                                    <TabsList className="w-full flex border-b bg-transparent p-0">
                                        <TabsTrigger value="system" className="flex-1 rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-2 pb-2 pt-2 text-xs sm:text-sm text-muted-foreground data-[state=active]:text-primary">System</TabsTrigger>
                                        <TabsTrigger value="questions" className="flex-1 rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-2 pb-2 pt-2 text-xs sm:text-sm text-muted-foreground data-[state=active]:text-primary">Questions</TabsTrigger>
                                        <TabsTrigger value="formulas" className="flex-1 rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-2 pb-2 pt-2 text-xs sm:text-sm text-muted-foreground data-[state=active]:text-primary">Formulas</TabsTrigger>
                                    </TabsList>

                                    <div className="p-4 space-y-2">
                                        <TabsContent value="system" className="mt-0 space-y-2">
                                            <TypographyMuted className="text-xs italic mb-2">System Variables</TypographyMuted>
                                            <Button variant="outline" className="w-full justify-start font-mono text-xs h-8" onClick={() => insertVariable('QuestionnaireScore', 'Questionnaire Score')}>
                                                <Plus className="h-3 w-3 mr-2 text-muted-foreground" /> [QuestionnaireScore]
                                            </Button>
                                            <Button variant="outline" className="w-full justify-start font-mono text-xs h-8" onClick={() => insertVariable('InherentRiskScore', 'Inherent Risk Score')}>
                                                <Plus className="h-3 w-3 mr-2 text-muted-foreground" /> [InherentRiskScore]
                                            </Button>
                                            <div className="mt-3 p-2 bg-blue-50 rounded text-xs text-blue-700">
                                                <strong>InherentRiskScore</strong>: Standardized Inherent Risk Score (0-10 scale). 
                                                <br/><strong>QuestionnaireScore</strong>: Normalized score of current assessment (0-1).
                                            </div>
                                        </TabsContent>

                                        <TabsContent value="questions" className="mt-0 space-y-2 max-h-[300px] overflow-y-auto pr-1">
                                            <TypographyMuted className="text-xs italic mb-2">Inherent Risk Questions</TypographyMuted>
                                            {inherentQuestions.length > 0 ? (
                                                inherentQuestions.map((q, idx) => (
                                                    <Button
                                                        key={`${q.questionId}-${idx}`}
                                                        variant="outline"
                                                        className="w-full justify-start font-mono text-xs h-auto py-2 whitespace-normal text-left"
                                                        onClick={() => insertVariable(q.questionId, q.text ? q.text.substring(0, 30) + '...' : 'Question')}
                                                        title={q.text}
                                                    >
                                                        <Plus className="h-3 w-3 mr-2 text-muted-foreground shrink-0" />
                                                        <span className="truncate">[{q.questionId}] {q.text}</span>
                                                    </Button>
                                                ))
                                            ) : (
                                                <div className="text-xs text-muted-foreground p-2 border border-dashed rounded">
                                                    No Inherent Risk questionnaires found. Creates one with usage type 'Inherent' to see questions here.
                                                </div>
                                            )}
                                        </TabsContent>

                                        <TabsContent value="formulas" className="mt-0 space-y-2">
                                            <TypographyMuted className="text-xs italic mb-2">Other Active Formulas</TypographyMuted>
                                            {config?.riskFormulas?.filter(f => f._id !== editingFormula._id).map(f => (
                                                <Button key={f._id} variant="outline" className="w-full justify-start font-mono text-xs h-8 truncate" onClick={() => insertVariable(f._id, f.name)}>
                                                    <Plus className="h-3 w-3 mr-2 text-muted-foreground" /> [{f.name}]
                                                </Button>
                                            ))}
                                            {(!config?.riskFormulas || config.riskFormulas.length <= 1) && (
                                                <div className="text-xs text-muted-foreground">No other formulas available.</div>
                                            )}
                                        </TabsContent>
                                    </div>
                                </Tabs>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        );
    }

    const MainContent = (
        <React.Fragment>
            {!embedded && (
                <Container className={!embedded ? "py-6" : ""}>
                    <div className="flex flex-col gap-1 mb-4">
                        <div className="flex items-center gap-2 mb-1">
                            <div className="flex items-center text-xs text-muted-foreground">
                                <Link to="/settings" className="hover:text-slate-900 transition-colors">Settings</Link>
                                <ChevronRight className="h-3 w-3 mx-1" />
                                <span className="font-medium text-foreground">Risk Scoring</span>
                            </div>
                        </div>

                        <div className="flex justify-between items-center">
                            <div>
                                <h1 className="text-xl font-bold text-slate-900 tracking-tight">Risk Scoring</h1>
                                <p className="text-sm text-muted-foreground mt-0.5">Manage risk calculation formulas</p>
                            </div>
                            {/* Standard Risk Scale Legend */}
                            <div className="flex gap-2 text-xs">
                                <div className="px-2 py-1 bg-gray-200 rounded text-gray-800">0: Zero</div>
                                <div className="px-2 py-1 bg-green-100 rounded text-green-800">1: Low</div>
                                <div className="px-2 py-1 bg-yellow-100 rounded text-yellow-800">2: Medium</div>
                                <div className="px-2 py-1 bg-red-100 rounded text-red-800">3: High</div>
                                <div className="px-2 py-1 bg-red-500 rounded text-white">4: V. High</div>
                                <div className="px-2 py-1 bg-red-900 rounded text-white">5: Critical</div>
                            </div>
                        </div>
                    </div>
                </Container>
            )}

            <Container className={embedded ? "p-0 flex flex-col" : "pb-8 h-full flex flex-col"}>
                {loading ? (
                    <div className="flex-1 flex items-center justify-center min-h-[200px] text-muted-foreground">
                        <Loader2 className="mr-2 h-6 w-6 animate-spin" /> Loading settings...
                    </div>
                ) : (
                    <Tabs value={activeTab} onValueChange={setActiveTab}>
                        {!embedded && (
                            <TabsList>
                                <TabsTrigger value="weights">Standard Weights</TabsTrigger>
                                <TabsTrigger value="levels">Risk Levels</TabsTrigger>
                            </TabsList>
                        )}

                        {!embedded && (
                            <TabsContent value="levels" className="mt-6 space-y-6">
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Global Risk Tiers & Ranges</CardTitle>
                                        <CardDescription>
                                            Configure the risk tiers used across the platform and the score ranges that define them.
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-6">
                                        <div className="space-y-4">
                                            <div className="grid grid-cols-12 gap-2 text-sm font-medium text-muted-foreground px-2">
                                                <div className="col-span-1">Color</div>
                                                <div className="col-span-3">Score Range (Min - Max)</div>
                                                <div className="col-span-8">Label</div>
                                            </div>
                                            {((config?.scoringModels?.[0]?.levels) || []).map((level, i) => (
                                                <div key={i} className="grid grid-cols-12 gap-2 items-center p-3 bg-slate-50 rounded border">
                                                    <div className="col-span-1 flex items-center justify-center">
                                                        <Input
                                                            type="color"
                                                            className="h-9 w-14 p-1 cursor-pointer"
                                                            value={level.color || '#808080'}
                                                            onChange={e => updateLevel(i, 'color', e.target.value)}
                                                        />
                                                    </div>
                                                    <div className="col-span-3 flex items-center gap-2">
                                                        <Input
                                                            type="number"
                                                            className="h-8 w-16 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                            value={level.minScore ?? ''}
                                                            onChange={e => updateLevel(i, 'minScore', parseInt(e.target.value) || 0)}
                                                        />
                                                        <span className="text-muted-foreground">-</span>
                                                        <Input
                                                            type="number"
                                                            className="h-8 w-16 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                            value={level.maxScore ?? ''}
                                                            onChange={e => updateLevel(i, 'maxScore', parseInt(e.target.value) || 0)}
                                                        />
                                                    </div>
                                                    <div className="col-span-8 flex gap-2">
                                                        <Input
                                                            className="h-8 flex-1"
                                                            value={level.label}
                                                            onChange={e => updateLevel(i, 'label', e.target.value)}
                                                        />
                                                        <Input
                                                            type="number"
                                                            className="h-8 w-16 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                            title="Numeric Value (1-5)"
                                                            value={level.value ?? ''}
                                                            onChange={e => updateLevel(i, 'value', parseInt(e.target.value) || 0)}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="flex justify-end pt-4 border-t">
                                            <Button onClick={handleSaveLevels}>
                                                <Save className="mr-2 h-4 w-4" /> Save Risk Levels
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            </TabsContent>
                        )}

                        {!embedded && (
                            <TabsContent value="weights" className="mt-6 space-y-6">
                                {/* Weights Summary Card */}
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Risk Factor Weights</CardTitle>
                                        <CardDescription>
                                            How much each factor contributes to the Master Risk Score. Calculates a weighted average.
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        {(() => {
                                            const totalWeight = (config?.riskFactorWeights?.industry ?? 0) +
                                                                (config?.riskFactorWeights?.dataElements ?? 0) +
                                                                (config?.riskFactorWeights?.assessmentScore ?? 0) +
                                                                (config?.riskFactorWeights?.contractValue ?? 0) +
                                                                (config?.riskFactorWeights?.compliance ?? 0);
                                            return (
                                                <>
                                                    <div className="grid grid-cols-5 gap-3 mb-4">
                                                        {[
                                                            { id: 'industry', label: 'Industry', color: 'bg-blue-500' },
                                                            { id: 'dataElements', label: 'Data Sensitivity', color: 'bg-purple-500' },
                                                            { id: 'assessmentScore', label: 'Assessment', color: 'bg-amber-500' },
                                                            { id: 'contractValue', label: 'Contract Value', color: 'bg-emerald-500' },
                                                            { id: 'compliance', label: 'Compliance', color: 'bg-rose-500' }
                                                        ].map(factor => (
                                                            <div key={factor.id} className="relative border rounded-lg p-3 bg-white">
                                                                <div className={cn("absolute top-0 left-0 right-0 h-1 rounded-t-lg", factor.color)} />
                                                                <p className="text-[11px] font-medium text-slate-500 mt-1">{factor.label}</p>
                                                                <div className="flex items-baseline gap-1 mt-1">
                                                                    <Input
                                                                        type="number"
                                                                        className="w-14 h-7 text-center text-sm font-bold [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                                        value={config?.riskFactorWeights?.[factor.id as keyof typeof config.riskFactorWeights] === 0 ? '' : (config?.riskFactorWeights?.[factor.id as keyof typeof config.riskFactorWeights] ?? '')}
                                                                        onChange={(e) => updateWeight(factor.id, parseInt(e.target.value) || 0)}
                                                                    />
                                                                    <span className="text-[10px] text-slate-400">weight</span>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                    <div className="flex justify-between items-center mt-4">
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-xs font-semibold text-slate-700">Total Weight:</span>
                                                            <span className={cn(
                                                                "text-xs font-bold px-2 py-0.5 rounded",
                                                                totalWeight === 100 
                                                                    ? "bg-emerald-100 text-emerald-800 border border-emerald-200" 
                                                                    : "bg-rose-100 text-rose-800 border border-rose-200"
                                                            )}>
                                                                {totalWeight}% {totalWeight === 100 ? '✓' : `(Must be exactly 100%, currently ${totalWeight}%)`}
                                                            </span>
                                                        </div>
                                                        <Button size="sm" onClick={handleSaveWeights} disabled={totalWeight !== 100}>
                                                            <Save className="mr-1.5 h-3.5 w-3.5" /> Save Weights
                                                        </Button>
                                                    </div>
                                                </>
                                            );
                                        })()}
                                    </CardContent>
                                </Card>

                                {/* Score Mappings Card */}
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Score Mappings</CardTitle>
                                        <CardDescription>
                                            Configure how each factor's raw data is converted into a risk score (0-100).
                                            These tables define the scoring logic behind each risk factor.
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-6">

                                        {/* ── Industry Risk Mapping ── */}
                                        <div className="border rounded-lg overflow-hidden">
                                            <div className="bg-blue-50 border-b border-blue-100 px-4 py-3 flex items-center justify-between">
                                                <div>
                                                    <h4 className="text-sm font-semibold text-blue-900">Industry Risk Scores</h4>
                                                    <p className="text-[11px] text-blue-600 mt-0.5">Score assigned based on vendor's industry. Higher = more risk.</p>
                                                </div>
                                                <Button
                                                    size="sm" variant="outline" className="h-7 text-xs"
                                                    onClick={() => commitNewMappingEntry('industry')}
                                                >
                                                    <Plus className="h-3 w-3 mr-1" /> Add Industry
                                                </Button>
                                            </div>
                                            <div className="p-4 space-y-3">
                                                <div className="grid grid-cols-2 gap-2">
                                                    {Object.entries(
                                                        (config?.riskScoreMappings?.industry as Record<string, number>) || {
                                                            'IT Services': 60, 'Cloud Provider': 65, 'SaaS': 60, 'Consulting': 45,
                                                            'Financial Services': 80, 'Healthcare': 75, 'Manufacturing': 55,
                                                            'Marketing': 40, 'Legal': 50, 'HR Services': 40, 'Retail': 50
                                                        }
                                                    ).map(([industry, score]) => (
                                                        <div key={industry} className="flex items-center justify-between px-3 py-1.5 rounded bg-slate-50 border">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-xs font-medium text-slate-700">{industry}</span>
                                                                <button
                                                                    onClick={() => removeScoreMappingEntry('industry', industry)}
                                                                    className="text-slate-300 hover:text-red-500 transition-colors"
                                                                    title="Remove industry"
                                                                >
                                                                    <Trash2 className="h-3 w-3" />
                                                                </button>
                                                            </div>
                                                            <div className="flex items-center gap-1.5">
                                                                <Input
                                                                    type="number"
                                                                    min={0} max={100}
                                                                    className="w-14 h-6 text-center text-xs [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                                    value={score}
                                                                    onChange={(e) => updateScoreMapping('industry', industry, parseInt(e.target.value) || 0)}
                                                                />
                                                                <span className="text-[10px] text-slate-400">/100</span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>

                                                {/* Inline add-entry row */}
                                                <div className="flex items-center gap-2 pt-2 border-t border-blue-100">
                                                    <Input
                                                        type="text"
                                                        placeholder="New industry name"
                                                        className="h-7 text-xs flex-1"
                                                        value={newMappingEntry.industry.key}
                                                        onChange={(e) => setNewMappingEntry(prev => ({ ...prev, industry: { ...prev.industry, key: e.target.value } }))}
                                                    />
                                                    <Input
                                                        type="number" min={0} max={100}
                                                        placeholder="Score"
                                                        className="h-7 w-20 text-xs text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                        value={newMappingEntry.industry.score}
                                                        onChange={(e) => setNewMappingEntry(prev => ({ ...prev, industry: { ...prev.industry, score: e.target.value } }))}
                                                    />
                                                    <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => commitNewMappingEntry('industry')}>
                                                        Add
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>

                                        {/* ── Data Sensitivity Mapping ── */}
                                        <div className="border rounded-lg overflow-hidden">
                                            <div className="bg-purple-50 border-b border-purple-100 px-4 py-3 flex items-center justify-between">
                                                <div>
                                                    <h4 className="text-sm font-semibold text-purple-900">Data Sensitivity Scores</h4>
                                                    <p className="text-[11px] text-purple-600 mt-0.5">Score per data element type. Scores are summed (capped at 100). e.g., PII + Financial = 30 + 25 = 55.</p>
                                                </div>
                                                <Button
                                                    size="sm" variant="outline" className="h-7 text-xs"
                                                    onClick={() => commitNewMappingEntry('dataElements')}
                                                >
                                                    <Plus className="h-3 w-3 mr-1" /> Add Element
                                                </Button>
                                            </div>
                                            <div className="p-4 space-y-3">
                                                <div className="grid grid-cols-2 gap-2">
                                                    {Object.entries(
                                                        (config?.riskScoreMappings?.dataElements as Record<string, number>) || {
                                                            'PII': 30, 'PHI': 35, 'Financial Data': 25, 'Credentials': 30,
                                                            'Intellectual Property': 20, 'Public Data': 5, 'Internal Data': 10
                                                        }
                                                    ).map(([element, score]) => (
                                                        <div key={element} className="flex items-center justify-between px-3 py-1.5 rounded bg-slate-50 border">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-xs font-medium text-slate-700">{element}</span>
                                                                <button
                                                                    onClick={() => removeScoreMappingEntry('dataElements', element)}
                                                                    className="text-slate-300 hover:text-red-500 transition-colors"
                                                                    title="Remove element"
                                                                >
                                                                    <Trash2 className="h-3 w-3" />
                                                                </button>
                                                            </div>
                                                            <div className="flex items-center gap-1.5">
                                                                <Input
                                                                    type="number"
                                                                    min={0} max={100}
                                                                    className="w-14 h-6 text-center text-xs [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                                    value={score}
                                                                    onChange={(e) => updateScoreMapping('dataElements', element, parseInt(e.target.value) || 0)}
                                                                />
                                                                <span className="text-[10px] text-slate-400">pts</span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>

                                                {/* Inline add-entry row */}
                                                <div className="flex items-center gap-2 pt-2 border-t border-purple-100">
                                                    <Input
                                                        type="text"
                                                        placeholder="New data element name"
                                                        className="h-7 text-xs flex-1"
                                                        value={newMappingEntry.dataElements.key}
                                                        onChange={(e) => setNewMappingEntry(prev => ({ ...prev, dataElements: { ...prev.dataElements, key: e.target.value } }))}
                                                    />
                                                    <Input
                                                        type="number" min={0} max={100}
                                                        placeholder="Pts"
                                                        className="h-7 w-20 text-xs text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                        value={newMappingEntry.dataElements.score}
                                                        onChange={(e) => setNewMappingEntry(prev => ({ ...prev, dataElements: { ...prev.dataElements, score: e.target.value } }))}
                                                    />
                                                    <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => commitNewMappingEntry('dataElements')}>
                                                        Add
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>

                                        {/* ── Assessment Performance ── */}
                                        <div className="border rounded-lg overflow-hidden">
                                            <div className="bg-amber-50 border-b border-amber-100 px-4 py-3">
                                                <h4 className="text-sm font-semibold text-amber-900">Assessment Performance</h4>
                                                <p className="text-[11px] text-amber-600 mt-0.5">Uses the latest completed assessment's risk score directly. No configuration needed.</p>
                                            </div>
                                            <div className="px-4 py-3">
                                                <div className="flex items-center gap-2 text-xs text-slate-500 bg-amber-50/50 rounded-md px-3 py-2">
                                                    <Info className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                                                    <span>This factor automatically pulls the risk score from the most recent completed assessment. It reflects how the vendor performed on their questionnaire responses.</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* ── Contract Value Thresholds ── */}
                                        <div className="border rounded-lg overflow-hidden">
                                            <div className="bg-emerald-50 border-b border-emerald-100 px-4 py-3 flex items-center justify-between">
                                                <div>
                                                    <h4 className="text-sm font-semibold text-emerald-900">Contract Value Thresholds</h4>
                                                    <p className="text-[11px] text-emerald-600 mt-0.5">Risk score based on dollar value ranges. Higher contract = higher risk.</p>
                                                </div>
                                                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={addContractThreshold}>
                                                    <Plus className="h-3 w-3 mr-1" /> Add Range
                                                </Button>
                                            </div>
                                            <div className="p-4">
                                                <div className="space-y-2">
                                                    <div className="grid grid-cols-[1fr_auto_1fr_1fr_auto] gap-2 items-center text-[10px] font-semibold text-slate-500 uppercase tracking-wider px-1">
                                                        <span>Min ($)</span>
                                                        <span></span>
                                                        <span>Max ($)</span>
                                                        <span>Score</span>
                                                        <span></span>
                                                    </div>
                                                    {(config?.riskScoreMappings?.contractValue || [
                                                        { min: 0, max: 49999, score: 30 },
                                                        { min: 50000, max: 99999, score: 45 },
                                                        { min: 100000, max: 499999, score: 60 },
                                                        { min: 500000, max: 999999, score: 75 },
                                                        { min: 1000000, max: null, score: 90 }
                                                    ]).map((threshold: ContractValueThreshold, i: number) => (
                                                        <div key={i} className="grid grid-cols-[1fr_auto_1fr_1fr_auto] gap-2 items-center">
                                                            <Input
                                                                type="number" min={0}
                                                                className="h-7 text-xs text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                                value={threshold.min}
                                                                onChange={(e) => updateContractThreshold(i, 'min', parseInt(e.target.value) || 0)}
                                                            />
                                                            <span className="text-xs text-slate-400">to</span>
                                                            <Input
                                                                type="number"
                                                                className="h-7 text-xs text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                                placeholder="No limit"
                                                                value={threshold.max ?? ''}
                                                                onChange={(e) => updateContractThreshold(i, 'max', e.target.value ? parseInt(e.target.value) : null)}
                                                            />
                                                            <Input
                                                                type="number" min={0} max={100}
                                                                className="h-7 text-xs text-center font-semibold [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                                value={threshold.score}
                                                                onChange={(e) => updateContractThreshold(i, 'score', parseInt(e.target.value) || 0)}
                                                            />
                                                            <button
                                                                onClick={() => removeContractThreshold(i)}
                                                                className="text-slate-300 hover:text-red-500 transition-colors p-1"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>

                                        {/* ── Compliance Status Mapping ── */}
                                        <div className="border rounded-lg overflow-hidden">
                                            <div className="bg-rose-50 border-b border-rose-100 px-4 py-3 flex items-center justify-between">
                                                <div>
                                                    <h4 className="text-sm font-semibold text-rose-900">Compliance Certifications</h4>
                                                    <p className="text-[11px] text-rose-600 mt-0.5">
                                                        Base score starts at <strong>{config?.riskScoreMappings?.complianceBaseScore ?? 70}</strong> (no certs = high risk).
                                                        Each certification reduces the score. More certs = lower risk.
                                                    </p>
                                                </div>
                                                <Button
                                                    size="sm" variant="outline" className="h-7 text-xs"
                                                    onClick={() => commitNewMappingEntry('compliance')}
                                                >
                                                    <Plus className="h-3 w-3 mr-1" /> Add Certification
                                                </Button>
                                            </div>
                                            <div className="p-4 space-y-3">
                                                <div className="flex items-center gap-3 px-3 py-2 rounded bg-rose-50/50 border border-rose-100">
                                                    <Label className="text-xs font-medium text-slate-700 whitespace-nowrap">Base Score (no certs)</Label>
                                                    <Input
                                                        type="number" min={0} max={100}
                                                        className="w-16 h-7 text-center text-xs font-bold [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                        value={config?.riskScoreMappings?.complianceBaseScore ?? 70}
                                                        onChange={(e) => updateComplianceBaseScore(parseInt(e.target.value) || 0)}
                                                    />
                                                    <span className="text-[10px] text-slate-400">Then subtract points per certification below</span>
                                                </div>
                                                <div className="grid grid-cols-2 gap-2">
                                                    {Object.entries(
                                                        (config?.riskScoreMappings?.compliance as Record<string, number>) || {
                                                            'SOC 2': 25, 'ISO 27001': 20, 'GDPR Compliant': 15,
                                                            'HIPAA': 20, 'PCI DSS': 15
                                                        }
                                                    ).map(([cert, reduction]) => (
                                                        <div key={cert} className="flex items-center justify-between px-3 py-1.5 rounded bg-slate-50 border">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-xs font-medium text-slate-700">{cert}</span>
                                                                <button
                                                                    onClick={() => removeScoreMappingEntry('compliance', cert)}
                                                                    className="text-slate-300 hover:text-red-500 transition-colors"
                                                                    title="Remove certification"
                                                                >
                                                                    <Trash2 className="h-3 w-3" />
                                                                </button>
                                                            </div>
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="text-[10px] text-slate-400">-</span>
                                                                <Input
                                                                    type="number"
                                                                    min={0} max={100}
                                                                    className="w-14 h-6 text-center text-xs [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                                    value={reduction}
                                                                    onChange={(e) => updateScoreMapping('compliance', cert, parseInt(e.target.value) || 0)}
                                                                />
                                                                <span className="text-[10px] text-slate-400">pts</span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>

                                                {/* Inline add-entry row */}
                                                <div className="flex items-center gap-2 pt-2 border-t border-rose-100">
                                                    <Input
                                                        type="text"
                                                        placeholder="New certification name"
                                                        className="h-7 text-xs flex-1"
                                                        value={newMappingEntry.compliance.key}
                                                        onChange={(e) => setNewMappingEntry(prev => ({ ...prev, compliance: { ...prev.compliance, key: e.target.value } }))}
                                                    />
                                                    <Input
                                                        type="number" min={0} max={100}
                                                        placeholder="Pts"
                                                        className="h-7 w-20 text-xs text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                        value={newMappingEntry.compliance.score}
                                                        onChange={(e) => setNewMappingEntry(prev => ({ ...prev, compliance: { ...prev.compliance, score: e.target.value } }))}
                                                    />
                                                    <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => commitNewMappingEntry('compliance')}>
                                                        Add
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Save Score Mappings */}
                                        <div className="flex justify-end pt-4 border-t">
                                            <Button onClick={handleSaveScoreMappings}>
                                                <Save className="mr-2 h-4 w-4" /> Save Score Mappings
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            </TabsContent>
                        )}

                        <TabsContent value="formulas" className={embedded ? "mt-0 space-y-4" : "mt-6 space-y-4"}>
                            {!embedded && (
                                <div className="flex justify-end mb-4">
                                    <Button onClick={createNewFormula} variant="outline" size="sm"><Plus className="mr-2 h-4 w-4" /> New Formula</Button>
                                </div>
                            )}

                            {config?.riskFormulas?.map(formula => (
                                <Card key={formula._id}>
                                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2">
                                                <CardTitle className="text-base">{formula.name}</CardTitle>
                                                <div
                                                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase cursor-pointer border ${formula.isActive !== false ? 'bg-green-100 text-green-700 border-green-200' : 'bg-gray-100 text-gray-500 border-gray-200'}`}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleToggleActive(formula);
                                                    }}
                                                    title="Click to toggle status"
                                                >
                                                    {formula.isActive !== false ? 'Active' : 'Inactive'}
                                                </div>
                                            </div>
                                            <CardDescription>{formula.type}</CardDescription>
                                        </div>
                                        <div className="flex gap-2">
                                            <Button variant="outline" size="sm" onClick={() => setEditingFormula(formula)}>
                                                <Edit2 className="h-4 w-4" />
                                            </Button>
                                            <Button variant="ghost" size="sm" onClick={() => handleDeleteFormula(formula._id, formula.name)}>
                                                <Trash2 className="h-4 w-4 text-red-500" />
                                            </Button>
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="text-sm">
                                            <span className="font-semibold block mb-2">Defined Ranges:</span>
                                            {formula.ranges && formula.ranges.map((r, i) => (
                                                <div key={i} className="inline-block mr-3 mb-2 px-2 py-1 bg-muted rounded border text-xs" style={{ borderColor: r.color }}>
                                                    <span className="w-2 h-2 rounded-full inline-block mr-1" style={{ backgroundColor: r.color || '#808080' }}></span>
                                                    {r.min} - {r.max} = <b>{r.label}</b>
                                                </div>
                                            ))}
                                            {(!formula.ranges || formula.ranges.length === 0) && <span className="text-muted-foreground italic">No ranges defined.</span>}
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                            {(!config?.riskFormulas || config?.riskFormulas.length === 0) && (
                                <div className="text-center p-12 text-muted-foreground border-2 border-dashed rounded-xl bg-slate-50/50 flex flex-col items-center gap-4">
                                    <div className="p-3 bg-white rounded-full shadow-sm border border-slate-100">
                                        <Plus className="h-6 w-6 text-slate-400" />
                                    </div>
                                    <div className="space-y-1">
                                        <p className="font-medium text-slate-900">No risk formulas created</p>
                                        <p className="text-sm">Create a formula to define custom risk calculation logic.</p>
                                    </div>
                                    <Button onClick={createNewFormula} variant="outline" size="sm">
                                        <Plus className="mr-2 h-4 w-4" /> Create First Formula
                                    </Button>
                                </div>
                            )}

                            {/* System (read-only) formula: documents how the platform calculates the
                                Inherent Risk Score so tenants can see — but not edit — the logic. */}
                            <Card className="border-blue-200 bg-blue-50/40">
                                <CardHeader className="flex flex-row items-center justify-between pb-2">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <CardTitle className="text-base">Inherent Risk Score</CardTitle>
                                            <div className="px-2 py-0.5 rounded text-[10px] font-bold uppercase border bg-blue-100 text-blue-700 border-blue-200 flex items-center gap-1">
                                                <Lock className="h-3 w-3" /> System
                                            </div>
                                            <div className="px-2 py-0.5 rounded text-[10px] font-bold uppercase border bg-green-100 text-green-700 border-green-200">
                                                Always Active
                                            </div>
                                        </div>
                                        <CardDescription>
                                            Built-in formula applied to every Inherent Risk questionnaire. Cannot be edited or disabled.
                                        </CardDescription>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {/* Formula */}
                                    <div>
                                        <span className="font-semibold block mb-2 text-sm">Formula</span>
                                        <div className="bg-white border rounded p-3 font-mono text-sm text-slate-800 overflow-x-auto">
                                            riskScore = ( Σ (answer_score × weight) / Σ (weight) ) × 10
                                        </div>
                                    </div>

                                    {/* How the inputs work */}
                                    <div>
                                        <span className="font-semibold block mb-2 text-sm">How the inputs are derived</span>
                                        <ul className="text-xs text-slate-700 space-y-1.5 list-disc pl-5">
                                            <li>
                                                <b>answer_score</b> — binary scoring per response:
                                                <span className="ml-1 inline-block px-1.5 py-0.5 bg-white border rounded">Yes = 1</span>
                                                <span className="ml-1 inline-block px-1.5 py-0.5 bg-white border rounded">No = 0</span>
                                                <span className="ml-1 inline-block px-1.5 py-0.5 bg-white border rounded">N/A = 0</span>
                                                <span className="ml-1 inline-block px-1.5 py-0.5 bg-white border rounded">Unanswered = 0</span>
                                            </li>
                                            <li>
                                                <b>weight</b> — taken from the question definition in the Inherent questionnaire, clamped to the range <b>1 – 10</b>. Questions marked <i>not scored</i> are skipped entirely.
                                            </li>
                                            <li>
                                                The weighted average is multiplied by <b>10</b> to produce a score on a <b>0 – 10</b> scale, then rounded to 2 decimal places.
                                            </li>
                                            <li>
                                                The score is recalculated automatically whenever the questionnaire is saved or submitted, and propagated to the Vendor record.
                                            </li>
                                        </ul>
                                    </div>

                                    {/* Worked example */}
                                    <div>
                                        <span className="font-semibold block mb-2 text-sm">Worked example</span>
                                        <div className="bg-white border rounded p-3 text-xs text-slate-700 space-y-1">
                                            <div>3 scored questions with weights <b>5, 3, 2</b>. Vendor answers: <b>Yes, No, Yes</b>.</div>
                                            <div className="font-mono pt-1">numerator   = (1×5) + (0×3) + (1×2) = 7</div>
                                            <div className="font-mono">denominator = 5 + 3 + 2 = 10</div>
                                            <div className="font-mono">riskScore   = (7 / 10) × 10 = <b>7.00</b></div>
                                            <div className="pt-1">Tier → <b>Critical</b> (see ranges below)</div>
                                        </div>
                                    </div>

                                    {/* Ranges */}
                                    <div className="text-sm">
                                        <span className="font-semibold block mb-2">Tier ranges (0 – 10 scale)</span>
                                        {[
                                            { min: 0,   max: 3,  label: 'Low',      color: '#22c55e' },
                                            { min: 3.01, max: 5,  label: 'Medium',   color: '#f59e0b' },
                                            { min: 5.01, max: 7,  label: 'High',     color: '#f97316' },
                                            { min: 7.01, max: 10, label: 'Critical', color: '#ef4444' },
                                        ].map((r, i) => (
                                            <div key={i} className="inline-block mr-3 mb-2 px-2 py-1 bg-white rounded border text-xs" style={{ borderColor: r.color }}>
                                                <span className="w-2 h-2 rounded-full inline-block mr-1" style={{ backgroundColor: r.color }}></span>
                                                {r.min} - {r.max} = <b>{r.label}</b>
                                            </div>
                                        ))}
                                        <p className="text-[11px] text-muted-foreground mt-1">
                                            Mapping is applied by <code>Assessment.mapScoreToLevel()</code>: score &gt; 7 = Critical, &gt; 5 = High, &gt; 3 = Medium, otherwise Low.
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>
                        </TabsContent>
                    </Tabs>
                )}
            </Container>
        </React.Fragment>
    );

    return (
        <div className={cn("flex flex-col", embedded ? "" : "h-full overflow-y-auto")}>
            {MainContent}
            <ConfirmationModal
                show={deleteConfirmation.show}
                onHide={() => setDeleteConfirmation({ show: false, formulaId: null, name: '' })}
                onConfirm={confirmDeleteFormula}
                title="Delete Risk Formula"
                message={`Are you sure you want to delete the formula "${deleteConfirmation.name}"? This action cannot be undone.`}
                variant="danger"
                confirmText="Delete"
            />
        </div>
    );
});

export default ScoringSettings;
