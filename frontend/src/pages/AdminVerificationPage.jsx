import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import './WorkersVerification.css';

function formatDate(dateString) {
  if (!dateString) return '—';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString('ar-YE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function AdminVerificationPage() {
  const [workers, setWorkers] = useState([]);
  const [counts, setCounts] = useState({
    unverified: 0,
    pending: 0,
    rejected: 0,
    approved: 0,
    removed: 0,
  });

  const [statusTab, setStatusTab] = useState('unverified');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);

  const [rejectingId, setRejectingId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const [deletingId, setDeletingId] = useState(null);
  const [deletionReason, setDeletionReason] = useState('');

  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const fetchAdminWorkers = useCallback(async () => {
    setLoading(true);
    try {
      const params = { status: statusTab };
      if (search.trim()) params.search = search.trim();

      const res = await axiosClient.get('/admin/workers', { params });
      setWorkers(res.data?.data || []);
      if (res.data?.counts) {
        setCounts({
          unverified: res.data.counts.unverified ?? 0,
          pending: res.data.counts.pending ?? 0,
          rejected: res.data.counts.rejected ?? 0,
          approved: res.data.counts.approved ?? 0,
          removed: res.data.counts.removed ?? 0,
        });
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        'تعذّر جلب قائمة مراجعة الوثائق. تأكد من تشغيل الخادم ثم أعد المحاولة.';
      setFeedback({ type: 'error', text: msg });
      setWorkers([]);
    } finally {
      setLoading(false);
    }
  }, [statusTab, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchAdminWorkers();
    }, 300);

    return () => clearTimeout(timer);
  }, [fetchAdminWorkers]);

  const handleApprove = async (workerId) => {
    setProcessingId(workerId);
    setFeedback({ type: '', text: '' });

    try {
      const res = await axiosClient.patch(`/admin/workers/${workerId}/verification`, {
        decision: 'approve',
      });
      setRejectingId(null);
      setDeletingId(null);
      setRejectionReason('');
      setFeedback({
        type: 'success',
        text: res.data?.message || 'تم اعتماد وتوثيق حساب الفني بنجاح.',
      });
      await fetchAdminWorkers();
    } catch (err) {
      const msg =
        err.response?.data?.message || 'حدث خطأ أثناء اعتماد حساب الفني.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (workerId) => {
    if (rejectionReason.trim().length < 5) {
      setFeedback({
        type: 'error',
        text: 'يرجى كتابة سبب واضح للرفض (5 أحرف على الأقل).',
      });
      return;
    }

    setProcessingId(workerId);
    setFeedback({ type: '', text: '' });

    try {
      const res = await axiosClient.patch(`/admin/workers/${workerId}/verification`, {
        decision: 'reject',
        rejection_reason: rejectionReason.trim(),
      });
      setRejectingId(null);
      setRejectionReason('');
      setFeedback({
        type: 'success',
        text: res.data?.message || 'تم رفض توثيق الحساب وحجبه عن النتائج العامة.',
      });
      await fetchAdminWorkers();
    } catch (err) {
      const validationMsg = err.response?.data?.errors?.rejection_reason?.[0];
      const msg =
        validationMsg ||
        err.response?.data?.message ||
        'حدث خطأ أثناء رفض توثيق الحساب.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setProcessingId(null);
    }
  };

  const handleRemoveAccount = async (workerId) => {
    if (deletionReason.trim().length < 5) {
      setFeedback({
        type: 'error',
        text: 'يجب كتابة سبب واضح لحذف الحساب المخالف (5 أحرف على الأقل).',
      });
      return;
    }

    setProcessingId(workerId);
    setFeedback({ type: '', text: '' });

    try {
      const res = await axiosClient.delete(`/admin/workers/${workerId}`, {
        data: { deletion_reason: deletionReason.trim() },
      });
      setDeletingId(null);
      setDeletionReason('');
      setFeedback({
        type: 'success',
        text: res.data?.message || 'تم حذف الحساب المخالف وإزالته من المنصة بنجاح.',
      });
      await fetchAdminWorkers();
    } catch (err) {
      const validationMsg = err.response?.data?.errors?.deletion_reason?.[0];
      const msg =
        validationMsg ||
        err.response?.data?.message ||
        'حدث خطأ أثناء حذف الحساب المخالف.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setProcessingId(null);
    }
  };

  const getStatusBadge = (worker) => {
    if (worker.deleted_at) {
      return <span className="us202-badge badge-removed">🗑️ حساب محذوف</span>;
    }
    if (worker.is_verified && worker.verification_status === 'approved') {
      return <span className="us202-badge badge-verified">✓ موثق ومعتمد</span>;
    }
    if (worker.verification_status === 'rejected') {
      return <span className="us202-badge badge-rejected">✕ مرفوض</span>;
    }
    return <span className="us202-badge badge-pending">⏳ قيد المراجعة</span>;
  };

  return (
    <div className="us202-page">
      <section className="us202-hero">
        <div className="us202-hero-content">
          <span className="hero-badge">🛡️ لوحة إدارة المنصة</span>
          <h1>مراجعة الوثائق وإدارة حسابات الفنيين</h1>
          <p>
            افحص وثائق الهوية والخبرة المرفقة، واعتمد الحسابات المستوفية للشروط أو
            ارفض الطلبات غير المكتملة، كما يمكنك حذف الحسابات المخالفة مع توثيق السبب.
          </p>
        </div>

        <div className="us202-hero-actions">
          <Link to="/workers/profile" className="btn btn-white">
            👤 إدارة الملف المهني
          </Link>
          <Link to="/workers" className="btn btn-outline-white">
            معاينة دليل الفنيين
          </Link>
        </div>
      </section>

      <section className="us202-stats-tabs">
        <button
          type="button"
          className={`us202-stat-tab ${statusTab === 'unverified' ? 'active' : ''}`}
          onClick={() => setStatusTab('unverified')}
        >
          <div>
            <div className="us202-stat-count">{counts.unverified}</div>
            <div className="us202-stat-title">غير موثقين (الكل)</div>
          </div>
          <span className="us202-stat-dot" style={{ background: '#2563eb' }} />
        </button>

        <button
          type="button"
          className={`us202-stat-tab ${statusTab === 'pending' ? 'active' : ''}`}
          onClick={() => setStatusTab('pending')}
        >
          <div>
            <div className="us202-stat-count">{counts.pending}</div>
            <div className="us202-stat-title">قيد المراجعة</div>
          </div>
          <span className="us202-stat-dot" style={{ background: '#f59e0b' }} />
        </button>

        <button
          type="button"
          className={`us202-stat-tab ${statusTab === 'rejected' ? 'active' : ''}`}
          onClick={() => setStatusTab('rejected')}
        >
          <div>
            <div className="us202-stat-count">{counts.rejected}</div>
            <div className="us202-stat-title">طلبات مرفوضة</div>
          </div>
          <span className="us202-stat-dot" style={{ background: '#dc2626' }} />
        </button>

        <button
          type="button"
          className={`us202-stat-tab ${statusTab === 'approved' ? 'active' : ''}`}
          onClick={() => setStatusTab('approved')}
        >
          <div>
            <div className="us202-stat-count">{counts.approved}</div>
            <div className="us202-stat-title">حسابات موثقة</div>
          </div>
          <span className="us202-stat-dot" style={{ background: '#10b981' }} />
        </button>

        <button
          type="button"
          className={`us202-stat-tab ${statusTab === 'removed' ? 'active' : ''}`}
          onClick={() => setStatusTab('removed')}
        >
          <div>
            <div className="us202-stat-count">{counts.removed}</div>
            <div className="us202-stat-title">حسابات محذوفة</div>
          </div>
          <span className="us202-stat-dot" style={{ background: '#64748b' }} />
        </button>
      </section>

      <section className="us202-filter-card">
        <div className="us202-field">
          <label htmlFor="admin-search">بحث في قائمة الفنيين</label>
          <input
            id="admin-search"
            type="text"
            className="us202-input"
            placeholder="ابحث باسم الفني أو المنطقة (مثال: صنعاء، عدن)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </section>

      {feedback.text && (
        <div className={`us202-alert ${feedback.type}`}>{feedback.text}</div>
      )}

      {loading ? (
        <div className="us202-empty">
          <h3>جارٍ تحميل قائمة الحسابات...</h3>
          <p>يرجى الانتظار لحظات.</p>
        </div>
      ) : workers.length === 0 ? (
        <div className="us202-empty">
          <h3>لا توجد حسابات ضمن هذه الفئة</h3>
          <p>جميع السجلات في هذا القسم تمت معالجتها أو لا توجد نتائج مطابقة للبحث.</p>
        </div>
      ) : (
        <section className="us202-review-list">
          {workers.map((worker) => {
            const isBusy = processingId === worker.id;
            const isRemoved = Boolean(worker.deleted_at);

            return (
              <article className="us202-review-card" key={worker.id}>
                <div className="us202-review-top">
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
                    <div>
                      <h3 className="us202-worker-name">{worker.name}</h3>
                      <div className="us202-badges">
                        {getStatusBadge(worker)}
                        {!isRemoved && (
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
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="us202-btn-group">
                    {!isRemoved && (
                      <Link
                        to={`/workers/${worker.id}/profile`}
                        className="us202-btn us202-btn-secondary"
                      >
                        👤 الملف المهني
                      </Link>
                    )}

                    {worker.proof_document_url ? (
                      <a
                        href={worker.proof_document_url}
                        target="_blank"
                        rel="noreferrer"
                        className="us202-btn us202-btn-secondary"
                      >
                        📄 عرض وثيقة الإثبات
                      </a>
                    ) : (
                      <span className="us202-badge badge-rejected">
                        لا توجد وثيقة مرفقة
                      </span>
                    )}
                  </div>
                </div>

                <div className="us202-review-details">
                  <div className="us202-detail-item">
                    <span>التخصص المهني</span>
                    <strong>{worker.profession?.name || 'غير محدد'}</strong>
                  </div>
                  <div className="us202-detail-item">
                    <span>المنطقة / المدينة</span>
                    <strong>{worker.region}</strong>
                  </div>
                  <div className="us202-detail-item">
                    <span>رقم الهاتف</span>
                    <strong dir="ltr">{worker.phone}</strong>
                  </div>
                  <div className="us202-detail-item">
                    <span>{isRemoved ? 'تاريخ الحذف' : 'تاريخ التسجيل'}</span>
                    <strong>
                      {formatDate(isRemoved ? worker.deleted_at : worker.created_at)}
                    </strong>
                  </div>
                </div>

                {worker.rejection_reason && !isRemoved && (
                  <div className="us202-rejection-box">
                    <strong>سبب الرفض المسجّل:</strong> {worker.rejection_reason}
                  </div>
                )}

                {isRemoved && worker.deletion_reason && (
                  <div className="us202-deletion-box">
                    <strong>سبب حذف الحساب المخالف:</strong> {worker.deletion_reason}
                  </div>
                )}

                {!isRemoved && (
                  <div className="us202-actions-row">
                    <div className="us202-btn-group">
                      {!worker.is_verified && (
                        <button
                          type="button"
                          className="us202-btn us202-btn-approve"
                          disabled={isBusy}
                          onClick={() => handleApprove(worker.id)}
                        >
                          {isBusy ? 'جارٍ التنفيذ...' : '✓ اعتماد وتوثيق الحساب'}
                        </button>
                      )}

                      <button
                        type="button"
                        className="us202-btn us202-btn-reject"
                        disabled={isBusy}
                        onClick={() => {
                          setDeletingId(null);
                          setRejectingId(rejectingId === worker.id ? null : worker.id);
                          setRejectionReason(worker.rejection_reason || '');
                        }}
                      >
                        ✕ رفض التوثيق
                      </button>

                      <button
                        type="button"
                        className="us202-btn us202-btn-danger-outline"
                        disabled={isBusy}
                        onClick={() => {
                          setRejectingId(null);
                          setDeletingId(deletingId === worker.id ? null : worker.id);
                          setDeletionReason('');
                        }}
                      >
                        🗑️ حذف الحساب المخالف
                      </button>
                    </div>
                  </div>
                )}

                {!isRemoved && rejectingId === worker.id && (
                  <div className="us202-reject-form">
                    <label
                      htmlFor={`reason-${worker.id}`}
                      style={{ fontWeight: 700, fontSize: '0.88rem' }}
                    >
                      سبب رفض التوثيق (إلزامي):
                    </label>
                    <textarea
                      id={`reason-${worker.id}`}
                      placeholder="اكتب السبب بوضوح، مثال: الوثيقة المرفقة غير واضحة أو غير مطابقة للاسم..."
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                    />
                    <div className="us202-btn-group">
                      <button
                        type="button"
                        className="us202-btn us202-btn-reject"
                        disabled={isBusy}
                        onClick={() => handleReject(worker.id)}
                      >
                        {isBusy ? 'جارٍ الحفظ...' : 'تأكيد الرفض'}
                      </button>
                      <button
                        type="button"
                        className="us202-btn us202-btn-secondary"
                        disabled={isBusy}
                        onClick={() => {
                          setRejectingId(null);
                          setRejectionReason('');
                        }}
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}

                {!isRemoved && deletingId === worker.id && (
                  <div className="us202-delete-form">
                    <span className="us202-delete-warning">
                      ⚠️ تنبيه: سيؤدي حذف الحساب إلى إزالته من دليل الفنيين ومنع ظهوره للعملاء.
                    </span>
                    <label
                      htmlFor={`delete-reason-${worker.id}`}
                      style={{ fontWeight: 700, fontSize: '0.88rem' }}
                    >
                      سبب حذف الحساب المخالف (إلزامي):
                    </label>
                    <textarea
                      id={`delete-reason-${worker.id}`}
                      placeholder="اكتب سبب المخالفة بوضوح، مثال: تكرار الشكاوى أو تقديم بيانات غير صحيحة..."
                      value={deletionReason}
                      onChange={(e) => setDeletionReason(e.target.value)}
                    />
                    <div className="us202-btn-group">
                      <button
                        type="button"
                        className="us202-btn us202-btn-danger"
                        disabled={isBusy}
                        onClick={() => handleRemoveAccount(worker.id)}
                      >
                        {isBusy ? 'جارٍ الحذف...' : 'تأكيد حذف الحساب'}
                      </button>
                      <button
                        type="button"
                        className="us202-btn us202-btn-secondary"
                        disabled={isBusy}
                        onClick={() => {
                          setDeletingId(null);
                          setDeletionReason('');
                        }}
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}