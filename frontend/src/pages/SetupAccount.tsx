import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Loader2, KeyRound, CheckCircle, AlertCircle } from 'lucide-react';
import api from '../services/api';

import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import {
    TypographyH2,
    TypographyMuted
} from '../components/ui/typography';
import { VStack } from '../components/ui/layout';

const SetupAccount: React.FC = () => {
    const { token } = useParams<{ token: string }>();
    const navigate = useNavigate();

    const [password, setPassword] = useState<string>('');
    const [confirmPassword, setConfirmPassword] = useState<string>('');
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string>('');
    const [success, setSuccess] = useState<string>('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (password !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        if (password.length < 6) {
            setError('Password must be at least 6 characters');
            return;
        }

        try {
            setLoading(true);
            setError('');

            // Call reset endpoint
            const res = await api.put(`/auth/reset-password/${token}`, { password });

            if (res.data.success) {
                setSuccess('Account setup successful! Redirecting...');

                // Store token explicitly since we received it
                localStorage.setItem('token', res.data.data.token);
                // We'd typically also update auth context, but a reload or manual login call works
                // For simplicity, let's redirect to dashboard which triggers auth check
                setTimeout(() => {
                    navigate('/dashboard');
                    window.location.reload(); // Force reload to pick up new user state
                }, 1500);
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to setup account. Token may be invalid or expired.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex items-center justify-center min-h-screen bg-muted/40 p-4">
            <Card className="w-full max-w-md shadow-lg border-0 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
                <CardHeader className="space-y-1 text-center pb-2">
                    <div className="flex justify-center mb-4">
                        <div className="rounded-full bg-primary/10 p-3">
                            <KeyRound className="h-6 w-6 text-primary" />
                        </div>
                    </div>
                    <CardTitle className="tracking-tight">
                        <TypographyH2 className="text-2xl font-bold border-none pb-0">Setup Your Account</TypographyH2>
                    </CardTitle>
                    <CardDescription>
                        <TypographyMuted>Create a strong password to secure your account</TypographyMuted>
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {error && (
                        <div className="bg-destructive/15 text-destructive p-3 rounded-md border border-destructive/20 text-sm font-medium flex items-center gap-2 mb-4">
                            <AlertCircle className="h-4 w-4" /> {error}
                        </div>
                    )}
                    {success && (
                        <div className="bg-emerald-50 text-emerald-700 p-3 rounded-md border border-emerald-200 text-sm font-medium flex items-center gap-2 mb-4">
                            <CheckCircle className="h-4 w-4" /> {success}
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>
                        <VStack gap={4}>
                            <VStack gap={2}>
                                <Label htmlFor="password">New Password</Label>
                                <Input
                                    id="password"
                                    type="password"
                                    placeholder="Enter strong password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                />
                            </VStack>

                            <VStack gap={2}>
                                <Label htmlFor="confirmPassword">Confirm Password</Label>
                                <Input
                                    id="confirmPassword"
                                    type="password"
                                    placeholder="Confirm password"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    required
                                />
                            </VStack>

                            <Button type="submit" className="w-full" disabled={loading}>
                                {loading ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Setting up...
                                    </>
                                ) : (
                                    'Set Password & Login'
                                )}
                            </Button>
                        </VStack>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
};

export default SetupAccount;
