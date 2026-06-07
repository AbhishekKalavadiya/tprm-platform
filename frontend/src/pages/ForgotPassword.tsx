import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Shield, Mail, Loader2, ArrowLeft, CheckCircle } from 'lucide-react';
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

const ForgotPassword: React.FC = () => {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [submitted, setSubmitted] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            await axios.post(`${API_BASE}/api/auth/forgot-password`, { email });
            // Always show success — server returns success even for unknown emails
            // to prevent email enumeration attacks
            setSubmitted(true);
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
                            onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none';
                            }}
                        />
                    </div>
                    <CardTitle className="tracking-tight text-3xl text-slate-100">
                        {submitted ? 'Check your email' : 'Reset your password'}
                    </CardTitle>
                    <CardDescription className="text-[#8f9d98] text-base">
                        {submitted
                            ? 'We\'ve sent a reset link if an account exists for that email.'
                            : 'Enter your email address and we\'ll send you a reset link.'}
                    </CardDescription>
                </CardHeader>

                <CardContent>
                    {submitted ? (
                        /* ── Success state ── */
                        <VStack gap={6}>
                            <div className="flex flex-col items-center gap-4 py-4">
                                <div className="flex items-center justify-center w-16 h-16 rounded-full bg-[#5cf2c2]/10 border border-[#5cf2c2]/30">
                                    <CheckCircle className="w-8 h-8 text-[#5cf2c2]" />
                                </div>
                                <div className="text-center space-y-2">
                                    <p className="text-slate-300 text-sm">
                                        We sent a password reset link to:
                                    </p>
                                    <p className="text-[#5cf2c2] font-semibold">{email}</p>
                                    <p className="text-[#8f9d98] text-xs mt-2">
                                        The link expires in 1 hour. Check your spam folder if you don't see it.
                                    </p>
                                </div>
                            </div>

                            <Button
                                variant="outline"
                                className="w-full h-11 border-[#1e332a] text-slate-300 hover:bg-[#1e332a] hover:text-slate-100 bg-transparent"
                                onClick={() => { setSubmitted(false); setEmail(''); }}
                            >
                                Try a different email
                            </Button>
                        </VStack>
                    ) : (
                        /* ── Form state ── */
                        <form onSubmit={handleSubmit}>
                            <VStack gap={4}>
                                {error && (
                                    <div className="bg-destructive/15 text-destructive text-sm p-3 rounded-md border border-destructive/20 text-center font-medium">
                                        {error}
                                    </div>
                                )}

                                <VStack gap={2}>
                                    <Label htmlFor="email" className="text-slate-300">
                                        Email Address
                                    </Label>
                                    <div className="relative">
                                        <Mail className="absolute left-3 top-2.5 h-4 w-4 text-[#8f9d98]" />
                                        <Input
                                            id="email"
                                            type="email"
                                            placeholder="name@company.com"
                                            className="pl-10 h-12 text-base bg-[#060e0b] text-slate-100 placeholder:text-[#8f9d98]"
                                            style={{ borderColor: '#1e332a' }}
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            required
                                            autoFocus
                                        />
                                    </div>
                                </VStack>

                                <Button
                                    type="submit"
                                    className="w-full h-12 text-base bg-[#5cf2c2] text-[#042018] hover:bg-[#4adea9] font-semibold"
                                    disabled={loading}
                                >
                                    {loading ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#042018]" />
                                            Sending reset link...
                                        </>
                                    ) : (
                                        'Send Reset Link'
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

export default ForgotPassword;
