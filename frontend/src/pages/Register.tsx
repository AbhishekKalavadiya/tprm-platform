/**
 * =============================================================================
 * Register Page - Redesigned User Registration with Real-Time Password Checks
 * =============================================================================
 */

import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Loader2, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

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

const Register: React.FC = () => {
    const navigate = useNavigate();
    const { register } = useAuth();

    // Redesigned form state - matches name, email, password fields from user image
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: ''
    });

    const [showPassword, setShowPassword] = useState<boolean>(false);
    const [error, setError] = useState<string>('');
    const [loading, setLoading] = useState<boolean>(false);

    // Dynamic evaluation of password requirements
    const password = formData.password;
    const requirements = {
        length: password.length >= 8,
        lowercase: /[a-z]/.test(password),
        uppercase: /[A-Z]/.test(password),
        digit: /\d/.test(password),
        special: /[!@#$%^&*()_\-+={[}\]|:;"'<,>.?\/\\~`]/.test(password)
    };

    const allRequirementsMet = Object.values(requirements).every(Boolean);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!allRequirementsMet) {
            setError('Please satisfy all password requirements.');
            return;
        }

        setLoading(true);

        try {
            await register({
                name: formData.name,
                email: formData.email,
                password: formData.password,
                companyName: '' // Safely handled by backend service (falls back to `${name}'s Organization`)
            });
            navigate('/dashboard');
        } catch (err: any) {
            setError(err.response?.data?.message || 'Registration failed. Please try again.');
        } finally {
            setLoading(false);
        }
    };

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
                        <TypographyH2 className="border-none pb-0 text-3xl text-slate-100">Create an account</TypographyH2>
                    </CardTitle>
                    <CardDescription>
                        <TypographyMuted className="text-[#8f9d98] text-base">Enter your information to get started with TPRM Platform</TypographyMuted>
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
                            {/* Name Input */}
                            <VStack gap={2}>
                                <Label htmlFor="name" className="text-slate-300 text-sm font-medium">Name</Label>
                                <Input
                                    id="name"
                                    name="name"
                                    placeholder="Your name"
                                    className="h-12 text-base bg-[#060e0b] text-slate-100 placeholder:text-[#8f9d98]/50 border-[#1e332a] focus-visible:ring-[#5cf2c2]/30 focus-visible:ring-2 focus-visible:ring-offset-0 focus-visible:border-[#5cf2c2]"
                                    value={formData.name}
                                    onChange={handleChange}
                                    required
                                />
                            </VStack>

                            {/* Email Input */}
                            <VStack gap={2}>
                                <Label htmlFor="email" className="text-slate-300 text-sm font-medium">Email</Label>
                                <Input
                                    id="email"
                                    name="email"
                                    type="email"
                                    placeholder="you@example.com"
                                    className="h-12 text-base bg-[#060e0b] text-slate-100 placeholder:text-[#8f9d98]/50 border-[#1e332a] focus-visible:ring-[#5cf2c2]/30 focus-visible:ring-2 focus-visible:ring-offset-0 focus-visible:border-[#5cf2c2]"
                                    value={formData.email}
                                    onChange={handleChange}
                                    required
                                />
                            </VStack>

                            {/* Password Input with show/hide toggle */}
                            <VStack gap={2}>
                                <Label htmlFor="password" className="text-slate-300 text-sm font-medium">Password</Label>
                                <div className="relative">
                                    <Input
                                        id="password"
                                        name="password"
                                        type={showPassword ? 'text' : 'password'}
                                        placeholder="Create a password"
                                        className="h-12 pr-12 text-base bg-[#060e0b] text-slate-100 placeholder:text-[#8f9d98]/50 border-[#1e332a] focus-visible:ring-[#5cf2c2]/30 focus-visible:ring-2 focus-visible:ring-offset-0 focus-visible:border-[#5cf2c2]"
                                        value={formData.password}
                                        onChange={handleChange}
                                        required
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

                            {/* Password Requirements Container Card */}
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

                            {/* Create account button - matches the slate-blue/teal aesthetic and disables until criteria met */}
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
                                        <Loader2 className="mr-2 h-5 w-5 animate-spin text-white" /> Creating account...
                                    </>
                                ) : (
                                    'Create account'
                                )}
                            </Button>
                        </VStack>
                    </form>

                    {/* Footer Redirect link */}
                    <div className="mt-6 text-center text-sm">
                        <TypographyMuted className="text-[#8f9d98]">
                            Already have an account?{' '}
                            <Link to="/login" className="text-[#5cf2c2] hover:underline font-medium ml-1">
                                Sign in
                            </Link>
                        </TypographyMuted>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
};

export default Register;
