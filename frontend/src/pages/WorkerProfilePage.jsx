import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import {
  clearAuthSession,
  getWorkerAuthHeaders,
  updateStoredWorker,
} from '../utils/workerAuth';
import './WorkersVerification.css';
import './WorkerProfilePage.css';

function formatDate(dateString) {
  if (!dateString) return 'لم تتم المراجعة بعد';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString('ar-YE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function WorkerProfilePage() {
  const navigate = useNavigate();

  const [professions, setProfessions] = useState([]);
  const [worker, setWorker] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    profession_id: '',
    region: '',
    bio: '',
    experience_years: '0',
  });
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [togglingAvailability, setTogglingAvailability] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({});
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const fileInputRef = useRef(null);

  const hydrateForm = useCallback((w) => {
    setFormData({
      name: w.name || '',
      phone: w.phone || '',
      profession_id: w.profession_id ? String(w.profession_id) : '',
      region: w.region || '',
      bio: w.bio || '',
      experience_years: String(w.experience_years ?? 0),
    });
    setAvatarFile(null);
    setAvatarPreview(w.avatar_url || '');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const handleUnauthorized = useCallback(
    (message = 'انتهت جلستك أو تم تسجيل الخروج. يرجى تسجيل الدخول مجدداً.') => {
      clearAuthSession();
      navigate('/worker/login', {
        replace: true,
        state: { message },
      });
    },
    [navigate]
  );

  // جلب بيانات الفني المسجّل دخوله مباشرة من /api/worker/me مع قائمة التخصصات
  useEffect(() => {
    let active = true;

    const loadAuthenticatedProfile = async () => {
      setLoadingProfile(true);
      setFeedback({ type: '', text: '' });

      try {
        const [profRes, meRes] = await Promise.all([
          axiosClient.get('/professions').catch(() => axiosClient.get('/home')),
          axiosClient.get('/worker/me', { headers: getWorkerAuthHeaders() }),
        ]);

        if (!active) return;

        const profList = Array.isArray(profRes.data)
          ? profRes.data
          : profRes.data?.data || profRes.data?.professions || [];
        setProfessions(profList);

        const profile = meRes.data?.worker;
        if (profile) {
          setWorker(profile);
          updateStoredWorker(profile);
          hydrateForm(profile);
        }
      } catch (err) {
        if (!active) return;
        if (err.response?.status === 401 || err.response?.status === 403) {
          handleUnauthorized(err.response?.data?.message);
          return;
        }
        setFeedback({
          type: 'error',
          text:
            err.response?.data?.message ||
            'تعذّر تحميل بيانات ملفك المهني. تأكد من تشغيل خادم Laravel ثم أعد المحاولة.',
        });
      } finally {
        if (active) setLoadingProfile(false);
      }
    };

    loadAuthenticatedProfile();
    return () => {
      active = false;
    };
  }, [hydrateForm, handleUnauthorized]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    if (fieldErrors.avatar) {
      setFieldErrors((prev) => ({ ...prev, avatar: '' }));
    }
  };

  const handleReset = () => {
    if (!worker) return;
    hydrateForm(worker);
    setFieldErrors({});
    setFeedback({ type: '', text: '' });
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!worker) return;

    setSavingProfile(true);
    setFieldErrors({});
    setFeedback({ type: '', text: '' });

    try {
      let res;

      if (avatarFile) {
        const payload = new FormData();
        payload.append('_method', 'PATCH');
        payload.append('name', formData.name.trim());
        payload.append('phone', formData.phone.trim());
        payload.append('profession_id', formData.profession_id);
        payload.append('region', formData.region.trim());
        payload.append('bio', formData.bio.trim());
        payload.append('experience_years', String(formData.experience_years || 0));
        payload.append('avatar', avatarFile);

        res = await axiosClient.post('/worker/profile', payload, {
          headers: getWorkerAuthHeaders({ 'Content-Type': 'multipart/form-data' }),
        });
      } else {
        res = await axiosClient.patch(
          '/worker/profile',
          {
            name: formData.name.trim(),
            phone: formData.phone.trim(),
            profession_id: Number(formData.profession_id),
            region: formData.region.trim(),
            bio: formData.bio.trim() || null,
            experience_years: Number(formData.experience_years || 0),
          },
          { headers: getWorkerAuthHeaders() }
        );
      }

      const updated = res.data?.worker;
      if (updated) {
        setWorker(updated);
        updateStoredWorker(updated);
        hydrateForm(updated);
      }

      setFeedback({
        type: 'success',
        text: res.data?.message || 'تم تحديث بيانات الملف المهني وحفظها بنجاح.',
      });
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        handleUnauthorized(err.response?.data?.message);
        return;
      }

      if (err.response?.status === 422 && err.response?.data?.errors) {
        const mapped = {};
        Object.entries(err.response.data.errors).forEach(([key, messages]) => {
          mapped[key] = Array.isArray(messages) ? messages[0] : messages;
        });
        setFieldErrors(mapped);
        setFeedback({
          type: 'error',
          text: 'تعذّر الحفظ، يرجى مراجعة الأخطاء الموضحة أسفل الحقول.',
        });
      } else {
        setFeedback({
          type: 'error',
          text: err.response?.data?.message || 'حدث خطأ أثناء حفظ تعديلات الملف المهني.',
        });
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleAvailability = async (nextStatus) => {
    if (!worker || worker.availability_status === nextStatus) return;

    setTogglingAvailability(true);
    setFeedback({ type: '', text: '' });

    try {
      const res = await axiosClient.patch(
        '/worker/availability',
        { availability_status: nextStatus },
        { headers: getWorkerAuthHeaders() }
      );

      const updated = res.data?.worker;
      if (updated) {
        setWorker(updated);
        updateStoredWorker(updated);
      }

      setFeedback({
        type: 'success',
        text: res.data?.message || 'تم تحديث حالة التوفر بنجاح.',
      });
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        handleUnauthorized(err.response?.data?.message);
        return;
      }

      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'حدث خطأ أثناء تحديث حالة التوفر.',
      });
    } finally {
      setTogglingAvailability(false);
    }
  };

  const renderVerificationBadge = () => {
    if (!worker) return null;
    if (worker.is_verified && worker.verification_status === 'approved') {
      return <span className="us202-badge badge-verified">✓ حساب موثق ومعتمد</span>;
    }
    if (worker.verification_status === 'rejected') {
      return <span className="us202-badge badge-rejected">✕ مرفوض التوثيق</span>;
    }
    return <span className="us202-badge badge-pending">⏳ قيد المراجعة</span>;
  };

  return (
    <div className="us203-page">
      <section className="us203-hero">
        <div className="us203-hero-content">
          <span className="hero-badge">👤 لوحة إدارة الملف المهني المحمية</span>
          <h1>{worker ? `مرحباً، ${worker.name}` : 'الملف المهني وحالة التوفر'}</h1>
          <p>
            حدّث بياناتك المهنية ومنطقة عملك ونبذتك التعريفية، وبدّل حالة توفرك بين
            متاح ومشغول في أي وقت لتبقى بياناتك محدثة أمام العملاء.
          </p>
        </div>

        <div className="us203-hero-actions">
          <Link to="/worker/requests" className="btn btn-white">
            📋 طلباتي الواردة
          </Link>
          <Link to="/workers" className="btn btn-outline-white">
            معاينة دليل الفنيين
          </Link>
        </div>
      </section>

      {feedback.text && (
        <div className={`us203-alert ${feedback.type}`}>{feedback.text}</div>
      )}

      {loadingProfile ? (
        <div className="us202-empty">
          <h3>جارٍ تحميل بيانات ملفك المهني...</h3>
          <p>يرجى الانتظار لحظات.</p>
        </div>
      ) : !worker ? (
        <div className="us202-empty">
          <h3>تعذّر عرض الملف المهني</h3>
          <p>يرجى تسجيل الدخول مجدداً للوصول إلى حسابك.</p>
          <div style={{ marginTop: 14 }}>
            <Link to="/worker/login" className="us203-btn us203-btn-primary">
              تسجيل الدخول
            </Link>
          </div>
        </div>
      ) : (
        <div className="us203-layout">
          <form className="us203-card" onSubmit={handleSaveProfile} noValidate>
            <div className="us203-card-head">
              <div>
                <h3>تعديل البيانات المهنية</h3>
                <p className="us203-card-sub">
                  تحفظ التعديلات مباشرة في قاعدة البيانات وتظهر عند إعادة تحميل الصفحة
                </p>
              </div>
            </div>

            <div className="us203-avatar-box">
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt={formData.name}
                  className="us203-avatar-img"
                />
              ) : (
                <div className="us203-avatar-fallback">
                  {formData.name.trim().charAt(0) || 'ف'}
                </div>
              )}

              <div className="us203-avatar-meta">
                <strong>الصورة الشخصية</strong>
                <span>صيغ JPG أو PNG أو WEBP بحد أقصى 2 ميجابايت</span>
                {fieldErrors.avatar && (
                  <span className="us203-field-error">{fieldErrors.avatar}</span>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                style={{ display: 'none' }}
                onChange={handleAvatarChange}
              />
              <button
                type="button"
                className="us203-btn us203-btn-secondary"
                disabled={savingProfile}
                onClick={() => fileInputRef.current?.click()}
              >
                تغيير الصورة
              </button>
            </div>

            <div className="us203-form-grid">
              <div className="us203-field">
                <label htmlFor="profile-name">الاسم الكامل</label>
                <input
                  id="profile-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  className="us203-input"
                  value={formData.name}
                  onChange={handleChange}
                />
                {fieldErrors.name && (
                  <span className="us203-field-error">{fieldErrors.name}</span>
                )}
              </div>

              <div className="us203-field">
                <label htmlFor="profile-phone">رقم الهاتف</label>
                <input
                  id="profile-phone"
                  name="phone"
                  type="text"
                  dir="ltr"
                  autoComplete="tel"
                  className="us203-input"
                  value={formData.phone}
                  onChange={handleChange}
                />
                {fieldErrors.phone && (
                  <span className="us203-field-error">{fieldErrors.phone}</span>
                )}
              </div>

              <div className="us203-field">
                <label htmlFor="profile-profession">التخصص المهني</label>
                <select
                  id="profile-profession"
                  name="profession_id"
                  className="us203-input"
                  value={formData.profession_id}
                  onChange={handleChange}
                >
                  <option value="">اختر التخصص</option>
                  {professions.map((prof) => (
                    <option key={prof.id} value={prof.id}>
                      {prof.name}
                    </option>
                  ))}
                </select>
                {fieldErrors.profession_id && (
                  <span className="us203-field-error">
                    {fieldErrors.profession_id}
                  </span>
                )}
              </div>

              <div className="us203-field">
                <label htmlFor="profile-experience">سنوات الخبرة</label>
                <input
                  id="profile-experience"
                  name="experience_years"
                  type="number"
                  min="0"
                  max="60"
                  className="us203-input"
                  value={formData.experience_years}
                  onChange={handleChange}
                />
                {fieldErrors.experience_years && (
                  <span className="us203-field-error">
                    {fieldErrors.experience_years}
                  </span>
                )}
              </div>

              <div className="us203-field full">
                <label htmlFor="profile-region">المدينة / المنطقة</label>
                <input
                  id="profile-region"
                  name="region"
                  type="text"
                  autoComplete="off"
                  className="us203-input"
                  placeholder="مثال: صنعاء - شارع حدة"
                  value={formData.region}
                  onChange={handleChange}
                />
                {fieldErrors.region && (
                  <span className="us203-field-error">{fieldErrors.region}</span>
                )}
              </div>

              <div className="us203-field full">
                <label htmlFor="profile-bio">
                  <span>النبذة التعريفية والخدمات المقدمة</span>
                  <span className="us203-char-count">
                    {formData.bio.length} / 1000
                  </span>
                </label>
                <textarea
                  id="profile-bio"
                  name="bio"
                  maxLength={1000}
                  className="us203-textarea"
                  placeholder="اكتب نبذة مختصرة عن خبرتك والأعمال التي تنفذها..."
                  value={formData.bio}
                  onChange={handleChange}
                />
                {fieldErrors.bio && (
                  <span className="us203-field-error">{fieldErrors.bio}</span>
                )}
              </div>
            </div>

            <div className="us203-actions">
              <button
                type="submit"
                className="us203-btn us203-btn-primary"
                disabled={savingProfile}
              >
                {savingProfile ? 'جارٍ حفظ التعديلات...' : '✓ حفظ التعديلات'}
              </button>
              <button
                type="button"
                className="us203-btn us203-btn-secondary"
                disabled={savingProfile}
                onClick={handleReset}
              >
                إلغاء التغييرات
              </button>
            </div>
          </form>

          <aside className="us203-sidebar">
            <section className="us203-card">
              <div className="us203-card-head">
                <div>
                  <h3>حالة التوفر للعمل</h3>
                  <p className="us203-card-sub">
                    تظهر مباشرة للعملاء في دليل الفنيين
                  </p>
                </div>
              </div>

              <div
                className={`us203-availability-status ${worker.availability_status}`}
              >
                <span>الحالة الحالية</span>
                <strong>
                  {worker.availability_status === 'available'
                    ? '● متاح الآن'
                    : '● مشغول حالياً'}
                </strong>
              </div>

              <div className="us203-toggle-group">
                <button
                  type="button"
                  disabled={togglingAvailability}
                  className={`us203-toggle-btn ${
                    worker.availability_status === 'available'
                      ? 'active-available'
                      : ''
                  }`}
                  onClick={() => handleToggleAvailability('available')}
                >
                  ✓ متاح للعمل
                </button>

                <button
                  type="button"
                  disabled={togglingAvailability}
                  className={`us203-toggle-btn ${
                    worker.availability_status === 'busy' ? 'active-busy' : ''
                  }`}
                  onClick={() => handleToggleAvailability('busy')}
                >
                  ⏸ مشغول حالياً
                </button>
              </div>
            </section>

            <section className="us203-card">
              <div className="us203-card-head">
                <div>
                  <h3>🔒 حالة التوثيق</h3>
                  <p className="us203-card-sub">للعرض فقط — غير قابلة للتعديل</p>
                </div>
                {renderVerificationBadge()}
              </div>

              <div className="us203-readonly-box">
                <div className="us203-readonly-row">
                  <span>التوثيق الرسمي</span>
                  <strong>{worker.is_verified ? 'موثق' : 'غير موثق'}</strong>
                </div>
                <div className="us203-readonly-row">
                  <span>آخر مراجعة إدارية</span>
                  <strong>{formatDate(worker.reviewed_at)}</strong>
                </div>
              </div>

              {worker.rejection_reason && (
                <div className="us202-rejection-box">
                  <strong>ملاحظة الإدارة:</strong> {worker.rejection_reason}
                </div>
              )}

              <div className="us203-lock-note">
                لا يستطيع الفني تعديل حالة التوثيق بنفسه؛ يتم اعتماد الحسابات أو
                مراجعة وثائقها حصرياً عبر لوحة إدارة المنصة.
              </div>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}