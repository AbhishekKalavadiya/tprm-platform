/**
 * =============================================================================
 * Register Page - New user registration
 * =============================================================================
 */

import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Shield, User, Mail, Lock, Briefcase, Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Label } from '../components/ui/label';
import {
    TypographyH2,
    TypographySmall,
    TypographyMuted
} from '../components/ui/typography';
import { VStack } from '../components/ui/layout';

const Register: React.FC = () => {
    const navigate = useNavigate();
    const { register } = useAuth();

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        confirmPassword: '',
        companyName: ''
    });
    const [error, setError] = useState<string>('');
    const [loading, setLoading] = useState<boolean>(false);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (formData.password !== formData.confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        setLoading(true);

        try {
            await register({
                name: formData.name,
                email: formData.email,
                password: formData.password,
                companyName: formData.companyName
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

            <Card className="w-full max-w-lg z-10 shadow-2xl bg-[#0f1f19] text-slate-100 p-2" style={{ borderColor: '#1e332a', borderWidth: '1px' }}>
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
                            <AlertCircle className="h-4 w-4" /> {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>
                        <VStack gap={4}>
                            <VStack gap={2}>
                                <Label htmlFor="name" className="text-slate-300">Full Name</Label>
                                <div className="relative">
                                    <User className="absolute left-3 top-2.5 h-4 w-4 text-[#8f9d98]" />
                                    <Input
                                        id="name"
                                        name="name"
                                        placeholder="John Doe"
                                        className="pl-10 h-12 text-base bg-[#060e0b] text-slate-100 placeholder:text-[#8f9d98]"
                                        style={{ borderColor: '#1e332a' }}
                                        value={formData.name}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>
                            </VStack>

                            <VStack gap={2}>
                                <Label htmlFor="companyName" className="text-slate-300">Company Name</Label>
                                <div className="relative">
                                    <Briefcase className="absolute left-3 top-2.5 h-4 w-4 text-[#8f9d98]" />
                                    <Input
                                        id="companyName"
                                        name="companyName"
                                        placeholder="Acme Inc."
                                        className="pl-10 h-12 text-base bg-[#060e0b] text-slate-100 placeholder:text-[#8f9d98]"
                                        style={{ borderColor: '#1e332a' }}
                                        value={formData.companyName}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>
                            </VStack>

                            <VStack gap={2}>
                                <Label htmlFor="email" className="text-slate-300">Email Address</Label>
                                <div className="relative">
                                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-[#8f9d98]" />
                                    <Input
                                        id="email"
                                        name="email"
                                        type="email"
                                        placeholder="name@company.com"
                                        className="pl-10 h-12 text-base bg-[#060e0b] text-slate-100 placeholder:text-[#8f9d98]"
                                        style={{ borderColor: '#1e332a' }}
                                        value={formData.email}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>
                            </VStack>

                            <VStack gap={2}>
                                <Label htmlFor="password" className="text-slate-300">Password</Label>
                                <div className="relative">
                                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-[#8f9d98]" />
                                    <Input
                                        id="password"
                                        name="password"
                                        type="password"
                                        placeholder="••••••••"
                                        className="pl-10 h-12 text-base bg-[#060e0b] text-slate-100 placeholder:text-[#8f9d98]"
                                        style={{ borderColor: '#1e332a' }}
                                        value={formData.password}
                                        onChange={handleChange}
                                        minLength={6}
                                        required
                                    />
                                </div>
                            </VStack>

                            <VStack gap={2}>
                                <Label htmlFor="confirmPassword" className="text-slate-300">Confirm Password</Label>
                                <div className="relative">
                                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-[#8f9d98]" />
                                    <Input
                                        id="confirmPassword"
                                        name="confirmPassword"
                                        type="password"
                                        placeholder="••••••••"
                                        className="pl-10 h-12 text-base bg-[#060e0b] text-slate-100 placeholder:text-[#8f9d98]"
                                        style={{ borderColor: '#1e332a' }}
                                        value={formData.confirmPassword}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>
                            </VStack>

                            <Button type="submit" className="w-full h-12 text-lg bg-[#5cf2c2] text-[#042018] hover:bg-[#4adea9] font-semibold" disabled={loading}>
                                {loading ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#042018]" /> Creating account...
                                    </>
                                ) : (
                                    'Create Account'
                                )}
                            </Button>
                        </VStack>
                    </form>

                    <div className="mt-6 text-center text-sm">
                        <TypographyMuted className="text-[#8f9d98]">
                            Already have an account?{' '}
                            <Link to="/login" className="text-[#5cf2c2] hover:underline font-medium">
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
