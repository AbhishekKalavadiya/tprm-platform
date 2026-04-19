import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
    ShieldCheck, 
    Zap, 
    Globe, 
    Lock, 
    ChevronRight, 
    BarChart3, 
    FileText, 
    Users, 
    ArrowRight,
    CheckCircle2,
    Activity,
    Database,
    Search,
    AlertTriangle,
    Shield,
    Menu,
    X,
    MessageSquare,
    Clock,
    Cpu
} from 'lucide-react';

const Landing = () => {
    const [scrolled, setScrolled] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [platformOpen, setPlatformOpen] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 20);
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    return (
        <div className="min-h-screen bg-[#0A0A0B] text-white selection:bg-indigo-500/30 font-sans">
            {/* Background Effects */}
            <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-600/10 blur-[150px]" />
                <div className="absolute top-[40%] right-[-10%] w-[30%] h-[30%] rounded-full bg-blue-600/10 blur-[150px]" />
                <div className="absolute bottom-[-10%] left-[20%] w-[40%] h-[40%] rounded-full bg-purple-600/10 blur-[150px]" />
            </div>

            {/* Navigation */}
            <nav className={`fixed top-0 w-full z-50 transition-all duration-300 ${scrolled ? 'bg-[#0A0A0B]/80 backdrop-blur-lg border-b border-white/10 py-4' : 'bg-transparent py-6'}`}>
                <div className="max-w-7xl mx-auto px-6 lg:px-12 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-xl overflow-hidden flex items-center justify-center shadow-lg shadow-indigo-500/20">
                            <img src="/logo-crystal-dark.png" alt="Kyber Logo" className="w-full h-full object-cover" />
                        </div>
                        <span className="text-2xl font-bold tracking-tight text-white">Kyber Security</span>
                    </div>
                    
                    <div className="hidden lg:flex items-center gap-8">
                        <div 
                            className="relative"
                            onMouseEnter={() => setPlatformOpen(true)}
                            onMouseLeave={() => setPlatformOpen(false)}
                        >
                            <button className="flex items-center gap-1 text-sm font-medium text-gray-300 hover:text-white transition-colors py-4">
                                Platform <ChevronRight className={`h-3 w-3 transition-transform ${platformOpen ? 'rotate-90' : ''}`} />
                            </button>
                            <div className={`absolute top-full left-0 w-64 pt-2 transition-all duration-200 z-50 ${platformOpen ? 'opacity-100 pointer-events-auto translate-y-0' : 'opacity-0 pointer-events-none -translate-y-2'}`}>
                                <div className="bg-[#121214] border border-white/10 rounded-xl p-2 shadow-2xl backdrop-blur-xl">
                                    <Link to="/features/ai-validation" className="flex items-start gap-3 p-3 hover:bg-white/5 rounded-lg transition-colors">
                                        <Cpu className="h-5 w-5 text-indigo-400 mt-0.5" />
                                        <div>
                                            <div className="text-sm font-medium text-white mb-1">AI Compliance Validation</div>
                                            <div className="text-xs text-gray-400">Automate document reviews</div>
                                        </div>
                                    </Link>
                                    <Link to="/features/dynamic-scoring" className="flex items-start gap-3 p-3 hover:bg-white/5 rounded-lg transition-colors">
                                        <BarChart3 className="h-5 w-5 text-blue-400 mt-0.5" />
                                        <div>
                                            <div className="text-sm font-medium text-white mb-1">Dynamic Risk Scoring</div>
                                            <div className="text-xs text-gray-400">Real-time risk quantification</div>
                                        </div>
                                    </Link>
                                    <Link to="/features/vendor-portal" className="flex items-start gap-3 p-3 hover:bg-white/5 rounded-lg transition-colors">
                                        <Globe className="h-5 w-5 text-green-400 mt-0.5" />
                                        <div>
                                            <div className="text-sm font-medium text-white mb-1">Vendor Portal</div>
                                            <div className="text-xs text-gray-400">Frictionless collaboration</div>
                                        </div>
                                    </Link>
                                </div>
                            </div>
                        </div>
                        <Link to="/solutions" className="text-sm font-medium text-gray-300 hover:text-white transition-colors">Solutions</Link>
                        <Link to="/resources" className="text-sm font-medium text-gray-300 hover:text-white transition-colors">Resources</Link>
                        <Link to="/pricing" className="text-sm font-medium text-gray-300 hover:text-white transition-colors">Pricing</Link>
                    </div>

                    <div className="hidden lg:flex items-center gap-5">
                        <Link to="/login" className="text-sm font-medium text-gray-300 hover:text-white transition-colors">
                            Log in
                        </Link>
                        <Link to="/register" className="text-sm font-medium bg-white text-black px-5 py-2.5 rounded-full hover:bg-gray-200 transition-transform hover:scale-105 active:scale-95 flex items-center gap-2">
                            Start Free Trial
                        </Link>
                    </div>

                    {/* Mobile Menu Button */}
                    <button className="lg:hidden text-gray-300 hover:text-white" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
                        {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
                    </button>
                </div>
            </nav>

            <main className="relative z-10 pt-24">
                {/* 1. HERO SECTION */}
                <section className="pt-20 pb-20 px-6 lg:px-12 max-w-7xl mx-auto text-center">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-sm font-medium mb-8 hover:bg-indigo-500/20 transition-colors cursor-pointer">
                        <Zap className="h-4 w-4" />
                        <span>Introducing Kyber Security AI: Validate SOC 2 reports in seconds</span>
                        <ArrowRight className="h-3 w-3 ml-1" />
                    </div>
                    
                    <h1 className="text-5xl lg:text-7xl xl:text-8xl font-extrabold tracking-tight mb-8 leading-[1.05] max-w-5xl mx-auto">
                        Third-party risk management, <br className="hidden md:block" />
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-blue-400 to-purple-400">on autopilot.</span>
                    </h1>
                    
                    <p className="text-xl lg:text-2xl text-gray-400 mb-12 max-w-3xl mx-auto leading-relaxed">
                        Scale your vendor security reviews without scaling your team. Kyber Security unifies onboarding, continuous monitoring, and AI-powered assessments into one beautiful platform.
                    </p>
                    
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto mb-16">
                        <Link to="/register" className="w-full sm:w-auto flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-8 py-4 rounded-full font-semibold text-lg hover:shadow-lg hover:shadow-indigo-500/25 transition-all hover:scale-105 active:scale-95">
                            Get started for free <ArrowRight className="h-5 w-5" />
                        </Link>
                        <Link to="/book-demo" className="w-full sm:w-auto flex items-center justify-center gap-2 bg-white/5 border border-white/10 text-white px-8 py-4 rounded-full font-semibold text-lg hover:bg-white/10 transition-all">
                            Request a demo
                        </Link>
                    </div>

                    {/* Dashboard Preview Frame */}
                    <div className="relative mx-auto max-w-5xl">
                        <div className="absolute inset-0 bg-gradient-to-b from-indigo-500/20 to-transparent blur-3xl -z-10 rounded-full opacity-50"></div>
                        <div className="rounded-2xl border border-white/10 bg-[#121214]/80 backdrop-blur-xl shadow-2xl overflow-hidden p-2">
                            <div className="rounded-xl overflow-hidden border border-white/5 relative bg-[#0A0A0B]">
                                {/* Browser Dots */}
                                <div className="absolute top-0 w-full h-10 bg-white/5 flex items-center px-4 gap-2 border-b border-white/5">
                                    <div className="w-3 h-3 rounded-full bg-red-500/80"></div>
                                    <div className="w-3 h-3 rounded-full bg-yellow-500/80"></div>
                                    <div className="w-3 h-3 rounded-full bg-green-500/80"></div>
                                </div>
                                {/* Mockup Content */}
                                <div className="pt-14 p-6 grid grid-cols-12 gap-6 h-[400px]">
                                    {/* Sidebar */}
                                    <div className="col-span-3 border-r border-white/5 space-y-4 pr-4 hidden md:block">
                                        <div className="h-8 w-3/4 bg-white/5 rounded"></div>
                                        <div className="h-8 w-full bg-indigo-500/20 border border-indigo-500/30 rounded"></div>
                                        <div className="h-8 w-5/6 bg-white/5 rounded"></div>
                                        <div className="h-8 w-4/6 bg-white/5 rounded"></div>
                                    </div>
                                    {/* Main */}
                                    <div className="col-span-12 md:col-span-9 space-y-6">
                                        <div className="flex justify-between items-center">
                                            <div className="h-6 w-48 bg-white/10 rounded"></div>
                                            <div className="h-8 w-24 bg-indigo-500/20 rounded-full"></div>
                                        </div>
                                        <div className="grid grid-cols-3 gap-4">
                                            <div className="h-24 bg-white/5 rounded-xl border border-white/5 p-4 flex flex-col justify-end">
                                                <div className="text-3xl font-bold text-white mb-1">1,248</div>
                                                <div className="text-xs text-gray-400">Total Vendors</div>
                                            </div>
                                            <div className="h-24 bg-red-500/10 rounded-xl border border-red-500/20 p-4 flex flex-col justify-end">
                                                <div className="text-3xl font-bold text-red-400 mb-1">12</div>
                                                <div className="text-xs text-red-400/70">Critical Risks</div>
                                            </div>
                                            <div className="h-24 bg-indigo-500/10 rounded-xl border border-indigo-500/20 p-4 flex flex-col justify-end">
                                                <div className="text-3xl font-bold text-indigo-400 mb-1">34</div>
                                                <div className="text-xs text-indigo-400/70">Pending Reviews</div>
                                            </div>
                                        </div>
                                        <div className="h-32 bg-white/5 rounded-xl border border-white/5"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 2. LOGO CLOUD */}
                <section className="py-10 border-y border-white/5 bg-white/[0.02]">
                    <div className="max-w-7xl mx-auto px-6 text-center">
                        <p className="text-sm font-medium text-gray-500 uppercase tracking-widest mb-8">Trusted by industry-leading security teams</p>
                        <div className="flex flex-wrap justify-center items-center gap-12 md:gap-24 opacity-50 grayscale hover:grayscale-0 transition-all duration-500">
                            {/* Generic tech logos text placeholders for effect */}
                            <div className="text-2xl font-bold font-serif tracking-tighter">AcmeCorp</div>
                            <div className="text-2xl font-black italic tracking-wider">GLOBAL</div>
                            <div className="text-2xl font-bold flex items-center gap-1"><Zap className="w-6 h-6 fill-current"/> Vertex</div>
                            <div className="text-2xl font-light tracking-[0.2em]">OASIS</div>
                            <div className="text-2xl font-bold">Nexus</div>
                        </div>
                    </div>
                </section>

                {/* 3. PLATFORM OVERVIEW (4 Pillars) */}
                <section className="py-32 px-6 lg:px-12 max-w-7xl mx-auto">
                    <div className="text-center mb-20">
                        <h2 className="text-4xl lg:text-5xl font-bold mb-6">A complete TPRM lifecycle</h2>
                        <p className="text-xl text-gray-400 max-w-3xl mx-auto">From initial vendor intake to offboarding, Kyber Security provides a unified platform to manage every stage of third-party risk.</p>
                    </div>

                    <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
                        {[
                            {
                                icon: <Globe className="h-8 w-8 text-blue-400" />,
                                title: "1. Intake & Onboarding",
                                desc: "Standardize vendor requests with custom intake forms. Automatically route approvals to legal, security, and finance teams.",
                                link: "/features/vendor-onboarding"
                            },
                            {
                                icon: <ShieldCheck className="h-8 w-8 text-indigo-400" />,
                                title: "2. Assess & Validate",
                                desc: "Send dynamic questionnaires (SIG, ISO, custom) and use AI to instantly parse and validate SOC 2 reports.",
                                link: "/features/assessments"
                            },
                            {
                                icon: <Activity className="h-8 w-8 text-purple-400" />,
                                title: "3. Continuous Monitor",
                                desc: "Don't wait for annual reviews. Track vendor security posture, breaches, and SLA compliance in real-time.",
                                link: "/features/continuous-monitoring"
                            },
                            {
                                icon: <AlertTriangle className="h-8 w-8 text-red-400" />,
                                title: "4. Remediate Risks",
                                desc: "Log findings in a centralized risk register. Assign remediation tasks directly to vendors and track to closure.",
                                link: "/features/risk-remediation"
                            }
                        ].map((pillar, idx) => (
                            <div key={idx} className="relative group">
                                <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl -z-10"></div>
                                <div className="p-6 border border-white/5 rounded-2xl h-full flex flex-col bg-[#0A0A0B] hover:border-white/20 transition-colors">
                                    <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                                        {pillar.icon}
                                    </div>
                                    <h3 className="text-2xl font-bold mb-4">{pillar.title}</h3>
                                    <p className="text-gray-400 leading-relaxed flex-grow mb-6">{pillar.desc}</p>
                                    <Link to={pillar.link} className="flex items-center gap-2 text-sm font-semibold text-white group-hover:text-indigo-400 transition-colors">
                                        Learn more <ArrowRight className="h-4 w-4" />
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* 4. DEEP DIVE: AI Validation */}
                <section className="py-24 bg-[#121214] border-y border-white/5 overflow-hidden">
                    <div className="max-w-7xl mx-auto px-6 lg:px-12 flex flex-col lg:flex-row items-center gap-16">
                        <div className="lg:w-1/2">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-400 text-sm font-medium mb-6">
                                <Cpu className="h-4 w-4" /> Feature Spotlight
                            </div>
                            <h2 className="text-4xl lg:text-5xl font-bold mb-6">Stop reading 100-page SOC 2 reports.</h2>
                            <p className="text-xl text-gray-400 mb-8 leading-relaxed">
                                Our proprietary LLM validation engine reads compliance documents, extracts key security controls, and instantly flags missing requirements. It automatically sanitizes PII before processing, ensuring your data remains secure.
                            </p>
                            <ul className="space-y-4 mb-10">
                                {[
                                    "Reduces manual review time by up to 85%",
                                    "Automatic PII sanitization and masking",
                                    "Highlights control gaps directly in the UI",
                                    "Supports SOC 2, ISO 27001, and PCI-DSS"
                                ].map((item, i) => (
                                    <li key={i} className="flex items-center gap-3 text-gray-300">
                                        <CheckCircle2 className="h-5 w-5 text-indigo-400 flex-shrink-0" />
                                        <span>{item}</span>
                                    </li>
                                ))}
                            </ul>
                            <Link to="/features/ai-validation" className="inline-flex items-center gap-2 text-indigo-400 font-semibold hover:text-indigo-300 transition-colors text-lg">
                                Explore AI Validation <ArrowRight className="h-5 w-5" />
                            </Link>
                        </div>
                        <div className="lg:w-1/2 w-full">
                            <div className="rounded-2xl border border-white/10 bg-[#0A0A0B] p-6 shadow-2xl relative">
                                <div className="absolute -top-4 -right-4 bg-indigo-600 text-white text-xs font-bold px-3 py-1 rounded-full shadow-lg">
                                    AI processing complete
                                </div>
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between border-b border-white/10 pb-4">
                                        <div className="flex items-center gap-3">
                                            <FileText className="text-gray-400" />
                                            <div>
                                                <div className="font-medium">aws_soc2_type2_2025.pdf</div>
                                                <div className="text-xs text-gray-500">Sanitized • Confidence Score: 98%</div>
                                            </div>
                                        </div>
                                        <div className="text-green-400 font-bold">Passed</div>
                                    </div>
                                    <div className="bg-white/5 rounded-lg p-4">
                                        <div className="text-sm text-gray-400 mb-2">Control: Logical Access</div>
                                        <div className="text-white text-sm">
                                            "The system utilizes <span className="bg-indigo-500/30 text-indigo-200 px-1 rounded">Role-Based Access Control (RBAC)</span> and requires <span className="bg-indigo-500/30 text-indigo-200 px-1 rounded">Multi-Factor Authentication (MFA)</span> for all administrative access."
                                        </div>
                                    </div>
                                    <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4">
                                        <div className="flex gap-2">
                                            <AlertTriangle className="h-5 w-5 text-red-400 flex-shrink-0" />
                                            <div>
                                                <div className="text-sm font-medium text-red-400">Exception Found</div>
                                                <div className="text-xs text-gray-400 mt-1">Disaster recovery testing was only performed annually, missing the semi-annual requirement.</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 5. DEEP DIVE: Dynamic Scoring & Risk Register */}
                <section className="py-24 overflow-hidden">
                    <div className="max-w-7xl mx-auto px-6 lg:px-12 flex flex-col-reverse lg:flex-row items-center gap-16">
                        <div className="lg:w-1/2 w-full relative">
                            {/* Graphic */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="col-span-2 bg-gradient-to-br from-indigo-900/40 to-black border border-white/10 rounded-2xl p-6">
                                    <div className="text-sm text-gray-400 mb-2">Residual Risk Score</div>
                                    <div className="flex items-end gap-4 mb-4">
                                        <div className="text-5xl font-bold text-yellow-400">72<span className="text-2xl text-gray-500">/100</span></div>
                                        <div className="px-3 py-1 bg-yellow-500/20 text-yellow-400 text-sm font-medium rounded-full mb-1">Medium Risk</div>
                                    </div>
                                    <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden">
                                        <div className="bg-gradient-to-r from-green-400 via-yellow-400 to-red-400 h-full" style={{width: '72%'}}></div>
                                    </div>
                                </div>
                                <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                                    <div className="text-3xl font-bold text-red-400 mb-1">4</div>
                                    <div className="text-sm text-gray-400">Critical Open Findings</div>
                                </div>
                                <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                                    <div className="text-3xl font-bold text-indigo-400 mb-1">12</div>
                                    <div className="text-sm text-gray-400">Active Vendors</div>
                                </div>
                            </div>
                        </div>
                        <div className="lg:w-1/2">
                            <h2 className="text-4xl lg:text-5xl font-bold mb-6">Quantify risk with dynamic scoring.</h2>
                            <p className="text-xl text-gray-400 mb-8 leading-relaxed">
                                Move beyond subjective High/Medium/Low labels. Our dynamic scoring engine calculates exact risk scores based on inherent risk, assessment responses, and historical findings.
                            </p>
                            <ul className="space-y-4 mb-10">
                                <li className="flex items-start gap-3 text-gray-300">
                                    <Database className="h-6 w-6 text-blue-400 flex-shrink-0 mt-0.5" />
                                    <div>
                                        <div className="font-semibold text-white">Centralized Risk Register</div>
                                        <div className="text-sm">Aggregate all vendor findings into a single pane of glass for easy tracking and board reporting.</div>
                                    </div>
                                </li>
                                <li className="flex items-start gap-3 text-gray-300">
                                    <Search className="h-6 w-6 text-blue-400 flex-shrink-0 mt-0.5" />
                                    <div>
                                        <div className="font-semibold text-white">Custom Scoring Formulas</div>
                                        <div className="text-sm">Weight different categories (e.g., Data Privacy vs Physical Security) based on your specific risk appetite.</div>
                                    </div>
                                </li>
                            </ul>
                            <Link to="/features/dynamic-scoring" className="inline-flex items-center gap-2 text-blue-400 font-semibold hover:text-blue-300 transition-colors text-lg">
                                See Risk Engine <ArrowRight className="h-5 w-5" />
                            </Link>
                        </div>
                    </div>
                </section>

                {/* 6. STATISTICS / ROI */}
                <section className="py-20 bg-gradient-to-b from-indigo-900/20 to-black border-y border-white/5">
                    <div className="max-w-7xl mx-auto px-6 lg:px-12">
                        <div className="grid md:grid-cols-3 gap-8 text-center">
                            <div>
                                <div className="text-5xl lg:text-7xl font-bold text-white mb-2">3x</div>
                                <div className="text-xl text-indigo-300 font-medium mb-2">Faster Assessments</div>
                                <p className="text-gray-400">Reduce assessment turnaround time from weeks to days with automated workflows.</p>
                            </div>
                            <div>
                                <div className="text-5xl lg:text-7xl font-bold text-white mb-2">85%</div>
                                <div className="text-xl text-indigo-300 font-medium mb-2">Less Manual Review</div>
                                <p className="text-gray-400">AI extracts controls and identifies gaps automatically, freeing your team for strategic work.</p>
                            </div>
                            <div>
                                <div className="text-5xl lg:text-7xl font-bold text-white mb-2">100%</div>
                                <div className="text-xl text-indigo-300 font-medium mb-2">Audit Readiness</div>
                                <p className="text-gray-400">Every action, approval, and risk acceptance is immutably logged for your next compliance audit.</p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 7. CTA SECTION */}
                <section className="py-32 relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent to-indigo-900/30"></div>
                    
                    {/* Decorative elements */}
                    <div className="absolute top-1/2 left-10 w-24 h-24 rounded-full bg-blue-500/20 blur-xl"></div>
                    <div className="absolute bottom-10 right-10 w-32 h-32 rounded-full bg-indigo-500/20 blur-xl"></div>
                    
                    <div className="max-w-4xl mx-auto px-6 text-center relative z-10">
                        <Shield className="h-16 w-16 text-indigo-500 mx-auto mb-8" />
                        <h2 className="text-4xl lg:text-6xl font-bold mb-6">Ready to secure your vendor ecosystem?</h2>
                        <p className="text-xl text-gray-400 mb-10 max-w-2xl mx-auto">
                            Join leading enterprises who trust Kyber Security to manage their third-party risk. Setup takes minutes, not months.
                        </p>
                        <div className="flex flex-col sm:flex-row justify-center gap-4">
                            <Link to="/register" className="bg-white text-black px-8 py-4 rounded-full font-semibold text-lg hover:bg-gray-200 transition-all hover:scale-105">
                                Start Your Free Trial
                            </Link>
                            <Link to="/contact" className="bg-transparent border border-white/20 text-white px-8 py-4 rounded-full font-semibold text-lg hover:bg-white/10 transition-colors">
                                Schedule a Demo
                            </Link>
                        </div>
                        <p className="mt-6 text-sm text-gray-500">No credit card required. 14-day free trial.</p>
                    </div>
                </section>
            </main>

            {/* Footer */}
            <footer className="border-t border-white/10 bg-[#0A0A0B] pt-20 pb-8 relative z-10">
                <div className="max-w-7xl mx-auto px-6 lg:px-12 grid grid-cols-2 md:grid-cols-5 gap-12 mb-16">
                    <div className="col-span-2">
                        <div className="flex items-center gap-2 mb-6">
                            <div className="h-8 w-8 rounded-lg overflow-hidden flex items-center justify-center">
                                <img src="/logo-crystal-dark.png" alt="Kyber Logo" className="w-full h-full object-cover" />
                            </div>
                            <span className="text-2xl font-bold tracking-tight text-white">Kyber Security</span>
                        </div>
                        <p className="text-gray-400 mb-6 max-w-sm leading-relaxed">
                            The modern, AI-powered third-party risk management platform built for speed, security, and enterprise scale.
                        </p>
                        <div className="flex gap-4">
                            {/* Social Placeholders */}
                            <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-indigo-500/20 cursor-pointer transition-colors text-gray-400 hover:text-indigo-400">
                                TW
                            </div>
                            <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-indigo-500/20 cursor-pointer transition-colors text-gray-400 hover:text-indigo-400">
                                LI
                            </div>
                            <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-indigo-500/20 cursor-pointer transition-colors text-gray-400 hover:text-indigo-400">
                                GH
                            </div>
                        </div>
                    </div>
                    
                    <div>
                        <h4 className="text-white font-semibold mb-6">Platform</h4>
                        <ul className="space-y-3 text-gray-400">
                            <li><Link to="/features/vendor-onboarding" className="hover:text-indigo-400 transition-colors">Vendor Onboarding</Link></li>
                            <li><Link to="/features/assessments" className="hover:text-indigo-400 transition-colors">Assessments</Link></li>
                            <li><Link to="/features/ai-validation" className="hover:text-indigo-400 transition-colors">AI Validation</Link></li>
                            <li><Link to="/features/dynamic-scoring" className="hover:text-indigo-400 transition-colors">Risk Scoring</Link></li>
                            <li><Link to="/features/continuous-monitoring" className="hover:text-indigo-400 transition-colors">Continuous Monitoring</Link></li>
                        </ul>
                    </div>
                    
                    <div>
                        <h4 className="text-white font-semibold mb-6">Resources</h4>
                        <ul className="space-y-3 text-gray-400">
                            <li><Link to="/docs" className="hover:text-indigo-400 transition-colors">Documentation</Link></li>
                            <li><Link to="/blog" className="hover:text-indigo-400 transition-colors">Blog</Link></li>
                            <li><Link to="/webinars" className="hover:text-indigo-400 transition-colors">Webinars</Link></li>
                            <li><Link to="/case-studies" className="hover:text-indigo-400 transition-colors">Case Studies</Link></li>
                            <li><Link to="/api" className="hover:text-indigo-400 transition-colors">API Reference</Link></li>
                        </ul>
                    </div>
                    
                    <div>
                        <h4 className="text-white font-semibold mb-6">Company</h4>
                        <ul className="space-y-3 text-gray-400">
                            <li><Link to="/about" className="hover:text-indigo-400 transition-colors">About Us</Link></li>
                            <li><Link to="/careers" className="hover:text-indigo-400 transition-colors">Careers</Link></li>
                            <li><Link to="/contact" className="hover:text-indigo-400 transition-colors">Contact Sales</Link></li>
                            <li><Link to="/privacy" className="hover:text-indigo-400 transition-colors">Privacy Policy</Link></li>
                            <li><Link to="/terms" className="hover:text-indigo-400 transition-colors">Terms of Service</Link></li>
                        </ul>
                    </div>
                </div>
                
                <div className="max-w-7xl mx-auto px-6 lg:px-12 pt-8 border-t border-white/10 flex flex-col md:flex-row items-center justify-between text-sm text-gray-500">
                    <p>© 2026 Kyber Security TPRM. All rights reserved.</p>
                    <div className="flex items-center gap-2 mt-4 md:mt-0">
                        <Lock className="w-4 h-4" />
                        <span>SOC 2 Type II Certified & GDPR Compliant</span>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default Landing;
