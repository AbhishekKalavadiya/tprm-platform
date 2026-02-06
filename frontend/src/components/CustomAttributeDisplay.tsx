/**
 * =============================================================================
 * Custom Attribute Display Component
 * =============================================================================
 * 
 * Read-only display of custom attribute values for VendorDetail page.
 * Renders values based on their responseType with appropriate formatting.
 * =============================================================================
 */

import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Badge } from './ui/badge';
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
}

interface CustomAttributeDisplayProps {
    values: Record<string, any>;
    className?: string;
}

const CustomAttributeDisplay: React.FC<CustomAttributeDisplayProps> = ({
    values,
    className
}) => {
    const [attributes, setAttributes] = useState<CustomAttribute[]>([]);
    const [loading, setLoading] = useState(true);

    // Fetch active attributes
    useEffect(() => {
        const fetchAttributes = async () => {
            try {
                const response = await api.get('/custom-attributes', {
                    params: { entityType: 'Vendor', status: 'Active' }
                });
                setAttributes(response.data.data.attributes || []);
            } catch (error) {
                console.error('Error fetching custom attributes:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchAttributes();
    }, []);

    if (loading) {
        return <div className="text-sm text-muted-foreground">Loading...</div>;
    }

    // Filter to only attributes that have values
    const attributesWithValues = attributes.filter(attr => {
        const value = values?.[attr.key];
        return value !== undefined && value !== null && value !== '' &&
            !(Array.isArray(value) && value.length === 0);
    });

    if (attributesWithValues.length === 0) {
        return <div className="text-sm text-muted-foreground italic">No custom attributes set</div>;
    }

    // Format value based on response type
    const formatValue = (attr: CustomAttribute) => {
        const value = values[attr.key];

        switch (attr.responseType) {
            case 'SingleSelect':
                const option = attr.options?.find(opt => opt.value === value);
                return option ? (
                    <Badge variant="outline" className="font-normal">
                        {option.label}
                    </Badge>
                ) : value;

            case 'MultiSelect':
                if (!Array.isArray(value) || value.length === 0) return '—';
                return (
                    <div className="flex flex-wrap gap-1">
                        {value.map((v: string) => {
                            const opt = attr.options?.find(o => o.value === v);
                            return (
                                <Badge key={v} variant="outline" className="font-normal text-xs">
                                    {opt?.label || v}
                                </Badge>
                            );
                        })}
                    </div>
                );

            case 'Date':
                if (!value) return '—';
                return new Date(value).toLocaleDateString();

            case 'DateTime':
                if (!value) return '—';
                return new Date(value).toLocaleString();

            case 'Number':
                return typeof value === 'number' ? value.toLocaleString() : value;

            case 'Formula':
                return (
                    <span className="font-mono text-sm bg-slate-100 px-1.5 py-0.5 rounded">
                        {value}
                    </span>
                );

            default:
                return value || '—';
        }
    };

    // Group attributes
    const grouped: Record<string, CustomAttribute[]> = {};
    const ungrouped: CustomAttribute[] = [];

    attributesWithValues.forEach(attr => {
        if (attr.group?.name) {
            if (!grouped[attr.group.name]) grouped[attr.group.name] = [];
            grouped[attr.group.name].push(attr);
        } else {
            ungrouped.push(attr);
        }
    });

    return (
        <div className={cn('space-y-3', className)}>
            {/* Ungrouped attributes */}
            {ungrouped.map(attr => (
                <div key={attr._id} className="flex justify-between items-start py-1">
                    <span className="text-sm text-muted-foreground">{attr.name}</span>
                    <span className="text-sm font-medium text-right max-w-[60%]">
                        {formatValue(attr)}
                    </span>
                </div>
            ))}

            {/* Grouped attributes */}
            {Object.entries(grouped).map(([groupName, attrs]) => (
                <div key={groupName} className="pt-2">
                    <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                        {groupName}
                    </div>
                    {attrs.map(attr => (
                        <div key={attr._id} className="flex justify-between items-start py-1">
                            <span className="text-sm text-muted-foreground">{attr.name}</span>
                            <span className="text-sm font-medium text-right max-w-[60%]">
                                {formatValue(attr)}
                            </span>
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );
};

export default CustomAttributeDisplay;
