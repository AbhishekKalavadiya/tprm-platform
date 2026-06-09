
import React, { useState, useEffect, useRef, useMemo } from 'react';
import PageHeader from '../components/PageHeader';
import { useNavigate, Link } from 'react-router-dom';
import { Container, VStack } from '../components/ui/layout';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Plus, Trash2, Upload, Download, Book, Loader2, FileType, ArrowDownAZ, ArrowUpZA, ArrowUpDown, ChevronRight, AlertCircle } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Questionnaire } from '../types';

import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Card, CardContent } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Switch } from '../components/ui/switch';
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
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "../components/ui/dialog";
import { Label } from '../components/ui/label';
import {
    TypographyH2,
    TypographyH3,
    TypographyP,
    TypographyMuted,
    TypographySmall
} from '../components/ui/typography';

import ConfirmationModal from '../components/ConfirmationModal';

interface Template {
    id: string;
    title: string;
    desc: string;
    questions: number;
    type: 'Vendor' | 'Inherent' | 'Offboard';
}

const TEMPLATES: Template[] = [
    { id: 'sig-lite', title: 'SIG Lite', desc: 'Standardized Information Gathering Lite - 91 questions across 19 risk domains for low-to-medium risk vendors.', questions: 91, type: 'Vendor' },
    { id: 'sig-core', title: 'SIG Core', desc: 'Comprehensive security assessment subset with 101 questions for high-risk or critical third parties.', questions: 101, type: 'Vendor' },
    { id: 'iso-27001', title: 'ISO 27001', desc: 'ISO/IEC 27001:2022 Annex A controls readiness assessment with 34 questions.', questions: 34, type: 'Vendor' },
    { id: 'caiq-lite', title: 'CAIQ Lite', desc: 'Cloud Security Alliance Consensus Assessments Initiative Questionnaire for cloud providers.', questions: 16, type: 'Vendor' },
    { id: 'inherent-risk', title: 'Inherent Risk', desc: 'Internal assessment to determine vendor inherent risk level based on data access and criticality.', questions: 16, type: 'Inherent' },
    { id: 'offboard', title: 'Offboard Assessment', desc: 'Offboarding questionnaire for vendors being terminated. Collects exit information and compliance verification.', questions: 10, type: 'Offboard' }
];


interface QuestionnaireFormData {
    title: string;
    description: string;
    type: string;
    estimatedTime: number;
    usageType: 'Inherent' | 'Vendor' | 'Offboard';
}

import { useToast } from '../context/ToastContext';

// ... (existing imports)

const Questionnaires: React.FC = () => {
    const { hasRole, hasPermission } = useAuth();
    const { showToast } = useToast();
    const [questionnaires, setQuestionnaires] = useState<Questionnaire[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');
    const [createError, setCreateError] = useState<string>('');
    const [createFieldErrors, setCreateFieldErrors] = useState<Record<string, string>>({});
    const [templateError, setTemplateError] = useState<string>('');
    const [templateFieldErrors, setTemplateFieldErrors] = useState<Record<string, string>>({});
    const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false);
    const [isImportOpen, setIsImportOpen] = useState<boolean>(false);
    const [importFile, setImportFile] = useState<File | null>(null);
    const [importFormData, setImportFormData] = useState<QuestionnaireFormData>({
        title: '', description: '', type: 'Custom', estimatedTime: 30, usageType: 'Vendor'
    });
    const [sortConfig, setSortConfig] = useState<{ key: string | null, direction: 'asc' | 'desc' | 'none' }>({ key: null, direction: 'none' });
    const [formData, setFormData] = useState<QuestionnaireFormData>({
        title: '', description: '', type: 'Custom', estimatedTime: 30, usageType: 'Vendor'
    });
    const [uploading, setUploading] = useState<boolean>(false);
    const [importErrors, setImportErrors] = useState<string[]>([]);
    const [showTemplateModal, setShowTemplateModal] = useState<boolean>(false);
    const [isTemplateConfigOpen, setIsTemplateConfigOpen] = useState<boolean>(false);
    const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
    const [templateFormData, setTemplateFormData] = useState<QuestionnaireFormData>({
        title: '', description: '', type: 'Custom', estimatedTime: 30, usageType: 'Vendor'
    });
    const [filterStatus, setFilterStatus] = useState<string>('active'); // 'active' or 'all'
    const [deleteConfirmation, setDeleteConfirmation] = useState<{ show: boolean, id: string | null }>({ show: false, id: null });
    const fileInputRef = useRef<HTMLInputElement>(null);


    // Fetch questionnaires
    const fetchQuestionnaires = async () => {
        try {
            setLoading(true);
            let url = '/questionnaires';
            if (filterStatus === 'active') url += '?isActive=true';

            const response = await api.get(url);
            setQuestionnaires(response.data.data.questionnaires);
        } catch (err) {
            setError('Failed to load questionnaires');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchQuestionnaires(); }, [filterStatus]);

    const sortedQuestionnaires = useMemo(() => {
        if (sortConfig.direction === 'none' || !sortConfig.key) return questionnaires;

        return [...questionnaires].sort((a, b) => {
            let valA = '';
            let valB = '';

            switch (sortConfig.key) {
                case 'title':
                    valA = a.title || '';
                    valB = b.title || '';
                    break;
                case 'type':
                    valA = a.type || '';
                    valB = b.type || '';
                    break;
                case 'status':
                    valA = a.isActive ? 'Active' : 'Inactive';
                    valB = b.isActive ? 'Active' : 'Inactive';
                    break;
                case 'version':
                    valA = (a.version || 0).toString();
                    valB = (b.version || 0).toString();
                    break;
                case 'questions':
                    valA = (a.questions?.length || 0).toString().padStart(10, '0');
                    valB = (b.questions?.length || 0).toString().padStart(10, '0');
                    break;
                case 'estTime':
                    valA = (a.estimatedTime || 0).toString().padStart(10, '0');
                    valB = (b.estimatedTime || 0).toString().padStart(10, '0');
                    break;
                default:
                    return 0;
            }

            if (sortConfig.direction === 'asc') {
                return valA.localeCompare(valB);
            } else {
                return valB.localeCompare(valA);
            }
        });
    }, [questionnaires, sortConfig]);

    const handleSort = (key: string) => {
        setSortConfig(prev => {
            if (prev.key !== key) return { key, direction: 'asc' };
            if (prev.direction === 'asc') return { key, direction: 'desc' };
            if (prev.direction === 'desc') return { key, direction: 'none' };
            return { key, direction: 'asc' };
        });
    };

    const SortIcon = ({ columnKey }: { columnKey: string }) => {
        if (sortConfig.key !== columnKey || sortConfig.direction === 'none') {
            return <ArrowUpDown className="h-4 w-4 opacity-30" />;
        }
        return sortConfig.direction === 'asc' ? <ArrowDownAZ className="h-4 w-4 text-primary" /> : <ArrowUpZA className="h-4 w-4 text-primary" />;
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
        if (createFieldErrors[e.target.name]) {
            setCreateFieldErrors(prev => {
                const next = { ...prev };
                delete next[e.target.name];
                return next;
            });
        }
    };

    const handleSelectChange = (name: string, value: string) => {
        setFormData({ ...formData, [name]: value });
        if (createFieldErrors[name]) {
            setCreateFieldErrors(prev => {
                const next = { ...prev };
                delete next[name];
                return next;
            });
        }
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setCreateError('');
        setCreateFieldErrors({});
        try {
            // Create with sample questions
            const newQuestionnaire = {
                ...formData,
                questions: [
                    { questionId: 'Q1', text: 'Does your organization have a formal security policy?', type: 'Yes/No', isRequired: true, category: 'General', weight: 3 },
                    { questionId: 'Q2', text: 'Describe your data protection measures', type: 'Free Text', isRequired: true, category: 'Data Security', weight: 4 },
                    {
                        questionId: 'Q3', text: 'What certifications do you hold?', type: 'Multiple-Select', isRequired: false, category: 'Compliance', weight: 2,
                        options: [
                            { value: 'soc2', label: 'SOC 2' },
                            { value: 'iso27001', label: 'ISO 27001' },
                            { value: 'hipaa', label: 'HIPAA' },
                            { value: 'pci', label: 'PCI DSS' }
                        ]
                    }
                ],
                categories: [
                    { name: 'General', order: 1 },
                    { name: 'Data Security', order: 2 },
                    { name: 'Compliance', order: 3 }
                ]
            };
            await api.post('/questionnaires', newQuestionnaire);
            setIsDialogOpen(false);
            fetchQuestionnaires();
        } catch (err: any) {
            console.error('Create questionnaire error:', err);
            const responseData = err.response?.data;
            if (responseData?.errors && Array.isArray(responseData.errors)) {
                const errorsMap: Record<string, string> = {};
                responseData.errors.forEach((e: any) => {
                    errorsMap[e.field] = e.message;
                });
                setCreateFieldErrors(errorsMap);
                setCreateError(responseData.message || 'Validation Error');
            } else {
                setCreateError(responseData?.message || 'Failed to create questionnaire');
            }
        }
    };

    const handleDelete = (id: string) => {
        setDeleteConfirmation({ show: true, id });
    };

    const confirmDelete = async () => {
        if (!deleteConfirmation.id) return;
        try {
            await api.delete(`/questionnaires/${deleteConfirmation.id}`);
            fetchQuestionnaires(); // Refresh list to remove it
            setDeleteConfirmation({ show: false, id: null });
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to delete questionnaire');
            setDeleteConfirmation({ show: false, id: null });
        }
    };

    const handleStatusToggle = async (id: string, currentStatus: boolean) => {
        try {
            await api.put(`/questionnaires/${id}/status`, { isActive: !currentStatus });
            // Optimistic update
            setQuestionnaires(prev => prev.map(q => q._id === id ? { ...q, isActive: !currentStatus } : q));
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to update status');
            fetchQuestionnaires(); // Revert on error
        }
    };

    const handleSetDefault = async (id: string) => {
        try {
            await api.put(`/questionnaires/${id}/set-default`);
            fetchQuestionnaires(); // Refresh to show updated default badges
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to set as default');
        }
    };

    // Handle File Import
    const handleImportClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Store the file and open the import configuration modal
        setImportFile(file);
        setImportFormData({
            title: file.name.replace(/\.[^/.]+$/, ""), // Use filename without extension as default title
            description: '',
            type: 'Custom',
            estimatedTime: 30,
            usageType: 'Vendor'
        });
        setIsImportOpen(true);
        e.target.value = ''; // Reset input for future selections
    };

    const handleImportSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!importFile) return;

        try {
            setUploading(true);
            setImportErrors([]);
            const formDataPayload = new FormData();
            formDataPayload.append('file', importFile);
            formDataPayload.append('title', importFormData.title);
            formDataPayload.append('description', importFormData.description);
            formDataPayload.append('type', importFormData.type);
            formDataPayload.append('usageType', importFormData.usageType);
            formDataPayload.append('estimatedTime', importFormData.estimatedTime.toString());

            await api.post('/questionnaires/import', formDataPayload);

            setIsImportOpen(false);
            setImportFile(null);
            setImportErrors([]);
            fetchQuestionnaires();
            showToast('Questionnaire imported successfully!', 'success');
        } catch (err: any) {
            console.error(err);
            const responseErrors = err.response?.data?.errors;
            if (responseErrors && Array.isArray(responseErrors)) {
                setImportErrors(responseErrors);
            } else {
                setImportErrors([err.response?.data?.message || 'Failed to import questionnaire']);
            }
            showToast(err.response?.data?.message || 'Failed to import questionnaire', 'error');
        } finally {
            setUploading(false);
        }
    };

    const handleImportChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setImportFormData(prev => ({
            ...prev,
            [name]: name === 'estimatedTime' ? parseInt(value) || 0 : value
        }));
    };

    const handleImportSelectChange = (name: string, value: string) => {
        setImportFormData(prev => ({ ...prev, [name]: value }));
    };

    // Download Sample Template
    const downloadSample = () => {
        const headers = ['Question Text', 'Type', 'Required', 'Is Scored', 'Category', 'Weight', 'Options', 'Help Text'];
        const sampleRows = [
            ['Do you have a documented Information Security Policy?', 'Yes/No', 'Yes', 'Yes', 'Governance', '3', '', 'Vendor assessment example'],
            ['Does the vendor have access to Sensitive PII?', 'Yes/No/NA', 'Yes', 'Yes', 'Data Sensitivity', '9', '', 'Inherent Risk example (Yes/No/NA only)'],
            ['What encryption standards do you use for data at rest?', 'Free Text', 'Yes', 'No', 'Data Protection', '2', '', 'Open-ended question, not scored'],
            ['Does the vendor host data outside the US/EU?', 'Yes/No/NA', 'Yes', 'Yes', 'Geography', '5', '', 'Inherent Risk example'],
            ['Select all applicable compliance certifications', 'Multiple-Select', 'No', 'Yes', 'Compliance', '1', 'SOC2, ISO27001, PCI-DSS, HIPAA', 'Comma-separated options'],
            ['What is your primary hosting provider?', 'Single-Select', 'Yes', 'Yes', 'Infrastructure', '2', 'AWS, Azure, GCP, On-Premise, Other', 'Single choice dropdown'],
            ['When was your last penetration test?', 'Date', 'Yes', 'No', 'Security', '1', '', 'Date field example'],
            ['How many security staff do you employ?', 'Numeric', 'No', 'No', 'Security', '1', '', 'Numeric field example'],
            ['Upload your SOC 2 report', 'File Upload', 'No', 'No', 'Compliance', '1', '', 'File attachment example'],
        ];

        // Instructions sheet
        const instructionRows = [
            ['Column', 'Description', 'Required', 'Notes'],
            ['Question Text', 'The question to ask the vendor', 'Yes', 'Max 2000 characters'],
            ['Type', 'Response type for the question', 'Yes', 'Valid: Yes/No, Yes/No/NA, Free Text, Single-Select, Multiple-Select, Numeric, Date, File Upload'],
            ['Required', 'Whether answer is mandatory', 'No', 'Yes or No (defaults to Yes)'],
            ['Is Scored', 'Include in risk scoring', 'No', 'Yes or No (defaults to Yes)'],
            ['Category', 'Question grouping category', 'No', 'Defaults to "General"'],
            ['Weight', 'Risk weight / score', 'No', 'Defaults to 1. For Inherent Risk: must be 1-10'],
            ['Options', 'Choices for Select types', 'Conditional', 'Comma-separated values (e.g. "SOC2, ISO27001"). Required for Single-Select and Multiple-Select'],
            ['Help Text', 'Guidance shown to respondent', 'No', 'Max 500 characters'],
            ['', '', '', ''],
            ['INHERENT RISK RULES', '', '', ''],
            ['When importing as "Inherent Risk" usage type:', '', '', ''],
            ['  - Type MUST be "Yes/No/NA" (all other types will be rejected)', '', '', ''],
            ['  - Weight MUST be between 1 and 10', '', '', ''],
        ];

        const wsTemplate = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
        wsTemplate['!cols'] = [
            { wch: 55 },  // Question Text
            { wch: 18 },  // Type
            { wch: 10 },  // Required
            { wch: 10 },  // Is Scored
            { wch: 18 },  // Category
            { wch: 8 },   // Weight
            { wch: 45 },  // Options
            { wch: 45 },  // Help Text
        ];

        const wsInstructions = XLSX.utils.aoa_to_sheet(instructionRows);
        wsInstructions['!cols'] = [
            { wch: 25 },
            { wch: 50 },
            { wch: 12 },
            { wch: 70 },
        ];

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, wsTemplate, "Template");
        XLSX.utils.book_append_sheet(wb, wsInstructions, "Instructions");
        XLSX.writeFile(wb, "Questionnaire_Import_Template.xlsx");
    };

    const handleTemplateSelect = (templateId: string) => {
        const template = TEMPLATES.find(t => t.id === templateId);
        if (!template) return;

        setSelectedTemplateId(templateId);
        setTemplateError('');
        setTemplateFieldErrors({});
        setTemplateFormData({
            title: template.title,
            description: template.desc,
            type: template.type, // Map template ID to type if needed, or just use 'Custom'
            estimatedTime: 30, // Default or from template
            usageType: template.type as 'Inherent' | 'Vendor' | 'Offboard'
        });
        setIsTemplateConfigOpen(true);
        setShowTemplateModal(false);
    };

    const handleTemplateConfigChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setTemplateFormData(prev => ({
            ...prev,
            [name]: name === 'estimatedTime' ? parseInt(value) || 0 : value
        }));
        if (templateFieldErrors[name]) {
            setTemplateFieldErrors(prev => {
                const next = { ...prev };
                delete next[name];
                return next;
            });
        }
    };

    const handleTemplateSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedTemplateId) return;
        setTemplateError('');
        setTemplateFieldErrors({});

        try {
            await api.post('/questionnaires/from-template', {
                templateId: selectedTemplateId,
                ...templateFormData
            });
            setIsTemplateConfigOpen(false);
            setSelectedTemplateId(null);
            fetchQuestionnaires();
            showToast('Questionnaire created from template successfully!', 'success');
        } catch (err: any) {
            console.error('Create from template error:', err);
            const responseData = err.response?.data;
            if (responseData?.errors && Array.isArray(responseData.errors)) {
                const errorsMap: Record<string, string> = {};
                responseData.errors.forEach((e: any) => {
                    errorsMap[e.field] = e.message;
                });
                setTemplateFieldErrors(errorsMap);
                setTemplateError(responseData.message || 'Validation Error');
            } else {
                setTemplateError(responseData?.message || 'Failed to create from template');
            }
        }
    };

    const handleOpenCreateModal = () => {
        setCreateError('');
        setCreateFieldErrors({});
        setFormData({
            title: '', description: '', type: 'Custom', estimatedTime: 30, usageType: 'Vendor'
        });
        setIsDialogOpen(true);
    };

    return (
        <div className="h-full flex flex-col bg-slate-50 dark:bg-slate-900/50">
            <Container className="py-6 flex-1 flex flex-col min-h-0">
                <VStack gap={6} className="flex-1 min-h-0">
                    <div className="flex flex-col gap-4">
                        <PageHeader
                            title="Questionnaire Templates"
                            subtitle="Manage and organize your assessment templates"
                            breadcrumbs={[{ label: 'Home', href: '/dashboard' }, { label: 'Questionnaires' }]}
                            actions={
                                <div className="flex items-center gap-2">
                                    <Select value={filterStatus} onValueChange={setFilterStatus}>
                                        <SelectTrigger className="w-[140px] h-9">
                                            <SelectValue placeholder="Status" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="active">Active Only</SelectItem>
                                            <SelectItem value="all">Show All</SelectItem>
                                        </SelectContent>
                                    </Select>

                                    {hasPermission('questionnaires_manage') && (
                                        <>
                                            <input
                                                type="file"
                                                ref={fileInputRef}
                                                style={{ display: 'none' }}
                                                accept=".xlsx, .xls"
                                                onChange={handleFileChange}
                                            />

                                            <Button variant="outline" size="sm" onClick={() => setShowTemplateModal(true)}>
                                                <Book className="mr-2 h-4 w-4" />Library
                                            </Button>

                                            <Button variant="outline" size="sm" onClick={downloadSample} title="Download Sample Excel">
                                                <Download className="mr-2 h-4 w-4" />Sample
                                            </Button>

                                            <Button variant="outline" size="sm" onClick={handleImportClick} disabled={uploading}>
                                                {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                                                Import
                                            </Button>

                                            <Button size="sm" onClick={handleOpenCreateModal}>
                                                <Plus className="mr-2 h-4 w-4" />New
                                            </Button>
                                        </>
                                    )}
                                </div>
                            }
                        />
                    </div>

                    <div className="flex-1 overflow-hidden pb-6 flex flex-col min-h-0 space-y-6">

                        {error && (
                            <div className="bg-destructive/15 text-destructive p-3 rounded-md border border-destructive/20 text-sm font-medium">
                                {error}
                            </div>
                        )}

                        {/* Content area: Table should take remaining space and be scrollable */}
                        <Card className="flex-1 overflow-hidden flex flex-col min-h-0">
                            <CardContent className="p-0 flex-1 overflow-auto relative">
                                <Table>
                                    <TableHeader className="sticky top-0 bg-background z-10 shadow-sm">
                                        <TableRow>
                                            <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('title')}>
                                                <div className="flex items-center gap-1">
                                                    Title
                                                    <SortIcon columnKey="title" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('type')}>
                                                <div className="flex items-center gap-1">
                                                    Type
                                                    <SortIcon columnKey="type" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('version')}>
                                                <div className="flex items-center gap-1">
                                                    Version
                                                    <SortIcon columnKey="version" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('questions')}>
                                                <div className="flex items-center gap-1">
                                                    Questions
                                                    <SortIcon columnKey="questions" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('estTime')}>
                                                <div className="flex items-center gap-1">
                                                    Est. Time
                                                    <SortIcon columnKey="estTime" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="cursor-pointer hover:text-primary transition-colors select-none" onClick={() => handleSort('status')}>
                                                <div className="flex items-center gap-1">
                                                    Status
                                                    <SortIcon columnKey="status" />
                                                </div>
                                            </TableHead>
                                            <TableHead className="text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {loading ? (
                                            <TableRow>
                                                <TableCell colSpan={7} className="h-24 text-center">
                                                    <div className="flex justify-center items-center">
                                                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ) : questionnaires.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={7} className="h-24 text-center">
                                                    <TypographyMuted>No questionnaires found</TypographyMuted>
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            sortedQuestionnaires.map(q => (
                                                <TableRow key={q._id}>
                                                    <TableCell>
                                                        <div className="flex flex-col">
                                                            <div className="flex items-center gap-2">
                                                                <Link to={`/questionnaires/${q._id}`} className="font-medium text-primary hover:underline">
                                                                    {q.title}
                                                                </Link>
                                                                {q.isDefault && (
                                                                    <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200">
                                                                        Default
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            {q.description && (
                                                                <span className="text-xs text-muted-foreground truncate w-64">
                                                                    {q.description}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant="secondary" className="bg-blue-50 text-blue-700 hover:bg-blue-50">
                                                            {q.type}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-muted-foreground">{q.version}</TableCell>
                                                    <TableCell>{q.questions?.length || 0} questions</TableCell>
                                                    <TableCell>{q.estimatedTime} min</TableCell>
                                                    <TableCell>
                                                        <div className="flex items-center gap-2">
                                                            <Switch
                                                                checked={q.isActive}
                                                                onCheckedChange={() => handleStatusToggle(q._id, q.isActive || false)}
                                                                disabled={!hasPermission('questionnaires_manage')}
                                                            />
                                                            <span className="text-xs text-muted-foreground">{q.isActive ? 'Active' : 'Inactive'}</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <div className="flex items-center justify-end gap-1">
                                                            {hasPermission('questionnaires_manage') && !q.isDefault && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    className="h-7 text-xs"
                                                                    onClick={() => handleSetDefault(q._id)}
                                                                    title="Set as default for this type"
                                                                >
                                                                    Set Default
                                                                </Button>
                                                            )}
                                                            {hasPermission('questionnaires_manage') && (
                                                                <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => handleDelete(q._id)}>
                                                                    <Trash2 className="h-4 w-4" />
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>

                        {/* New Questionnaire Dialog */}
                        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Create New Questionnaire</DialogTitle>
                                    <DialogDescription>
                                        Create a new blank template. Sample questions will be added automatically.
                                    </DialogDescription>
                                </DialogHeader>
                                <form onSubmit={handleCreate} className="space-y-4 py-4">
                                    {createError && (
                                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm flex items-center gap-2">
                                            <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
                                            <span>{createError}</span>
                                        </div>
                                    )}
                                    <div className="space-y-2">
                                        <Label htmlFor="title" className={createFieldErrors.title ? 'text-red-500' : ''}>Title *</Label>
                                        <Input
                                            id="title"
                                            name="title"
                                            value={formData.title}
                                            onChange={handleChange}
                                            required
                                            placeholder="e.g., Security Assessment Questionnaire"
                                            className={createFieldErrors.title ? 'border-red-500 focus-visible:ring-red-500' : ''}
                                        />
                                        {createFieldErrors.title && <p className="text-xs text-red-500 mt-1">{createFieldErrors.title}</p>}
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="description">Description</Label>
                                        <textarea
                                            className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                            name="description"
                                            value={formData.description}
                                            onChange={handleChange}
                                            rows={2}
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="type">Type</Label>
                                            <Select value={formData.type} onValueChange={(val: string) => handleSelectChange('type', val)}>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Select Type" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="SIG Lite">SIG Lite</SelectItem>
                                                    <SelectItem value="SIG Core">SIG Core</SelectItem>
                                                    <SelectItem value="Security Assessment">Security Assessment</SelectItem>
                                                    <SelectItem value="Privacy Assessment">Privacy Assessment</SelectItem>
                                                    <SelectItem value="Compliance Review">Compliance Review</SelectItem>
                                                    <SelectItem value="Due Diligence">Due Diligence</SelectItem>
                                                    <SelectItem value="Custom">Custom</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="usageType">Usage Type</Label>
                                            <Select value={formData.usageType} onValueChange={(val: 'Inherent' | 'Vendor' | 'Offboard') => handleSelectChange('usageType', val)}>
                                                <SelectTrigger>
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="Vendor">Vendor Assessment</SelectItem>
                                                    <SelectItem value="Inherent">Inherent Risk</SelectItem>
                                                    <SelectItem value="Offboard">Offboard Assessment</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="estimatedTime" className={createFieldErrors.estimatedTime ? 'text-red-500' : ''}>Est. Time (min)</Label>
                                            <Input
                                                id="estimatedTime"
                                                type="number"
                                                name="estimatedTime"
                                                value={formData.estimatedTime}
                                                onChange={handleChange}
                                                min={5}
                                                className={createFieldErrors.estimatedTime ? 'border-red-500 focus-visible:ring-red-500' : ''}
                                            />
                                            {createFieldErrors.estimatedTime && <p className="text-xs text-red-500 mt-1">{createFieldErrors.estimatedTime}</p>}
                                        </div>
                                    </div>
                                    <div className="bg-blue-50 text-blue-700 p-3 rounded-md text-sm border border-blue-100 flex items-center gap-2">
                                        <FileType className="h-4 w-4" />
                                        Sample questions will be added. You can edit them after creation.
                                    </div>

                                    <DialogFooter>
                                        <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                                        <Button type="submit">Create</Button>
                                    </DialogFooter>
                                </form>
                            </DialogContent>
                        </Dialog>

                        {/* Template Library Dialog */}
                        <Dialog open={showTemplateModal} onOpenChange={setShowTemplateModal}>
                            <DialogContent className="max-w-5xl max-h-[85vh] overflow-y-auto">
                                <DialogHeader>
                                    <DialogTitle>Standard Template Library</DialogTitle>
                                    <DialogDescription>
                                        Choose from industry-standard questionnaire templates based on SIG, ISO 27001, and CAIQ frameworks.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 py-4">
                                    {TEMPLATES.map(t => (
                                        <Card key={t.id} className="cursor-pointer hover:border-primary hover:shadow-md transition-all">
                                            <CardContent className="p-4 flex flex-col h-full">
                                                <div className="flex items-start justify-between mb-3">
                                                    <div className="text-primary bg-primary/10 w-fit p-2 rounded-lg">
                                                        <Book className="h-6 w-6" />
                                                    </div>
                                                    <Badge variant={t.type === 'Vendor' ? 'default' : 'secondary'} className="text-xs">
                                                        {t.type}
                                                    </Badge>
                                                </div>
                                                <TypographyH3 className="text-base font-semibold mb-1">{t.title}</TypographyH3>
                                                <TypographyMuted className="text-sm mb-3 flex-grow">{t.desc}</TypographyMuted>
                                                <div className="flex items-center justify-between mt-auto">
                                                    <TypographySmall className="text-muted-foreground">{t.questions} questions</TypographySmall>
                                                    <Button variant="outline" size="sm" onClick={() => handleTemplateSelect(t.id)}>
                                                        Use Template
                                                    </Button>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    ))}
                                </div>
                            </DialogContent>
                        </Dialog>

                        {/* Template Configuration Dialog */}
                        <Dialog open={isTemplateConfigOpen} onOpenChange={setIsTemplateConfigOpen}>
                            <DialogContent className="max-w-lg">
                                <DialogHeader>
                                    <DialogTitle>Configure Template</DialogTitle>
                                    <DialogDescription>
                                        Set the details for your new questionnaire.
                                    </DialogDescription>
                                </DialogHeader>
                                <form onSubmit={handleTemplateSubmit} className="space-y-4">
                                    {templateError && (
                                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm flex items-center gap-2">
                                            <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
                                            <span>{templateError}</span>
                                        </div>
                                    )}
                                    <div className="space-y-2">
                                        <Label htmlFor="templateTitle" className={templateFieldErrors.title ? 'text-red-500' : ''}>Title</Label>
                                        <Input
                                            id="templateTitle"
                                            name="title"
                                            value={templateFormData.title}
                                            onChange={handleTemplateConfigChange}
                                            required
                                            className={templateFieldErrors.title ? 'border-red-500 focus-visible:ring-red-500' : ''}
                                        />
                                        {templateFieldErrors.title && <p className="text-xs text-red-500 mt-1">{templateFieldErrors.title}</p>}
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="templateDescription">Description</Label>
                                        <Textarea
                                            id="templateDescription"
                                            name="description"
                                            value={templateFormData.description}
                                            onChange={handleTemplateConfigChange}
                                            rows={3}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="templateType">Type</Label>
                                        <Input
                                            id="templateType"
                                            name="type"
                                            value={templateFormData.type}
                                            onChange={handleTemplateConfigChange}
                                            disabled
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="templateUsageType">Usage Type</Label>
                                            <Select
                                                value={templateFormData.usageType}
                                                onValueChange={(value: 'Inherent' | 'Vendor' | 'Offboard') => setTemplateFormData({ ...templateFormData, usageType: value })}
                                                disabled
                                            >
                                                <SelectTrigger>
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="Vendor">Vendor Assessment</SelectItem>
                                                    <SelectItem value="Inherent">Inherent Risk</SelectItem>
                                                    <SelectItem value="Offboard">Offboard Assessment</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="templateEstimatedTime" className={templateFieldErrors.estimatedTime ? 'text-red-500' : ''}>Est. Time (min)</Label>
                                            <Input
                                                id="templateEstimatedTime"
                                                type="number"
                                                name="estimatedTime"
                                                value={templateFormData.estimatedTime}
                                                onChange={handleTemplateConfigChange}
                                                min={5}
                                                className={templateFieldErrors.estimatedTime ? 'border-red-500 focus-visible:ring-red-500' : ''}
                                            />
                                            {templateFieldErrors.estimatedTime && <p className="text-xs text-red-500 mt-1">{templateFieldErrors.estimatedTime}</p>}
                                        </div>
                                    </div>
                                    <DialogFooter>
                                        <Button type="button" variant="outline" onClick={() => setIsTemplateConfigOpen(false)}>Cancel</Button>
                                        <Button type="submit">Create Questionnaire</Button>
                                    </DialogFooter>
                                </form>
                            </DialogContent>
                        </Dialog>

                        {/* Import Configuration Dialog */}
                        <Dialog open={isImportOpen} onOpenChange={(open) => {
                            setIsImportOpen(open);
                            if (!open) { setImportFile(null); setImportErrors([]); }
                        }}>
                            <DialogContent className="max-w-lg">
                                <DialogHeader>
                                    <DialogTitle>Import Questionnaire</DialogTitle>
                                    <DialogDescription>
                                        Configure the imported questionnaire details. Questions will be extracted from your file.
                                    </DialogDescription>
                                </DialogHeader>
                                <form onSubmit={handleImportSubmit} className="space-y-4">
                                    {importFile && (
                                        <div className="bg-muted/50 p-3 rounded-md border text-sm flex items-center gap-2">
                                            <FileType className="h-4 w-4 text-primary" />
                                            <span className="font-medium">{importFile.name}</span>
                                            <span className="text-muted-foreground">({(importFile.size / 1024).toFixed(1)} KB)</span>
                                        </div>
                                    )}
                                    <div className="space-y-2">
                                        <Label htmlFor="import-title">Title *</Label>
                                        <Input
                                            id="import-title"
                                            name="title"
                                            value={importFormData.title}
                                            onChange={handleImportChange}
                                            placeholder="e.g., Security Assessment Questionnaire"
                                            required
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="import-description">Description</Label>
                                        <textarea
                                            id="import-description"
                                            name="description"
                                            value={importFormData.description}
                                            onChange={handleImportChange}
                                            placeholder="Brief description of the questionnaire..."
                                            className="w-full min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="import-type">Type</Label>
                                            <Select value={importFormData.type} onValueChange={(val: string) => handleImportSelectChange('type', val)} disabled>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Select Type" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="SIG Lite">SIG Lite</SelectItem>
                                                    <SelectItem value="SIG Core">SIG Core</SelectItem>
                                                    <SelectItem value="Security Assessment">Security Assessment</SelectItem>
                                                    <SelectItem value="Privacy Assessment">Privacy Assessment</SelectItem>
                                                    <SelectItem value="Compliance Review">Compliance Review</SelectItem>
                                                    <SelectItem value="Due Diligence">Due Diligence</SelectItem>
                                                    <SelectItem value="Custom">Custom</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="import-usageType">Usage Type</Label>
                                            <Select value={importFormData.usageType} onValueChange={(val: 'Inherent' | 'Vendor' | 'Offboard') => handleImportSelectChange('usageType', val)}>
                                                <SelectTrigger>
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="Vendor">Vendor Assessment</SelectItem>
                                                    <SelectItem value="Inherent">Inherent Risk</SelectItem>
                                                    <SelectItem value="Offboard">Offboard Assessment</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="import-estimatedTime">Est. Time (min)</Label>
                                            <Input
                                                id="import-estimatedTime"
                                                type="number"
                                                name="estimatedTime"
                                                value={importFormData.estimatedTime}
                                                onChange={handleImportChange}
                                                min={5}
                                            />
                                        </div>
                                    </div>
                                    {importErrors.length > 0 && (
                                        <div className="bg-destructive/10 text-destructive p-3 rounded-md text-sm border border-destructive/20 space-y-1 max-h-40 overflow-y-auto">
                                            <p className="font-medium">Validation Errors:</p>
                                            <ul className="list-disc list-inside space-y-0.5">
                                                {importErrors.map((err, i) => (
                                                    <li key={i} className="text-xs">{err}</li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}

                                    {importErrors.length === 0 && (
                                        <div className="bg-blue-50 text-blue-700 p-3 rounded-md text-sm border border-blue-100 flex items-center gap-2">
                                            <Upload className="h-4 w-4" />
                                            Questions from your Excel file will be imported automatically.
                                        </div>
                                    )}

                                    <DialogFooter>
                                        <Button type="button" variant="outline" onClick={() => { setIsImportOpen(false); setImportFile(null); setImportErrors([]); }}>Cancel</Button>
                                        <Button type="submit" disabled={uploading}>
                                            {uploading ? (
                                                <>
                                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                    Importing...
                                                </>
                                            ) : (
                                                'Import Questionnaire'
                                            )}
                                        </Button>
                                    </DialogFooter>
                                </form>
                            </DialogContent>
                        </Dialog>

                    </div>
                </VStack>
            </Container>

            <ConfirmationModal
                show={deleteConfirmation.show}
                onHide={() => setDeleteConfirmation({ show: false, id: null })}
                onConfirm={confirmDelete}
                title="Delete Questionnaire"
                message="Are you sure you want to delete this questionnaire? This action cannot be undone if it has not been used, otherwise it will be archived."
                variant="danger"
                confirmText="Delete"
            />
        </div>
    );
};

export default Questionnaires;
