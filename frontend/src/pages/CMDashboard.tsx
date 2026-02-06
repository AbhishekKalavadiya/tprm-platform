import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import PageHeader from '../components/PageHeader';
import CMVendors from './CMVendors';
import CMIntegrations from './CMIntegrations';
import { Activity, Plug } from 'lucide-react';
import { Container, VStack } from '../components/ui/layout';

const CMDashboard: React.FC = () => {
    return (
        <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-slate-900/50">
            <Container className="py-6 h-full flex flex-col">
                <VStack gap={6} className="h-full">
                    <PageHeader
                        title="Continuous Monitoring"
                        subtitle="Real-time external risk monitoring and intelligence"
                        breadcrumbs={[{ label: 'Home' }, { label: 'Continuous Monitoring' }]}
                    />

                    <div className="flex-1 min-h-0">
                        <Tabs defaultValue="vendors" className="h-full flex flex-col">
                            <TabsList>
                                <TabsTrigger value="vendors" className="flex items-center gap-2">
                                    <Activity className="h-4 w-4" />
                                    Monitored Vendors
                                </TabsTrigger>
                                <TabsTrigger value="integrations" className="flex items-center gap-2">
                                    <Plug className="h-4 w-4" />
                                    Integrations (Marketplace)
                                </TabsTrigger>
                            </TabsList>

                            <TabsContent value="vendors" className="flex-1 mt-4 data-[state=active]:flex flex-col min-h-0">
                                <div className="bg-white rounded-lg border shadow-sm flex-1 overflow-hidden flex flex-col">
                                    <CMVendors embedded={true} />
                                </div>
                            </TabsContent>

                            <TabsContent value="integrations" className="mt-4">
                                <CMIntegrations />
                            </TabsContent>
                        </Tabs>
                    </div>
                </VStack>
            </Container>
        </div>
    );
};

export default CMDashboard;
