import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import './WorkersVerification.css';

export default function WorkersDirectoryPage() {
  const [workers, setWorkers] = useState([]);
  const [professions, setProfessions] = useState([]);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState('');
  const [professionId, setProfessionId] = useState('');
  const [region, setRegion] = useState('');
  const [availability, setAvailability] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadProfessions = async () => {
      try {
        const res = await axiosClient.get('/professions');
        const list = Array.isArray(res.data)
          ? res.data
          : res.data?.data || res.data?.professions || [];
        if (active) setProfessions(list);
      } catch {
        try {
          const homeRes = await axiosClient.get('/home');
          const list = homeRes.data?.professions || homeRes.data?.data?.professions || [];
          if (active) setProfessions(list);
        } catch {
          if (active) setProfessions([]);
        }
      }
    };

    loadProfessions();
    return () => {
      active = false;
    };
  }, []);

  const fetchWorkers = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (professionId) params.profession_id = professionId;
      if (region.trim()) params.region = region.trim();
      if (availability) params.availability_status = availability;

      const res = await axiosClient.get('/workers', { params });
      const list = res.data?.data || [];
      setWorkers(list);
      setTotal(res.data?.meta?.total ?? list.length);
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        'تعذّر تحميل قائمة الفنيين الموثقين. تأكد من تشغيل الخادم ثم أعد المحاولة.';
      setError(msg);
      setWorkers([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [search, professionId, region, availability]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchWorkers();
    }, 300);

    return () => clearTimeout(timer);
  }, [fetchWorkers]);

  const handleReset = () => {
    setSearch('');
    setProfessionId('');
    setRegion('');
    setAvailability('');
  };

  return (
    <div className="us202-page">
      <section className="us202-hero">
        <div className="us202-hero-content">
          <span className="hero-badge">✓ كوادر تم التحقق من هويتها وخبرتها</span>
          <h1>دليل الفنيين والمهندسين الموثقين</h1>
          <p>
            ابحث عن الفني المناسب وصفّ النتائج حسب التخصص المهني والمنطقة للتواصل مع
            كوادر موثقة ومعتمدة من إدارة المنصة فقط.
          </p>
        </div>

        <div className="us202-hero-actions">
          <Link to="/workers/register" className="btn btn-white">
            + تسجيل كفني أو مهندس
          </Link>
          <Link to="/workers/profile" className="btn btn-outline-white">
            👤 إدارة الملف المهني
          </Link>
        </div>
      </section>

      <section className="us202-filter-card">
        <div className="us202-filter-grid">
          <div className="us202-field">
            <label htmlFor="worker-search">بحث بالاسم أو الحي</label>
            <input
              id="worker-search"
              type="text"
              className="us202-input"
              placeholder="مثال: أحمد أو شارع حدة..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="us202-field">
            <label htmlFor="worker-profession">التخصص المهني</label>
            <select
              id="worker-profession"
              className="us202-input"
              value={professionId}
              onChange={(e) => setProfessionId(e.target.value)}
            >
              <option value="">جميع التخصصات</option>
              {professions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <div className="us202-field">
            <label htmlFor="worker-region">المدينة / المنطقة</label>
            <input
              id="worker-region"
              type="text"
              className="us202-input"
              placeholder="مثال: صنعاء، عدن، تعز..."
              value={region}
              onChange={(e) => setRegion(e.target.value)}
            />
          </div>

          <div className="us202-field">
            <label htmlFor="worker-availability">حالة التوفر</label>
            <select
              id="worker-availability"
              className="us202-input"
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
            >
              <option value="">الكل</option>
              <option value="available">متاح الآن</option>
              <option value="busy">مشغول حالياً</option>
            </select>
          </div>
        </div>

        <div className="us202-filter-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span>
              عدد النتائج: <strong>{total}</strong> فني موثق
            </span>
            <span className="us202-trust-pill">
              ✓ تظهر الحسابات الموثقة والمعتمدة فقط
            </span>
          </div>

          {(search || professionId || region || availability) && (
            <button
              type="button"
              className="us202-btn us202-btn-secondary"
              onClick={handleReset}
            >
              إعادة تعيين الفلاتر
            </button>
          )}
        </div>
      </section>

      {error && (
        <div
          className="us202-alert error"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}
        >
          <span>{error}</span>
          <button
            type="button"
            className="us202-btn us202-btn-secondary"
            onClick={fetchWorkers}
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {loading ? (
        <div className="us202-empty">
          <h3>جارٍ تحميل الفنيين الموثقين...</h3>
          <p>يرجى الانتظار لحظات.</p>
        </div>
      ) : workers.length === 0 ? (
        <div className="us202-empty">
          <h3>لا يوجد فنيون موثقون مطابقون لبحثك</h3>
          <p>جرّب تعديل اسم المنطقة أو اختيار تخصص آخر، أو تحقق بعد اعتماد حسابات جديدة من لوحة الإدارة.</p>
        </div>
      ) : (
        <section className="us202-workers-grid">
          {workers.map((worker) => (
            <article className="us202-worker-card" key={worker.id}>
              <div className="us202-worker-head">
                {worker.avatar_url ? (
                  <img
                    src={worker.avatar_url}
                    alt={worker.name}
                    className="us202-avatar"
                  />
                ) : (
                  <div className="us202-avatar-fallback">
                    {worker.name?.trim().charAt(0) || 'ف'}
                  </div>
                )}

                <div style={{ minWidth: 0 }}>
                  <h3 className="us202-worker-name">{worker.name}</h3>
                  <div className="us202-badges">
                    <span className="us202-badge badge-verified">✓ موثق</span>
                    <span
                      className={`us202-badge ${
                        worker.availability_status === 'available'
                          ? 'badge-available'
                          : 'badge-busy'
                      }`}
                    >
                      {worker.availability_status === 'available'
                        ? 'متاح الآن'
                        : 'مشغول حالياً'}
                    </span>
                  </div>
                </div>
              </div>

              {worker.bio && <p className="us202-worker-bio">{worker.bio}</p>}

              <div className="us202-meta-list">
                <div className="us202-meta-row">
                  <span>التخصص</span>
                  <strong>{worker.profession?.name || 'غير محدد'}</strong>
                </div>
                <div className="us202-meta-row">
                  <span>المنطقة</span>
                  <strong>{worker.region}</strong>
                </div>
                <div className="us202-meta-row">
                  <span>الخبرة</span>
                  <strong>
                    {worker.experience_years > 0
                      ? `${worker.experience_years} سنوات`
                      : 'فني معتمد'}
                  </strong>
                </div>
                <div className="us202-meta-row">
                  <span>رقم الهاتف</span>
                  <strong dir="ltr">{worker.phone}</strong>
                </div>
              </div>

              <Link
                to={`/requests?worker_id=${worker.id}`}
                state={{ selectedWorkerId: worker.id }}
                className="us202-btn us202-btn-primary"
              >
                تقديم طلب صيانة
              </Link>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}