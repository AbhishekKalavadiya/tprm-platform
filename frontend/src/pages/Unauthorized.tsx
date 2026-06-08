import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { TypographyH1, TypographyP } from '../components/ui/typography';
import { ArrowLeft, ShieldAlert } from 'lucide-react';

const Unauthorized: React.FC = () => {
    const navigate = useNavigate();

    return (
        <div className="flex flex-col items-center justify-center h-[80vh] text-center p-4">
            <div className="bg-red-50 dark:bg-red-950/20 p-6 rounded-full mb-6 border border-red-100 dark:border-red-900/30 shadow-lg shadow-red-500/10">
                <ShieldAlert className="h-16 w-16 text-red-500 dark:text-red-400 animate-pulse" />
            </div>

            <TypographyH1 className="mb-2 text-slate-900 dark:text-white tracking-tight">403 - Access Denied</TypographyH1>

            <TypographyP className="text-lg text-muted-foreground mb-8 max-w-md">
                You do not have the required permissions to access this page. Please contact your system administrator if you believe this is an error.
            </TypographyP>

            <div className="flex gap-4">
                <Button onClick={() => navigate(-1)} variant="outline" className="border-slate-200 hover:bg-slate-50 transition-colors">
                    <ArrowLeft className="mr-2 h-4 w-4" /> Go Back
                </Button>
                <Button onClick={() => navigate('/dashboard')} className="bg-blue-600 hover:bg-blue-700 transition-colors">
                    Go to Dashboard
                </Button>
            </div>
        </div>
    );
};

export default Unauthorized;
