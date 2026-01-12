import React, { useState } from 'react';
import { AlertTriangle, Info, CheckCircle, HelpCircle } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "./ui/dialog";

interface ConfirmationModalProps {
    show: boolean;
    onHide: () => void;
    onConfirm: (inputValue?: string) => void;
    title: string;
    message: string;
    variant?: 'primary' | 'danger' | 'warning' | 'success' | 'info';
    confirmText?: string;
    cancelText?: string;
    showInput?: boolean;
    inputPlaceholder?: string;
    inputLabel?: string;
    requireInput?: boolean;
}

const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
    show,
    onHide,
    onConfirm,
    title,
    message,
    variant = 'primary',
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    showInput = false,
    inputPlaceholder = '',
    inputLabel = 'Please enter value:',
    requireInput = false
}) => {
    const [inputValue, setInputValue] = useState<string>('');

    const handleConfirm = () => {
        if (showInput && requireInput && !inputValue.trim()) {
            return;
        }
        onConfirm(showInput ? inputValue : undefined);
        setInputValue('');
    };

    const handleHide = () => {
        setInputValue('');
        onHide();
    };

    const getIcon = () => {
        switch (variant) {
            case 'danger': return <AlertTriangle className="text-destructive h-12 w-12 mx-auto mb-4" />;
            case 'warning': return <AlertTriangle className="text-yellow-500 h-12 w-12 mx-auto mb-4" />;
            case 'success': return <CheckCircle className="text-green-500 h-12 w-12 mx-auto mb-4" />;
            case 'info': return <Info className="text-blue-500 h-12 w-12 mx-auto mb-4" />;
            default: return <HelpCircle className="text-primary h-12 w-12 mx-auto mb-4" />;
        }
    };

    const getBtnVariant = () => {
        if (variant === 'danger') return 'destructive';
        if (variant === 'success') return 'default'; // Success usually just uses default with green styling if customized, but default is primary
        // Shadcn doesn't have standard specific success/warning variants, but we can customize or just use default/destructive/outline
        return 'default';
    };

    return (
        <Dialog open={show} onOpenChange={(open: boolean) => !open && handleHide()}>
            <DialogContent className="sm:max-w-md text-center">
                <div className="flex flex-col items-center justify-center pt-4">
                    {getIcon()}
                    <DialogHeader>
                        <DialogTitle className="text-center text-xl">{title}</DialogTitle>
                    </DialogHeader>
                </div>
                <div className="text-muted-foreground text-center mb-4">
                    {message}
                </div>

                {showInput && (
                    <div className="grid w-full items-center gap-1.5 text-left mb-4">
                        {inputLabel && <Label>{inputLabel}</Label>}
                        <Input
                            type="text"
                            placeholder={inputPlaceholder}
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            className="col-span-3"
                        />
                    </div>
                )}

                <DialogFooter className="sm:justify-center gap-2">
                    <Button type="button" variant="secondary" onClick={handleHide}>
                        {cancelText}
                    </Button>
                    <Button
                        type="button"
                        variant={getBtnVariant()}
                        className={variant === 'success' ? 'bg-green-600 hover:bg-green-700' : ''}
                        onClick={handleConfirm}
                        disabled={showInput && requireInput && !inputValue.trim()}
                    >
                        {confirmText}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export default ConfirmationModal;
