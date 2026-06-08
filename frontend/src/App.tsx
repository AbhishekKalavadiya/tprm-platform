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
import Unauthorized from './pages/Unauthorized';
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
                    <Route path="/unauthorized" element={<Unauthorized />} />

                    {/* Protected Routes */}
                    <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                        <Route path="/dashboard" element={<ProtectedRoute requiredPermission="dashboard_view"><Dashboard /></ProtectedRoute>} />
                        <Route path="/super-admin" element={<ProtectedRoute requiredPermission="super_admin_access"><SuperAdminDashboard /></ProtectedRoute>} />

                        <Route path="/vendors" element={<ProtectedRoute requiredPermission="vendors_view"><Vendors /></ProtectedRoute>} />
                        <Route path="/vendors/active" element={<ProtectedRoute requiredPermission="vendors_view"><ActiveVendors /></ProtectedRoute>} />
                        <Route path="/vendors/workflow" element={<ProtectedRoute requiredPermission="vendors_view"><VendorWorkflow /></ProtectedRoute>} />
                        <Route path="/vendors/:id" element={<ProtectedRoute requiredPermission="vendors_view"><VendorDetail /></ProtectedRoute>} />

                        <Route path="/assessments" element={<ProtectedRoute requiredPermission="assessments_view"><Assessments /></ProtectedRoute>} />
                        <Route path="/assessments/:id" element={<ProtectedRoute requiredPermission="assessments_view"><AssessmentDetail /></ProtectedRoute>} />

                        <Route path="/trust-cards" element={<ProtectedRoute requiredPermission="assessments_view"><TrustCards /></ProtectedRoute>} />
                        <Route path="/trust-cards/:id" element={<ProtectedRoute requiredPermission="assessments_view"><TrustCardDetail /></ProtectedRoute>} />

                        <Route path="/questionnaires" element={<ProtectedRoute requiredPermission="questionnaires_manage"><Questionnaires /></ProtectedRoute>} />
                        <Route path="/questionnaires/new" element={<ProtectedRoute requiredPermission="questionnaires_manage"><QuestionnaireDetail /></ProtectedRoute>} />
                        <Route path="/questionnaires/:id" element={<ProtectedRoute requiredPermission="questionnaires_manage"><QuestionnaireDetail /></ProtectedRoute>} />

                        <Route path="/profile" element={<Profile />} />
                        <Route path="/users" element={<ProtectedRoute requiredPermission="users_manage"><Users /></ProtectedRoute>} />
                        <Route path="/settings" element={<ProtectedRoute requiredPermission="users_manage"><Settings /></ProtectedRoute>} />
                        <Route path="/settings/email" element={<ProtectedRoute requiredPermission="users_manage"><EmailSettings /></ProtectedRoute>} />
                        <Route path="/settings/scoring" element={<ProtectedRoute requiredPermission="users_manage"><ScoringSettings /></ProtectedRoute>} />
                        <Route path="/settings/automation" element={<ProtectedRoute requiredPermission="users_manage"><AutomationRules /></ProtectedRoute>} />
                        <Route path="/attribute-manager" element={<ProtectedRoute requiredPermission="users_manage"><AttributeManager /></ProtectedRoute>} />
                        <Route path="/audit-logs" element={<ProtectedRoute requiredPermission="reports_view"><AuditLogs /></ProtectedRoute>} />

                        <Route path="/reports" element={<ProtectedRoute requiredPermission="reports_view"><Reports /></ProtectedRoute>} />

                        {/* Risk Management Routes */}
                        <Route path="/risks" element={<ProtectedRoute requiredPermission="risks_view"><RiskRegister /></ProtectedRoute>} />
                        <Route path="/risks/new" element={<ProtectedRoute requiredPermission="risks_manage"><RiskForm /></ProtectedRoute>} />
                        <Route path="/risks/:id" element={<ProtectedRoute requiredPermission="risks_view"><RiskDetail /></ProtectedRoute>} />
                        <Route path="/risks/:id/edit" element={<ProtectedRoute requiredPermission="risks_manage"><RiskForm /></ProtectedRoute>} />
                        <Route path="/admin/sla-config" element={<ProtectedRoute requiredPermission="users_manage"><AdminSLAConfig /></ProtectedRoute>} />
                        <Route path="/remediation-templates" element={<ProtectedRoute requiredPermission="users_manage"><RemediationTemplatesPage /></ProtectedRoute>} />

                        {/* CM Routes */}
                        <Route path="/cm" element={<ProtectedRoute requiredPermission="vendors_view"><CMDashboard /></ProtectedRoute>} />
                        <Route path="/cm/vendors" element={<Navigate to="/cm" replace />} /> {/* Redirect legacy */}
                        <Route path="/cm/vendors/:id" element={<ProtectedRoute requiredPermission="vendors_view"><CMVendorDetails /></ProtectedRoute>} />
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
