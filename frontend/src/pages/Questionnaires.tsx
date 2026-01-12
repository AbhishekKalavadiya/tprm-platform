import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Plus, Trash2, Upload, Download, Book, Loader2, FileType, ArrowDownAZ, ArrowUpZA, ArrowUpDown } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Questionnaire } from '../types';

import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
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

interface Template {
    id: string;
    title: string;
    desc: string;
}

const TEMPLATES: Template[] = [
    { id: 'sig-lite', title: 'SIG Lite', desc: 'Standard Information Gathering Lite - Core security controls.' },
    { id: 'iso-27001', title: 'ISO 27001', desc: 'Readiness assessment for ISO/IEC 27001 Annex A.' },
    { id: 'caiq-lite', title: 'CAIQ Lite', desc: 'Consensus Assessments Initiative Questionnaire for Cloud.' }
];

interface QuestionnaireFormData {
    title: string;
    description: string;
    type: string;
    estimatedTime: number;
    usageType: 'Inherent' | 'Vendor';
}

const Questionnaires: React.FC = () => {
    const { hasRole } = useAuth();
    const [questionnaires, setQuestionnaires] = useState<Questionnaire[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');
    const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false);
    const [isImportOpen, setIsImportOpen] = useState<boolean>(false);
    const [sortConfig, setSortConfig] = useState<{ key: string | null, direction: 'asc' | 'desc' | 'none' }>({ key: null, direction: 'none' });
    const [formData, setFormData] = useState<QuestionnaireFormData>({
        title: '', description: '', type: 'Custom', estimatedTime: 30, usageType: 'Vendor'
    });
    const [uploading, setUploading] = useState<boolean>(false);
    const [showTemplateModal, setShowTemplateModal] = useState<boolean>(false);
    const [filterStatus, setFilterStatus] = useState<string>('active'); // 'active' or 'all'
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
    };

    const handleSelectChange = (name: string, value: string) => {
        setFormData({ ...formData, [name]: value });
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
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
            setError(err.response?.data?.message || 'Failed to create questionnaire');
        }
    };

    const handleDelete = async (id: string) => {
        if (window.confirm('Are you sure you want to delete this questionnaire?')) {
            try {
                await api.delete(`/questionnaires/${id}`);
                fetchQuestionnaires(); // Refresh list to remove it
            } catch (err: any) {
                setError(err.response?.data?.message || 'Failed to delete questionnaire');
            }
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

    // Handle File Import
    const handleImportClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            setUploading(true);
            const formData = new FormData();
            formData.append('file', file);
            // Optional: User could provide title/description in a modal, but for MVP we auto-generate or use defaults
            formData.append('title', `Imported ${file.name.replace(/\.[^/.]+$/, "")}`);

            // Do NOT manually set Content-Type for FormData; Axios/Browser handles it with boundary
            await api.post('/questionnaires/import', formData);

            fetchQuestionnaires();
            alert('Questionnaire imported successfully!');
        } catch (err: any) {
            console.error(err);
            setError(err.response?.data?.message || 'Failed to import questionnaire');
        } finally {
            setUploading(false);
            e.target.value = ''; // Reset input
        }
    };

    // Download Sample Template
    const downloadSample = () => {
        const headers = ['Question Text', 'Type', 'Required', 'Category', 'Weight', 'Options', 'Help Text'];
        const sampleRows = [
            ['Do you have an Information Security Policy?', 'Yes/No', 'Yes', 'Security', '3', '', 'Attach policy doc'],
            ['List your encryption standards', 'Free Text', 'Yes', 'Data Protection', '2', '', 'e.g., AES-256'],
            ['Select your compliance certifications', 'Multiple-Select', 'No', 'Compliance', '1', 'SOC2, ISO27001, PCI-DSS', ''],
        ];

        const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Template");
        XLSX.writeFile(wb, "Questionnaire_Template.xlsx");
    };

    const handleCreateFromTemplate = async (templateId: string) => {
        try {
            await api.post('/questionnaires/from-template', { templateId });
            setShowTemplateModal(false);
            fetchQuestionnaires();
            alert('Questionnaire created from template successfully!');
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to create from template');
        }
    };

    const handleOpenCreateModal = () => {
        setFormData({
            title: '', description: '', type: 'Custom', estimatedTime: 30, usageType: 'Vendor'
        });
        setIsDialogOpen(true);
    }

    return (
        <div className="flex flex-col h-full space-y-6 overflow-hidden">
            <div className="shrink-0 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-background p-1">
                <div>
                    <TypographyH2 className="border-none pb-0">Questionnaire Templates</TypographyH2>
                    <TypographyMuted>Manage and organize your assessment templates</TypographyMuted>
                </div>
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

                    {hasRole('Administrator', 'Risk Manager') && (
                        <div className="flex items-center gap-2">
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
                        </div>
                    )}
                </div>
            </div>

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
                                                <Link to={`/questionnaires/${q._id}`} className="font-medium text-primary hover:underline">
                                                    {q.title}
                                                </Link>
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
                                                    disabled={!hasRole('Administrator', 'Risk Manager')}
                                                />
                                                <span className="text-xs text-muted-foreground">{q.isActive ? 'Active' : 'Inactive'}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            {hasRole('Administrator', 'Risk Manager') && (
                                                <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => handleDelete(q._id)}>
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            )}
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
                        <div className="space-y-2">
                            <Label htmlFor="title">Title *</Label>
                            <Input
                                id="title"
                                name="title"
                                value={formData.title}
                                onChange={handleChange}
                                required
                                placeholder="e.g., Security Assessment Questionnaire"
                            />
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
                                <Select value={formData.usageType} onValueChange={(val: 'Inherent' | 'Vendor') => handleSelectChange('usageType', val)}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Vendor">Vendor Assessment</SelectItem>
                                        <SelectItem value="Inherent">Inherent Risk</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="estimatedTime">Est. Time (min)</Label>
                                <Input
                                    id="estimatedTime"
                                    type="number"
                                    name="estimatedTime"
                                    value={formData.estimatedTime}
                                    onChange={handleChange}
                                    min={5}
                                />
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
                <DialogContent className="max-w-4xl">
                    <DialogHeader>
                        <DialogTitle>Standard Template Library</DialogTitle>
                        <DialogDescription>
                            Select a template to start with.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 py-4">
                        {TEMPLATES.map(t => (
                            <Card key={t.id} className="cursor-pointer hover:border-primary transition-colors">
                                <CardContent className="p-4 flex flex-col h-full">
                                    <div className="mb-3 text-primary bg-primary/10 w-fit p-2 rounded-lg">
                                        <Book className="h-6 w-6" />
                                    </div>
                                    <TypographyH3 className="text-base font-semibold mb-1">{t.title}</TypographyH3>
                                    <TypographyMuted className="text-sm mb-4 flex-grow">{t.desc}</TypographyMuted>
                                    <Button variant="outline" size="sm" className="w-full mt-auto" onClick={() => handleCreateFromTemplate(t.id)}>
                                        Use Template
                                    </Button>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default Questionnaires;
