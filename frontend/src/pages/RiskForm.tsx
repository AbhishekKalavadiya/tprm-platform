/**
 * =============================================================================
 * Risk Form Page
 * =============================================================================
 * 
 * Multi-step form for creating and editing risks.
 * Follows the specification:
 * - Section 5: All risk fields
 * - Section 7.1: Assessor creates risk workflow
 */

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';

import { Container, VStack, HStack } from '../components/ui/layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "../components/ui/select";
import {
    ArrowLeft,
    ArrowRight,
    Save,
    Send,
    Loader2,
    AlertTriangle,
    CheckCircle,
    Info
} from 'lucide-react';

// Types
interface RiskType {
    _id: string;
    name: string;
    description?: string;
    colorCode: string;
    icon?: string;
}

interface RiskCategory {
    _id: string;
    name: string;
    description?: string;
    riskTypeId: string;
}

interface Vendor {
    _id: string;
    name: string;
    contactEmail?: string;
}

interface RiskFormData {
    // Identification
    title: string;
    description: string;
    sourceType: string;
    vendorId: string;

    // Classification
    riskTypeId: string;
    riskCategoryId: string;

    // Assessment
    impact: number;
    likelihood: number;
    currentControls: string;

    // Remediation
    riskTreatment: string;
    recommendedRemediation: string;
    priority: string;
    targetDate: string;

    // Ownership
    riskOwnerId: string;
}

const STEPS = [
    { key: 'identification', label: 'Identification', description: 'Basic risk information' },
    { key: 'classification', label: 'Classification', description: 'Type and category' },
    { key: 'assessment', label: 'Assessment', description: 'Impact and likelihood' },
    { key: 'remediation', label: 'Remediation', description: 'Treatment plan' },
    { key: 'review', label: 'Review', description: 'Review and submit' }
];

const SOURCE_TYPES = [
    'Questionnaire Response',
    'Manual Assessment',
    'External Audit Finding',
    'Security Scan/Tool',
    'Incident Report',
    'Other'
];

const RISK_TREATMENTS = [
    { value: 'Mitigate', label: 'Mitigate', description: 'Reduce the risk through controls/actions' },
    { value: 'Accept', label: 'Accept', description: 'Acknowledge and accept the risk as-is' },
    { value: 'Transfer', label: 'Transfer', description: 'Transfer risk to third party' },
    { value: 'Avoid', label: 'Avoid', description: 'Eliminate the risk by stopping the activity' }
];

const PRIORITIES = [
    { value: 'P0', label: 'P0 - Critical', description: 'Immediate action required', days: 7 },
    { value: 'P1', label: 'P1 - High', description: 'Within 30 days', days: 30 },
    { value: 'P2', label: 'P2 - Medium', description: 'Within 90 days', days: 90 },
    { value: 'P3', label: 'P3 - Low', description: 'Within 180 days', days: 180 }
];

// Calculate risk level from score
const getRiskLevel = (score: number): string => {
    if (score >= 20) return 'Critical';
    if (score >= 15) return 'High';
    if (score >= 8) return 'Medium';
    return 'Low';
};

// Calculate suggested priority from risk level
const getSuggestedPriority = (level: string): string => {
    switch (level) {
        case 'Critical': return 'P0';
        case 'High': return 'P1';
        case 'Medium': return 'P2';
        default: return 'P3';
    }
};

// Calculate target date from priority
const getTargetDate = (priority: string): string => {
    const days = PRIORITIES.find(p => p.value === priority)?.days || 30;
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date.toISOString().split('T')[0];
};

const RiskForm: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useAuth();
    const { showToast } = useToast();

    const isEdit = Boolean(id);
    const queryParams = new URLSearchParams(location.search);
    const prefilledVendorId = queryParams.get('vendorId');

    const [currentStep, setCurrentStep] = useState(0);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    // Reference data
    const [riskTypes, setRiskTypes] = useState<RiskType[]>([]);
    const [riskCategories, setRiskCategories] = useState<RiskCategory[]>([]);
    const [vendors, setVendors] = useState<Vendor[]>([]);
    const [users, setUsers] = useState<{ _id: string; name: string; email: string }[]>([]);

    // Form data
    const [formData, setFormData] = useState<RiskFormData>({
        title: '',
        description: '',
        sourceType: 'Manual Assessment',
        vendorId: prefilledVendorId || '',
        riskTypeId: '',
        riskCategoryId: '',
        impact: 3,
        likelihood: 3,
        currentControls: '',
        riskTreatment: 'Mitigate',
        recommendedRemediation: '',
        priority: 'P2',
        targetDate: getTargetDate('P2'),
        riskOwnerId: ''
    });

    // Calculated values
    const riskScore = formData.impact * formData.likelihood;
    const riskLevel = getRiskLevel(riskScore);

    // Filtered categories based on selected type
    const filteredCategories = riskCategories.filter(
        c => c.riskTypeId === formData.riskTypeId
    );

    // Load reference data
    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            try {
                const [typesRes, categoriesRes, vendorsRes, usersRes] = await Promise.all([
                    api.get('/risk-config/types'),
                    api.get('/risk-config/categories'),
                    api.get('/vendors'),
                    api.get('/users')
                ]);

                setRiskTypes(typesRes.data.data?.types || []);
                setRiskCategories(categoriesRes.data.data?.categories || []);
                setVendors(vendorsRes.data.data?.vendors || vendorsRes.data.vendors || []);
                setUsers(usersRes.data.data?.users || usersRes.data.users || []);

                // If editing, load existing risk
                if (id) {
                    const riskRes = await api.get(`/risks/${id}`);
                    const risk = riskRes.data.data?.risk;
                    if (risk) {
                        setFormData({
                            title: risk.title || '',
                            description: risk.description || '',
                            sourceType: risk.sourceType || 'Manual Assessment',
                            vendorId: risk.vendorId?._id || risk.vendorId || '',
                            riskTypeId: risk.riskTypeId?._id || risk.riskTypeId || '',
                            riskCategoryId: risk.riskCategoryId?._id || risk.riskCategoryId || '',
                            impact: risk.impact || 3,
                            likelihood: risk.likelihood || 3,
                            currentControls: risk.currentControls || '',
                            riskTreatment: risk.riskTreatment || 'Mitigate',
                            recommendedRemediation: risk.recommendedRemediation || '',
                            priority: risk.priority || 'P2',
                            targetDate: risk.targetDate ? risk.targetDate.split('T')[0] : getTargetDate('P2'),
                            riskOwnerId: risk.riskOwnerId?._id || risk.riskOwnerId || ''
                        });
                    }
                }
            } catch (error: any) {
                showToast(error.response?.data?.message || 'Failed to load data', 'error');
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, [id]);

    // Auto-update priority and target date when risk level changes
    useEffect(() => {
        if (!isEdit) {
            const suggestedPriority = getSuggestedPriority(riskLevel);
            setFormData(prev => ({
                ...prev,
                priority: suggestedPriority,
                targetDate: getTargetDate(suggestedPriority)
            }));
        }
    }, [riskLevel, isEdit]);

    // Update handler
    const updateField = (field: keyof RiskFormData, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    // Validation
    const validateStep = (step: number): string[] => {
        const errors: string[] = [];

        switch (step) {
            case 0: // Identification
                if (!formData.title.trim()) errors.push('Title is required');
                if (!formData.description.trim()) errors.push('Description is required');
                if (!formData.vendorId) errors.push('Vendor is required');
                break;
            case 1: // Classification
                if (!formData.riskTypeId) errors.push('Risk type is required');
                if (!formData.riskCategoryId) errors.push('Risk category is required');
                break;
            case 2: // Assessment
                if (formData.impact < 1 || formData.impact > 5) errors.push('Impact must be 1-5');
                if (formData.likelihood < 1 || formData.likelihood > 5) errors.push('Likelihood must be 1-5');
                break;
            case 3: // Remediation
                if (!formData.riskTreatment) errors.push('Treatment strategy is required');
                if (formData.riskTreatment === 'Mitigate' && !formData.recommendedRemediation.trim()) {
                    errors.push('Remediation plan is required for Mitigate treatment');
                }
                if (!formData.targetDate) errors.push('Target date is required');
                break;
        }

        return errors;
    };

    // Navigation
    const canGoNext = () => validateStep(currentStep).length === 0;

    const goNext = () => {
        const errors = validateStep(currentStep);
        if (errors.length > 0) {
            showToast(errors[0], 'error');
            return;
        }
        setCurrentStep(prev => Math.min(prev + 1, STEPS.length - 1));
    };

    const goBack = () => {
        setCurrentStep(prev => Math.max(prev - 1, 0));
    };

    // Save as draft
    const handleSaveDraft = async () => {
        setSaving(true);
        try {
            const payload = {
                ...formData,
                submitForApproval: false
            };

            if (isEdit) {
                await api.put(`/risks/${id}`, payload);
                showToast('Risk updated as draft', 'success');
            } else {
                await api.post('/risks', payload);
                showToast('Risk saved as draft', 'success');
            }
            navigate('/risks');
        } catch (error: any) {
            showToast(error.response?.data?.message || 'Failed to save', 'error');
        } finally {
            setSaving(false);
        }
    };

    // Submit for approval
    const handleSubmitForApproval = async () => {
        // Validate all steps
        for (let i = 0; i < STEPS.length - 1; i++) {
            const errors = validateStep(i);
            if (errors.length > 0) {
                setCurrentStep(i);
                showToast(errors[0], 'error');
                return;
            }
        }

        setSubmitting(true);
        try {
            const payload = {
                ...formData,
                submitForApproval: true
            };

            if (isEdit) {
                await api.put(`/risks/${id}`, payload);
                showToast('Risk updated and submitted for approval', 'success');
            } else {
                await api.post('/risks', payload);
                showToast('Risk created and submitted for approval', 'success');
            }
            navigate('/risks');
        } catch (error: any) {
            showToast(error.response?.data?.message || 'Failed to submit', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    const selectedType = riskTypes.find(t => t._id === formData.riskTypeId);
    const selectedVendor = vendors.find(v => v._id === formData.vendorId);

    return (
        <div className="h-full overflow-hidden flex flex-col">
            <Container className="py-6">
                <PageHeader
                    title={isEdit ? 'Edit Risk' : 'Raise New Risk'}
                    subtitle={isEdit ? 'Update risk details' : 'Document and track a new vendor risk'}
                    breadcrumbs={[
                        { label: 'Dashboard', href: '/dashboard' },
                        { label: 'Risk Register', href: '/risks' },
                        { label: isEdit ? 'Edit Risk' : 'New Risk' }
                    ]}
                    showBackButton
                />
            </Container>

            <div className="flex-1 overflow-auto">
                <Container className="pb-6">
                    <VStack gap={6}>
                        {/* Step Indicator */}
                        <Card>
                            <CardContent className="py-4">
                                <div className="flex items-center justify-between">
                                    {STEPS.map((step, index) => (
                                        <React.Fragment key={step.key}>
                                            <button
                                                onClick={() => index < currentStep && setCurrentStep(index)}
                                                className={cn(
                                                    "flex flex-col items-center cursor-pointer",
                                                    index > currentStep && "opacity-40 cursor-not-allowed"
                                                )}
                                                disabled={index > currentStep}
                                            >
                                                <div className={cn(
                                                    "w-10 h-10 rounded-full flex items-center justify-center border-2 transition-colors text-sm font-semibold",
                                                    index < currentStep && "bg-green-500 border-green-500 text-white",
                                                    index === currentStep && "bg-primary border-primary text-white",
                                                    index > currentStep && "border-muted-foreground/30 text-muted-foreground/50"
                                                )}>
                                                    {index < currentStep ? <CheckCircle className="w-5 h-5" /> : index + 1}
                                                </div>
                                                <span className={cn(
                                                    "text-xs mt-2 text-center max-w-[80px]",
                                                    index === currentStep && "font-semibold text-primary"
                                                )}>
                                                    {step.label}
                                                </span>
                                            </button>
                                            {index < STEPS.length - 1 && (
                                                <div className={cn(
                                                    "flex-1 h-0.5 mx-4",
                                                    index < currentStep ? "bg-green-500" : "bg-muted-foreground/20"
                                                )} />
                                            )}
                                        </React.Fragment>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Form Content */}
                        <Card className="min-h-[400px]">
                            <CardHeader>
                                <CardTitle>{STEPS[currentStep].label}</CardTitle>
                                <CardDescription>{STEPS[currentStep].description}</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                {/* Step 0: Identification */}
                                {currentStep === 0 && (
                                    <>
                                        <div className="space-y-2">
                                            <Label htmlFor="title">Title *</Label>
                                            <Input
                                                id="title"
                                                placeholder="e.g., Inadequate Multi-Factor Authentication"
                                                value={formData.title}
                                                onChange={(e) => updateField('title', e.target.value)}
                                                maxLength={200}
                                            />
                                            <p className="text-xs text-muted-foreground">{formData.title.length}/200 characters</p>
                                        </div>

                                        <div className="space-y-2">
                                            <Label htmlFor="description">Description *</Label>
                                            <Textarea
                                                id="description"
                                                placeholder="Detailed explanation of the risk. What is wrong? What control is missing? What evidence supports this finding?"
                                                value={formData.description}
                                                onChange={(e) => updateField('description', e.target.value)}
                                                className="min-h-[120px]"
                                            />
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <Label>Vendor *</Label>
                                                <Select value={formData.vendorId} onValueChange={(v) => updateField('vendorId', v)}>
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Select vendor" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {vendors.map(v => (
                                                            <SelectItem key={v._id} value={v._id}>{v.name}</SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <div className="space-y-2">
                                                <Label>Source Type *</Label>
                                                <Select value={formData.sourceType} onValueChange={(v) => updateField('sourceType', v)}>
                                                    <SelectTrigger>
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {SOURCE_TYPES.map(s => (
                                                            <SelectItem key={s} value={s}>{s}</SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                    </>
                                )}

                                {/* Step 1: Classification */}
                                {currentStep === 1 && (
                                    <>
                                        <div className="space-y-2">
                                            <Label>Risk Type *</Label>
                                            <Select
                                                value={formData.riskTypeId}
                                                onValueChange={(v) => {
                                                    updateField('riskTypeId', v);
                                                    updateField('riskCategoryId', ''); // Reset category
                                                }}
                                            >
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Select risk type" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {riskTypes.map(t => (
                                                        <SelectItem key={t._id} value={t._id}>
                                                            <span style={{ color: t.colorCode }}>{t.name}</span>
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            {riskTypes.length === 0 && (
                                                <div className="flex items-center gap-2 text-amber-500 text-sm">
                                                    <AlertTriangle className="w-4 h-4" />
                                                    No risk types configured. Please seed default configuration first.
                                                </div>
                                            )}
                                        </div>

                                        <div className="space-y-2">
                                            <Label>Risk Category *</Label>
                                            <Select
                                                value={formData.riskCategoryId}
                                                onValueChange={(v) => updateField('riskCategoryId', v)}
                                                disabled={!formData.riskTypeId}
                                            >
                                                <SelectTrigger>
                                                    <SelectValue placeholder={formData.riskTypeId ? "Select category" : "Select risk type first"} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {filteredCategories.map(c => (
                                                        <SelectItem key={c._id} value={c._id}>{c.name}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        {selectedType && (
                                            <div className="p-4 bg-muted rounded-lg">
                                                <div className="flex items-center gap-2">
                                                    <div
                                                        className="w-4 h-4 rounded-full"
                                                        style={{ backgroundColor: selectedType.colorCode }}
                                                    />
                                                    <span className="font-medium">{selectedType.name}</span>
                                                </div>
                                                {selectedType.description && (
                                                    <p className="text-sm text-muted-foreground mt-1">{selectedType.description}</p>
                                                )}
                                            </div>
                                        )}
                                    </>
                                )}

                                {/* Step 2: Assessment */}
                                {currentStep === 2 && (
                                    <>
                                        <div className="grid grid-cols-2 gap-6">
                                            <div className="space-y-4">
                                                <Label>Impact Score * (1-5)</Label>
                                                <div className="flex items-center gap-2">
                                                    {[1, 2, 3, 4, 5].map(n => (
                                                        <button
                                                            key={n}
                                                            onClick={() => updateField('impact', n)}
                                                            className={cn(
                                                                "w-12 h-12 rounded-lg border-2 font-bold text-lg transition-all",
                                                                formData.impact === n
                                                                    ? "bg-primary border-primary text-white scale-110"
                                                                    : "border-muted-foreground/30 hover:border-primary/50"
                                                            )}
                                                        >
                                                            {n}
                                                        </button>
                                                    ))}
                                                </div>
                                                <p className="text-xs text-muted-foreground">
                                                    {formData.impact === 5 && "Critical: Severe business impact, major financial loss"}
                                                    {formData.impact === 4 && "High: Significant impact on operations"}
                                                    {formData.impact === 3 && "Medium: Moderate impact, noticeable consequences"}
                                                    {formData.impact === 2 && "Low: Minor impact, limited consequences"}
                                                    {formData.impact === 1 && "Very Low: Negligible impact"}
                                                </p>
                                            </div>

                                            <div className="space-y-4">
                                                <Label>Likelihood Score * (1-5)</Label>
                                                <div className="flex items-center gap-2">
                                                    {[1, 2, 3, 4, 5].map(n => (
                                                        <button
                                                            key={n}
                                                            onClick={() => updateField('likelihood', n)}
                                                            className={cn(
                                                                "w-12 h-12 rounded-lg border-2 font-bold text-lg transition-all",
                                                                formData.likelihood === n
                                                                    ? "bg-primary border-primary text-white scale-110"
                                                                    : "border-muted-foreground/30 hover:border-primary/50"
                                                            )}
                                                        >
                                                            {n}
                                                        </button>
                                                    ))}
                                                </div>
                                                <p className="text-xs text-muted-foreground">
                                                    {formData.likelihood === 5 && "Almost Certain: >90% probability"}
                                                    {formData.likelihood === 4 && "Likely: 60-90% probability"}
                                                    {formData.likelihood === 3 && "Possible: 30-60% probability"}
                                                    {formData.likelihood === 2 && "Unlikely: 10-30% probability"}
                                                    {formData.likelihood === 1 && "Rare: <10% probability"}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Risk Score Display */}
                                        <div className={cn(
                                            "p-6 rounded-lg text-center",
                                            riskLevel === 'Critical' && "bg-red-500/10 border border-red-500/20",
                                            riskLevel === 'High' && "bg-orange-500/10 border border-orange-500/20",
                                            riskLevel === 'Medium' && "bg-yellow-500/10 border border-yellow-500/20",
                                            riskLevel === 'Low' && "bg-green-500/10 border border-green-500/20"
                                        )}>
                                            <p className="text-sm text-muted-foreground mb-1">Calculated Risk Score</p>
                                            <p className={cn(
                                                "text-4xl font-bold",
                                                riskLevel === 'Critical' && "text-red-500",
                                                riskLevel === 'High' && "text-orange-500",
                                                riskLevel === 'Medium' && "text-yellow-600",
                                                riskLevel === 'Low' && "text-green-500"
                                            )}>
                                                {riskScore}
                                            </p>
                                            <Badge className={cn(
                                                "mt-2",
                                                riskLevel === 'Critical' && "bg-red-500",
                                                riskLevel === 'High' && "bg-orange-500",
                                                riskLevel === 'Medium' && "bg-yellow-500",
                                                riskLevel === 'Low' && "bg-green-500"
                                            )}>
                                                {riskLevel}
                                            </Badge>
                                            <p className="text-xs text-muted-foreground mt-2">
                                                Impact ({formData.impact}) × Likelihood ({formData.likelihood}) = {riskScore}
                                            </p>
                                        </div>

                                        <div className="space-y-2">
                                            <Label>Current Controls (Optional)</Label>
                                            <Textarea
                                                placeholder="What controls already exist, even if inadequate?"
                                                value={formData.currentControls}
                                                onChange={(e) => updateField('currentControls', e.target.value)}
                                                className="min-h-[80px]"
                                            />
                                        </div>
                                    </>
                                )}

                                {/* Step 3: Remediation */}
                                {currentStep === 3 && (
                                    <>
                                        <div className="space-y-2">
                                            <Label>Risk Treatment Strategy *</Label>
                                            <div className="grid grid-cols-2 gap-3">
                                                {RISK_TREATMENTS.map(t => (
                                                    <button
                                                        key={t.value}
                                                        onClick={() => updateField('riskTreatment', t.value)}
                                                        className={cn(
                                                            "p-4 rounded-lg border-2 text-left transition-all",
                                                            formData.riskTreatment === t.value
                                                                ? "border-primary bg-primary/5"
                                                                : "border-muted-foreground/20 hover:border-primary/50"
                                                        )}
                                                    >
                                                        <p className="font-medium">{t.label}</p>
                                                        <p className="text-xs text-muted-foreground">{t.description}</p>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        {formData.riskTreatment === 'Mitigate' && (
                                            <div className="space-y-2">
                                                <Label>Recommended Remediation *</Label>
                                                <Textarea
                                                    placeholder="What needs to be fixed? How should it be fixed? What is the desired end state?"
                                                    value={formData.recommendedRemediation}
                                                    onChange={(e) => updateField('recommendedRemediation', e.target.value)}
                                                    className="min-h-[120px]"
                                                />
                                            </div>
                                        )}

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <Label>Priority *</Label>
                                                <Select value={formData.priority} onValueChange={(v) => {
                                                    updateField('priority', v);
                                                    updateField('targetDate', getTargetDate(v));
                                                }}>
                                                    <SelectTrigger>
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {PRIORITIES.map(p => (
                                                            <SelectItem key={p.value} value={p.value}>
                                                                {p.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                                <p className="text-xs text-muted-foreground">
                                                    Auto-suggested based on {riskLevel} risk level
                                                </p>
                                            </div>

                                            <div className="space-y-2">
                                                <Label>Target Date *</Label>
                                                <Input
                                                    type="date"
                                                    value={formData.targetDate}
                                                    onChange={(e) => updateField('targetDate', e.target.value)}
                                                    min={new Date().toISOString().split('T')[0]}
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <Label>Risk Owner</Label>
                                            <Select value={formData.riskOwnerId} onValueChange={(v) => updateField('riskOwnerId', v)}>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Select risk owner (optional)" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {users.map(u => (
                                                        <SelectItem key={u._id} value={u._id}>
                                                            {u.name} ({u.email})
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </>
                                )}

                                {/* Step 4: Review */}
                                {currentStep === 4 && (
                                    <>
                                        <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-start gap-3">
                                            <Info className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
                                            <div className="text-sm">
                                                <p className="font-medium text-blue-700">Review Before Submitting</p>
                                                <p className="text-blue-600">
                                                    {isEdit
                                                        ? "Review your changes. Submitting will update the risk and, if in draft, resubmit for admin approval."
                                                        : "Review all details. Submitting will create the risk and send it for admin approval. Only approved risks are visible to vendors."}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-6">
                                            <div className="space-y-4">
                                                <div>
                                                    <p className="text-xs text-muted-foreground">Title</p>
                                                    <p className="font-medium">{formData.title || '-'}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-muted-foreground">Vendor</p>
                                                    <p className="font-medium">{selectedVendor?.name || '-'}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-muted-foreground">Source</p>
                                                    <p className="font-medium">{formData.sourceType}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-muted-foreground">Risk Type</p>
                                                    <p className="font-medium" style={{ color: selectedType?.colorCode }}>
                                                        {selectedType?.name || '-'}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="space-y-4">
                                                <div>
                                                    <p className="text-xs text-muted-foreground">Risk Score</p>
                                                    <Badge className={cn(
                                                        riskLevel === 'Critical' && "bg-red-500",
                                                        riskLevel === 'High' && "bg-orange-500",
                                                        riskLevel === 'Medium' && "bg-yellow-500",
                                                        riskLevel === 'Low' && "bg-green-500"
                                                    )}>
                                                        {riskLevel} ({riskScore})
                                                    </Badge>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-muted-foreground">Treatment</p>
                                                    <p className="font-medium">{formData.riskTreatment}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-muted-foreground">Priority</p>
                                                    <p className="font-medium">{formData.priority}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-muted-foreground">Target Date</p>
                                                    <p className="font-medium">{formData.targetDate ? new Date(formData.targetDate).toLocaleDateString() : '-'}</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div>
                                            <p className="text-xs text-muted-foreground">Description</p>
                                            <p className="text-sm mt-1 whitespace-pre-wrap">{formData.description || '-'}</p>
                                        </div>

                                        {formData.recommendedRemediation && (
                                            <div>
                                                <p className="text-xs text-muted-foreground">Recommended Remediation</p>
                                                <p className="text-sm mt-1 whitespace-pre-wrap">{formData.recommendedRemediation}</p>
                                            </div>
                                        )}
                                    </>
                                )}
                            </CardContent>
                        </Card>

                        {/* Navigation Buttons */}
                        <div className="flex items-center justify-between">
                            <Button
                                variant="outline"
                                onClick={goBack}
                                disabled={currentStep === 0}
                            >
                                <ArrowLeft className="w-4 h-4 mr-2" />
                                Back
                            </Button>

                            <HStack gap={2}>
                                <Button
                                    variant="outline"
                                    onClick={handleSaveDraft}
                                    disabled={saving || submitting}
                                >
                                    {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                                    <Save className="w-4 h-4 mr-2" />
                                    Save Draft
                                </Button>

                                {currentStep < STEPS.length - 1 ? (
                                    <Button onClick={goNext} disabled={!canGoNext()}>
                                        Next
                                        <ArrowRight className="w-4 h-4 ml-2" />
                                    </Button>
                                ) : (
                                    <Button onClick={handleSubmitForApproval} disabled={saving || submitting}>
                                        {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                                        <Send className="w-4 h-4 mr-2" />
                                        Submit for Approval
                                    </Button>
                                )}
                            </HStack>
                        </div>
                    </VStack>
                </Container>
            </div>
        </div>
    );
};

export default RiskForm;
