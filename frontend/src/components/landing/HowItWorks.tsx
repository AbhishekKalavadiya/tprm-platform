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