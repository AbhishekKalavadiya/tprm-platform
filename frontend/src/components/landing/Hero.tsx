import React from 'react';
import { motion } from 'framer-motion';
import { Zap, Play, FileText, CheckCircle2, AlertTriangle, Shield } from 'lucide-react';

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
