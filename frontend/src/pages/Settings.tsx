
import React, { useState, useEffect } from "react";
import PageHeader from '../components/PageHeader';
import { SecurityDomainManager } from '../components/SecurityDomainManager';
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


const Settings = () => {



    return (
        <div className="h-full overflow-hidden flex flex-col">
            <Container className="py-6">
                <PageHeader
                    title="Settings"
                    subtitle="Manage your tenant configurations."
                    breadcrumbs={[{ label: 'Home' }, { label: 'Settings' }]}
                />
            </Container>

            <div className="flex-1 overflow-auto flex flex-col min-h-0">
                <Container className="pb-8">
                    {/* Automation Settings Card */}
                    <Grid cols={2} gap={4}>
                        <Card>
                            <CardHeader>
                                <CardTitle>Workflow Automation</CardTitle>
                                <CardDescription>
                                    Configure automated rules, lifecycle triggers, and offboarding workflows.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Button variant="outline" className="w-full" onClick={() => window.location.href = '/settings/automation'}>
                                    Manage Automation Rules
                                </Button>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle>Risk Scoring</CardTitle>
                                <CardDescription>
                                    Define global risk factor weights and scoring tiers.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Button variant="outline" className="w-full" onClick={() => window.location.href = '/settings/scoring'}>
                                    Configure Scoring Logic
                                </Button>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle>Email Configuration</CardTitle>
                                <CardDescription>
                                    Configure SMTP settings for outgoing system emails.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Button variant="outline" className="w-full" onClick={() => window.location.href = '/settings/email'}>
                                    Manage Email Settings
                                </Button>
                            </CardContent>
                        </Card>
                    </Grid>

                    {/* Security Domains */}
                    <div className="mt-6">
                        <SecurityDomainManager />
                    </div>
                </Container>
            </div>
        </div>
    );
};

export default Settings;
