import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import AdminVerificationPage from './pages/AdminVerificationPage';
import HomePage from './pages/HomePage';
import ProfessionsPage from './pages/ProfessionsPage';
import ServiceRequestsPage from './pages/ServiceRequestsPage';
import WorkerProfilePage from './pages/WorkerProfilePage';
import WorkerRegisterPage from './pages/WorkerRegisterPage';
import WorkersDirectoryPage from './pages/WorkersDirectoryPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="professions" element={<ProfessionsPage />} />
          <Route path="workers" element={<WorkersDirectoryPage />} />
          <Route path="workers/register" element={<WorkerRegisterPage />} />
          <Route path="workers/profile" element={<WorkerProfilePage />} />
          <Route path="workers/:workerId/profile" element={<WorkerProfilePage />} />
          <Route path="requests" element={<ServiceRequestsPage />} />
          <Route path="worker/requests" element={<ServiceRequestsPage />} />
          <Route path="admin" element={<AdminVerificationPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}