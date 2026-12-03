import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout from './components/AdminLayout';
import Layout from './components/Layout';
import AdminLoginPage from './pages/AdminLoginPage';
import AdminVerificationPage from './pages/AdminVerificationPage';
import HomePage from './pages/HomePage';
import ProfessionsPage from './pages/ProfessionsPage';
import PublicProfessionsPage from './pages/PublicProfessionsPage';
import ServiceRequestsPage from './pages/ServiceRequestsPage';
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
          <Route path="workers/register" element={<WorkerRegisterPage />} />
          <Route path="workers/profile" element={<WorkerProfilePage />} />
          <Route path="workers/:workerId/profile" element={<WorkerProfilePage />} />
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
      </Routes>
    </BrowserRouter>
  );
}