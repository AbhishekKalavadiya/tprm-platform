/**
 * Add CM Vendor Dialog Component
 */

import React, { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '../components/ui/dialog';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

interface AddCMVendorDialogProps {
    open: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

const AddCMVendorDialog: React.FC<AddCMVendorDialogProps> = ({ open, onClose, onSuccess }) => {
    const { showToast } = useToast();
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        primaryDomain: '',
        description: '',
        tags: ''
    });
    const [errors, setErrors] = useState<Record<string, string>>({});

    const validateDomain = (domain: string): boolean => {
        // Basic domain validation
        const domainRegex = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/i;
        return domainRegex.test(domain);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Validation
        const newErrors: Record<string, string> = {};

        if (!formData.name.trim()) {
            newErrors.name = 'Vendor name is required';
        }

        if (!formData.primaryDomain.trim()) {
            newErrors.primaryDomain = 'Primary domain is required';
        } else if (!validateDomain(formData.primaryDomain)) {
            newErrors.primaryDomain = 'Invalid domain format (e.g., example.com)';
        }

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        setLoading(true);
        setErrors({});

        try {
            const tags = formData.tags
                .split(',')
                .map(t => t.trim())
                .filter(t => t.length > 0);

            await api.post('/cm/vendors', {
                name: formData.name,
                primaryDomain: formData.primaryDomain.toLowerCase(),
                description: formData.description || undefined,
                tags: tags.length > 0 ? tags : undefined
            });

            showToast('Vendor added successfully! Discovery will begin shortly.', 'success');

            // Reset form
            setFormData({
                name: '',
                primaryDomain: '',
                description: '',
                tags: ''
            });

            onSuccess();
            onClose();
        } catch (error: any) {
            console.error('Error adding vendor:', error);
            const message = error.response?.data?.message || 'Failed to add vendor';
            showToast(message, 'error');

            // Handle specific errors
            if (message.toLowerCase().includes('already exists')) {
                setErrors({ primaryDomain: 'A vendor with this domain already exists' });
            }
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (field: string, value: string) => {
        setFormData(prev => ({ ...prev, [field]: value }));
        // Clear error for this field
        if (errors[field]) {
            setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors[field];
                return newErrors;
            });
        }
    };

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[525px]">
                <DialogHeader>
                    <DialogTitle>Add Vendor for Continuous Monitoring</DialogTitle>
                    <DialogDescription>
                        Enter the vendor's primary domain. We'll automatically discover and monitor their external risk posture.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit}>
                    <div className="grid gap-4 py-4">
                        {/* Vendor Name */}
                        <div className="grid gap-2">
                            <Label htmlFor="name">
                                Vendor Name <span className="text-red-500">*</span>
                            </Label>
                            <Input
                                id="name"
                                placeholder="e.g., Acme Corporation"
                                value={formData.name}
                                onChange={(e) => handleChange('name', e.target.value)}
                                disabled={loading}
                                className={errors.name ? 'border-red-500' : ''}
                            />
                            {errors.name && (
                                <p className="text-sm text-red-500">{errors.name}</p>
                            )}
                        </div>

                        {/* Primary Domain */}
                        <div className="grid gap-2">
                            <Label htmlFor="primaryDomain">
                                Primary Domain <span className="text-red-500">*</span>
                            </Label>
                            <Input
                                id="primaryDomain"
                                placeholder="e.g., acme.com"
                                value={formData.primaryDomain}
                                onChange={(e) => handleChange('primaryDomain', e.target.value)}
                                disabled={loading}
                                className={errors.primaryDomain ? 'border-red-500' : ''}
                            />
                            {errors.primaryDomain && (
                                <p className="text-sm text-red-500">{errors.primaryDomain}</p>
                            )}
                            <p className="text-xs text-muted-foreground">
                                We'll automatically discover subdomains, IPs, and services
                            </p>
                        </div>

                        {/* Description (Optional) */}
                        <div className="grid gap-2">
                            <Label htmlFor="description">Description (Optional)</Label>
                            <Textarea
                                id="description"
                                placeholder="Brief description of this vendor..."
                                value={formData.description}
                                onChange={(e) => handleChange('description', e.target.value)}
                                disabled={loading}
                                rows={2}
                            />
                        </div>

                        {/* Tags (Optional) */}
                        <div className="grid gap-2">
                            <Label htmlFor="tags">Tags (Optional)</Label>
                            <Input
                                id="tags"
                                placeholder="e.g., cloud, payment, critical"
                                value={formData.tags}
                                onChange={(e) => handleChange('tags', e.target.value)}
                                disabled={loading}
                            />
                            <p className="text-xs text-muted-foreground">
                                Comma-separated tags for categorization
                            </p>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                            disabled={loading}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={loading}>
                            {loading ? 'Adding...' : 'Add Vendor'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

export default AddCMVendorDialog;
