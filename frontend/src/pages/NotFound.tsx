import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { TypographyH1, TypographyP } from '../components/ui/typography';
import { ArrowLeft, Construction } from 'lucide-react';

const NotFound: React.FC = () => {
    const navigate = useNavigate();

    return (
        <div className="flex flex-col items-center justify-center h-[80vh] text-center p-4">
            <div className="bg-slate-100 p-6 rounded-full mb-6 dark:bg-slate-800">
                <Construction className="h-16 w-16 text-slate-400 dark:text-slate-500" />
            </div>

            <TypographyH1 className="mb-2">404 - Not Found</TypographyH1>

            <TypographyP className="text-xl text-muted-foreground mb-8 max-w-md">
                This page is either under construction or will be implemented soon.
            </TypographyP>

            <div className="flex gap-4">
                <Button onClick={() => navigate(-1)} variant="outline">
                    <ArrowLeft className="mr-2 h-4 w-4" /> Go Back
                </Button>
                <Button onClick={() => navigate('/dashboard')}>
                    Go to Dashboard
                </Button>
            </div>
        </div>
    );
};

export default NotFound;
