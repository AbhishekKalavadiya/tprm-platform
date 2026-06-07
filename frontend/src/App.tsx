/**
 * =============================================================================
 * Main App Component - Routes and App Structure
 * =============================================================================
 */

import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';

// Pages
import Landing from './pages/Landing';
import FeaturePage from './pages/FeaturePage';
import Login from './pages/Login';
import Register from './pages/Register';
import Activate from './pages/Activate';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import SetupAccount from './pages/SetupAccount';
import Dashboard from './pages/Dashboard';
import Vendors from './pages/Vendors';
import VendorDetail from './pages/VendorDetail';
import ActiveVendors from './pages/ActiveVendors';
import Assessments from './pages/Assessments';
import AssessmentDetail from './pages/AssessmentDetail';
import Questionnaires from './pages/Questionnaires';
import QuestionnaireDetail from './pages/QuestionnaireDetail';
import Users from './pages/Users';
import Settings from './pages/Settings';
import EmailSettings from './pages/EmailSettings';

import ScoringSettings from './pages/ScoringSettings';
import AuditLogs from './pages/AuditLogs';
import SuperAdminDashboard from './pages/SuperAdminDashboard';
import CMVendors from './pages/CMVendors';
import CMVendorDetails from './pages/CMVendorDetails'; // CM Module
import CMDashboard from './pages/CMDashboard';
import AutomationRules from './pages/AutomationRules';
import AttributeManager from './pages/AttributeManager';
import RiskRegister from './pages/RiskRegister';
import RiskDetail from './pages/RiskDetail';
import RiskForm from './pages/RiskForm';
import AdminSLAConfig from './pages/AdminSLAConfig';
import RemediationTemplatesPage from './pages/RemediationTemplates';
import Reports from './pages/Reports';
import VendorWorkflow from './pages/VendorWorkflow';
import {
    VendorManagementPage, AssessmentsPage, RiskScoringPage,
    ContinuousMonitoringPage, AIValidationPage, WorkflowAutomationPage,
    SolutionPage,
} from './pages/SolutionPages';
import NotFound from './pages/NotFound';
import Profile from './pages/Profile';
import TrustCards from './pages/TrustCards';
import TrustCardDetail from './pages/TrustCardDetail';
import TrustCardPublic from './pages/TrustCardPublic';

const App: React.FC = () => {
    return (
        <AuthProvider>
            <ToastProvider>
                <Routes>
                    {/* Public Routes */}
                    <Route path="/" element={<Landing />} />
                    <Route path="/features/:featureId" element={<FeaturePage />} />

                    {/* Solution Pages (public marketing) */}
                    <Route path="/solutions/vendor-management" element={<VendorManagementPage />} />
                    <Route path="/solutions/assessments" element={<AssessmentsPage />} />
                    <Route path="/solutions/risk-scoring" element={<RiskScoringPage />} />
                    <Route path="/solutions/continuous-monitoring" element={<ContinuousMonitoringPage />} />
                    <Route path="/solutions/ai-validation" element={<AIValidationPage />} />
                    <Route path="/solutions/workflow-automation" element={<WorkflowAutomationPage />} />
                    <Route path="/solutions/for-cisos" element={<SolutionPage slug="ciso" />} />
                    <Route path="/solutions/for-grc-teams" element={<SolutionPage slug="grc" />} />
                    <Route path="/solutions/for-procurement" element={<SolutionPage slug="procure" />} />
                    <Route path="/solutions/financial-services" element={<SolutionPage slug="fintech" />} />
                    <Route path="/solutions/healthcare" element={<SolutionPage slug="health" />} />
                    <Route path="/solutions/saas-technology" element={<SolutionPage slug="saas" />} />

                    <Route path="/trust-cards/public/:publicToken" element={<TrustCardPublic />} />

                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Navigate to="/login" replace />} />
                    <Route path="/activate" element={<Activate />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/reset-password" element={<ResetPassword />} />
                    <Route path="/setup-account" element={<SetupAccount />} />

                    {/* Protected Routes */}
                    <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/super-admin" element={<SuperAdminDashboard />} />

                        <Route path="/vendors" element={<Vendors />} />
                        <Route path="/vendors/active" element={<ActiveVendors />} />
                        <Route path="/vendors/workflow" element={<VendorWorkflow />} />
                        <Route path="/vendors/:id" element={<VendorDetail />} />

                        <Route path="/assessments" element={<Assessments />} />
                        <Route path="/assessments/:id" element={<AssessmentDetail />} />

                        <Route path="/trust-cards" element={<TrustCards />} />
                        <Route path="/trust-cards/:id" element={<TrustCardDetail />} />

                        <Route path="/questionnaires" element={<Questionnaires />} />
                        <Route path="/questionnaires/new" element={<QuestionnaireDetail />} />
                        <Route path="/questionnaires/:id" element={<QuestionnaireDetail />} />

                        <Route path="/profile" element={<Profile />} />
                        <Route path="/users" element={<Users />} />
                        <Route path="/settings" element={<Settings />} />
                        <Route path="/settings/email" element={<EmailSettings />} />
                        <Route path="/settings/scoring" element={<ScoringSettings />} />
                        <Route path="/settings/automation" element={<AutomationRules />} />
                        <Route path="/attribute-manager" element={<AttributeManager />} />
                        <Route path="/audit-logs" element={<AuditLogs />} />

                        <Route path="/reports" element={<Reports />} />

                        {/* Risk Management Routes */}
                        <Route path="/risks" element={<RiskRegister />} />
                        <Route path="/risks/new" element={<RiskForm />} />
                        <Route path="/risks/:id" element={<RiskDetail />} />
                        <Route path="/risks/:id/edit" element={<RiskForm />} />
                        <Route path="/admin/sla-config" element={<AdminSLAConfig />} />
                        <Route path="/remediation-templates" element={<RemediationTemplatesPage />} />

                        {/* CM Routes */}
                        <Route path="/cm" element={<CMDashboard />} />
                        <Route path="/cm/vendors" element={<Navigate to="/cm" replace />} /> {/* Redirect legacy */}
                        <Route path="/cm/vendors/:id" element={<CMVendorDetails />} />
                        <Route path="/cm/integrations" element={<Navigate to="/cm" replace />} /> {/* Redirect legacy */}
                    </Route>

                    {/* Fallback */}
                    <Route path="*" element={<NotFound />} />
                </Routes>
            </ToastProvider>
        </AuthProvider>
    );
}

export default App;
