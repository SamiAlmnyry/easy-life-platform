import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import {
  clearAuthSession,
  getStoredWorker,
  getWorkerAuthHeaders,
  isWorkerAuthenticated,
} from '../utils/workerAuth';
import './WorkerPortal.css';

export default function WorkerLayout() {
  useLocation();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  const authenticated = isWorkerAuthenticated();
  const storedWorker = getStoredWorker();

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await axiosClient.post('/worker/logout', {}, { headers: getWorkerAuthHeaders() });
    } catch {
      // يتم مسح الجلسة محلياً حتى لو انتهت صلاحية التوكن مسبقاً
    } finally {
      clearAuthSession();
      setLoggingOut(false);
      navigate('/worker/login', {
        replace: true,
        state: { message: 'تم تسجيل الخروج من بوابة الفنيين بنجاح.' },
      });
    }
  };

  return (
    <div className="worker-portal-shell">
      <header className="worker-portal-header">
        <div className="container worker-portal-header-inner">
          <NavLink
            to={authenticated ? '/worker/profile' : '/worker/login'}
            className="worker-portal-brand"
          >
            <span className="worker-portal-logo">EL</span>
            <span>
              بوابة الفنيين والمهندسين
              <span className="worker-portal-sub">Easy Life — إدارة الملف المهني والطلبات</span>
            </span>
          </NavLink>

          <nav className="worker-portal-nav">
            {authenticated ? (
              <>
                <NavLink to="/worker/profile" className="worker-portal-link">
                  👤 ملفي المهني
                </NavLink>
                <NavLink to="/worker/requests" className="worker-portal-link">
                  📋 طلباتي الواردة
                </NavLink>
              </>
            ) : (
              <>
                <NavLink to="/worker/login" className="worker-portal-link">
                  🔐 تسجيل الدخول
                </NavLink>
                <NavLink to="/worker/register" className="worker-portal-link">
                  + تسجيل فني جديد
                </NavLink>
              </>
            )}
          </nav>

          <div className="worker-portal-actions">
            {authenticated && storedWorker?.name && (
              <span className="worker-user-chip">👷 {storedWorker.name}</span>
            )}

            <Link to="/" className="worker-portal-outline-btn">
              ← الموقع العام
            </Link>

            {authenticated && (
              <button
                type="button"
                className="worker-portal-logout-btn"
                disabled={loggingOut}
                onClick={handleLogout}
              >
                {loggingOut ? 'جارٍ الخروج...' : 'تسجيل الخروج'}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="worker-portal-main">
        <div className="container">
          <Outlet />
        </div>
      </main>

      <footer className="footer">
        <div className="container">
          <strong>بوابة الفنيين — منصة Easy Life</strong> © 2026
        </div>
      </footer>
    </div>
  );
}