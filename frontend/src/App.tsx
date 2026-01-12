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
import Login from './pages/Login';
import Register from './pages/Register';
import SetupAccount from './pages/SetupAccount';
import Dashboard from './pages/Dashboard';
import Vendors from './pages/Vendors';
import VendorDetail from './pages/VendorDetail';
import Assessments from './pages/Assessments';
import AssessmentDetail from './pages/AssessmentDetail';
import Questionnaires from './pages/Questionnaires';
import QuestionnaireDetail from './pages/QuestionnaireDetail';
import Users from './pages/Users';
import Settings from './pages/Settings';
import AuditLogs from './pages/AuditLogs';

const App: React.FC = () => {
    return (
        <AuthProvider>
            <ToastProvider>
                <Routes>
                    {/* Public Routes */}
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/setup-account" element={<SetupAccount />} />

                    {/* Protected Routes */}
                    <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                        <Route path="/" element={<Navigate to="/dashboard" replace />} />
                        <Route path="/dashboard" element={<Dashboard />} />

                        <Route path="/vendors" element={<Vendors />} />
                        <Route path="/vendors/:id" element={<VendorDetail />} />

                        <Route path="/assessments" element={<Assessments />} />
                        <Route path="/assessments/:id" element={<AssessmentDetail />} />

                        <Route path="/questionnaires" element={<Questionnaires />} />
                        <Route path="/questionnaires/new" element={<QuestionnaireDetail />} />
                        <Route path="/questionnaires/:id" element={<QuestionnaireDetail />} />

                        <Route path="/users" element={<Users />} />
                        <Route path="/settings" element={<Settings />} />
                        <Route path="/audit-logs" element={<AuditLogs />} />
                    </Route>

                    {/* Fallback */}
                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
            </ToastProvider>
        </AuthProvider>
    );
}

export default App;
