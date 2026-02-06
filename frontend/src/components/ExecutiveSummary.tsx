import React from 'react';
import { Card, CardContent } from "./ui/card";
import { TypographyLarge, TypographyMuted } from "./ui/typography";
import { Shield, Users, CheckCircle, Activity } from 'lucide-react';

interface ExecutiveSummaryProps {
    data: {
        totalVendors: number;
        criticalVendors: number;
        complianceRate: number;
        avgRiskScore: number;
    };
}

const ExecutiveSummary: React.FC<ExecutiveSummaryProps> = ({ data }) => {
    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
            <Card className="hover:shadow-md transition-shadow">
                <CardContent className="p-6 flex items-center space-x-4">
                    <div className="p-3 rounded-xl bg-blue-50 text-blue-600">
                        <Users className="w-6 h-6" />
                    </div>
                    <div>
                        <TypographyLarge className="text-2xl font-bold tracking-tight text-slate-900">
                            {data.totalVendors}
                        </TypographyLarge>
                        <TypographyMuted className="text-sm font-medium text-slate-500 mt-0">
                            Total Active Vendors
                        </TypographyMuted>
                    </div>
                </CardContent>
            </Card>

            <Card className="hover:shadow-md transition-shadow border-l-4 border-l-red-500">
                <CardContent className="p-6 flex items-center space-x-4">
                    <div className="p-3 rounded-xl bg-red-50 text-red-600">
                        <Shield className="w-6 h-6" />
                    </div>
                    <div>
                        <TypographyLarge className="text-2xl font-bold tracking-tight text-slate-900">
                            {data.criticalVendors}
                        </TypographyLarge>
                        <TypographyMuted className="text-sm font-medium text-slate-500 mt-0">
                            Critical Risk Vendors
                        </TypographyMuted>
                    </div>
                </CardContent>
            </Card>

            <Card className="hover:shadow-md transition-shadow">
                <CardContent className="p-6 flex items-center space-x-4">
                    <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600">
                        <CheckCircle className="w-6 h-6" />
                    </div>
                    <div>
                        <TypographyLarge className="text-2xl font-bold tracking-tight text-slate-900">
                            {data.complianceRate}%
                        </TypographyLarge>
                        <TypographyMuted className="text-sm font-medium text-slate-500 mt-0">
                            Compliance Rate
                        </TypographyMuted>
                    </div>
                </CardContent>
            </Card>

            <Card className="hover:shadow-md transition-shadow">
                <CardContent className="p-6 flex items-center space-x-4">
                    <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600">
                        <Activity className="w-6 h-6" />
                    </div>
                    <div>
                        <TypographyLarge className="text-2xl font-bold tracking-tight text-slate-900">
                            {data.avgRiskScore}
                        </TypographyLarge>
                        <TypographyMuted className="text-sm font-medium text-slate-500 mt-0">
                            Avg Portfolio Risk
                        </TypographyMuted>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
};

export default ExecutiveSummary;
