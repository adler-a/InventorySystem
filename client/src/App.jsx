import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import ReportsList from './pages/ReportsList';
import ReportForm from './pages/ReportForm';
import ReportView from './pages/ReportView';
import Users from './pages/Users';
import Branches from './pages/Branches';
import AuditLogs from './pages/AuditLogs';
import Backup from './pages/Backup';
import SecurityAlerts from './pages/SecurityAlerts';
import SecurityDashboard from './pages/SecurityDashboard';
import MfaSettings from './pages/MfaSettings';

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute><ReportsList /></ProtectedRoute>} />
        <Route path="/reports/new" element={<ProtectedRoute><ReportForm /></ProtectedRoute>} />
        <Route path="/reports/:id" element={<ProtectedRoute><ReportView /></ProtectedRoute>} />
        <Route path="/reports/:id/edit" element={<ProtectedRoute><ReportForm /></ProtectedRoute>} />
        <Route path="/users" element={<ProtectedRoute><Users /></ProtectedRoute>} />
        <Route path="/branches" element={<ProtectedRoute><Branches /></ProtectedRoute>} />
        <Route path="/audit" element={<ProtectedRoute><AuditLogs /></ProtectedRoute>} />
        <Route path="/backup" element={<ProtectedRoute><Backup /></ProtectedRoute>} />
        <Route path="/security" element={<ProtectedRoute><SecurityDashboard /></ProtectedRoute>} />
        <Route path="/security/alerts" element={<ProtectedRoute><SecurityAlerts /></ProtectedRoute>} />
        <Route path="/mfa-settings" element={<ProtectedRoute><MfaSettings /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}

export default App;
