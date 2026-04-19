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