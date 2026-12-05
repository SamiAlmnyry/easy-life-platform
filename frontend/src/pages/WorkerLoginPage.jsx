import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import {
  isWorkerAuthenticated,
  saveWorkerSession,
} from '../utils/workerAuth';
import '../components/WorkerPortal.css';

export default function WorkerLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState('');
  const infoMessage = location.state?.message || '';

  if (isWorkerAuthenticated()) {
    return <Navigate to="/worker/profile" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setErrorMessage('');

    try {
      const res = await axiosClient.post('/worker/login', {
        phone: phone.trim(),
        password,
      });

      const { token, worker } = res.data || {};
      if (!token || !worker) {
        setErrorMessage('استجابة غير متوقعة من الخادم. يرجى المحاولة مرة أخرى.');
        return;
      }

      saveWorkerSession(token, worker);

      const redirectTo = location.state?.from || '/worker/profile';
      navigate(redirectTo, { replace: true });
    } catch (err) {
      if (err.response?.status === 422 && err.response?.data?.errors) {
        const mapped = {};
        Object.entries(err.response.data.errors).forEach(([key, msgs]) => {
          mapped[key] = Array.isArray(msgs) ? msgs[0] : msgs;
        });
        setFieldErrors(mapped);
      } else {
        const reason = err.response?.data?.deletion_reason
          ? ` (السبب: ${err.response.data.deletion_reason})`
          : '';
        setErrorMessage(
          (err.response?.data?.message || 'تعذّر تسجيل الدخول. تحقق من رقم الهاتف وكلمة المرور.') +
            reason
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="worker-auth-page">
      <div className="worker-auth-grid">
        <section className="worker-auth-aside">
          <div>
            <span className="worker-auth-badge">🔐 دخول آمن عبر Sanctum</span>
            <h1>بوابة الفنيين والمهندسين المعتمدين</h1>
            <p>
              سجّل دخولك برقم الهاتف وكلمة المرور للوصول إلى ملفك المهني، تحديث حالة
              توفرك أمام العملاء، ومتابعة طلبات الصيانة الواردة إليك بأمان كامل.
            </p>
          </div>

          <ul className="worker-auth-features">
            <li>✓ تعديل بياناتك المهنية ومنطقة عملك ونبذتك التعريفية</li>
            <li>✓ تبديل حالة التوفر بين «متاح للعمل» و«مشغول حالياً» بضغطة زر</li>
            <li>✓ حماية كاملة لحسابك ومنع أي طرف آخر من الوصول لملفك</li>
          </ul>
        </section>

        <section className="worker-auth-form-panel">
          <div className="worker-auth-form-head">
            <h2>تسجيل دخول الفني</h2>
            <p>أدخل رقم الهاتف وكلمة المرور الخاصة بحسابك المهني</p>
          </div>

          {infoMessage && !errorMessage && (
            <div className="worker-auth-alert info">{infoMessage}</div>
          )}

          {errorMessage && (
            <div className="worker-auth-alert error">{errorMessage}</div>
          )}

          <form className="worker-auth-form" onSubmit={handleSubmit} noValidate>
            <div className="worker-auth-field">
              <label htmlFor="worker-login-phone">رقم الهاتف</label>
              <input
                id="worker-login-phone"
                name="phone"
                type="tel"
                dir="ltr"
                autoComplete="tel"
                className="worker-auth-input"
                placeholder="مثال: 771234567"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: '' }));
                }}
              />
              {fieldErrors.phone && (
                <span className="worker-auth-error">{fieldErrors.phone}</span>
              )}
            </div>

            <div className="worker-auth-field">
              <label htmlFor="worker-login-password">كلمة المرور</label>
              <div className="worker-auth-input-wrap">
                <input
                  id="worker-login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="worker-auth-input has-toggle"
                  placeholder="أدخل كلمة المرور"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((p) => ({ ...p, password: '' }));
                    }
                  }}
                />
                <button
                  type="button"
                  className="worker-auth-toggle-pass"
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? 'إخفاء' : 'إظهار'}
                </button>
              </div>
              {fieldErrors.password && (
                <span className="worker-auth-error">{fieldErrors.password}</span>
              )}
            </div>

            <button
              type="submit"
              className="worker-auth-submit"
              disabled={submitting}
            >
              {submitting ? 'جارٍ التحقق والدخول...' : 'تسجيل الدخول إلى بوابة الفني'}
            </button>
          </form>

          <div className="worker-auth-footer">
            <span>
              ليس لديك حساب مهني بعد؟{' '}
              <Link to="/worker/register">سجّل الآن كفني أو مهندس</Link>
            </span>
            <Link to="/workers">تصفّح دليل الفنيين الموثقين ←</Link>
          </div>
        </section>
      </div>
    </div>
  );
}