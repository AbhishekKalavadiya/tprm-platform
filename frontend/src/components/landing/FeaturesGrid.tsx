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