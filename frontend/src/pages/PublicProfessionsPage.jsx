import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient from '../api/axiosClient';

export default function PublicProfessionsPage() {
  const [professions, setProfessions] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    axiosClient
      .get('/professions?active_only=1')
      .then((res) => {
        setProfessions(res.data?.data || []);
      })
      .catch(() => {
        setError('تعذر تحميل التخصصات المتاحة حالياً.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const filtered = professions.filter(
    (item) =>
      item.name.toLowerCase().includes(search.trim().toLowerCase()) ||
      (item.description || '').toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div>
      <section
        className="hero"
        style={{ gridTemplateColumns: '1fr', padding: '36px 32px', marginBottom: 28 }}
      >
        <div>
          <span className="hero-badge">✓ تخصصات معتمدة</span>
          <h1 style={{ fontSize: 'clamp(1.5rem, 3vw, 2.1rem)' }}>
            استعراض التخصصات المهنية المتاحة
          </h1>
          <p style={{ marginBottom: 0 }}>
            تصفح جميع المجالات الفنية والهندسية المعتمدة في منصة Easy Life، ثم اختر الفني الموثق المناسب لطلبك.
          </p>
        </div>
      </section>

      <div className="card" style={{ marginBottom: 24 }}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث عن تخصص مهني (مثال: كهرباء، سباكة، سمكري...)"
          style={{
            width: '100%',
            padding: '12px 16px',
            borderRadius: 10,
            border: '1px solid var(--border)',
            fontFamily: 'inherit',
            fontSize: '0.96rem',
          }}
        />
      </div>

      {error && (
        <div className="card" style={{ color: '#b91c1c', marginBottom: 20 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="card">جاري تحميل التخصصات...</div>
      ) : filtered.length === 0 ? (
        <div className="card empty-box">
          <p style={{ fontWeight: 700 }}>لا توجد تخصصات مطابقة لبحثك حالياً.</p>
        </div>
      ) : (
        <div className="cards-grid">
          {filtered.map((item) => (
            <div
              className="card"
              key={item.id}
              style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}
            >
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 8,
                    gap: 8,
                  }}
                >
                  <h3 style={{ fontSize: '1.15rem' }}>{item.name}</h3>
                  <span
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      padding: '3px 10px',
                      borderRadius: 999,
                      background: '#ecfdf5',
                      color: '#047857',
                    }}
                  >
                    {item.workers_count ?? 0} فني
                  </span>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.93rem' }}>
                  {item.description || 'فنيون ومهندسون موثقون ومعتمدون في هذا التخصص.'}
                </p>
              </div>

              <Link
                to="/workers"
                className="btn"
                style={{
                  background: '#eff6ff',
                  color: 'var(--primary)',
                  width: '100%',
                }}
              >
                تصفح الفنيين الموثقين ←
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}