/**
 * =============================================================================
 * Custom Attribute Fields Component
 * =============================================================================
 * 
 * Renders form fields for custom attributes based on their responseType.
 * Fetches active attributes for the entity type and displays appropriate inputs.
 * =============================================================================
 */

import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Badge } from './ui/badge';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from './ui/select';
import { Checkbox } from './ui/checkbox';
import { cn } from '../lib/utils';

// Types
interface AttributeOption {
    label: string;
    value: string;
    color?: string;
}

interface CustomAttribute {
    _id: string;
    key: string;
    name: string;
    description?: string;
    responseType: string;
    options?: AttributeOption[];
    group?: { _id: string; name: string } | null;
    validation?: {
        required?: boolean;
    };
}

interface CustomAttributeFieldsProps {
    entityType: 'Vendor' | 'Assessment';
    values: Record<string, any>;
    onChange: (values: Record<string, any>) => void;
    className?: string;
}

const CustomAttributeFields: React.FC<CustomAttributeFieldsProps> = ({
    entityType,
    values,
    onChange,
    className
}) => {
    const [attributes, setAttributes] = useState<CustomAttribute[]>([]);
    const [loading, setLoading] = useState(true);

    // Fetch active attributes for entity type
    useEffect(() => {
        const fetchAttributes = async () => {
            try {
                const response = await api.get('/custom-attributes', {
                    params: { entityType, status: 'Active' }
                });
                setAttributes(response.data.data.attributes || []);
            } catch (error) {
                console.error('Error fetching custom attributes:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchAttributes();
    }, [entityType]);

    // Handle value change
    const handleChange = (key: string, value: any) => {
        onChange({ ...values, [key]: value });
    };

    // Handle multi-select toggle
    const handleMultiSelectToggle = (key: string, optionValue: string) => {
        const current = values[key] || [];
        const updated = current.includes(optionValue)
            ? current.filter((v: string) => v !== optionValue)
            : [...current, optionValue];
        onChange({ ...values, [key]: updated });
    };

    if (loading) {
        return <div className="text-sm text-muted-foreground py-2">Loading custom fields...</div>;
    }

    if (attributes.length === 0) {
        return null; // No custom attributes defined, don't render anything
    }

    // Group attributes by group name
    const grouped: Record<string, CustomAttribute[]> = {};
    const ungrouped: CustomAttribute[] = [];

    attributes.forEach(attr => {
        if (attr.group?.name) {
            if (!grouped[attr.group.name]) grouped[attr.group.name] = [];
            grouped[attr.group.name].push(attr);
        } else {
            ungrouped.push(attr);
        }
    });

    // Render a single attribute field
    const renderField = (attr: CustomAttribute) => {
        const value = values[attr.key];

        switch (attr.responseType) {
            case 'Text':
                return (
                    <Input
                        value={value || ''}
                        onChange={(e) => handleChange(attr.key, e.target.value)}
                        placeholder={attr.description || `Enter ${attr.name}`}
                    />
                );

            case 'TextArea':
                return (
                    <Textarea
                        value={value || ''}
                        onChange={(e) => handleChange(attr.key, e.target.value)}
                        placeholder={attr.description || `Enter ${attr.name}`}
                        rows={2}
                    />
                );

            case 'Number':
                return (
                    <Input
                        type="number"
                        value={value || ''}
                        onChange={(e) => handleChange(attr.key, e.target.value ? Number(e.target.value) : '')}
                        placeholder={attr.description || `Enter ${attr.name}`}
                    />
                );

            case 'Date':
                return (
                    <Input
                        type="date"
                        value={value || ''}
                        onChange={(e) => handleChange(attr.key, e.target.value)}
                    />
                );

            case 'DateTime':
                return (
                    <Input
                        type="datetime-local"
                        value={value || ''}
                        onChange={(e) => handleChange(attr.key, e.target.value)}
                    />
                );

            case 'SingleSelect':
                return (
                    <Select
                        value={value || ''}
                        onValueChange={(val) => handleChange(attr.key, val === '_none_' ? '' : val)}
                    >
                        <SelectTrigger>
                            <SelectValue placeholder={`Select ${attr.name}`} />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="_none_">Select...</SelectItem>
                            {attr.options?.map(opt => (
                                <SelectItem key={opt.value} value={opt.value}>
                                    {opt.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                );

            case 'MultiSelect':
                const selected = value || [];
                return (
                    <div className="flex flex-wrap gap-2 p-2 border rounded-md bg-background min-h-[40px]">
                        {attr.options?.map(opt => {
                            const isSelected = selected.includes(opt.value);
                            return (
                                <Badge
                                    key={opt.value}
                                    variant={isSelected ? 'default' : 'outline'}
                                    className={cn(
                                        'cursor-pointer transition-colors select-none',
                                        isSelected ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary'
                                    )}
                                    onClick={() => handleMultiSelectToggle(attr.key, opt.value)}
                                >
                                    {opt.label}
                                </Badge>
                            );
                        })}
                        {(!attr.options || attr.options.length === 0) && (
                            <span className="text-xs text-muted-foreground">No options defined</span>
                        )}
                    </div>
                );

            case 'Formula':
                // Formula fields are read-only calculated values
                return (
                    <div className="p-2 bg-muted rounded-md text-sm">
                        {value !== undefined && value !== null ? value : 'Not calculated'}
                    </div>
                );

            default:
                return (
                    <Input
                        value={value || ''}
                        onChange={(e) => handleChange(attr.key, e.target.value)}
                    />
                );
        }
    };

    return (
        <div className={cn('space-y-4', className)}>
            {/* Ungrouped attributes first */}
            {ungrouped.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {ungrouped.map(attr => (
                        <div key={attr._id} className="space-y-2">
                            <Label htmlFor={attr.key}>
                                {attr.name}
                                {attr.validation?.required && <span className="text-red-500 ml-1">*</span>}
                            </Label>
                            {renderField(attr)}
                        </div>
                    ))}
                </div>
            )}

            {/* Grouped attributes */}
            {Object.entries(grouped).map(([groupName, attrs]) => (
                <div key={groupName} className="border rounded-lg p-4 bg-slate-50/50">
                    <h4 className="text-sm font-semibold text-slate-700 mb-3">{groupName}</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {attrs.map(attr => (
                            <div key={attr._id} className="space-y-2">
                                <Label htmlFor={attr.key}>
                                    {attr.name}
                                    {attr.validation?.required && <span className="text-red-500 ml-1">*</span>}
                                </Label>
                                {renderField(attr)}
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
};

export default CustomAttributeFields;
