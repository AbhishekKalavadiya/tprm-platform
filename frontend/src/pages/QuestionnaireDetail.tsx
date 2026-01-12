import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Edit2, Trash2, Save, X, Info } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Questionnaire, Question, QuestionOption } from '../types';

import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Label } from '../components/ui/label';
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

interface QuestionFormData {
    text: string;
    type: string;
    isRequired: boolean;
    weight: number;
    category: string;
    options: QuestionOption[];
    conditionalLogic: {
        triggerQuestionId: string;
        triggerOperator: string;
        triggerValue: string;
    };
}

const QuestionnaireDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { hasRole } = useAuth();

    const [questionnaire, setQuestionnaire] = useState<Questionnaire | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');
    const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false);
    const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null); // For editing

    // Question Form State
    const [qForm, setQForm] = useState<QuestionFormData>({
        text: '', type: 'Yes/No', isRequired: true, weight: 1, category: 'General', options: [],
        conditionalLogic: { triggerQuestionId: '', triggerOperator: 'equals', triggerValue: '' }
    });
    const [optionText, setOptionText] = useState<string>('');
    const [activeTab, setActiveTab] = useState<string>('questions');
    const isConditionalLogicEnabled = !!(qForm.conditionalLogic && qForm.conditionalLogic.triggerQuestionId);


    const fetchQuestionnaire = async () => {
        try {
            setLoading(true);
            const res = await api.get(`/questionnaires/${id}`);
            if (res.data.success) {
                setQuestionnaire(res.data.data.questionnaire);
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to load questionnaire');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchQuestionnaire(); }, [id]);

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
                weight: question.weight || 1,
                category: question.category || 'General',
                options: question.options || [],
                conditionalLogic: question.conditionalLogic || { triggerQuestionId: '', triggerOperator: 'equals', triggerValue: '' }
            });
        } else {
            setCurrentQuestion(null);
            setQForm({
                text: '', type: 'Yes/No', isRequired: true, weight: 1, category: 'General', options: [],
                conditionalLogic: { triggerQuestionId: '', triggerOperator: 'equals', triggerValue: '' }
            });
        }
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
        if (!qForm.text) return alert('Question text is required');
        if (!questionnaire) return;

        try {
            let updatedQuestions = [...questionnaire.questions];

            // Clean up conditional logic if not enabled
            const finalQForm = { ...qForm };
            if (!isConditionalLogicEnabled) {
                finalQForm.conditionalLogic = { triggerQuestionId: '', triggerOperator: 'equals', triggerValue: '' };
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
        } catch (err) {
            console.error(err);
            alert('Failed to save question');
        }
    };

    // Delete Question
    const handleDeleteQuestion = async (qId: string) => {
        if (!window.confirm('Delete this question?')) return;
        if (!questionnaire) return;

        try {
            const updatedQuestions = questionnaire.questions.filter(q => q.questionId !== qId);
            await api.put(`/questionnaires/${id}`, { questions: updatedQuestions });
            setQuestionnaire({ ...questionnaire, questions: updatedQuestions });
        } catch (err) {
            console.error(err);
            alert('Failed to delete question');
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

    return (
        <div className="h-full overflow-auto space-y-6 px-1">
            <div className="mb-4 space-y-4">
                <Button variant="ghost" className="pl-0 text-muted-foreground hover:text-foreground" onClick={() => navigate('/questionnaires')}>
                    <ArrowLeft className="mr-2 h-4 w-4" /> Back to Templates
                </Button>
                <div className="flex justify-between items-start">
                    <div>
                        <TypographyH2 className="border-none pb-0 mb-1">{questionnaire.title}</TypographyH2>
                        <TypographyMuted className="mb-3">{questionnaire.description}</TypographyMuted>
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
                    {hasRole('Administrator', 'Risk Manager') && (
                        <Button onClick={() => openModal()} className="">
                            <Plus className="mr-2 h-4 w-4" /> Add Question
                        </Button>
                    )}
                </div>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid w-full grid-cols-2 max-w-md">
                    <TabsTrigger value="questions">Questions</TabsTrigger>
                    <TabsTrigger value="trigger-rules" disabled={questionnaire.usageType !== 'Inherent'}>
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
                                        <TableHead className="w-[5%]">#</TableHead>
                                        <TableHead className="w-[45%]">Question</TableHead>
                                        <TableHead className="w-[15%]">Type</TableHead>
                                        <TableHead className="w-[10%]">Category</TableHead>
                                        <TableHead className="w-[10%]">Weight</TableHead>
                                        <TableHead className="w-[15%] text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {questionnaire.questions.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="text-center h-24">
                                                <TypographyMuted>No questions added yet.</TypographyMuted>
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        questionnaire.questions.map((q, idx) => (
                                            <TableRow key={q.questionId}>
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
                                                <TableCell>{q.weight}</TableCell>
                                                <TableCell className="text-right">
                                                    {hasRole('Administrator', 'Risk Manager') && (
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
                            <Label htmlFor="text">Question Text *</Label>
                            <textarea
                                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                name="text"
                                id="text"
                                rows={2}
                                value={qForm.text}
                                onChange={handleQChange}
                                placeholder="Enter your question here..."
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="type">Response Type</Label>
                                <Select value={qForm.type} onValueChange={(val: string) => handleSelectChange('type', val)}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Yes/No">Yes / No</SelectItem>
                                        <SelectItem value="Free Text">Free Text</SelectItem>
                                        <SelectItem value="Single-Select">Single Select</SelectItem>
                                        <SelectItem value="Multiple-Select">Multiple Select</SelectItem>
                                        <SelectItem value="Numeric">Numeric</SelectItem>
                                        <SelectItem value="Date">Date</SelectItem>
                                        <SelectItem value="File Upload">File Upload</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="category">Category</Label>
                                <Input
                                    id="category"
                                    name="category"
                                    value={qForm.category}
                                    onChange={handleQChange}
                                    list="categories"
                                />
                                <datalist id="categories">
                                    <option value="General" />
                                    <option value="Security" />
                                    <option value="Compliance" />
                                    <option value="Privacy" />
                                </datalist>
                            </div>
                        </div>

                        {(qForm.type === 'Single-Select' || qForm.type === 'Multiple-Select') && (
                            <div className="space-y-2 p-3 bg-muted/40 rounded-md border">
                                <Label>Answer Options</Label>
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
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                            <div className="space-y-2">
                                <Label htmlFor="weight">Risk Weight (1-5)</Label>
                                <Input
                                    id="weight"
                                    type="number"
                                    name="weight"
                                    value={qForm.weight}
                                    onChange={handleQChange}
                                    min={0}
                                    max={10}
                                />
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
        </div>
    );
};

export default QuestionnaireDetail;
