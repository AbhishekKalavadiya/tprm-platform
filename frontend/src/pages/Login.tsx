import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Shield, Mail, Lock, Loader2, ArrowRight } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '../components/ui/card';
import { Separator } from '../components/ui/separator';
import {
    TypographyP,
    TypographySmall,
    TypographyMuted
} from '../components/ui/typography';
import { VStack } from '../components/ui/layout';

const Login: React.FC = () => {
    const navigate = useNavigate();
    const { login } = useAuth();

    // Form state
    const [email, setEmail] = useState<string>('');
    const [password, setPassword] = useState<string>('');
    const [error, setError] = useState<string>('');
    const [loading, setLoading] = useState<boolean>(false);

    // Handle form submit
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await login(email, password);

            // Check if user is super admin
            const userData = response.data?.user || response.data?.data?.user;
            if (userData?.isSuperAdmin) {
                navigate('/super-admin');
            } else {
                navigate('/dashboard');
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Login failed. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#060e0b] p-4 relative overflow-hidden">
            {/* Background Pattern */}
            <div className="absolute inset-0 z-0 opacity-30 pointer-events-none">
                <div className="absolute -top-[30%] -left-[10%] w-[70%] h-[70%] rounded-full bg-[#5cf2c2]/10 blur-[120px]" />
                <div className="absolute top-[20%] -right-[10%] w-[50%] h-[60%] rounded-full bg-[#5cf2c2]/5 blur-[100px]" />
            </div>

            <Card className="w-full max-w-lg z-10 shadow-2xl bg-[#0f1f19] text-slate-100 p-2" style={{ borderColor: '#1e332a', borderWidth: '1px' }}>
                <CardHeader className="space-y-1 text-center pb-2">
                    <div className="flex justify-center mb-4">
                        <img src="/igris-logo-dark.png" alt="Igris TPRM" className="h-10 w-auto object-contain" />
                    </div>
                    <CardTitle className="tracking-tight text-3xl text-slate-100">
                        Welcome back
                    </CardTitle>
                    <CardDescription className="text-[#8f9d98] text-base">
                        Sign in to your TPRM Enterprise account
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit}>
                        <VStack gap={4}>
                            {error && (
                                <div className="bg-destructive/15 text-destructive text-sm p-3 rounded-md border border-destructive/20 text-center font-medium">
                                    {error}
                                </div>
                            )}

                            <VStack gap={2}>
                                <Label htmlFor="email" className="text-slate-300">Email Address</Label>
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
                                    />
                                </div>
                            </VStack>

                            <VStack gap={2}>
                                <div className="flex items-center justify-between">
                                    <Label htmlFor="password" className="text-slate-300">Password</Label>
                                    <Link to="#" className="text-xs text-[#5cf2c2] hover:underline font-medium">Forgot password?</Link>
                                </div>
                                <div className="relative">
                                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-[#8f9d98]" />
                                    <Input
                                        id="password"
                                        type="password"
                                        placeholder="••••••••"
                                        className="pl-10 h-12 text-base bg-[#060e0b] text-slate-100 placeholder:text-[#8f9d98]"
                                        style={{ borderColor: '#1e332a' }}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        required
                                    />
                                </div>
                            </VStack>

                            <Button type="submit" className="w-full h-12 text-lg bg-[#5cf2c2] text-[#042018] hover:bg-[#4adea9] font-semibold" disabled={loading}>
                                {loading ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#042018]" /> Signing in...
                                    </>
                                ) : (
                                    <>
                                        Sign in <ArrowRight className="ml-2 h-4 w-4" />
                                    </>
                                )}
                            </Button>
                        </VStack>
                    </form>

                    <div className="mt-6">
                        <div className="relative">
                            <div className="absolute inset-0 flex items-center">
                                <Separator className="w-full bg-[#1a2b24]" />
                            </div>
                            <div className="relative flex justify-center text-xs uppercase">
                                <span className="bg-[#0f1f19] px-2 text-[#8f9d98]">
                                    Or continue with demo
                                </span>
                            </div>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-2 text-center bg-[#060e0b] p-4 rounded-lg" style={{ borderColor: '#1e332a', borderWidth: '1px' }}>
                            <div><TypographySmall className="text-slate-300"><span className="font-semibold text-slate-100">Admin:</span> admin@acme.com / password123</TypographySmall></div>
                            <div><TypographySmall className="text-slate-300"><span className="font-semibold text-slate-100">Vendor:</span> vendor@supplier.com / password123</TypographySmall></div>
                        </div>
                    </div>
                </CardContent>
                <CardFooter className="flex flex-col space-y-2 text-center">
                    <TypographyMuted className="text-[#8f9d98]">
                        Don't have an account?{" "}
                        <Link to="/register" className="text-[#5cf2c2] hover:underline font-medium">
                            Sign up
                        </Link>
                    </TypographyMuted>
                </CardFooter>
            </Card>
        </div>
    );
};

export default Login;
