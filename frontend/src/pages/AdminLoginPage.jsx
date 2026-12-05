import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import axiosClient from '../api/axiosClient';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (localStorage.getItem('admin_token')) {
    return <Navigate to="/admin/professions" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await axiosClient.post('/admin/login', { email, password });
      const payload = res.data?.data;

      if (payload?.token) {
        localStorage.setItem('admin_token', payload.token);
        localStorage.setItem('admin_user', JSON.stringify(payload.admin || {}));
        navigate('/admin/professions', { replace: true });
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.errors?.email?.[0] ||
          'تعذر تسجيل الدخول. تأكد من صحة البيانات.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: 'radial-gradient(circle at top left, #1e3a8a 0%, #0f172a 70%)',
        padding: 20,
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: 430,
          padding: 32,
          borderRadius: 20,
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div
            className="brand-logo"
            style={{ margin: '0 auto 12px', width: 52, height: 52, fontSize: '1.15rem' }}
          >
            EL
          </div>
          <h1 style={{ fontSize: '1.5rem', marginBottom: 4 }}>بوابة إدارة Easy Life</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
            سجّل الدخول بحساب مدير النظام لإدارة التخصصات وتوثيق الفنيين
          </p>
        </div>

        {error && (
          <div
            style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#991b1b',
              padding: '10px 14px',
              borderRadius: 10,
              marginBottom: 16,
              fontWeight: 600,
              fontSize: '0.9rem',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ display: 'block', fontWeight: 700, marginBottom: 6 }}>
              البريد الإلكتروني
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@easylife.com"
              required
              dir="ltr"
              style={{
                width: '100%',
                padding: '11px 14px',
                borderRadius: 10,
                border: '1px solid var(--border)',
                fontFamily: 'inherit',
                fontSize: '0.95rem',
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontWeight: 700, marginBottom: 6 }}>
              كلمة المرور
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              dir="ltr"
              style={{
                width: '100%',
                padding: '11px 14px',
                borderRadius: 10,
                border: '1px solid var(--border)',
                fontFamily: 'inherit',
                fontSize: '0.95rem',
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn"
            style={{
              background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
              color: '#ffffff',
              width: '100%',
              marginTop: 4,
              opacity: loading ? 0.75 : 1,
            }}
          >
            {loading ? 'جاري التحقق...' : 'دخول إلى لوحة الإدارة'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: 20 }}>
          <Link to="/" style={{ color: 'var(--primary)', fontWeight: 700, fontSize: '0.9rem' }}>
            ← العودة إلى الصفحة الرئيسية للمنصة
          </Link>
        </div>
      </div>
    </div>
  );
}