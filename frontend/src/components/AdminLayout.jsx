import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import axiosClient from '../api/axiosClient';

export default function AdminLayout() {
  const navigate = useNavigate();
  const token = localStorage.getItem('admin_token');

  const [admin, setAdmin] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('admin_user') || 'null');
    } catch {
      return null;
    }
  });
  const [checking, setChecking] = useState(Boolean(token));
  const [unauthorized, setUnauthorized] = useState(!token);

  useEffect(() => {
    if (!token) {
      setUnauthorized(true);
      setChecking(false);
      return;
    }

    axiosClient
      .get('/admin/me')
      .then((res) => {
        const data = res.data?.data;
        if (data) {
          setAdmin(data);
          localStorage.setItem('admin_user', JSON.stringify(data));
        }
        setUnauthorized(false);
      })
      .catch(() => {
        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_user');
        setUnauthorized(true);
      })
      .finally(() => {
        setChecking(false);
      });
  }, [token]);

  const handleLogout = async () => {
    try {
      await axiosClient.post('/admin/logout');
    } catch {
      // نتجاهل أخطاء الشبكة عند الخروج ونمسح الجلسة محلياً
    } finally {
      localStorage.removeItem('admin_token');
      localStorage.removeItem('admin_user');
      navigate('/admin/login', { replace: true });
    }
  };

  if (unauthorized) {
    return <Navigate to="/admin/login" replace />;
  }

  if (checking) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', fontWeight: 700 }}>
        جاري التحقق من صلاحيات الإدارة...
      </div>
    );
  }

  const sidebarLinkStyle = ({ isActive }) => ({
    display: 'block',
    padding: '11px 14px',
    borderRadius: 10,
    fontWeight: 700,
    fontSize: '0.94rem',
    color: isActive ? '#ffffff' : '#cbd5e1',
    background: isActive ? '#2563eb' : 'transparent',
    transition: '0.2s',
  });

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg)' }}>
      {/* القائمة الجانبية للإدارة */}
      <aside
        style={{
          width: 260,
          flexShrink: 0,
          background: '#0f172a',
          color: '#ffffff',
          padding: '24px 18px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 24,
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 28 }}>
            <span className="brand-logo">EL</span>
            <div>
              <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>Easy Life</div>
              <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>لوحة تحكم الإدارة</div>
            </div>
          </div>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <NavLink to="/admin/professions" style={sidebarLinkStyle}>
              إدارة التخصصات المهنية
            </NavLink>
            <NavLink to="/admin/workers" style={sidebarLinkStyle}>
              مراجعة وتوثيق الفنيين
            </NavLink>
            <Link
              to="/"
              style={{
                display: 'block',
                padding: '11px 14px',
                borderRadius: 10,
                fontWeight: 600,
                fontSize: '0.9rem',
                color: '#94a3b8',
                marginTop: 12,
                borderTop: '1px solid rgba(255,255,255,0.1)',
              }}
            >
              ↗ معاينة موقع العملاء
            </Link>
          </nav>
        </div>

        <div
          style={{
            background: 'rgba(255,255,255,0.06)',
            borderRadius: 12,
            padding: 14,
            border: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: 2 }}>
            {admin?.name || 'مدير النظام'}
          </div>
          <div
            style={{
              fontSize: '0.78rem',
              color: '#94a3b8',
              marginBottom: 12,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
            dir="ltr"
          >
            {admin?.email || 'admin@easylife.com'}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="btn"
            style={{
              width: '100%',
              padding: '8px 12px',
              fontSize: '0.86rem',
              background: '#dc2626',
              color: '#ffffff',
            }}
          >
            تسجيل الخروج
          </button>
        </div>
      </aside>

      {/* محتوى لوحة التحكم */}
      <main style={{ flex: 1, padding: '28px 30px', overflowX: 'auto' }}>
        <Outlet />
      </main>
    </div>
  );
}