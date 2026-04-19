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