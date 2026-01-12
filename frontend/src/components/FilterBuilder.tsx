import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Card, CardContent } from './ui/card';

export interface FilterCondition {
    id: string;
    field: string;
    operator: 'contains' | 'equals' | 'not_equals';
    value: string;
    relation: 'AND' | 'OR';
}

interface FilterBuilderProps {
    fields: { value: string; label: string }[];
    filters: FilterCondition[];
    onFiltersChange: (filters: FilterCondition[]) => void;
    onClose: () => void;
}

const FilterBuilder: React.FC<FilterBuilderProps> = ({ fields, filters, onFiltersChange, onClose }) => {
    const [localFilters, setLocalFilters] = useState<FilterCondition[]>(filters.length > 0 ? filters : []);

    const addCondition = () => {
        const newCondition: FilterCondition = {
            id: Math.random().toString(36).substr(2, 9),
            field: fields[0]?.value || '',
            operator: 'contains',
            value: '',
            relation: 'AND',
        };
        setLocalFilters([...localFilters, newCondition]);
    };

    const removeCondition = (id: string) => {
        setLocalFilters(localFilters.filter(f => f.id !== id));
    };

    const updateCondition = (id: string, updates: Partial<FilterCondition>) => {
        setLocalFilters(localFilters.map(f => (f.id === id ? { ...f, ...updates } : f)));
    };

    const handleApply = () => {
        onFiltersChange(localFilters);
        onClose();
    };

    const handleClear = () => {
        setLocalFilters([]);
        onFiltersChange([]);
    };

    return (
        <Card className="border-border bg-card shadow-xl overflow-hidden">
            <CardContent className="p-4 space-y-4">
                <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                        Advanced Filters
                        {localFilters.length > 0 && (
                            <span className="bg-primary text-primary-foreground text-[10px] px-1.5 py-0.5 rounded-full">
                                {localFilters.length}
                            </span>
                        )}
                    </h3>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose}>
                        <X className="h-4 w-4" />
                    </Button>
                </div>

                {localFilters.length === 0 ? (
                    <div className="text-center py-4 border-2 border-dashed border-muted rounded-lg">
                        <p className="text-xs text-muted-foreground mb-3">No active filters. Add a condition to refine your view.</p>
                        <div className="flex justify-center gap-2">
                            <Button variant="outline" size="sm" onClick={addCondition}>
                                <Plus className="h-3 w-3 mr-2" />
                                Add Condition
                            </Button>
                            {filters.length > 0 && (
                                <Button variant="ghost" size="sm" className="text-xs text-destructive" onClick={handleClear}>
                                    Reset All
                                </Button>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {localFilters.map((filter, index) => (
                            <div key={filter.id} className="flex flex-wrap items-center gap-2 group">
                                {index > 0 && (
                                    <div className="w-20">
                                        <Select
                                            value={filter.relation}
                                            onValueChange={(val) => updateCondition(filter.id, { relation: val as 'AND' | 'OR' })}
                                        >
                                            <SelectTrigger className="h-8 text-xs font-bold bg-background">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="AND">AND</SelectItem>
                                                <SelectItem value="OR">OR</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}
                                {index === 0 && <div className="w-20 text-xs font-medium text-muted-foreground pl-2 text-center">Where</div>}

                                <div className="w-[180px]">
                                    <Select
                                        value={filter.field}
                                        onValueChange={(val) => updateCondition(filter.id, { field: val })}
                                    >
                                        <SelectTrigger className="h-8 text-xs bg-background">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {fields.map(f => (
                                                <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="w-[130px]">
                                    <Select
                                        value={filter.operator}
                                        onValueChange={(val) => updateCondition(filter.id, { operator: val as any })}
                                    >
                                        <SelectTrigger className="h-8 text-xs bg-background">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="contains">contains</SelectItem>
                                            <SelectItem value="equals">equals</SelectItem>
                                            <SelectItem value="not_equals">not equals</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="flex-1 min-w-[150px]">
                                    <Input
                                        className="h-8 text-xs pr-8 bg-background"
                                        placeholder="Value..."
                                        value={filter.value}
                                        onChange={(e) => updateCondition(filter.id, { value: e.target.value })}
                                    />
                                </div>

                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                                    onClick={() => removeCondition(filter.id)}
                                >
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                        ))}

                        <div className="pt-4 flex items-center justify-between border-t border-border">
                            <Button variant="outline" size="sm" className="h-8 text-xs" onClick={addCondition}>
                                <Plus className="h-3 w-3 mr-2" />
                                Add Filter
                            </Button>
                            <div className="flex gap-2">
                                <Button variant="ghost" size="sm" className="h-8 text-xs text-muted-foreground" onClick={handleClear}>
                                    Clear All
                                </Button>
                                <Button size="sm" className="h-8 text-xs" onClick={handleApply}>
                                    Apply Filters
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
};

export default FilterBuilder;
