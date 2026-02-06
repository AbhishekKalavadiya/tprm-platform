/**
 * CM Vendors Page
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { AlertCircle, Plus, Trash2, Globe, Activity, Calendar, Download } from 'lucide-react';
import api from '../services/api';
import { CMVendor } from '../types';
import AddCMVendorDialog from '../components/AddCMVendorDialog';
import { Container, Grid, VStack, HStack } from '../components/ui/layout';

interface CMVendorsProps {
    embedded?: boolean;
}

import ConfirmationModal from '../components/ConfirmationModal';

const CMVendors: React.FC<CMVendorsProps> = ({ embedded = false }) => {
    const navigate = useNavigate();
    const { cmEnabled, cmTier } = useAuth();
    const { showToast } = useToast();
    const [vendors, setVendors] = useState<CMVendor[]>([]);
    const [loading, setLoading] = useState(true);
    const [showAddDialog, setShowAddDialog] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [deleteConfirmation, setDeleteConfirmation] = useState<{
        show: boolean;
        id: string | null;
        name: string;
    }>({ show: false, id: null, name: '' });

    const fetchVendors = async () => {
        try {
            setLoading(true);
            const response = await api.get('/cm/vendors');
            setVendors(response.data.data.vendors || []);
        } catch (error: any) {
            console.error('Error fetching vendors:', error);
            if (error.response?.status !== 403) {
                showToast('Failed to load vendors', 'error');
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (cmEnabled) {
            fetchVendors();
        } else {
            setLoading(false);
        }
    }, [cmEnabled]);

    const handleDeleteVendor = (vendorId: string, vendorName: string) => {
        setDeleteConfirmation({
            show: true,
            id: vendorId,
            name: vendorName
        });
    };

    const confirmDeleteVendor = async () => {
        if (!deleteConfirmation.id) return;
        try {
            setDeletingId(deleteConfirmation.id);
            await api.delete(`/cm/vendors/${deleteConfirmation.id}`);
            showToast('Vendor deleted successfully', 'success');
            setVendors(prev => prev.filter(v => v._id !== deleteConfirmation.id));
        } catch (error: any) {
            console.error('Delete error:', error);
            showToast('Failed to delete vendor', 'error');
        } finally {
            setDeletingId(null);
            setDeleteConfirmation({ show: false, id: null, name: '' });
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'active': return 'bg-green-100 text-green-700 border-green-200';
            case 'paused': return 'bg-yellow-100 text-yellow-700 border-yellow-200';
            case 'archived': return 'bg-gray-100 text-gray-500 border-gray-200';
            default: return 'bg-blue-100 text-blue-700 border-blue-200';
        }
    };

    const getRiskScoreColor = (score?: number) => {
        if (!score) return 'text-muted-foreground';
        if (score >= 80) return 'text-red-600 font-bold';
        if (score >= 60) return 'text-orange-600 font-semibold';
        if (score >= 40) return 'text-yellow-600';
        return 'text-green-600';
    };

    if (!cmEnabled) {
        return (
            <Container className="py-8">
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <AlertCircle className="h-5 w-5 text-yellow-500" />
                            Continuous Monitoring Not Enabled
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p>Continuous Monitoring is not enabled for your organization.</p>
                        <p className="text-sm text-muted-foreground mt-2">
                            Contact support to enable CM and start monitoring your vendors' external risk posture.
                        </p>
                    </CardContent>
                </Card>
            </Container>
        );
    }

    const handleExport = async () => {
        try {
            const response = await api.get('/cm/export', { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `cm_export_${new Date().toISOString().split('T')[0]}.csv`);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (error) {
            console.error('Export failed:', error);
            showToast('Failed to export data', 'error');
        }
    };

    const Content = (
        <VStack gap={6} className={embedded ? "p-6" : ""}>
            {/* Header - Hide if embedded, or adjust */}
            {!embedded && (
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-3xl font-bold">CM Vendors</h1>
                        <p className="text-muted-foreground">
                            Continuous Monitoring • {cmTier?.toUpperCase() || 'STARTER'} Tier
                        </p>
                    </div>
                </div>
            )}

            {/* Actions Bar (Need this even if embedded) */}
            <div className={`flex justify-between items-center ${embedded ? '' : 'hidden'}`}>
                <div>
                    {embedded && (
                        <p className="text-muted-foreground">
                            {cmTier?.toUpperCase() || 'STARTER'} Tier • {vendors.length} Vendors Monitored
                        </p>
                    )}
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={handleExport}>
                        <Download className="h-4 w-4 mr-2" />
                        Export All Data
                    </Button>
                    <Button onClick={() => setShowAddDialog(true)}>
                        <Plus className="h-4 w-4 mr-2" />
                        Add Vendor
                    </Button>
                </div>
            </div>

            {/* Loading State */}
            {loading && (
                <div className="text-center py-12">
                    <p className="text-muted-foreground">Loading vendors...</p>
                </div>
            )}

            {/* Empty State */}
            {!loading && vendors.length === 0 && (
                <Card>
                    <CardContent className="text-center py-12">
                        <Globe className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                        <h3 className="text-lg font-semibold mb-2">No Vendors Yet</h3>
                        <p className="text-muted-foreground mb-4">
                            Add your first vendor to start continuous monitoring
                        </p>
                        <Button onClick={() => setShowAddDialog(true)}>
                            <Plus className="h-4 w-4 mr-2" />
                            Add Your First Vendor
                        </Button>
                    </CardContent>
                </Card>
            )}

            {/* Vendor Grid */}
            {!loading && vendors.length > 0 && (
                <Grid cols={3} gap={4}>
                    {vendors.map((vendor) => (
                        <Card key={vendor._id} className="hover:shadow-md transition-shadow">
                            <CardHeader className="pb-3">
                                <div className="flex justify-between items-start">
                                    <div className="flex-1">
                                        <CardTitle className="text-lg mb-1">{vendor.name}</CardTitle>
                                        <CardDescription className="flex items-center gap-1">
                                            <Globe className="h-3 w-3" />
                                            {vendor.primaryDomain}
                                        </CardDescription>
                                    </div>
                                    <Badge
                                        variant="outline"
                                        className={`${getStatusColor(vendor.monitoringStatus)} text-xs`}
                                    >
                                        {vendor.monitoringStatus}
                                    </Badge>
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {/* Risk Score */}
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-muted-foreground">Risk Score:</span>
                                    <span className={`text-sm ${getRiskScoreColor(vendor.currentRiskScore)}`}>
                                        {vendor.currentRiskScore ? `${vendor.currentRiskScore}/100` : 'N/A'}
                                    </span>
                                </div>

                                {/* Discovered Assets */}
                                {(vendor.discoveredDomains || vendor.discoveredIps) && (
                                    <div className="text-xs text-muted-foreground">
                                        <Activity className="h-3 w-3 inline mr-1" />
                                        {vendor.discoveredDomains?.length || 0} domains • {vendor.discoveredIps?.length || 0} IPs
                                    </div>
                                )}

                                {/* Created Date */}
                                <div className="text-xs text-muted-foreground flex items-center gap-1">
                                    <Calendar className="h-3 w-3" />
                                    Added {new Date(vendor.createdAt).toLocaleDateString()}
                                </div>

                                {/* Tags */}
                                {vendor.tags && vendor.tags.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                        {vendor.tags.slice(0, 3).map((tag, idx) => (
                                            <Badge key={idx} variant="secondary" className="text-xs">
                                                {tag}
                                            </Badge>
                                        ))}
                                    </div>
                                )}

                                {/* Actions */}
                                <div className="flex gap-2 pt-2 border-t">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="flex-1"
                                        onClick={() => navigate(`/cm/vendors/${vendor._id}`)}
                                    >
                                        View Details
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                        onClick={() => handleDeleteVendor(vendor._id, vendor.name)}
                                        disabled={deletingId === vendor._id}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </Grid>
            )}

            {/* Add Vendor Dialog */}
            <AddCMVendorDialog
                open={showAddDialog}
                onClose={() => setShowAddDialog(false)}
                onSuccess={fetchVendors}
            />

            <ConfirmationModal
                show={deleteConfirmation.show}
                onHide={() => setDeleteConfirmation({ show: false, id: null, name: '' })}
                onConfirm={confirmDeleteVendor}
                title="Delete Monitored Vendor"
                message={`Are you sure you want to delete "${deleteConfirmation.name}"? This will remove all findings and scores for this vendor. This action cannot be undone.`}
                variant="danger"
                confirmText="Delete"
            />
        </VStack>
    );

    if (embedded) {
        return Content;
    }

    return (
        <Container className="py-8">
            {Content}
        </Container>
    );
};

export default CMVendors;
