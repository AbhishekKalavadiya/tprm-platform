import React, { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, Cpu, BarChart3, Globe, Activity, AlertTriangle } from 'lucide-react';

const featureData: Record<string, any> = {
    'ai-validation': {
        title: 'AI Compliance Validation',
        subtitle: 'Stop reading 100-page SOC 2 reports manually.',
        icon: Cpu,
        content: 'Our proprietary LLM engine automatically parses compliance documents, extracts controls, and flags gaps against frameworks like SOC 2 and ISO 27001. Features automatic PII sanitization to keep your data secure.',
        color: 'text-indigo-400',
        bg: 'bg-indigo-500/10 border-indigo-500/20'
    },
    'dynamic-scoring': {
        title: 'Dynamic Risk Scoring',
        subtitle: 'Real-time quantification of third-party risk.',
        icon: BarChart3,
        content: 'Calculate precise risk scores based on customized formulas and category weightings. Aggregate inherent risk, assessment findings, and continuous monitoring alerts into a single unified score.',
        color: 'text-blue-400',
        bg: 'bg-blue-500/10 border-blue-500/20'
    },
    'vendor-onboarding': {
        title: 'Vendor Onboarding',
        subtitle: 'Frictionless intake and automated workflows.',
        icon: Globe,
        content: 'Standardize how your organization requests new vendors. Automatically route approvals to Legal, Procurement, and Security teams based on vendor risk profiles and data sharing requirements.',
        color: 'text-green-400',
        bg: 'bg-green-500/10 border-green-500/20'
    },
    'assessments': {
        title: 'Assessments & Questionnaires',
        subtitle: 'Dynamic, logic-based security reviews.',
        icon: ShieldCheck,
        content: 'Send out industry standard (SIG, CAIQ) or completely custom questionnaires. Use conditional logic to only ask questions relevant to the vendors specific risk profile.',
        color: 'text-pink-400',
        bg: 'bg-pink-500/10 border-pink-500/20'
    },
    'continuous-monitoring': {
        title: 'Continuous Monitoring',
        subtitle: 'Stay protected between annual reviews.',
        icon: Activity,
        content: 'Integrate with security rating services (like SecurityScorecard) to monitor vendor posture in real-time. Automatically trigger reassessments if a vendors score drops below your threshold.',
        color: 'text-purple-400',
        bg: 'bg-purple-500/10 border-purple-500/20'
    },
    'risk-remediation': {
        title: 'Risk Remediation & SLAs',
        subtitle: 'Track findings to complete closure.',
        icon: AlertTriangle,
        content: 'Centralized risk register to log, assign, and track remediation tasks. Enforce SLA timelines automatically and escalate overdue critical risks to management.',
        color: 'text-red-400',
        bg: 'bg-red-500/10 border-red-500/20'
    }
};

const FeaturePage = () => {
    const { featureId } = useParams();
    const feature = featureData[featureId || ''] || null;

    useEffect(() => {
        window.scrollTo(0, 0);
    }, [featureId]);

    if (!feature) {
        return (
            <div className="min-h-screen bg-[#0A0A0B] text-white flex flex-col items-center justify-center p-6">
                <ShieldCheck className="h-16 w-16 text-indigo-500 mb-6" />
                <h1 className="text-4xl font-bold mb-4">404 - Page Not Found</h1>
                <p className="text-gray-400 mb-8">The feature or page you are looking for does not exist.</p>
                <Link to="/" className="bg-white text-black px-6 py-3 rounded-full font-medium hover:bg-gray-200 transition-colors">
                    Return Home
                </Link>
            </div>
        );
    }

    const Icon = feature.icon;

    return (
        <div className="min-h-screen bg-[#0A0A0B] text-white selection:bg-indigo-500/30 font-sans">
            <nav className="fixed top-0 w-full z-50 bg-[#0A0A0B]/80 backdrop-blur-lg border-b border-white/10 py-4">
                <div className="max-w-7xl mx-auto px-6 lg:px-12 flex justify-between items-center">
                    <Link to="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
                        <div className="h-9 w-9 rounded-xl overflow-hidden flex items-center justify-center shadow-lg shadow-indigo-500/20">
                            <img src="/logo-crystal-dark.png" alt="Kyber Logo" className="w-full h-full object-cover" />
                        </div>
                        <span className="text-2xl font-bold tracking-tight text-white">Kyber Security</span>
                    </Link>
                    <Link to="/register" className="text-sm font-medium bg-white text-black px-5 py-2.5 rounded-full hover:bg-gray-200 transition-transform hover:scale-105 active:scale-95">
                        Start Free Trial
                    </Link>
                </div>
            </nav>

            <main className="pt-32 pb-20 px-6 lg:px-12 max-w-4xl mx-auto">
                <Link to="/" className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors mb-12">
                    <ArrowLeft className="h-4 w-4" /> Back to Home
                </Link>
                
                <div className={`inline-flex items-center justify-center w-20 h-20 rounded-2xl ${feature.bg} mb-8`}>
                    <Icon className={`h-10 w-10 ${feature.color}`} />
                </div>
                
                <h1 className="text-5xl lg:text-6xl font-extrabold tracking-tight mb-6">
                    {feature.title}
                </h1>
                
                <p className="text-2xl text-gray-300 mb-12 font-medium">
                    {feature.subtitle}
                </p>

                <div className="prose prose-invert prose-lg max-w-none text-gray-400 leading-relaxed">
                    <p>{feature.content}</p>
                    
                    <h3 className="text-2xl font-bold text-white mt-12 mb-6">Why this matters</h3>
                    <p>In modern third-party risk management, traditional methods are no longer sufficient. By utilizing {feature.title.toLowerCase()}, organizations can drastically reduce manual overhead while increasing their overall security posture. This feature is deeply integrated into the Kyber Security platform, ensuring that data flows seamlessly from intake through continuous monitoring.</p>
                    
                    <div className="mt-16 p-8 rounded-2xl border border-white/10 bg-[#121214]">
                        <h4 className="text-xl font-bold text-white mb-4">Ready to see it in action?</h4>
                        <p className="mb-6">Book a personalized demo with our risk experts to see how Kyber Security can transform your TPRM program.</p>
                        <div className="flex gap-4">
                            <Link to="/register" className="bg-indigo-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-indigo-700 transition-colors">
                                Start Trial
                            </Link>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default FeaturePage;
