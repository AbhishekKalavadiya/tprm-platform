import React from 'react';
import { Quote } from 'lucide-react';

const SocialProof = () => {
  const logos = ['AcmeCorp', 'Nexus', 'Vertex', 'Oasis', 'GlobalTech', 'Innovate'];

  const testimonials = [
    {
      quote: "The platform reduced our vendor assessment time from 6 weeks to 4 days. The AI document validation is a game-changer for our team.",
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
