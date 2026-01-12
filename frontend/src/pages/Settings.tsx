
import React, { useState, useEffect } from "react";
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
import { Badge } from "../components/ui/badge";
import { X, Plus, Save } from "lucide-react";
import { TypographyH2, TypographyP } from "../components/ui/typography";

interface TenantSettings {
    dataElementOptions: string[];
}

const Settings = () => {
    const [settings, setSettings] = useState<TenantSettings | null>(null);
    const [loading, setLoading] = useState(true);
    const [newOption, setNewOption] = useState("");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    useEffect(() => {
        fetchSettings();
    }, []);

    const fetchSettings = async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.get(`${process.env.REACT_APP_API_URL || 'http://localhost:5000'}/api/tenants/settings`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (response.data.success) {
                setSettings(response.data.data);
            }
        } catch (error) {
            console.error("Error fetching settings:", error);
            setError("Failed to load settings.");
        } finally {
            setLoading(false);
        }
    };

    const handleAddOption = () => {
        setError(null);
        setSuccess(null);
        if (!newOption.trim()) return;
        if (settings?.dataElementOptions.includes(newOption.trim())) {
            setError("This option already exists.");
            return;
        }

        setSettings(prev => prev ? {
            ...prev,
            dataElementOptions: [...prev.dataElementOptions, newOption.trim()]
        } : null);
        setNewOption("");
    };

    const handleRemoveOption = (option: string) => {
        setError(null);
        setSuccess(null);
        setSettings(prev => prev ? {
            ...prev,
            dataElementOptions: prev.dataElementOptions.filter(o => o !== option)
        } : null);
    };

    const handleSave = async () => {
        if (!settings) return;
        setSaving(true);
        setError(null);
        setSuccess(null);
        try {
            const token = localStorage.getItem('token');
            await axios.put(`${process.env.REACT_APP_API_URL || 'http://localhost:5000'}/api/tenants/settings/data-elements`,
                { dataElementOptions: settings.dataElementOptions },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setSuccess("Settings saved successfully.");
        } catch (error) {
            console.error("Error saving settings:", error);
            setError("Failed to save settings.");
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="p-8">Loading settings...</div>;

    return (
        <div className="h-full overflow-hidden flex flex-col space-y-6">
            <div className="shrink-0 flex justify-between items-center">
                <div>
                    <TypographyH2>Settings</TypographyH2>
                    <TypographyP className="text-muted-foreground">
                        Manage your tenant configurations.
                    </TypographyP>
                </div>
            </div>

            <div className="flex-1 overflow-auto space-y-6 pb-10">
                <Card>
                    <CardHeader>
                        <CardTitle>Data Elements</CardTitle>
                        <CardDescription>
                            Configure the list of data elements available for vendor classification.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {error && (
                            <div className="bg-destructive/15 text-destructive text-sm p-3 rounded-md border border-destructive/20 font-medium">
                                {error}
                            </div>
                        )}
                        {success && (
                            <div className="bg-green-100 text-green-800 text-sm p-3 rounded-md border border-green-200 font-medium">
                                {success}
                            </div>
                        )}

                        <div className="flex gap-2">
                            <Input
                                placeholder="Add new data element (e.g., GDPR, PCI-DSS)"
                                value={newOption}
                                onChange={(e) => setNewOption(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleAddOption()}
                                className="max-w-md"
                            />
                            <Button onClick={handleAddOption} variant="secondary">
                                <Plus className="h-4 w-4 mr-2" /> Add
                            </Button>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-2">
                            {settings?.dataElementOptions.map((option) => (
                                <Badge key={option} variant="outline" className="pl-3 pr-1 py-1 text-sm">
                                    {option}
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-4 w-4 ml-2 hover:bg-destructive hover:text-destructive-foreground rounded-full"
                                        onClick={() => handleRemoveOption(option)}
                                    >
                                        <X className="h-3 w-3" />
                                    </Button>
                                </Badge>
                            ))}
                            {settings?.dataElementOptions.length === 0 && (
                                <span className="text-muted-foreground italic">No data elements configured.</span>
                            )}
                        </div>

                        <div className="pt-4">
                            <Button onClick={handleSave} disabled={saving}>
                                {saving ? "Saving..." : <><Save className="h-4 w-4 mr-2" /> Save Changes</>}
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};

export default Settings;
