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