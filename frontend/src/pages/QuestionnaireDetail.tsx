import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Plus, Edit2, Trash2, Save, X, Info, ChevronRight, Minus } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Questionnaire, Question, QuestionOption, TenantConfig } from '../types';
import { Container, VStack } from '../components/ui/layout';

import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Label } from '../components/ui/label';
import { Checkbox } from '../components/ui/checkbox';
import { Switch } from '../components/ui/switch';
import { Separator } from '../components/ui/separator';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "../components/ui/table";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "../components/ui/select";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "../components/ui/dialog";
import {
    TypographyH2,
    TypographyH3,
    TypographyH4,
    TypographyP,
    TypographyMuted,
    TypographySmall
} from '../components/ui/typography';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { TriggerRulesBuilder } from '../components/TriggerRulesBuilder';

import ConfirmationModal from '../components/ConfirmationModal';

interface QuestionFormData {
    text: string;
    type: string;
    isRequired: boolean;
    weight: number;
    category: string;
    securityDomainId: string;
    options: QuestionOption[];
    isScored: boolean;
    conditionalLogic: {
        triggerQuestionId: string;
        triggerOperator: string;
        triggerValue: string;
    };
}

import { useToast } from '../context/ToastContext';
import { securityDomainApi } from '../services/trustCardApi';
import { SecurityDomain } from '../types';

// ...

const QuestionnaireDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { hasRole, hasPermission } = useAuth();
    const { showToast } = useToast();

    const [questionnaire, setQuestionnaire] = useState<Questionnaire | null>(null);
    const [tenantConfig, setTenantConfig] = useState<TenantConfig | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');
    const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false);
    const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null); // For editing
    const [deleteConfirmation, setDeleteConfirmation] = useState<{ show: boolean, questionId: string | null }>({ show: false, questionId: null });
    const [selectedQuestions, setSelectedQuestions] = useState<Set<string>>(new Set());
    const [bulkDeleteConfirmation, setBulkDeleteConfirmation] = useState<boolean>(false);

    // Question Form State
    const [qForm, setQForm] = useState<QuestionFormData>({
        text: '', type: 'Yes/No', isRequired: true, isScored: true, weight: 1, category: 'General', securityDomainId: '', options: [],
        conditionalLogic: { triggerQuestionId: '', triggerOperator: 'equals', triggerValue: '' }
    });
    const [securityDomains, setSecurityDomains] = useState<SecurityDomain[]>([]);
    const [optionText, setOptionText] = useState<string>('');
    const [activeTab, setActiveTab] = useState<string>('questions');
    const [formErrors, setFormErrors] = useState<Record<string, string>>({});
    const isConditionalLogicEnabled = !!(qForm.conditionalLogic && qForm.conditionalLogic.triggerQuestionId);


    const fetchQuestionnaire = async () => {
        try {
            setLoading(true);
            const [qRes, cRes] = await Promise.all([
                api.get(`/questionnaires/${id}`),
                api.get('/tenant-config')
            ]);

            if (qRes.data.success) {
                setQuestionnaire(qRes.data.data.questionnaire);
            }
            if (cRes.data.success) {
                setTenantConfig(cRes.data.data);
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to load data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchQuestionnaire(); }, [id]);

    useEffect(() => {
        securityDomainApi.list().then(res => setSecurityDomains(res.data.data)).catch(() => {});
    }, []);

    // Handle Question Form Change
    const handleQChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setQForm({ ...qForm, [e.target.name]: e.target.value });
    };

    const handleSelectChange = (name: string, value: string) => {
        setQForm({ ...qForm, [name]: value });
    };

    const handleSwitchChange = (checked: boolean) => {
        setQForm({ ...qForm, isRequired: checked });
    }

    // Open Modal (Add or Edit)
    const openModal = (question: Question | null = null) => {
        if (question) {
            setCurrentQuestion(question);
            setQForm({
                text: question.text,
                type: question.type,
                isRequired: question.isRequired || false,
                isScored: question.isScored !== undefined ? question.isScored : true,
                weight: question.weight || 1,
                category: question.category || 'General',
                securityDomainId: (question as any).securityDomainId || '',
                options: question.options || [],
                conditionalLogic: question.conditionalLogic || { triggerQuestionId: '', triggerOperator: 'equals', triggerValue: '' }
            });
        } else {
            setCurrentQuestion(null);
            setQForm({
                text: '', type: questionnaire?.usageType === 'Inherent' ? 'Yes/No/NA' : 'Yes/No', isRequired: true, isScored: true, weight: 1, category: 'General', securityDomainId: '', options: [],
                conditionalLogic: { triggerQuestionId: '', triggerOperator: 'equals', triggerValue: '' }
            });
        }
        setFormErrors({});
        setIsDialogOpen(true);
    };

    const handleLogicChange = (field: string, value: string) => {
        setQForm({
            ...qForm,
            conditionalLogic: { ...qForm.conditionalLogic, [field]: value }
        });
    };

    // Add/Update Question
    const handleSaveQuestion = async () => {
        const errors: Record<string, string> = {};
        if (!qForm.text.trim()) errors.text = 'Question text is required';
        if (!qForm.type) errors.type = 'Response type is required';
        if (!qForm.category.trim()) errors.category = 'Category is required';
        if ((qForm.type === 'Single-Select' || qForm.type === 'Multiple-Select') && qForm.options.length === 0) {
            errors.options = 'At least one option is required for select types';
        }

        if (Object.keys(errors).length > 0) {
            setFormErrors(errors);
            return;
        }
        setFormErrors({});
        if (!questionnaire) return;

        try {
            let updatedQuestions = [...questionnaire.questions];

            // Clean up conditional logic if not enabled
            const finalQForm = { ...qForm };
            if (!isConditionalLogicEnabled) {
                finalQForm.conditionalLogic = { triggerQuestionId: '', triggerOperator: 'equals', triggerValue: '' };
            }
            // Convert empty securityDomainId to null for Mongoose ObjectId compatibility
            if (!finalQForm.securityDomainId) {
                (finalQForm as any).securityDomainId = null;
            }

            if (currentQuestion) {
                // Update existing
                updatedQuestions = updatedQuestions.map(q =>
                    q.questionId === currentQuestion.questionId ? { ...q, ...finalQForm } as Question : q
                );
            } else {
                // Add new
                const newQ: any = {
                    ...finalQForm,
                    questionId: `Q${Date.now()}`, // Temporary ID
                    order: updatedQuestions.length
                };
                updatedQuestions.push(newQ);
            }

            // Save to Backend
            await api.put(`/questionnaires/${id}`, { questions: updatedQuestions });

            setQuestionnaire({ ...questionnaire, questions: updatedQuestions });
            setIsDialogOpen(false);
            showToast('Question saved successfully', 'success');
        } catch (err) {
            console.error(err);
            showToast('Failed to save question', 'error');
        }
    };

    // Delete Question
    const handleDeleteQuestion = (qId: string) => {
        setDeleteConfirmation({ show: true, questionId: qId });
    };

    const confirmDeleteQuestion = async () => {
        if (!questionnaire || !deleteConfirmation.questionId) return;

        try {
            const updatedQuestions = questionnaire.questions.filter(q => q.questionId !== deleteConfirmation.questionId);
            await api.put(`/questionnaires/${id}`, { questions: updatedQuestions });
            setQuestionnaire({ ...questionnaire, questions: updatedQuestions });
            setDeleteConfirmation({ show: false, questionId: null });
            showToast('Question deleted successfully', 'success');
        } catch (err) {
            console.error(err);
            showToast('Failed to delete question', 'error');
            setDeleteConfirmation({ show: false, questionId: null });
        }
    };

    // Selection helpers
    const toggleSelectQuestion = (questionId: string) => {
        setSelectedQuestions(prev => {
            const next = new Set(prev);
            if (next.has(questionId)) next.delete(questionId);
            else next.add(questionId);
            return next;
        });
    };

    const toggleSelectAll = () => {
        if (!questionnaire) return;
        if (selectedQuestions.size === questionnaire.questions.length) {
            setSelectedQuestions(new Set());
        } else {
            setSelectedQuestions(new Set(questionnaire.questions.map(q => q.questionId)));
        }
    };

    const confirmBulkDelete = async () => {
        if (!questionnaire || selectedQuestions.size === 0) return;
        try {
            const updatedQuestions = questionnaire.questions.filter(q => !selectedQuestions.has(q.questionId));
            await api.put(`/questionnaires/${id}`, { questions: updatedQuestions });
            setQuestionnaire({ ...questionnaire, questions: updatedQuestions });
            setSelectedQuestions(new Set());
            setBulkDeleteConfirmation(false);
            showToast(`${selectedQuestions.size} question(s) deleted successfully`, 'success');
        } catch (err) {
            console.error(err);
            showToast('Failed to delete questions', 'error');
            setBulkDeleteConfirmation(false);
        }
    };

    // Manage Options for Select Types
    const addOption = () => {
        if (!optionText) return;
        setQForm({
            ...qForm,
            options: [...qForm.options, { value: optionText.toLowerCase().replace(/\s/g, '_'), label: optionText }]
        });
        setOptionText('');
    };

    const removeOption = (idx: number) => {
        const newOpts = [...qForm.options];
        newOpts.splice(idx, 1);
        setQForm({ ...qForm, options: newOpts });
    };

    if (loading) return <div className="text-center p-10">Loading...</div>;
    if (error) return <div className="p-4 text-red-500 bg-red-50 rounded-md border border-red-200">{error}</div>;
    if (!questionnaire) return <div className="p-4 text-yellow-500 bg-yellow-50 rounded-md border border-yellow-200">Questionnaire not found</div>;

    if (!questionnaire) return <div className="p-4 text-yellow-500 bg-yellow-50 rounded-md border border-yellow-200">Questionnaire not found</div>;

    return (
        <div className="h-full flex flex-col bg-slate-50 dark:bg-slate-900/50">
            <Container className="py-6 flex-1 flex flex-col min-h-0">
                <VStack gap={6} className="h-full">
                    <div className="flex flex-col gap-4">
                        <div className="flex items-center gap-2 mb-1">
                            <Button variant="ghost" size="sm" onClick={() => navigate('/questionnaires')} className="h-6 w-6 p-0 hover:bg-slate-100 rounded-full">
                                <ArrowLeft className="h-4 w-4 text-slate-500" />
                            </Button>
                            <div className="flex items-center text-xs text-muted-foreground">
                                <Link to="/dashboard" className="hover:text-slate-900 transition-colors">Home</Link>
                                <ChevronRight className="h-3 w-3 mx-1" />
                                <Link to="/questionnaires" className="hover:text-slate-900 transition-colors">Questionnaires</Link>
                                <ChevronRight className="h-3 w-3 mx-1" />
                                <span className="font-medium text-foreground">{questionnaire.title}</span>
                            </div>
                        </div>

                        <div className="flex justify-between items-center">
                            <div>
                                <div className="flex items-center gap-2 scale-90 origin-left">
                                    <h1 className="text-xl font-bold text-slate-900 tracking-tight">{questionnaire.title}</h1>
                                    <div className="flex gap-2">
                                        <Badge variant="outline" className="border-primary/20 bg-primary/5 text-primary">
                                            {questionnaire.type}
                                        </Badge>
                                        <Badge variant="secondary">
                                            {questionnaire.estimatedTime} min
                                        </Badge>
                                        <Badge variant={questionnaire.usageType === 'Inherent' ? 'default' : 'outline'} className={questionnaire.usageType === 'Inherent' ? 'bg-purple-600' : ''}>
                                            {questionnaire.usageType || 'Vendor'} Assessment
                                        </Badge>
                                    </div>
                                </div>
                                <p className="text-[10px] text-muted-foreground font-medium -mt-0.5 ml-0.5">{questionnaire.description}</p>
                            </div>
                            {hasPermission('questionnaires_manage') && (
                                <div className="flex items-center gap-2">
                                    {selectedQuestions.size > 0 && (
                                        <Button variant="destructive" size="sm" onClick={() => setBulkDeleteConfirmation(true)}>
                                            <Trash2 className="mr-2 h-4 w-4" /> Delete ({selectedQuestions.size})
                                        </Button>
                                    )}
                                    <Button onClick={() => openModal()}>
                                        <Plus className="mr-2 h-4 w-4" /> Add Question
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex-1 overflow-auto space-y-6">



                        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                            <TabsList className="w-full justify-start rounded-none border-b bg-transparent p-0 h-auto">
                                <TabsTrigger
                                    value="questions"
                                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2 font-medium text-muted-foreground data-[state=active]:text-primary data-[state=active]:shadow-none"
                                >
                                    Questions
                                </TabsTrigger>
                                <TabsTrigger
                                    value="trigger-rules"
                                    disabled={questionnaire.usageType !== 'Inherent'}
                                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2 font-medium text-muted-foreground data-[state=active]:text-primary data-[state=active]:shadow-none"
                                >
                                    Trigger Rules
                                    {questionnaire.usageType !== 'Inherent' && (
                                        <span className="ml-2 text-xs text-muted-foreground">(Inherent only)</span>
                                    )}
                                </TabsTrigger>
                            </TabsList>



                            <TabsContent value="questions" className="mt-6">
                                <Card className="border shadow-sm">
                                    <CardHeader className="bg-muted/50 py-3 border-b">
                                        <CardTitle className="tracking-tight">
                                            <TypographyH4 className="text-base font-medium">Questions ({questionnaire.questions.length})</TypographyH4>
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-0">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    {hasPermission('questionnaires_manage') && (
                                                        <TableHead className="w-[3%]">
                                                            <Checkbox
                                                                checked={questionnaire.questions.length > 0 && selectedQuestions.size === questionnaire.questions.length}
                                                                onCheckedChange={toggleSelectAll}
                                                                aria-label="Select all questions"
                                                                {...(selectedQuestions.size > 0 && selectedQuestions.size < questionnaire.questions.length ? { 'data-state': 'indeterminate' as any } : {})}
                                                            />
                                                        </TableHead>
                                                    )}
                                                    <TableHead className="w-[5%]">#</TableHead>
                                                    <TableHead className="w-[42%]">Question</TableHead>
                                                    <TableHead className="w-[15%]">Type</TableHead>
                                                    <TableHead className="w-[10%]">Category</TableHead>
                                                    <TableHead className="w-[10%]">Inherent Risk Score</TableHead>
                                                    <TableHead className="w-[15%] text-right">Actions</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {questionnaire.questions.length === 0 ? (
                                                    <TableRow>
                                                        <TableCell colSpan={hasPermission('questionnaires_manage') ? 7 : 6} className="text-center h-24">
                                                            <TypographyMuted>No questions added yet.</TypographyMuted>
                                                        </TableCell>
                                                    </TableRow>
                                                ) : (
                                                    questionnaire.questions.map((q, idx) => (
                                                        <TableRow key={q.questionId} className={selectedQuestions.has(q.questionId) ? 'bg-primary/5' : ''}>
                                                            {hasPermission('questionnaires_manage') && (
                                                                <TableCell>
                                                                    <Checkbox
                                                                        checked={selectedQuestions.has(q.questionId)}
                                                                        onCheckedChange={() => toggleSelectQuestion(q.questionId)}
                                                                        aria-label={`Select question ${idx + 1}`}
                                                                    />
                                                                </TableCell>
                                                            )}
                                                            <TableCell>{idx + 1}</TableCell>
                                                            <TableCell>
                                                                <div className="font-medium">{q.text}</div>
                                                                {q.isRequired && (
                                                                    <Badge variant="outline" className="mt-1 text-xs border-red-200 text-red-600 bg-red-50">
                                                                        Required
                                                                    </Badge>
                                                                )}
                                                            </TableCell>
                                                            <TableCell>
                                                                <Badge variant="secondary" className="font-normal">
                                                                    {q.type}
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell>{q.category}</TableCell>
                                                            <TableCell>{q.category}</TableCell>
                                                            <TableCell>
                                                                {q.isScored ? (
                                                                    <Badge variant="secondary" className="bg-blue-50 text-blue-700 hover:bg-blue-100">
                                                                        Score: {q.weight}
                                                                    </Badge>
                                                                ) : (
                                                                    <span className="text-muted-foreground text-xs italic">Not Scored</span>
                                                                )}
                                                            </TableCell>
                                                            <TableCell className="text-right">
                                                                {hasPermission('questionnaires_manage') && (
                                                                    <div className="flex justify-end gap-1">
                                                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-primary" onClick={() => openModal(q)}>
                                                                            <Edit2 className="h-4 w-4" />
                                                                        </Button>
                                                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => handleDeleteQuestion(q.questionId)}>
                                                                            <Trash2 className="h-4 w-4" />
                                                                        </Button>
                                                                    </div>
                                                                )}
                                                            </TableCell>
                                                        </TableRow>
                                                    ))
                                                )}
                                            </TableBody>
                                        </Table>
                                    </CardContent>
                                </Card>
                            </TabsContent>

                            <TabsContent value="trigger-rules" className="mt-6">
                                {questionnaire.usageType === 'Inherent' ? (
                                    <TriggerRulesBuilder
                                        questionnaireId={questionnaire._id}
                                        questions={questionnaire.questions}
                                        triggerRules={questionnaire.triggerRules || []}
                                        onSave={(rules) => {
                                            setQuestionnaire({ ...questionnaire, triggerRules: rules });
                                        }}
                                    />
                                ) : (
                                    <Card>
                                        <CardContent className="p-12 text-center">
                                            <TypographyMuted>
                                                Trigger rules are only available for Inherent Risk Questionnaires.
                                            </TypographyMuted>
                                        </CardContent>
                                    </Card>
                                )}
                            </TabsContent>
                        </Tabs>

                        {/* Question Dialog */}
                        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                            <DialogContent className="max-w-2xl">
                                <DialogHeader>
                                    <DialogTitle>{currentQuestion ? 'Edit Question' : 'Add New Question'}</DialogTitle>
                                </DialogHeader>
                                <div className="py-4 space-y-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="text">Question Text <span className="text-destructive">*</span></Label>
                                        <textarea
                                            className={`flex min-h-[80px] w-full rounded-md border bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${formErrors.text ? 'border-destructive' : 'border-input'}`}
                                            name="text"
                                            id="text"
                                            rows={2}
                                            value={qForm.text}
                                            onChange={(e) => { handleQChange(e); if (formErrors.text) setFormErrors(prev => { const { text, ...rest } = prev; return rest; }); }}
                                            placeholder="Enter your question here..."
                                        />
                                        {formErrors.text && <p className="text-xs text-destructive">{formErrors.text}</p>}
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="type">Response Type <span className="text-destructive">*</span></Label>
                                            <Select value={qForm.type} onValueChange={(val: string) => { handleSelectChange('type', val); if (formErrors.type) setFormErrors(prev => { const { type, ...rest } = prev; return rest; }); }}>
                                                <SelectTrigger className={formErrors.type ? 'border-destructive' : ''}>
                                                    <SelectValue placeholder="Select type" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {questionnaire?.usageType === 'Inherent' ? (
                                                        <>
                                                            <SelectItem value="Yes/No/NA">Yes / No / N/A</SelectItem>
                                                            <SelectItem value="Yes/No">Yes / No (Legacy)</SelectItem>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <SelectItem value="Yes/No">Yes / No</SelectItem>
                                                            <SelectItem value="Free Text">Free Text</SelectItem>
                                                            <SelectItem value="Single-Select">Single Select</SelectItem>
                                                            <SelectItem value="Multiple-Select">Multiple Select</SelectItem>
                                                            <SelectItem value="Numeric">Numeric</SelectItem>
                                                            <SelectItem value="Date">Date</SelectItem>
                                                            <SelectItem value="File Upload">File Upload</SelectItem>
                                                        </>
                                                    )}
                                                </SelectContent>
                                            </Select>
                                            {formErrors.type && <p className="text-xs text-destructive">{formErrors.type}</p>}
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="category">Category <span className="text-destructive">*</span></Label>
                                            <Input
                                                id="category"
                                                name="category"
                                                value={qForm.category}
                                                onChange={(e) => { handleQChange(e); if (formErrors.category) setFormErrors(prev => { const { category, ...rest } = prev; return rest; }); }}
                                                list="categories"
                                                className={formErrors.category ? 'border-destructive' : ''}
                                            />
                                            <datalist id="categories">
                                                <option value="General" />
                                                <option value="Security" />
                                                <option value="Compliance" />
                                                <option value="Privacy" />
                                            </datalist>
                                            {formErrors.category && <p className="text-xs text-destructive">{formErrors.category}</p>}
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="securityDomain">Security Domain</Label>
                                            <Select value={qForm.securityDomainId || '__none__'} onValueChange={(v) => setQForm({ ...qForm, securityDomainId: v === '__none__' ? '' : v })}>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Select domain..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="__none__">No Domain</SelectItem>
                                                    {securityDomains.map(d => (
                                                        <SelectItem key={d._id} value={d._id}>{d.name}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <p className="text-xs text-muted-foreground">Used for Trust Card domain grouping</p>
                                        </div>
                                    </div>

                                    {(qForm.type === 'Single-Select' || qForm.type === 'Multiple-Select') && (
                                        <div className={`space-y-2 p-3 bg-muted/40 rounded-md border ${formErrors.options ? 'border-destructive' : ''}`}>
                                            <Label>Answer Options <span className="text-destructive">*</span></Label>
                                            <div className="flex gap-2">
                                                <Input
                                                    placeholder="Option Label (e.g. ISO 27001)"
                                                    value={optionText}
                                                    onChange={(e) => setOptionText(e.target.value)}
                                                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addOption())}
                                                />
                                                <Button variant="secondary" onClick={addOption}>Add</Button>
                                            </div>
                                            <div className="flex flex-wrap gap-2 mt-2">
                                                {qForm.options.map((opt, i) => (
                                                    <Badge key={i} variant="secondary" className="flex items-center gap-1 bg-background border pl-2 pr-1 py-1">
                                                        {opt.label}
                                                        <button onClick={() => removeOption(i)} className="text-muted-foreground hover:text-destructive p-0.5 rounded-full">
                                                            <X className="h-3 w-3" />
                                                        </button>
                                                    </Badge>
                                                ))}
                                            </div>
                                            {formErrors.options && <p className="text-xs text-destructive">{formErrors.options}</p>}
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                                        <div className="space-y-4">
                                            <div className="flex items-center gap-2">
                                                <Switch
                                                    id="scored-switch"
                                                    checked={qForm.isScored}
                                                    onCheckedChange={(checked) => setQForm({ ...qForm, isScored: checked })}
                                                />
                                                <Label htmlFor="scored-switch">Include in Inherent Risk Score?</Label>
                                            </div>

                                            {qForm.isScored && (
                                                <div className="space-y-2">
                                                    <Label htmlFor="weight">Inherent Risk Score (1-10)</Label>
                                                    <Select
                                                        value={qForm.weight.toString()}
                                                        onValueChange={(val) => setQForm({ ...qForm, weight: parseInt(val) })}
                                                    >
                                                        <SelectTrigger>
                                                            <SelectValue placeholder="Select Risk Score" />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((w) => (
                                                                <SelectItem key={w} value={w.toString()}>
                                                                    <div className="flex items-center gap-2">
                                                                        <span>{w} {w <= 3 ? '- Low' : w <= 5 ? '- Medium' : w <= 7 ? '- High' : '- Critical'}</span>
                                                                    </div>
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                            )}
                                        </div>
                                        <div className="space-y-2 pb-2">
                                            <div className="flex items-center gap-2">
                                                <Switch
                                                    id="required-switch"
                                                    checked={qForm.isRequired}
                                                    onCheckedChange={handleSwitchChange}
                                                />
                                                <Label htmlFor="required-switch">Required Answer</Label>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-3 p-3 bg-muted/20 rounded-md border">
                                        <div className="flex items-center gap-2 text-primary">
                                            <Info className="h-4 w-4" />
                                            <TypographyH4 className="text-sm font-semibold">Conditional Logic (Skip Logic)</TypographyH4>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                            <div className="space-y-1">
                                                <Label className="text-xs text-muted-foreground">Show only if Question:</Label>
                                                <Select
                                                    value={qForm.conditionalLogic.triggerQuestionId}
                                                    onValueChange={(val: string) => handleLogicChange('triggerQuestionId', val)}
                                                >
                                                    <SelectTrigger className="h-8 text-sm">
                                                        <SelectValue placeholder="-- Always Show --" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="always_show_sentinel">-- Always Show --</SelectItem>
                                                        {questionnaire?.questions
                                                            .filter(q => !currentQuestion || q.questionId !== currentQuestion.questionId)
                                                            .map(q => (
                                                                <SelectItem key={q.questionId} value={q.questionId}>
                                                                    {q.text.substring(0, 20)}...
                                                                </SelectItem>
                                                            ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            {qForm.conditionalLogic.triggerQuestionId && qForm.conditionalLogic.triggerQuestionId !== 'always_show_sentinel' && (
                                                <>
                                                    <div className="space-y-1">
                                                        <Label className="text-xs text-muted-foreground">Operator:</Label>
                                                        <Select
                                                            value={qForm.conditionalLogic.triggerOperator}
                                                            onValueChange={(val: string) => handleLogicChange('triggerOperator', val)}
                                                        >
                                                            <SelectTrigger className="h-8 text-sm">
                                                                <SelectValue />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="equals">Equals</SelectItem>
                                                                <SelectItem value="not_equals">Does Not Equal</SelectItem>
                                                                <SelectItem value="contains">Contains</SelectItem>
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="space-y-1">
                                                        <Label className="text-xs text-muted-foreground">Value:</Label>
                                                        <Input
                                                            className="h-8 text-sm"
                                                            type="text"
                                                            value={qForm.conditionalLogic.triggerValue}
                                                            onChange={(e) => handleLogicChange('triggerValue', e.target.value)}
                                                            placeholder="Value (e.g. Yes)"
                                                        />
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <DialogFooter>
                                    <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                                    <Button onClick={handleSaveQuestion}>
                                        <Save className="mr-2 h-4 w-4" /> Save Question
                                    </Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>

                        <ConfirmationModal
                            show={deleteConfirmation.show}
                            onHide={() => setDeleteConfirmation({ show: false, questionId: null })}
                            onConfirm={confirmDeleteQuestion}
                            title="Delete Question"
                            message="Are you sure you want to delete this question? This action cannot be undone."
                            variant="danger"
                            confirmText="Delete"
                        />

                        <ConfirmationModal
                            show={bulkDeleteConfirmation}
                            onHide={() => setBulkDeleteConfirmation(false)}
                            onConfirm={confirmBulkDelete}
                            title="Delete Selected Questions"
                            message={`Are you sure you want to delete ${selectedQuestions.size} selected question(s)? This action cannot be undone.`}
                            variant="danger"
                            confirmText={`Delete ${selectedQuestions.size} Question(s)`}
                        />
                    </div>

                </VStack>
            </Container>
        </div>
    );
};

export default QuestionnaireDetail;
