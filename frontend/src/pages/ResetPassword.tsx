import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, Loader2, Eye, EyeOff, ArrowLeft, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    CardFooter
} from '../components/ui/card';
import { TypographyMuted } from '../components/ui/typography';
import { VStack } from '../components/ui/layout';
import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const passwordRequirements = [
    { label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
    { label: 'One uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
    { label: 'One lowercase letter', test: (p: string) => /[a-z]/.test(p) },
    { label: 'One number', test: (p: string) => /\d/.test(p) },
    { label: 'One special character', test: (p: string) => /[!@#$%^&*()_\-+={[\]|:;"'<,.>?/\\~`]/.test(p) },
];

const ResetPassword: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const token = searchParams.get('token') || '';
    const tenant = searchParams.get('tenant') || '';

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);

    // Guard — if no token or tenant in URL, show an error immediately
    const isValidLink = Boolean(token && tenant);

    const allRequirementsMet = passwordRequirements.every((r) => r.test(password));
    const passwordsMatch = password === confirmPassword && confirmPassword.length > 0;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!allRequirementsMet) {
            setError('Please meet all password requirements.');
            return;
        }

        if (!passwordsMatch) {
            setError('Passwords do not match.');
            return;
        }

        setLoading(true);

        try {
            await axios.post(`${API_BASE}/api/auth/reset-password`, {
                token,
                tenant,
                password
            });
            setSuccess(true);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Something went wrong. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#060e0b] p-4 relative overflow-hidden">
            {/* Background glow */}
            <div className="absolute inset-0 z-0 opacity-30 pointer-events-none">
                <div className="absolute -top-[30%] -left-[10%] w-[70%] h-[70%] rounded-full bg-[#5cf2c2]/10 blur-[120px]" />
                <div className="absolute top-[20%] -right-[10%] w-[50%] h-[60%] rounded-full bg-[#5cf2c2]/5 blur-[100px]" />
            </div>

            <Card
                className="w-full max-w-lg z-10 shadow-2xl bg-[#0f1f19] text-slate-100 p-2"
                style={{ borderColor: '#1e332a', borderWidth: '1px' }}
            >
                <CardHeader className="space-y-1 text-center pb-2">
                    <div className="flex justify-center mb-4">
                        <img
                            src="/igris-logo-dark.png"
                            alt="Igris TPRM"
                            className="h-10 w-auto object-contain"
                            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                        />
                    </div>
                    <CardTitle className="tracking-tight text-3xl text-slate-100">
                        {success ? 'Password updated' : 'Set new password'}
                    </CardTitle>
                    <CardDescription className="text-[#8f9d98] text-base">
                        {success
                            ? 'Your password has been changed successfully.'
                            : 'Choose a strong password for your account.'}
                    </CardDescription>
                </CardHeader>

                <CardContent>
                    {/* ── Invalid link state ── */}
                    {!isValidLink && (
                        <VStack gap={4}>
                            <div className="flex flex-col items-center gap-4 py-4 text-center">
                                <div className="flex items-center justify-center w-16 h-16 rounded-full bg-destructive/10 border border-destructive/30">
                                    <XCircle className="w-8 h-8 text-destructive" />
                                </div>
                                <p className="text-slate-300 text-sm">
                                    This password reset link is invalid or missing required parameters.
                                    Please request a new one.
                                </p>
                            </div>
                            <Link to="/forgot-password">
                                <Button className="w-full h-12 bg-[#5cf2c2] text-[#042018] hover:bg-[#4adea9] font-semibold">
                                    Request a new link
                                </Button>
                            </Link>
                        </VStack>
                    )}

                    {/* ── Success state ── */}
                    {isValidLink && success && (
                        <VStack gap={6}>
                            <div className="flex flex-col items-center gap-4 py-4">
                                <div className="flex items-center justify-center w-16 h-16 rounded-full bg-[#5cf2c2]/10 border border-[#5cf2c2]/30">
                                    <CheckCircle className="w-8 h-8 text-[#5cf2c2]" />
                                </div>
                                <p className="text-slate-300 text-sm text-center">
                                    Your password has been reset. You can now sign in with your new password.
                                </p>
                            </div>
                            <Button
                                className="w-full h-12 bg-[#5cf2c2] text-[#042018] hover:bg-[#4adea9] font-semibold"
                                onClick={() => navigate('/login')}
                            >
                                Go to Sign In
                            </Button>
                        </VStack>
                    )}

                    {/* ── Form state ── */}
                    {isValidLink && !success && (
                        <form onSubmit={handleSubmit}>
                            <VStack gap={4}>
                                {error && (
                                    <div className="bg-destructive/15 text-destructive text-sm p-3 rounded-md border border-destructive/20 text-center font-medium">
                                        {error}
                                    </div>
                                )}

                                {/* New Password */}
                                <VStack gap={2}>
                                    <Label htmlFor="password" className="text-slate-300">
                                        New Password
                                    </Label>
                                    <div className="relative">
                                        <Lock className="absolute left-3 top-2.5 h-4 w-4 text-[#8f9d98]" />
                                        <Input
                                            id="password"
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder="••••••••"
                                            className="pl-10 pr-10 h-12 text-base bg-[#060e0b] text-slate-100 placeholder:text-[#8f9d98]"
                                            style={{ borderColor: '#1e332a' }}
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            required
                                            autoFocus
                                        />
                                        <button
                                            type="button"
                                            className="absolute right-3 top-2.5 text-[#8f9d98] hover:text-slate-300 transition-colors"
                                            onClick={() => setShowPassword(!showPassword)}
                                            tabIndex={-1}
                                        >
                                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                        </button>
                                    </div>
                                </VStack>

                                {/* Password requirements */}
                                {password.length > 0 && (
                                    <div className="grid grid-cols-1 gap-1 px-1">
                                        {passwordRequirements.map((req) => {
                                            const met = req.test(password);
                                            return (
                                                <div key={req.label} className="flex items-center gap-2">
                                                    <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${met ? 'bg-[#5cf2c2]' : 'bg-[#3d5a4f]'}`} />
                                                    <span className={`text-xs ${met ? 'text-[#5cf2c2]' : 'text-[#8f9d98]'}`}>
                                                        {req.label}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {/* Confirm Password */}
                                <VStack gap={2}>
                                    <Label htmlFor="confirmPassword" className="text-slate-300">
                                        Confirm New Password
                                    </Label>
                                    <div className="relative">
                                        <Lock className="absolute left-3 top-2.5 h-4 w-4 text-[#8f9d98]" />
                                        <Input
                                            id="confirmPassword"
                                            type={showConfirm ? 'text' : 'password'}
                                            placeholder="••••••••"
                                            className={`pl-10 pr-10 h-12 text-base bg-[#060e0b] text-slate-100 placeholder:text-[#8f9d98] transition-colors ${
                                                confirmPassword.length > 0
                                                    ? passwordsMatch
                                                        ? 'border-[#5cf2c2]/50'
                                                        : 'border-destructive/50'
                                                    : ''
                                            }`}
                                            style={{ borderColor: confirmPassword.length > 0 ? undefined : '#1e332a' }}
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            required
                                        />
                                        <button
                                            type="button"
                                            className="absolute right-3 top-2.5 text-[#8f9d98] hover:text-slate-300 transition-colors"
                                            onClick={() => setShowConfirm(!showConfirm)}
                                            tabIndex={-1}
                                        >
                                            {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                        </button>
                                    </div>
                                    {confirmPassword.length > 0 && !passwordsMatch && (
                                        <p className="text-xs text-destructive">Passwords do not match</p>
                                    )}
                                </VStack>

                                <Button
                                    type="submit"
                                    className="w-full h-12 text-base bg-[#5cf2c2] text-[#042018] hover:bg-[#4adea9] font-semibold"
                                    disabled={loading || !allRequirementsMet || !passwordsMatch}
                                >
                                    {loading ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#042018]" />
                                            Updating password...
                                        </>
                                    ) : (
                                        'Set New Password'
                                    )}
                                </Button>
                            </VStack>
                        </form>
                    )}
                </CardContent>

                <CardFooter className="flex flex-col items-center pt-2 pb-4">
                    <Link
                        to="/login"
                        className="flex items-center gap-1.5 text-sm text-[#8f9d98] hover:text-[#5cf2c2] transition-colors"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back to sign in
                    </Link>
                    <TypographyMuted className="text-[#8f9d98] text-xs mt-3">
                        TPRM Enterprise isolation is active
                    </TypographyMuted>
                </CardFooter>
            </Card>
        </div>
    );
};

export default ResetPassword;
