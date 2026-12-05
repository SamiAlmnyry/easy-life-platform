import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedWorkerRoute from './components/ProtectedWorkerRoute';
import WorkerLayout from './components/WorkerLayout';
import AdminLayout from './components/AdminLayout';
import Layout from './components/Layout';
import AdminLoginPage from './pages/AdminLoginPage';
import AdminVerificationPage from './pages/AdminVerificationPage';
import HomePage from './pages/HomePage';
import ProfessionsPage from './pages/ProfessionsPage';
import PublicProfessionsPage from './pages/PublicProfessionsPage';
import ServiceRequestsPage from './pages/ServiceRequestsPage';
import WorkerLoginPage from './pages/WorkerLoginPage';
import WorkerProfilePage from './pages/WorkerProfilePage';
import WorkerRegisterPage from './pages/WorkerRegisterPage';
import WorkersDirectoryPage from './pages/WorkersDirectoryPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* مسارات العملاء والزوار والفنيين */}
        <Route path="/" element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="professions" element={<PublicProfessionsPage />} />
          <Route path="workers" element={<WorkersDirectoryPage />} />
          <Route path="requests" element={<ServiceRequestsPage />} />
          <Route path="worker/requests" element={<ServiceRequestsPage />} />
        </Route>

        {/* بوابة تسجيل دخول الإدارة */}
        <Route path="/admin/login" element={<AdminLoginPage />} />

        {/* لوحة تحكم الإدارة المحمية (بقائمة جانبية مستقلة) */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/professions" replace />} />
          <Route path="professions" element={<ProfessionsPage />} />
          <Route path="workers" element={<AdminVerificationPage />} />
        </Route>

        {/* بوابة الفنيين المستقلة (US-402) */}
        <Route path="/worker" element={<WorkerLayout />}>
          <Route index element={<Navigate to="/worker/profile" replace />} />
          <Route path="login" element={<WorkerLoginPage />} />
          <Route path="register" element={<WorkerRegisterPage />} />

          {/* مسارات محمية بصلاحية worker */}
          <Route element={<ProtectedWorkerRoute />}>
            <Route path="profile" element={<WorkerProfilePage />} />
            <Route path="requests" element={<ServiceRequestsPage />} />
          </Route>
        </Route>

        {/* تحويل الروابط القديمة تلقائياً إلى البوابة الجديدة */}
        <Route path="/workers/register" element={<Navigate to="/worker/register" replace />} />
        <Route path="/workers/profile" element={<Navigate to="/worker/profile" replace />} />
        <Route path="/workers/:workerId/profile" element={<Navigate to="/worker/profile" replace />} />
      </Routes>
    </BrowserRouter>
  );
}