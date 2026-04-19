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