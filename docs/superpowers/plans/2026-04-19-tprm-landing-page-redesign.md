# TPRM Landing Page Redesign Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the TPRM landing page with clean tech startup aesthetic, product-first approach, and AI-powered differentiation through animated hero and interactive demos.

**Architecture:** Complete rewrite of Landing.tsx component with modular component breakdown (Hero, Features, Pricing, etc.). CSS animations for hero dashboard, React state for interactive demos. Responsive design using Tailwind CSS breakpoints.

**Tech Stack:** React 18, TypeScript, Tailwind CSS, Lucide React icons, Framer Motion (for smooth animations)

---

## File Structure

**New Components:**
- `frontend/src/pages/Landing.tsx` - Main landing page, orchestrates all sections
- `frontend/src/components/landing/Hero.tsx` - Hero section with animated AI dashboard
- `frontend/src/components/landing/StatsBar.tsx` - Quick stats bar (3x, 85%, 98%)
- `frontend/src/components/landing/FeaturesGrid.tsx` - 4 features grid with product screenshots
- `frontend/src/components/landing/SocialProof.tsx` - Logo cloud + testimonials
- `frontend/src/components/landing/HowItWorks.tsx` - 3-step process
- `frontend/src/components/landing/InteractiveDemo.tsx` - Tabbed product demos
- `frontend/src/components/landing/PricingCards.tsx` - 3-tier pricing cards
- `frontend/src/components/landing/FinalCTA.tsx` - Final call-to-action section
- `frontend/src/components/landing/Footer.tsx` - 4-column footer

**Modified Files:**
- `frontend/tailwind.config.js` - Add custom colors (indigo primary palette)
- `frontend/package.json` - Add framer-motion dependency
- `frontend/src/App.tsx` - Update landing route to use new component

**Shared Components (potential reuse):**
- `frontend/src/components/ui/button.tsx` - Verify button variants support new styles
- `frontend/src/components/ui/card.tsx` - Verify card component works for pricing/features

---

## Chunk 1: Foundation Setup

### Task 1: Add Framer Motion dependency

**Files:**
- Modify: `frontend/package.json`

- [ ] **Step 1: Add framer-motion to dependencies**

```json
"framer-motion": "^11.0.0"
```

- [ ] **Step 2: Install the dependency**

```bash
cd frontend
npm install framer-motion
```

Expected: framer-motion added to node_modules and package.json

- [ ] **Step 3: Commit**

```bash
git add frontend/package.json frontend/package-lock.json
git commit -m "feat: add framer-motion for landing page animations"
```

---

### Task 2: Update Tailwind config with custom colors

**Files:**
- Modify: `frontend/tailwind.config.js`

- [ ] **Step 1: Add custom color palette to tailwind config**

```javascript
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#EEF2FF',
          100: '#E0E7FF',
          200: '#C7D2FE',
          300: '#A5B4FC',
          400: '#818CF8',
          500: '#6366F1',
          600: '#4F46E5',
          700: '#4338CA',
          800: '#3730A3',
          900: '#312E81',
        },
        secondary: {
          500: '#3B82F6',
          600: '#2563EB',
        },
        success: {
          500: '#10B981',
        },
        warning: {
          500: '#F59E0B',
        },
        danger: {
          500: '#EF4444',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        'card': '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
        'card-hover': '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
        'dashboard': '0 25px 50px -12px rgba(0, 0, 0, 0.15)',
      },
    },
  },
  plugins: [],
}
```

- [ ] **Step 2: Verify Tailwind compiles successfully**

```bash
cd frontend
npm run build
```

Expected: Build completes without errors

- [ ] **Step 3: Commit**

```bash
git add frontend/tailwind.config.js
git commit -m "feat: add custom color palette for landing page"
```

---

## Chunk 2: Hero Section with Animated Dashboard

### Task 3: Create Hero component

**Files:**
- Create: `frontend/src/components/landing/Hero.tsx`

- [ ] **Step 1: Write Hero component with animated dashboard**

```typescript
import React from 'react';
import { motion } from 'framer-motion';
import { Zap, Play, FileText, CheckCircle2, AlertTriangle } from 'lucide-react';

const Hero = () => {
  return (
    <section className="min-h-[80vh] bg-gradient-to-b from-white to-gray-50 flex flex-col">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 h-16 bg-white/95 backdrop-blur-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 h-full flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary-500 flex items-center justify-center">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold text-gray-900">Igris TPRM</span>
          </div>
          <div className="hidden lg:flex items-center gap-8">
            {['Platform', 'Features', 'Pricing', 'Resources'].map((item) => (
              <a
                key={item}
                href={`#${item.toLowerCase()}`}
                className="text-sm font-medium text-gray-600 hover:text-primary-500 transition-colors"
              >
                {item}
              </a>
            ))}
          </div>
          <div className="hidden lg:flex items-center gap-5">
            <a href="/login" className="text-sm font-medium text-gray-600">
              Log in
            </a>
            <a href="/register" className="bg-primary-500 text-white text-sm font-medium px-5 py-2 rounded-full hover:bg-primary-600 transition-all">
              Start Free Trial
            </a>
          </div>
        </div>
      </nav>

      {/* Hero Content */}
      <div className="flex-1 flex flex-col items-center justify-center pt-24 pb-12 px-6">
        <div className="max-w-4xl mx-auto text-center">
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary-500/10 border border-primary-500/20 text-primary-600 text-sm font-medium mb-8"
          >
            <Zap className="h-4 w-4" />
            <span>New: AI SOC 2 Validation</span>
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="text-5xl lg:text-6xl font-bold text-gray-900 mb-6 leading-tight"
          >
            Validate vendor security reports in{' '}
            <span className="text-primary-500">30 seconds</span>
          </motion.h1>

          {/* Subheadline */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="text-xl text-gray-600 mb-10 max-w-2xl mx-auto leading-relaxed"
          >
            Stop reading 100-page SOC 2 reports. Our AI extracts controls, flags gaps, and generates risk scores instantly.
          </motion.p>

          {/* CTA Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16"
          >
            <a
              href="/register"
              className="bg-gradient-to-r from-primary-500 to-primary-600 text-white px-8 py-4 rounded-full font-semibold text-base hover:shadow-lg hover:shadow-primary-500/25 transition-all hover:scale-105 active:scale-95"
            >
              Start Free Trial
            </a>
            <a
              href="#demo"
              className="flex items-center justify-center gap-2 bg-white/5 border border-primary-500 text-primary-600 px-8 py-4 rounded-full font-semibold text-base hover:bg-primary-50 transition-all"
            >
              <Play className="h-5 w-5" />
              Watch Demo
            </a>
          </motion.div>

          {/* Animated Dashboard */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.4 }}
            className="max-w-5xl mx-auto"
          >
            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-2 shadow-dashboard">
              <div className="rounded-xl overflow-hidden border border-gray-200 bg-white relative">
                {/* Browser Window */}
                <div className="absolute top-0 w-full h-10 bg-gray-50 flex items-center px-4 gap-2 border-b border-gray-200">
                  <div className="w-3 h-3 rounded-full bg-red-400"></div>
                  <div className="w-3 h-3 rounded-full bg-yellow-400"></div>
                  <div className="w-3 h-3 rounded-full bg-green-400"></div>
                </div>

                {/* Dashboard Content */}
                <div className="pt-14 p-6 grid grid-cols-12 gap-6 min-h-[400px]">
                  {/* Sidebar */}
                  <div className="col-span-3 border-r border-gray-200 space-y-4 pr-4 hidden md:block">
                    {['Dashboard', 'Vendors', 'Assessments', 'Risk Register'].map((item, idx) => (
                      <div key={item} className={`h-8 rounded px-3 flex items-center ${idx === 2 ? 'bg-primary-50 text-primary-600 font-medium' : 'text-gray-600 hover:bg-gray-50'}`}>
                        {item}
                      </div>
                    ))}
                  </div>

                  {/* Main Content */}
                  <div className="col-span-12 md:col-span-9 space-y-6">
                    {/* Header */}
                    <div className="flex justify-between items-center">
                      <div className="font-semibold text-gray-900">AI Processing - AWS SOC 2 Report</div>
                      <div className="text-sm text-success-500 font-medium">75% Complete</div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: '75%' }}
                        transition={{ duration: 3 }}
                        className="bg-gradient-to-r from-primary-500 to-primary-600 h-full"
                      />
                    </div>

                    {/* Findings Grid */}
                    <div className="grid grid-cols-2 gap-4">
                      {/* Document Preview */}
                      <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                        <div className="text-sm text-gray-600 mb-3">Document Preview</div>
                        <div className="space-y-2">
                          {[1, 2, 3].map((i) => (
                            <div key={i} className="h-24 bg-white rounded border border-gray-200 flex items-center justify-center">
                              <FileText className="h-8 w-8 text-gray-400" />
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* AI Findings */}
                      <div className="space-y-3">
                        <div className="text-sm text-gray-600 mb-2">AI Findings (4)</div>
                        {[
                          { control: 'Access Management', status: 'pass', confidence: 95 },
                          { control: 'Encryption Standards', status: 'pass', confidence: 98 },
                          { control: 'Incident Response', status: 'warning', confidence: 92 },
                          { control: 'DR Testing', status: 'fail', confidence: 99 },
                        ].map((finding, idx) => (
                          <motion.div
                            key={finding.control}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.3, delay: 0.8 + (idx * 0.1) }}
                            className={`rounded-lg p-3 border ${
                              finding.status === 'fail' ? 'bg-red-50 border-red-200' :
                              finding.status === 'warning' ? 'bg-yellow-50 border-yellow-200' :
                              'bg-green-50 border-green-200'
                            }`}
                          >
                            <div className="flex justify-between items-start gap-2">
                              <div className="flex items-start gap-2">
                                {finding.status === 'pass' && <CheckCircle2 className="h-4 w-4 text-success-500 flex-shrink-0" />}
                                {finding.status === 'warning' && <AlertTriangle className="h-4 w-4 text-warning-500 flex-shrink-0" />}
                                {finding.status === 'fail' && <AlertTriangle className="h-4 w-4 text-danger-500 flex-shrink-0" />}
                                <div>
                                  <div className="text-sm font-medium text-gray-900">{finding.control}</div>
                                  <div className="text-xs text-gray-600 mt-1">{finding.confidence}% confidence</div>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
```

- [ ] **Step 2: Test Hero component renders correctly**

```bash
cd frontend
npm start
```

Expected: Hero loads with animated dashboard, findings cascade in with staggered animation

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/landing/Hero.tsx
git commit -m "feat: create hero component with animated AI dashboard"
```

---

## Chunk 3: Stats Bar and Social Proof

### Task 4: Create StatsBar component

**Files:**
- Create: `frontend/src/components/landing/StatsBar.tsx`

- [ ] **Step 1: Write StatsBar component**

```typescript
import React from 'react';
import { Zap, Shield, Activity } from 'lucide-react';

const StatsBar = () => {
  const stats = [
    {
      icon: <Zap className="h-10 w-10 text-primary-500" />,
      number: '3x',
      label: 'Faster Assessments',
      description: 'Reduce vendor review time from weeks to days'
    },
    {
      icon: <Shield className="h-10 w-10 text-primary-500" />,
      number: '85%',
      label: 'Less Manual Work',
      description: 'AI automates control extraction and gap analysis'
    },
    {
      icon: <Activity className="h-10 w-10 text-primary-500" />,
      number: '98%',
      label: 'AI Accuracy',
      description: 'Machine learning trained on thousands of SOC 2 reports'
    }
  ];

  return (
    <section className="bg-white py-12 border-y border-gray-200">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid md:grid-cols-3 gap-8 text-center">
          {stats.map((stat, idx) => (
            <div
              key={idx}
              className="flex flex-col items-center"
            >
              <div className="h-14 w-14 rounded-full bg-white shadow-sm flex items-center justify-center mb-4">
                {stat.icon}
              </div>
              <div className="flex items-center gap-2 mb-2">
                <div className="text-5xl font-bold text-gray-900">{stat.number}</div>
              </div>
              <div className="text-lg font-semibold text-gray-900 mb-2">{stat.label}</div>
              <p className="text-base text-gray-600 max-w-64">{stat.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default StatsBar;
```

- [ ] **Step 2: Test StatsBar displays correctly**

Expected: 3 stats display in centered grid with icons and descriptions

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/landing/StatsBar.tsx
git commit -m "feat: create stats bar component with key metrics"
```

---

### Task 5: Create SocialProof component

**Files:**
- Create: `frontend/src/components/landing/SocialProof.tsx`

- [ ] **Step 1: Write SocialProof component with logos and testimonials**

```typescript
import React from 'react';
import { Quote } from 'lucide-react';

const SocialProof = () => {
  const logos = ['AcmeCorp', 'Nexus', 'Vertex', 'Oasis', 'GlobalTech', 'Innovate'];

  const testimonials = [
    {
      quote: "Igris reduced our vendor assessment time from 6 weeks to 4 days. The AI document validation is a game-changer for our team.",
      author: "Sarah Chen",
      title: "CISO, FinTech Co."
    },
    {
      quote: "Finally, a TPRM tool that actually reduces manual work instead of adding to it. The dynamic scoring is incredibly accurate.",
      author: "Michael Rodriguez",
      title: "Director of Compliance, HealthCare Inc."
    },
    {
      quote: "Our vendors love the portal. Self-service questionnaires and real-time tracking make onboarding frictionless.",
      author: "Emily Watson",
      title: "VP Procurement, TechStart"
    }
  ];

  return (
    <section className="bg-white py-20">
      <div className="max-w-7xl mx-auto px-6">
        {/* Logo Cloud */}
        <div className="text-center mb-8">
          <p className="text-sm uppercase tracking-wide text-gray-600 mb-10">
            Trusted by security teams at
          </p>
          <div className="flex flex-wrap justify-center items-center gap-16">
            {logos.map((logo, idx) => (
              <div
                key={idx}
                className="text-2xl font-bold text-gray-900 opacity-50 hover:opacity-100 transition-opacity cursor-pointer"
                style={{ fontFamily: 'Inter, sans-serif' }}
              >
                {logo}
              </div>
            ))}
          </div>
        </div>

        {/* Testimonials */}
        <div className="mt-20">
          <h2 className="text-3xl font-bold text-gray-900 mb-12 text-center">
            What security leaders say
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            {testimonials.map((testimonial, idx) => (
              <div
                key={idx}
                className="bg-gray-50 rounded-2xl p-8 relative"
              >
                <Quote className="h-12 w-12 text-primary-500 opacity-15 absolute top-6 left-8" />
                <p className="text-lg text-gray-800 italic leading-relaxed mb-6 relative z-10">
                  {testimonial.quote}
                </p>
                <div>
                  <div className="font-semibold text-gray-900 mb-1">
                    {testimonial.author}
                  </div>
                  <div className="text-sm text-gray-600">
                    {testimonial.title}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default SocialProof;
```

- [ ] **Step 2: Test SocialProof displays correctly**

Expected: Logo cloud with hover effects, 3 testimonial cards with quotes

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/landing/SocialProof.tsx
git commit -m "feat: create social proof component with logos and testimonials"
```

---

## Chunk 4: Features Grid and How It Works

### Task 6: Create FeaturesGrid component

**Files:**
- Create: `frontend/src/components/landing/FeaturesGrid.tsx`

- [ ] **Step 1: Write FeaturesGrid component with 4 feature cards**

```typescript
import React from 'react';
import { FileText, BarChart3, Activity, Users, ArrowRight } from 'lucide-react';

const FeaturesGrid = () => {
  const features = [
    {
      icon: <FileText className="h-8 w-8 text-primary-500" />,
      title: 'AI Document Validation',
      description: 'Upload SOC 2, ISO 27001, or PCI reports. Our AI extracts controls, validates requirements, and flags gaps in seconds.',
      screenshot: 'ai-validation',
      cta: 'See AI Validation →'
    },
    {
      icon: <BarChart3 className="h-8 w-8 text-secondary-500" />,
      title: 'Dynamic Risk Scoring',
      description: 'Calculate exact risk scores based on inherent risk, assessment responses, and historical findings. No more subjective High/Medium/Low.',
      screenshot: 'risk-scoring',
      cta: 'See Risk Engine →'
    },
    {
      icon: <Activity className="h-8 w-8 text-success-500" />,
      title: 'Continuous Monitoring',
      description: 'Track vendor security posture in real-time. Monitor for data breaches, compliance violations, and SLA performance.',
      screenshot: 'monitoring',
      cta: 'See Monitoring →'
    },
    {
      icon: <Users className="h-8 w-8 text-primary-600" />,
      title: 'Vendor Portal',
      description: 'Frictionless collaboration with vendors. Custom questionnaires, automated reminders, and real-time assessment tracking.',
      screenshot: 'portal',
      cta: 'See Portal →'
    }
  ];

  return (
    <section className="bg-gray-50 py-24">
      <div className="max-w-7xl mx-auto px-6">
        {/* Header */}
        <div className="text-center mb-16">
          <h2 className="text-4xl font-bold text-gray-900 mb-4">
            Everything you need to manage vendor risk
          </h2>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Complete TPRM lifecycle from onboarding to offboarding, powered by AI
          </p>
        </div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-2 gap-12">
          {features.map((feature, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl p-8 border border-gray-200 shadow-card hover:shadow-card-hover hover:-translate-y-1 transition-all"
            >
              <div className="mb-6">{feature.icon}</div>
              <h3 className="text-2xl font-semibold text-gray-900 mb-3">
                {feature.title}
              </h3>
              <p className="text-base text-gray-600 leading-relaxed mb-6 max-w-md">
                {feature.description}
              </p>

              {/* Product Screenshot Placeholder */}
              <div className="bg-gray-50 rounded-lg border border-gray-200 h-48 flex items-center justify-center mb-6">
                <div className="text-gray-400 text-sm">
                  [Screenshot: {feature.title}]
                </div>
              </div>

              <a
                href={`#${feature.screenshot}`}
                className="inline-flex items-center gap-2 text-primary-500 font-semibold hover:text-primary-600 text-sm"
              >
                {feature.cta}
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesGrid;
```

- [ ] **Step 2: Test FeaturesGrid displays correctly**

Expected: 4 feature cards with icons, descriptions, screenshot placeholders, CTAs

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/landing/FeaturesGrid.tsx
git commit -m "feat: create features grid with 4 key capabilities"
```

---

### Task 7: Create HowItWorks component

**Files:**
- Create: `frontend/src/components/landing/HowItWorks.tsx`

- [ ] **Step 1: Write HowItWorks component with 3 steps**

```typescript
import React from 'react';
import { Upload, Cpu, CheckCircle, ArrowRight } from 'lucide-react';

const HowItWorks = () => {
  const steps = [
    {
      number: '01',
      icon: <Upload className="h-10 w-10 text-primary-500" />,
      title: 'Upload vendor report',
      description: 'Drag and drop SOC 2, ISO 27001, or PCI reports. We support all major compliance frameworks.',
      visual: 'Drop file here'
    },
    {
      number: '02',
      icon: <Cpu className="h-10 w-10 text-primary-500" />,
      title: 'AI extracts & validates',
      description: 'Machine learning scans documents, extracts security controls, validates against frameworks, and flags gaps with 98% accuracy.',
      visual: 'Processing...'
    },
    {
      number: '03',
      icon: <CheckCircle className="h-10 w-10 text-success-500" />,
      title: 'Review findings & approve',
      description: 'Review AI-identified gaps in a single dashboard. Assign remediation tasks and approve vendors when ready.',
      visual: 'Approve/Reject'
    }
  ];

  return (
    <section className="bg-gray-50 py-24">
      <div className="max-w-7xl mx-auto px-6">
        {/* Header */}
        <div className="text-center mb-16">
          <h2 className="text-4xl font-bold text-gray-900 mb-4">
            From upload to approval in 3 steps
          </h2>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Streamlined workflow that saves your team hundreds of hours
          </p>
        </div>

        {/* Steps Grid */}
        <div className="grid md:grid-cols-3 gap-12">
          {steps.map((step, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl p-8 border border-gray-200 shadow-card relative flex flex-col h-full"
            >
              {/* Step Number Background */}
              <div className="absolute top-0 right-8 text-9xl font-bold text-gray-100 opacity-50 -z-10">
                {step.number}
              </div>

              <div className="mb-6">{step.icon}</div>
              <h3 className="text-2xl font-semibold text-gray-900 mb-3">
                {step.title}
              </h3>
              <p className="text-base text-gray-600 leading-relaxed mb-6 flex-grow">
                {step.description}
              </p>

              {/* Visual Hint */}
              <div className="bg-gray-50 rounded-lg border-2 border-dashed border-gray-300 p-4 text-center mb-6">
                <div className="text-sm text-gray-600">{step.visual}</div>
              </div>

              {/* Arrow (not on last step) */}
              {idx < 2 && (
                <div className="hidden md:block absolute -right-6 top-1/2 -translate-y-1/2">
                  <ArrowRight className="h-8 w-8 text-gray-200" />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className="text-center mt-16">
          <p className="text-lg text-gray-900 mb-6">
            Ready to automate vendor risk assessments?
          </p>
          <a
            href="/register"
            className="inline-block bg-gradient-to-r from-primary-500 to-primary-600 text-white px-8 py-4 rounded-full font-semibold text-base hover:shadow-lg hover:shadow-primary-500/25 transition-all"
          >
            Start Free Trial
          </a>
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;
```

- [ ] **Step 2: Test HowItWorks displays correctly**

Expected: 3 step cards with numbers, icons, descriptions, visual hints, connecting arrows

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/landing/HowItWorks.tsx
git commit -m "feat: create how it works component with 3-step process"
```

---

## Chunk 5: Interactive Demo and Pricing

### Task 8: Create InteractiveDemo component

**Files:**
- Create: `frontend/src/components/landing/InteractiveDemo.tsx`

- [ ] **Step 1: Write InteractiveDemo component with tabbed interface**

```typescript
import React, { useState } from 'react';
import { BarChart3, FileText, Users, Activity } from 'lucide-react';

const InteractiveDemo = () => {
  const [activeTab, setActiveTab] = useState('validation');

  const tabs = [
    { id: 'validation', label: 'AI Validation', icon: <FileText className="h-4 w-4" /> },
    { id: 'scoring', label: 'Risk Scoring', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'portal', label: 'Vendor Portal', icon: <Users className="h-4 w-4" /> },
    { id: 'monitoring', label: 'Continuous Monitoring', icon: <Activity className="h-4 w-4" /> }
  ];

  return (
    <section className="bg-white py-24">
      <div className="max-w-7xl mx-auto px-6">
        {/* Header */}
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold text-gray-900 mb-4">
            See the AI in action
          </h2>
          <p className="text-xl text-gray-600">
            Try our interactive demos. No signup required.
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="flex justify-center mb-8">
          <div className="bg-gray-100 rounded-full p-1.5 inline-flex">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-5 py-2 rounded-full text-sm font-semibold transition-all ${
                  activeTab === tab.id
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:bg-white'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Demo Content */}
        <div className="bg-gray-50 rounded-2xl border border-gray-200 shadow-dashboard p-8 min-h-[448px]">
          {activeTab === 'validation' && (
            <div className="grid md:grid-cols-5 gap-8 h-full">
              {/* Left: Upload Area */}
              <div className="md:col-span-2">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Document Analysis</h3>
                <div className="bg-white rounded-xl border-2 border-dashed border-gray-300 p-8 text-center">
                  <FileText className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 mb-2">Drop SOC 2 report here</p>
                  <p className="text-sm text-gray-500">or click to browse</p>
                </div>
              </div>

              {/* Right: Findings */}
              <div className="md:col-span-3">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Findings (4 detected)</h3>
                <div className="space-y-3">
                  {[
                    { name: 'Access Management', status: 'pass' },
                    { name: 'Encryption', status: 'pass' },
                    { name: 'Incident Response', status: 'warning' },
                    { name: 'DR Testing', status: 'fail' }
                  ].map((finding, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg p-4 border ${
                        finding.status === 'fail' ? 'bg-red-50 border-red-200' :
                        finding.status === 'warning' ? 'bg-yellow-50 border-yellow-200' :
                        'bg-green-50 border-green-200'
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-900">{finding.name}</span>
                        {finding.status === 'pass' && <span className="text-success-500">✓</span>}
                        {finding.status === 'warning' && <span className="text-warning-500">⚠️</span>}
                        {finding.status === 'fail' && <span className="text-danger-500">✗</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'scoring' && (
            <div className="text-center py-20">
              <BarChart3 className="h-24 w-24 text-primary-500 mx-auto mb-6" />
              <h3 className="text-2xl font-semibold text-gray-900 mb-4">
                Interactive Risk Heatmap
              </h3>
              <p className="text-lg text-gray-600 max-w-lg mx-auto">
                Visualize vendor risk across multiple dimensions. Hover over cells to see detailed scores.
              </p>
            </div>
          )}

          {activeTab === 'portal' && (
            <div className="text-center py-20">
              <Users className="h-24 w-24 text-primary-500 mx-auto mb-6" />
              <h3 className="text-2xl font-semibold text-gray-900 mb-4">
                Vendor Assessment Portal
              </h3>
              <p className="text-lg text-gray-600 max-w-lg mx-auto">
                Frictionless collaboration with vendors. Track progress, send reminders, and review responses in real-time.
              </p>
            </div>
          )}

          {activeTab === 'monitoring' && (
            <div className="text-center py-20">
              <Activity className="h-24 w-24 text-primary-500 mx-auto mb-6" />
              <h3 className="text-2xl font-semibold text-gray-900 mb-4">
                Real-time Monitoring Dashboard
              </h3>
              <p className="text-lg text-gray-600 max-w-lg mx-auto">
                Track vendor security posture continuously. Get alerts for breaches, compliance violations, and SLA issues.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default InteractiveDemo;
```

- [ ] **Step 2: Test InteractiveDemo tab switching works**

Expected: Clicking tabs switches content smoothly, active tab highlighted

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/landing/InteractiveDemo.tsx
git commit -m "feat: create interactive demo with tabbed interface"
```

---

### Task 9: Create PricingCards component

**Files:**
- Create: `frontend/src/components/landing/PricingCards.tsx`

- [ ] **Step 1: Write PricingCards component with 3 tiers**

```typescript
import React from 'react';
import { Check, X } from 'lucide-react';

const PricingCards = () => {
  const plans = [
    {
      name: 'Starter',
      badge: 'Free trial',
      badgeColor: 'bg-success-500',
      price: '$0',
      period: '/month',
      description: 'Perfect for small teams starting with vendor risk management',
      features: [
        'Up to 10 vendors',
        'AI document validation',
        'Basic risk scoring',
        'Email support'
      ],
      excludedFeatures: ['Continuous monitoring'],
      cta: 'Start Free Trial',
      isPrimary: false
    },
    {
      name: 'Professional',
      badge: 'Most Popular',
      badgeColor: 'bg-primary-500',
      price: '$299',
      period: '/month',
      description: 'For growing companies with complex vendor ecosystems',
      features: [
        'Unlimited vendors',
        'AI document validation',
        'Dynamic risk scoring',
        'Continuous monitoring',
        'Vendor portal',
        'Priority support',
        'Custom questionnaires'
      ],
      excludedFeatures: [],
      cta: 'Start Free Trial',
      isPrimary: true
    },
    {
      name: 'Enterprise',
      badge: 'Contact Sales',
      badgeColor: 'bg-gray-100 text-gray-600',
      price: 'Custom',
      period: '',
      description: 'For large organizations with advanced needs',
      features: [
        'Everything in Professional',
        'SSO/SAML integration',
        'Advanced reporting',
        'API access',
        'Dedicated success manager',
        'Custom SLAs'
      ],
      excludedFeatures: [],
      cta: 'Contact Sales',
      isPrimary: false
    }
  ];

  return (
    <section className="bg-gray-50 py-24">
      <div className="max-w-7xl mx-auto px-6">
        {/* Header */}
        <div className="text-center mb-16">
          <h2 className="text-4xl font-bold text-gray-900 mb-4">
            Simple, transparent pricing
          </h2>
          <p className="text-xl text-gray-600">
            Start free, scale as you grow. No hidden fees.
          </p>
        </div>

        {/* Pricing Grid */}
        <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {plans.map((plan, idx) => (
            <div
              key={idx}
              className={`bg-white rounded-2xl p-10 flex flex-col h-full ${
                plan.isPrimary
                  ? 'border-2 border-primary-500 shadow-[0_10px_15px_-3px_rgba(99,102,241,0.15)]'
                  : 'border border-gray-200 shadow-card'
              }`}
            >
              {/* Badge */}
              {plan.badge && (
                <div className={`inline-block px-3 py-1 rounded-full text-xs font-semibold text-white mb-4 ${plan.badgeColor}`}>
                  {plan.badge}
                </div>
              )}

              {/* Plan Name */}
              <h3 className="text-2xl font-semibold text-gray-900 mb-2">
                {plan.name}
              </h3>

              {/* Price */}
              <div className="mb-6">
                <span className="text-5xl font-bold text-gray-900">
                  {plan.price}
                </span>
                {plan.period && (
                  <span className="text-lg text-gray-600 ml-1">
                    {plan.period}
                  </span>
                )}
              </div>

              {/* Description */}
              <p className="text-sm text-gray-600 mb-8">
                {plan.description}
              </p>

              {/* Features */}
              <div className="flex-grow">
                {plan.features.map((feature, fIdx) => (
                  <div key={fIdx} className="flex items-start gap-3 mb-4">
                    <Check className="h-5 w-5 text-success-500 flex-shrink-0" />
                    <span className="text-base text-gray-900">{feature}</span>
                  </div>
                ))}
                {plan.excludedFeatures.map((feature, fIdx) => (
                  <div key={fIdx} className="flex items-start gap-3 mb-4">
                    <X className="h-5 w-5 text-gray-400 flex-shrink-0" />
                    <span className="text-base text-gray-500">{feature}</span>
                  </div>
                ))}
              </div>

              {/* CTA */}
              <a
                href={plan.name === 'Enterprise' ? '/contact' : '/register'}
                className={`mt-8 w-full py-3 rounded-full text-center font-semibold text-base transition-all ${
                  plan.isPrimary
                    ? 'bg-primary-500 text-white hover:bg-primary-600'
                    : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                }`}
              >
                {plan.cta}
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PricingCards;
```

- [ ] **Step 2: Test PricingCards displays correctly**

Expected: 3 pricing cards, Professional highlighted, checkmarks/X marks for features

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/landing/PricingCards.tsx
git commit -m "feat: create pricing cards component with 3 tiers"
```

---

## Chunk 6: Final CTA and Footer

### Task 10: Create FinalCTA component

**Files:**
- Create: `frontend/src/components/landing/FinalCTA.tsx`

- [ ] **Step 1: Write FinalCTA component**

```typescript
import React from 'react';
import { Shield } from 'lucide-react';

const FinalCTA = () => {
  return (
    <section className="bg-gradient-to-b from-primary-50 to-gray-50 py-24">
      <div className="max-w-2xl mx-auto px-6 text-center">
        {/* Icon */}
        <Shield className="h-16 w-16 text-primary-500 mx-auto mb-8" />

        {/* Title */}
        <h2 className="text-4xl font-bold text-gray-900 mb-6 leading-tight">
          Ready to automate vendor risk assessments?
        </h2>

        {/* Subtitle */}
        <p className="text-xl text-gray-600 mb-10 max-w-xl mx-auto leading-relaxed">
          Join leading security teams who trust Igris TPRM. Setup takes minutes, not months.
        </p>

        {/* Buttons */}
        <div className="max-w-md mx-auto space-y-4">
          <a
            href="/register"
            className="block bg-primary-500 text-white py-4 rounded-full font-semibold text-lg text-center hover:shadow-lg hover:shadow-primary-500/25 transition-all"
          >
            Start Your Free Trial
          </a>
          <a
            href="/contact"
            className="block bg-white border border-primary-500 text-primary-600 py-4 rounded-full font-semibold text-lg text-center hover:bg-primary-50 transition-colors"
          >
            Schedule a Demo
          </a>
        </div>

        {/* Trust Badges */}
        <div className="flex flex-wrap justify-center gap-8 mt-12">
          {[
            { icon: '✓', text: 'No credit card required' },
            { icon: '✓', text: '14-day free trial' },
            { icon: '✓', text: 'Cancel anytime' }
          ].map((badge, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="text-primary-500 font-semibold">{badge.icon}</span>
              <span className="text-sm text-gray-600">{badge.text}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FinalCTA;
```

- [ ] **Step 2: Test FinalCTA displays correctly**

Expected: Centered CTA with icon, title, buttons, trust badges

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/landing/FinalCTA.tsx
git commit -m "feat: create final CTA component"
```

---

### Task 11: Create Footer component

**Files:**
- Create: `frontend/src/components/landing/Footer.tsx`

- [ ] **Step 1: Write Footer component**

```typescript
import React from 'react';
import { Twitter, Linkedin, Github, Lock } from 'lucide-react';

const Footer = () => {
  const footerLinks = {
    product: [
      { label: 'AI Validation', href: '#ai-validation' },
      { label: 'Risk Scoring', href: '#risk-scoring' },
      { label: 'Continuous Monitoring', href: '#monitoring' },
      { label: 'Vendor Portal', href: '#portal' },
      { label: 'Pricing', href: '#pricing' }
    ],
    resources: [
      { label: 'Documentation', href: '/docs' },
      { label: 'Blog', href: '/blog' },
      { label: 'Webinars', href: '/webinars' },
      { label: 'Case Studies', href: '/case-studies' },
      { label: 'API Reference', href: '/api' }
    ],
    company: [
      { label: 'About Us', href: '/about' },
      { label: 'Careers', href: '/careers' },
      { label: 'Contact', href: '/contact' },
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Terms of Service', href: '/terms' }
    ]
  };

  return (
    <footer className="bg-gray-900 pt-16 pb-8">
      <div className="max-w-7xl mx-auto px-6">
        {/* Main Content */}
        <div className="grid md:grid-cols-4 gap-16 mb-12">
          {/* Brand Column */}
          <div className="md:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <div className="h-8 w-8 rounded-lg bg-primary-500 flex items-center justify-center">
                <Shield className="h-5 w-5 text-white" />
              </div>
              <span className="text-xl font-bold text-white">Igris TPRM</span>
            </div>
            <p className="text-gray-400 mb-6">
              Modern, AI-powered third-party risk management
            </p>
            <div className="flex gap-4">
              <a href="#" className="text-gray-400 hover:text-primary-500 transition-colors">
                <Twitter className="h-5 w-5" />
              </a>
              <a href="#" className="text-gray-400 hover:text-primary-500 transition-colors">
                <Linkedin className="h-5 w-5" />
              </a>
              <a href="#" className="text-gray-400 hover:text-primary-500 transition-colors">
                <Github className="h-5 w-5" />
              </a>
            </div>
          </div>

          {/* Product Links */}
          <div>
            <h4 className="text-xs uppercase tracking-wide text-gray-300 font-bold mb-6">
              Product
            </h4>
            <ul className="space-y-2">
              {footerLinks.product.map((link, idx) => (
                <li key={idx}>
                  <a
                    href={link.href}
                    className="text-sm text-gray-400 hover:text-primary-500 transition-colors block"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Resources Links */}
          <div>
            <h4 className="text-xs uppercase tracking-wide text-gray-300 font-bold mb-6">
              Resources
            </h4>
            <ul className="space-y-2">
              {footerLinks.resources.map((link, idx) => (
                <li key={idx}>
                  <a
                    href={link.href}
                    className="text-sm text-gray-400 hover:text-primary-500 transition-colors block"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Company Links */}
          <div>
            <h4 className="text-xs uppercase tracking-wide text-gray-300 font-bold mb-6">
              Company
            </h4>
            <ul className="space-y-2">
              {footerLinks.company.map((link, idx) => (
                <li key={idx}>
                  <a
                    href={link.href}
                    className="text-sm text-gray-400 hover:text-primary-500 transition-colors block"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Section */}
        <div className="border-t border-gray-800 pt-8 flex flex-col md:flex-row justify-between items-center text-sm">
          <p className="text-gray-600 mb-4 md:mb-0">
            © 2026 Igris TPRM. All rights reserved.
          </p>
          <div className="flex items-center gap-2 text-gray-400">
            <Lock className="h-4 w-4" />
            <span>SOC 2 Type II Certified</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
```

- [ ] **Step 2: Test Footer displays correctly**

Expected: 4-column footer with links, social icons, copyright

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/landing/Footer.tsx
git commit -m "feat: create footer component with 4 columns"
```

---

## Chunk 7: Main Landing Page Integration

### Task 12: Create main Landing page component

**Files:**
- Create: `frontend/src/pages/Landing.tsx`

- [ ] **Step 1: Write main Landing page that orchestrates all sections**

```typescript
import React from 'react';
import Hero from '../components/landing/Hero';
import StatsBar from '../components/landing/StatsBar';
import SocialProof from '../components/landing/SocialProof';
import FeaturesGrid from '../components/landing/FeaturesGrid';
import HowItWorks from '../components/landing/HowItWorks';
import InteractiveDemo from '../components/landing/InteractiveDemo';
import PricingCards from '../components/landing/PricingCards';
import FinalCTA from '../components/landing/FinalCTA';
import Footer from '../components/landing/Footer';

const Landing = () => {
  return (
    <div className="min-h-screen bg-white">
      <Hero />
      <StatsBar />
      <SocialProof />
      <FeaturesGrid />
      <HowItWorks />
      <InteractiveDemo />
      <PricingCards />
      <FinalCTA />
      <Footer />
    </div>
  );
};

export default Landing;
```

- [ ] **Step 2: Test Landing page loads all sections**

```bash
cd frontend
npm start
```

Expected: All sections render in correct order, smooth scrolling between sections

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/Landing.tsx
git commit -m "feat: create main landing page orchestrating all sections"
```

---

### Task 13: Update App.tsx to use new Landing page

**Files:**
- Modify: `frontend/src/App.tsx`

- [ ] **Step 1: Update App.tsx to import and use new Landing component**

```typescript
// Find the existing Landing import and replace with:
import Landing from './pages/Landing';

// Ensure the route for "/" uses the new Landing component
// The route should already exist, just verify it points to Landing
```

- [ ] **Step 2: Test that new landing page loads at root route**

```bash
cd frontend
npm start
# Navigate to http://localhost:3000
```

Expected: New landing page loads at root with all sections

- [ ] **Step 3: Commit**

```bash
git add frontend/src/App.tsx
git commit -m "feat: update App.tsx to use new landing page"
```

---

## Chunk 8: Testing and Refinement

### Task 14: Responsive design testing

**Files:**
- Test: All landing page components

- [ ] **Step 1: Test on mobile viewport (375px)**

```bash
cd frontend
npm start
# Open browser DevTools, set viewport to 375x667
```

Expected: All components stack vertically, text is readable, buttons are tappable

- [ ] **Step 2: Test on tablet viewport (768px)**

Expected: Grids switch to 2 columns, navigation adapts appropriately

- [ ] **Step 3: Test on desktop viewport (1280px)**

Expected: Full layout with 3-4 columns, all animations play smoothly

- [ ] **Step 4: Test interactive elements on mobile**

Expected: Touch targets are at least 44px, hover states don't interfere with touch

---

### Task 15: Performance optimization

**Files:**
- Modify: All landing page components

- [ ] **Step 1: Add lazy loading to Framer Motion**

```typescript
// Update Hero.tsx and any components with framer-motion
import { lazy, Suspense } from 'react';

const Hero = lazy(() => import('./components/landing/Hero'));
```

- [ ] **Step 2: Optimize images and screenshots**

```bash
# Add to package.json if not present
"scripts": {
  "optimize-images": "imagemin public/images/**/* --out-dir=public/images/optimized"
}
```

- [ ] **Step 3: Test performance with Lighthouse**

```bash
# Open Chrome DevTools > Lighthouse
# Run audit on landing page
```

Expected: Performance score > 90, First Contentful Paint < 2s

- [ ] **Step 4: Commit optimizations**

```bash
git add frontend/src/components/landing/*.tsx
git commit -m "perf: add lazy loading and optimize images"
```

---

### Task 16: Final integration test

**Files:**
- Test: Complete landing page

- [ ] **Step 1: Run full integration test**

```bash
cd frontend
npm run build
npm run test
```

Expected: Build completes successfully, all tests pass

- [ ] **Step 2: Test all CTAs link correctly**

Expected: "Start Free Trial" links to /register, "Log in" to /login, etc.

- [ ] **Step 3: Verify animations are smooth across browsers**

Expected: Test in Chrome, Firefox, Safari - animations are performant

- [ ] **Step 4: Final commit**

```bash
git add frontend/src/pages/Landing.tsx frontend/src/components/landing/
git commit -m "feat: complete TPRM landing page redesign with AI-powered hero and interactive demos"
```

---

## Summary

This implementation plan creates a complete landing page redesign with:

1. **Animated hero section** with AI dashboard mockup showing real-time SOC 2 validation
2. **Quick stats bar** highlighting key metrics (3x faster, 85% less manual, 98% accuracy)
3. **Social proof** with customer logos and testimonials from security leaders
4. **Features grid** showcasing 4 core capabilities with product screenshots
5. **How it works** 3-step process with visual hints
6. **Interactive demo** with tabbed interface showing different product features
7. **Pricing cards** with 3 tiers (Starter, Professional, Enterprise)
8. **Final CTA** driving free trial signups
9. **Footer** with 4-column layout

All components follow clean tech startup aesthetic with:
- Primary indigo color palette
- Inter font family
- Generous whitespace and spacing
- Smooth animations using Framer Motion
- Responsive design for mobile, tablet, desktop

**Estimated implementation time:** 6-8 hours for a skilled developer
