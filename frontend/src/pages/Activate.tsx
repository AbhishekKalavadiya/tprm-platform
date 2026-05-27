/**
 * =============================================================================
 * Activate Page - Secure Account Activation & Bootstrapping
 * =============================================================================
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Loader2, AlertCircle, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Label } from '../components/ui/label';
import {
    TypographyH2,
    TypographyMuted
} from '../components/ui/typography';
import { VStack } from '../components/ui/layout';

// Sub-component for individual password requirement items
interface RequirementItemProps {
    label: string;
    met: boolean;
}

const RequirementItem: React.FC<RequirementItemProps> = ({ label, met }) => {
    return (
        <div className="flex items-center gap-3 text-sm">
            <div
                className={`h-4 w-4 rounded-full border flex items-center justify-center transition-all duration-300 ${
                    met
                        ? 'border-[#5cf2c2] bg-[#5cf2c2]/20 text-[#5cf2c2]'
                        : 'border-slate-600 bg-transparent'
                }`}
            >
                {met && <div className="h-1.5 w-1.5 rounded-full bg-[#5cf2c2]" />}
            </div>
            <span
                className={`transition-colors duration-300 ${
                    met ? 'text-slate-200 font-medium' : 'text-[#8f9d98]'
                }`}
            >
                {label}
            </span>
        </div>
    );
};

const Activate: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { activate } = useAuth();

    // 1. Parse tenant slug and rawToken from URL query
    const tenant = searchParams.get('tenant') || '';
    const rawToken = searchParams.get('token') || '';

    // State managers
    const [verifying, setVerifying] = useState<boolean>(true);
    const [isValid, setIsValid] = useState<boolean>(false);
    const [userInfo, setUserInfo] = useState({ name: '', email: '' });
    const [password, setPassword] = useState<string>('');
    const [showPassword, setShowPassword] = useState<boolean>(false);
    
    const [error, setError] = useState<string>('');
    const [loading, setLoading] = useState<boolean>(false);
    const [activated, setActivated] = useState<boolean>(false);

    // Dynamic evaluation of password requirements (matching core signup rules)
    const requirements = {
        length: password.length >= 8,
        lowercase: /[a-z]/.test(password),
        uppercase: /[A-Z]/.test(password),
        digit: /\d/.test(password),
        special: /[!@#$%^&*()_\-+={[}\]|:;"'<,>.?\/\\~`]/.test(password)
    };

    const allRequirementsMet = Object.values(requirements).every(Boolean);

    // Mitigation 3: Scrub raw token from URL query parameters immediately on mount
    useEffect(() => {
        if (tenant && rawToken) {
            window.history.replaceState(
                {},
                document.title,
                window.location.pathname + `?tenant=${tenant}`
            );
        }
    }, [tenant]); // Only run once on mount for the extracted tenant

    // Step 2 Check: Query backend to verify token validity and expiration
    useEffect(() => {
        const verifyToken = async () => {
            if (!tenant || !rawToken) {
                setError('Invalid activation parameters. Tenant or token is missing.');
                setVerifying(false);
                return;
            }

            try {
                const response = await api.get(`/auth/activation-status`, {
                    params: { tenant, token: rawToken }
                });
                if (response.data.success) {
                    setUserInfo({
                        name: response.data.data.name,
                        email: response.data.data.email
                    });
                    setIsValid(true);
                }
            } catch (err: any) {
                setError(err.response?.data?.message || 'This activation link is invalid or has expired. Please contact your platform administrator.');
                setIsValid(false);
            } finally {
                setVerifying(false);
            }
        };

        verifyToken();
    }, [tenant, rawToken]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!allRequirementsMet) {
            setError('Please satisfy all password requirements.');
            return;
        }

        setLoading(true);

        try {
            // Step 3: Send token, tenant context, and password to activate
            await activate({
                tenant,
                token: rawToken,
                password
            });
            
            // Show checkmark animation for a split second before redirecting
            setActivated(true);
            setTimeout(() => {
                navigate('/dashboard');
            }, 1000);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Activation failed. Please try again.');
            setLoading(false);
        }
    };

    // 1. Loading/Verifying state
    if (verifying) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#060e0b] relative overflow-hidden">
                <div className="text-center z-10 flex flex-col items-center gap-3">
                    <Loader2 className="h-8 w-8 animate-spin text-[#5cf2c2]" />
                    <span className="text-[#8f9d98] font-medium text-sm">Verifying secure activation link...</span>
                </div>
            </div>
        );
    }

    // 2. Failure State (Expired/Invalid Token)
    if (!isValid) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#060e0b] p-4 relative overflow-hidden">
                <div className="absolute inset-0 z-0 opacity-30 pointer-events-none">
                    <div className="absolute top-[30%] -right-[10%] w-[70%] h-[70%] rounded-full bg-[#5cf2c2]/5 blur-[120px]" />
                </div>
                
                <Card className="w-full max-w-md z-10 shadow-2xl bg-[#0f1f19] text-slate-100 p-2 border-[#1e332a] border">
                    <CardHeader className="space-y-2 text-center pb-4">
                        <div className="flex justify-center mb-2">
                            <AlertCircle className="h-12 w-12 text-destructive" />
                        </div>
                        <CardTitle className="tracking-tight text-2xl text-slate-100">
                            Activation Link Expired
                        </CardTitle>
                        <CardDescription className="text-[#8f9d98] text-sm leading-relaxed px-4">
                            {error || 'This activation link is invalid, has expired (5-hour window), or was already used.'}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="text-center">
                        <Link to="/login" className="inline-flex justify-center w-full h-11 items-center rounded-md bg-[#1e332a] text-slate-200 hover:bg-[#253e33] transition-colors font-medium">
                            Return to Sign in
                        </Link>
                    </CardContent>
                </Card>
            </div>
        );
    }

    // 3. Success State (Activation Complete, redirecting)
    if (activated) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#060e0b] p-4 relative overflow-hidden">
                <div className="text-center z-10 flex flex-col items-center gap-3">
                    <CheckCircle2 className="h-16 w-16 text-[#5cf2c2] animate-bounce" />
                    <span className="text-slate-100 font-semibold text-lg">Account Activated Successfully!</span>
                    <span className="text-[#8f9d98] text-sm">Setting up your secure dashboard...</span>
                </div>
            </div>
        );
    }

    // 4. Default State (Show password creation form)
    return (
        <div className="min-h-screen flex items-center justify-center bg-[#060e0b] p-4 relative overflow-hidden">
            {/* Background Pattern */}
            <div className="absolute inset-0 z-0 opacity-30 pointer-events-none">
                <div className="absolute top-[30%] -right-[10%] w-[70%] h-[70%] rounded-full bg-[#5cf2c2]/10 blur-[120px]" />
                <div className="absolute -bottom-[20%] -left-[10%] w-[50%] h-[60%] rounded-full bg-[#5cf2c2]/5 blur-[100px]" />
            </div>

            <Card className="w-full max-w-md z-10 shadow-2xl bg-[#0f1f19] text-slate-100 p-2 border-[#1e332a] border">
                <CardHeader className="space-y-1 text-center pb-2">
                    <div className="flex justify-center mb-4">
                        <img src="/igris-logo-dark.png" alt="Igris TPRM" className="h-10 w-auto object-contain" />
                    </div>
                    <CardTitle className="tracking-tight">
                        <TypographyH2 className="border-none pb-0 text-2xl text-slate-100">Activate Your Account</TypographyH2>
                    </CardTitle>
                    <CardDescription>
                        <TypographyMuted className="text-[#8f9d98] text-sm">Please set your administrator password to activate your environment</TypographyMuted>
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {error && (
                        <div className="bg-destructive/15 text-destructive p-3 rounded-md border border-destructive/20 text-sm font-medium flex items-center gap-2 mb-4">
                            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>
                        <VStack gap={4}>
                            {/* Read-Only Name Indicator */}
                            <VStack gap={2}>
                                <Label className="text-[#8f9d98] text-xs font-semibold uppercase tracking-wider">Name</Label>
                                <Input
                                    type="text"
                                    value={userInfo.name}
                                    disabled
                                    className="h-11 text-base bg-[#060e0b]/50 text-slate-400 border-[#1e332a] cursor-not-allowed opacity-80"
                                />
                            </VStack>

                            {/* Read-Only Email Indicator */}
                            <VStack gap={2}>
                                <Label className="text-[#8f9d98] text-xs font-semibold uppercase tracking-wider">Email Address</Label>
                                <Input
                                    type="email"
                                    value={userInfo.email}
                                    disabled
                                    className="h-11 text-base bg-[#060e0b]/50 text-slate-400 border-[#1e332a] cursor-not-allowed opacity-80"
                                />
                            </VStack>

                            {/* Interactive Password Input with eye icon toggle */}
                            <VStack gap={2}>
                                <Label htmlFor="password" className="text-slate-300 text-sm font-medium">Create Password</Label>
                                <div className="relative">
                                    <Input
                                        id="password"
                                        name="password"
                                        type={showPassword ? 'text' : 'password'}
                                        placeholder="Create a password"
                                        className="h-12 pr-12 text-base bg-[#060e0b] text-slate-100 placeholder:text-[#8f9d98]/50 border-[#1e332a] focus-visible:ring-[#5cf2c2]/30 focus-visible:ring-2 focus-visible:ring-offset-0 focus-visible:border-[#5cf2c2]"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        required
                                        autoFocus
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3.5 top-3.5 text-[#8f9d98] hover:text-slate-100 transition-colors focus:outline-none"
                                    >
                                        {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                                    </button>
                                </div>
                            </VStack>

                            {/* Dynamic Password Requirements Checklist */}
                            <div className="p-4 rounded-lg bg-[#060e0b]/50 border border-[#1e332a] flex flex-col gap-3 mt-1">
                                <span className="text-xs font-semibold tracking-wider text-[#8f9d98] uppercase">
                                    PASSWORD REQUIREMENTS
                                </span>
                                <div className="flex flex-col gap-2.5">
                                    <RequirementItem label="At least 8 characters" met={requirements.length} />
                                    <RequirementItem label="One lowercase letter" met={requirements.lowercase} />
                                    <RequirementItem label="One uppercase letter" met={requirements.uppercase} />
                                    <RequirementItem label="One digit" met={requirements.digit} />
                                    <RequirementItem label="One special character (!@#$...)" met={requirements.special} />
                                </div>
                            </div>

                            {/* Activate Account Submit Button - slate-blue style and disabled status until met */}
                            <Button
                                type="submit"
                                className={`w-full h-12 text-base font-semibold rounded-md transition-all duration-300 mt-2 ${
                                    allRequirementsMet
                                        ? 'bg-[#87a3ac] text-white hover:bg-[#6f8a93] cursor-pointer'
                                        : 'bg-[#87a3ac]/30 text-white/40 cursor-not-allowed'
                                }`}
                                disabled={!allRequirementsMet || loading}
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="mr-2 h-5 w-5 animate-spin text-white" /> Activating account...
                                    </>
                                ) : (
                                    'Activate Account'
                                )}
                            </Button>
                        </VStack>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
};

export default Activate;
