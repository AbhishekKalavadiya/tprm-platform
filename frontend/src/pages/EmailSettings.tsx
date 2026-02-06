
import React, { useState, useEffect } from "react";
import PageHeader from '../components/PageHeader';
import axios from "axios";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Container, Grid } from "../components/ui/layout";
import { useToast } from "../context/ToastContext";
import { Checkbox } from "../components/ui/checkbox";

const EmailSettings = () => {
    const { showToast } = useToast();
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        host: '',
        port: 587,
        user: '',
        pass: '',
        fromEmail: '',
        fromName: 'TPRM Platform',
        secure: false,
        enabled: false
    });

    useEffect(() => {
        fetchSettings();
    }, []);

    const fetchSettings = async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.get('http://localhost:5002/api/tenant-config', {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (response.data.success && response.data.data.emailSettings) {
                setFormData(prev => ({
                    ...prev,
                    ...response.data.data.emailSettings
                }));
            }
        } catch (error) {
            console.error('Error fetching email settings:', error);
            // showToast('Failed to load settings', 'error');
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    const handleCheckboxChange = (name: string, checked: boolean) => {
        setFormData(prev => ({
            ...prev,
            [name]: checked
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            await axios.put('http://localhost:5002/api/tenant-config/email', formData, {
                headers: { Authorization: `Bearer ${token}` }
            });
            showToast('Email settings saved successfully', 'success');
        } catch (error) {
            console.error('Error saving email settings:', error);
            showToast('Failed to save settings', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="h-full overflow-hidden flex flex-col">
            <Container className="py-6">
                <PageHeader
                    title="Email Configuration"
                    subtitle="Configure SMTP settings for outgoing emails."
                    breadcrumbs={[{ label: 'Home' }, { label: 'Settings', href: '/settings' }, { label: 'Email' }]}
                />
            </Container>

            <div className="flex-1 overflow-auto flex flex-col min-h-0">
                <Container className="pb-8 max-w-3xl">
                    <Card>
                        <CardHeader>
                            <CardTitle>SMTP Settings</CardTitle>
                            <CardDescription>
                                Enter the details of your email provider (e.g., Gmail, SendGrid, Office365).
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleSubmit} className="space-y-6">
                                <div className="flex items-center space-x-2">
                                    <Checkbox
                                        id="enabled"
                                        checked={formData.enabled}
                                        onCheckedChange={(checked) => handleCheckboxChange('enabled', checked as boolean)}
                                    />
                                    <label
                                        htmlFor="enabled"
                                        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                                    >
                                        Enable Custom Email Configuration
                                    </label>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium">SMTP Host</label>
                                        <Input
                                            name="host"
                                            placeholder="smtp.example.com"
                                            value={formData.host}
                                            onChange={handleChange}
                                            disabled={!formData.enabled}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium">Port</label>
                                        <Input
                                            name="port"
                                            type="number"
                                            placeholder="587"
                                            value={formData.port}
                                            onChange={handleChange}
                                            disabled={!formData.enabled}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium">Username</label>
                                        <Input
                                            name="user"
                                            placeholder="user@example.com"
                                            value={formData.user}
                                            onChange={handleChange}
                                            disabled={!formData.enabled}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium">Password</label>
                                        <Input
                                            name="pass"
                                            type="password"
                                            placeholder="••••••••"
                                            value={formData.pass}
                                            onChange={handleChange}
                                            disabled={!formData.enabled}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium">From Email</label>
                                        <Input
                                            name="fromEmail"
                                            placeholder="noreply@company.com"
                                            value={formData.fromEmail}
                                            onChange={handleChange}
                                            disabled={!formData.enabled}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium">From Name</label>
                                        <Input
                                            name="fromName"
                                            placeholder="TPRM Notifications"
                                            value={formData.fromName}
                                            onChange={handleChange}
                                            disabled={!formData.enabled}
                                        />
                                    </div>
                                </div>

                                <div className="flex items-center space-x-2">
                                    <Checkbox
                                        id="secure"
                                        checked={formData.secure}
                                        onCheckedChange={(checked) => handleCheckboxChange('secure', checked as boolean)}
                                        disabled={!formData.enabled}
                                    />
                                    <label
                                        htmlFor="secure"
                                        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                                    >
                                        Use SSL/TLS (Secure Connection)
                                    </label>
                                </div>

                                <div className="flex justify-end space-x-4">
                                    <Button type="button" variant="outline" onClick={() => window.history.back()}>
                                        Cancel
                                    </Button>
                                    <Button type="submit" disabled={loading || !formData.enabled}>
                                        {loading ? 'Saving...' : 'Save Configuration'}
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                </Container>
            </div>
        </div>
    );
};

export default EmailSettings;
