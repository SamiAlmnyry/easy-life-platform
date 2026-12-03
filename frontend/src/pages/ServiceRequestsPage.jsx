import { useEffect, useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import axiosClient from '../api/axiosClient';

const STATUS_META = {
  pending: { label: 'قيد الانتظار', bg: '#fef3c7', color: '#92400e', border: '#fcd34d' },
  accepted: { label: 'مقبول', bg: '#dbeafe', color: '#1e40af', border: '#93c5fd' },
  in_progress: { label: 'قيد التنفيذ', bg: '#e0e7ff', color: '#3730a3', border: '#a5b4fc' },
  rejected: { label: 'مرفوض', bg: '#fee2e2', color: '#991b1b', border: '#fca5a5' },
  completed: { label: 'مكتمل', bg: '#dcfce7', color: '#166534', border: '#86efac' },
  cancelled: { label: 'ملغي', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
};

export default function ServiceRequestsPage() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  // قراءة حالة المصادقة الموحدة من localStorage وفق عقد التكامل التقني
  const authToken = localStorage.getItem('auth_token') || '';
  const authRole = localStorage.getItem('auth_role') || '';
  const isAuthenticatedWorker = Boolean(authToken && authRole === 'worker');
  const isWorkerPortalRoute = location.pathname.startsWith('/worker/requests');

  const preselectedWorkerId = useMemo(() => {
    const fromQuery = searchParams.get('worker_id');
    const fromState = location.state?.selectedWorkerId;
    const raw = fromQuery || fromState;
    return raw ? String(raw) : '';
  }, [searchParams, location.state]);

  const [activeTab, setActiveTab] = useState(() =>
    preselectedWorkerId && !isWorkerPortalRoute ? 'create' : 'list'
  );

  // قائمة الفنيين الموثقين للقائمة المنسدلة
  const [verifiedWorkers, setVerifiedWorkers] = useState([]);
  const [loadingWorkers, setLoadingWorkers] = useState(false);

  // حالات إنشاء طلب جديد للعميل
  const [form, setForm] = useState({
    worker_id: preselectedWorkerId || '',
    client_name: '',
    client_phone: '',
    problem_description: '',
    location: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  // حالات استعراض الطلبات وتفاصيلها
  const [requests, setRequests] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState('');
  const [filterPhone, setFilterPhone] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // حالات إجراءات الفني والعميل
  const [actionLoading, setActionLoading] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(null);
  const [cancelPhone, setCancelPhone] = useState('');
  const [reviewPhone, setReviewPhone] = useState('');
  const [ratingValue, setRatingValue] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  // تحديث الفني المختار تلقائياً عند الانتقال من دليل الفنيين
  useEffect(() => {
    if (preselectedWorkerId && !isWorkerPortalRoute) {
      setActiveTab('create');
      setForm((prev) => ({ ...prev, worker_id: preselectedWorkerId }));
    }
  }, [preselectedWorkerId, isWorkerPortalRoute]);

  // جلب قائمة الفنيين الموثقين من دليل الفنيين
  useEffect(() => {
    let active = true;
    const loadVerifiedWorkers = async () => {
      setLoadingWorkers(true);
      try {
        const res = await axiosClient.get('/workers');
        const list = res.data?.data || [];
        if (active) {
          setVerifiedWorkers(list);
          setForm((prev) => {
            if (prev.worker_id) return prev;
            return { ...prev, worker_id: list.length > 0 ? String(list[0].id) : '' };
          });
        }
      } catch {
        if (active) setVerifiedWorkers([]);
      } finally {
        if (active) setLoadingWorkers(false);
      }
    };

    loadVerifiedWorkers();
    return () => {
      active = false;
    };
  }, []);

  const authHeaders = useMemo(
    () =>
      authToken
        ? {
            Authorization: `Bearer ${authToken}`,
            Accept: 'application/json',
          }
        : { Accept: 'application/json' },
    [authToken]
  );

  const fetchRequests = async (phone = filterPhone, status = filterStatus) => {
    setLoadingList(true);
    setListError('');
    try {
      if (isWorkerPortalRoute) {
        if (!isAuthenticatedWorker) {
          setRequests([]);
          setListError('يرجى تسجيل الدخول بحساب فني موثق لعرض الطلبات الواردة.');
          setLoadingList(false);
          return;
        }

        const params = {};
        if (status) params.status = status;

        const res = await axiosClient.get('/worker/requests', {
          params,
          headers: authHeaders,
        });

        if (res.data?.status) {
          setRequests(res.data.data || []);
        } else {
          setListError(res.data?.message || 'تعذر تحميل الطلبات الواردة.');
        }
      } else {
        const params = {};
        if (phone.trim()) params.client_phone = phone.trim();
        if (status) params.status = status;

        const res = await axiosClient.get('/service-requests', { params });
        if (res.data?.status) {
          setRequests(res.data.data || []);
        } else {
          setListError(res.data?.message || 'تعذر تحميل قائمة الطلبات.');
        }
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        'تعذر الاتصال بالخادم. تأكد من تشغيل الخادم ثم أعد المحاولة.';
      setListError(msg);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'list') {
      fetchRequests();
    }
  }, [activeTab, isWorkerPortalRoute, isAuthenticatedWorker]);

  const handleViewDetails = async (id) => {
    setLoadingDetails(true);
    setActionFeedback(null);
    setCancelPhone('');
    setReviewPhone('');
    setRatingValue(5);
    setReviewComment('');
    try {
      const res = await axiosClient.get(`/service-requests/${id}`);
      if (res.data?.status) {
        setSelectedRequest(res.data.data);
      }
    } catch {
      const fallback = requests.find((item) => item.id === id);
      if (fallback) setSelectedRequest(fallback);
    } finally {
      setLoadingDetails(false);
    }
  };

  // تحديث حالة الطلب (متاح للفني المسجّل دخوله فقط)
  const handleStatusUpdate = async (newStatus) => {
    if (!selectedRequest || !isAuthenticatedWorker) return;
    setActionLoading(true);
    setActionFeedback(null);

    try {
      const res = await axiosClient.patch(
        `/service-requests/${selectedRequest.id}/status`,
        { status: newStatus },
        { headers: authHeaders }
      );

      if (res.data?.status) {
        setSelectedRequest(res.data.data);
        setActionFeedback({ type: 'success', text: res.data.message });
        fetchRequests();
      } else {
        setActionFeedback({
          type: 'error',
          text: res.data?.message || 'تعذر تحديث حالة الطلب.',
        });
      }
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: err.response?.data?.message || 'غير مصرح لك بتحديث حالة هذا الطلب.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  // إلغاء الطلب من طرف العميل برقم هاتفه
  const handleCancelRequest = async (e) => {
    e.preventDefault();
    if (!selectedRequest) return;
    setActionLoading(true);
    setActionFeedback(null);

    try {
      const res = await axiosClient.patch(`/service-requests/${selectedRequest.id}/cancel`, {
        client_phone: cancelPhone,
      });

      if (res.data?.status) {
        setSelectedRequest(res.data.data);
        setCancelPhone('');
        setActionFeedback({ type: 'success', text: res.data.message });
        fetchRequests();
      } else {
        setActionFeedback({
          type: 'error',
          text: res.data?.message || 'تعذر إلغاء الطلب.',
        });
      }
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: err.response?.data?.message || 'تعذر إلغاء الطلب. تحقق من رقم الهاتف.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  // إرسال التقييم والتعليق بعد اكتمال الخدمة مع التحقق من رقم هاتف العميل
  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRequest) return;
    setActionLoading(true);
    setActionFeedback(null);

    try {
      const res = await axiosClient.post(`/service-requests/${selectedRequest.id}/review`, {
        client_phone: reviewPhone,
        rating: Number(ratingValue),
        review_comment: reviewComment,
      });

      if (res.data?.status) {
        setSelectedRequest(res.data.data);
        setReviewPhone('');
        setReviewComment('');
        setActionFeedback({ type: 'success', text: res.data.message });
        fetchRequests();
      } else {
        setActionFeedback({
          type: 'error',
          text: res.data?.message || 'تعذر إرسال التقييم.',
        });
      }
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: err.response?.data?.message || 'تعذر حفظ التقييم. تحقق من رقم هاتفك.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setFieldErrors((prev) => ({ ...prev, [e.target.name]: null }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitMessage(null);
    setFieldErrors({});

    try {
      const res = await axiosClient.post('/service-requests', {
        ...form,
        worker_id: Number(form.worker_id),
      });

      if (res.data?.status) {
        setSubmitMessage({ type: 'success', text: res.data.message });
        setForm((prev) => ({
          worker_id: prev.worker_id,
          client_name: '',
          client_phone: '',
          problem_description: '',
          location: '',
        }));
        if (searchParams.get('worker_id')) {
          setSearchParams({});
        }
        fetchRequests();
      } else {
        setSubmitMessage({
          type: 'error',
          text: res.data?.message || 'يرجى التحقق من البيانات المدخلة.',
        });
      }
    } catch (err) {
      const data = err.response?.data;
      setSubmitMessage({
        type: 'error',
        text: data?.message || 'يرجى التحقق من البيانات المدخلة.',
      });
      if (data?.errors) {
        setFieldErrors(data.errors);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const formatWorkerLabel = (req) => {
    if (req.worker?.name) {
      const prof = req.worker?.profession?.name ? ` (${req.worker.profession.name})` : '';
      return `${req.worker.name}${prof}`;
    }
    const found = verifiedWorkers.find((w) => Number(w.id) === Number(req.worker_id));
    if (found) {
      const prof = found.profession?.name ? ` (${found.profession.name})` : '';
      return `${found.name}${prof}`;
    }
    return `فني معتمد #${req.worker_id}`;
  };

  const renderStatusBadge = (status) => {
    const meta = STATUS_META[status] || {
      label: status,
      bg: '#f3f4f6',
      color: '#374151',
      border: '#d1d5db',
    };
    return (
      <span
        style={{
          display: 'inline-block',
          padding: '4px 12px',
          borderRadius: 999,
          fontSize: 13,
          fontWeight: 600,
          backgroundColor: meta.bg,
          color: meta.color,
          border: `1px solid ${meta.border}`,
        }}
      >
        {meta.label}
      </span>
    );
  };

  return (
    <div style={{ maxWidth: 940, margin: '0 auto', padding: '12px 0' }} dir="rtl">
      {/* الهيدر العلوي الموحد بالهوية الكحلية للمنصة */}
      <section
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)',
          color: '#ffffff',
          borderRadius: 16,
          padding: '24px 28px',
          marginBottom: 20,
          boxShadow: '0 10px 25px rgba(15, 23, 42, 0.14)',
        }}
      >
        <span
          style={{
            display: 'inline-block',
            background: 'rgba(255, 255, 255, 0.14)',
            padding: '4px 12px',
            borderRadius: 999,
            fontSize: 13,
            fontWeight: 600,
            marginBottom: 10,
          }}
        >
          {isWorkerPortalRoute ? '🛠️ بوابة إدارة طلبات الفني' : '🏠 خدمات الصيانة والطلبات'}
        </span>
        <h1 style={{ margin: '0 0 8px', fontSize: 26, fontWeight: 800 }}>
          {isWorkerPortalRoute ? 'الطلبات الواردة إليك' : 'طلبات الصيانة ومتابعة الخدمة'}
        </h1>
        <p style={{ margin: 0, color: '#cbd5e1', fontSize: 15, lineHeight: 1.6 }}>
          {isWorkerPortalRoute
            ? 'استعرض طلبات العملاء المسندة إليك، وحدّث حالة التنفيذ خطوة بخطوة.'
            : 'قدّم طلب صيانة لفني موثق، أو تابع حالة طلباتك برقم هاتفك، أو قيّم الخدمة بعد اكتمالها.'}
        </p>
      </section>

      {/* شريط التنقل بين استعراض الطلبات وإنشاء طلب جديد (يُخفى زر الإنشاء في بوابة الفني) */}
      {!isWorkerPortalRoute && (
        <div
          style={{
            display: 'flex',
            gap: 10,
            marginBottom: 20,
            background: '#f8fafc',
            padding: 8,
            borderRadius: 12,
            border: '1px solid #e2e8f0',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('list')}
            style={{
              flex: 1,
              padding: '11px 16px',
              borderRadius: 8,
              border: 'none',
              cursor: 'pointer',
              fontWeight: 700,
              background: activeTab === 'list' ? '#1e3a8a' : 'transparent',
              color: activeTab === 'list' ? '#ffffff' : '#334155',
            }}
          >
            📋 متابعة واستعراض الطلبات
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('create')}
            style={{
              flex: 1,
              padding: '11px 16px',
              borderRadius: 8,
              border: 'none',
              cursor: 'pointer',
              fontWeight: 700,
              background: activeTab === 'create' ? '#1e3a8a' : 'transparent',
              color: activeTab === 'create' ? '#ffffff' : '#334155',
            }}
          >
            ➕ تقديم طلب صيانة جديد
          </button>
        </div>
      )}

      {/* القسم الأول: استعراض الطلبات وإدارتها */}
      {(activeTab === 'list' || isWorkerPortalRoute) && (
        <div className="card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              marginBottom: 16,
            }}
          >
            <div>
              <h2 style={{ marginBottom: 4, color: '#0f172a' }}>
                {isWorkerPortalRoute ? 'قائمة الطلبات المسندة إليك' : 'سجل طلبات الصيانة'}
              </h2>
              <p style={{ color: 'var(--text-muted)', margin: 0 }}>
                {isWorkerPortalRoute
                  ? 'اختر أي طلب لعرض تفاصيل المشكلة وتحديث حالة التنفيذ.'
                  : 'ابحث برقم هاتفك لمتابعة طلباتك، إلغاء الطلب قبل التنفيذ، أو تقييم الخدمة المكتملة.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchRequests()}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                border: '1px solid #cbd5e1',
                background: '#fff',
                color: '#0f172a',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              🔄 تحديث القائمة
            </button>
          </div>

          {/* أدوات البحث والتصفية */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: 12,
              marginBottom: 20,
              padding: 14,
              background: '#f8fafc',
              borderRadius: 10,
              border: '1px solid #e2e8f0',
            }}
          >
            {!isWorkerPortalRoute && (
              <div>
                <label style={{ display: 'block', fontSize: 13, marginBottom: 4, fontWeight: 600 }}>
                  بحث برقم هاتف العميل
                </label>
                <input
                  type="text"
                  value={filterPhone}
                  onChange={(e) => setFilterPhone(e.target.value)}
                  placeholder="مثال: 777123456"
                  style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                />
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 4, fontWeight: 600 }}>
                تصفية حسب الحالة
              </label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
              >
                <option value="">جميع الحالات</option>
                <option value="pending">قيد الانتظار</option>
                <option value="accepted">مقبول</option>
                <option value="in_progress">قيد التنفيذ</option>
                <option value="rejected">مرفوض</option>
                <option value="completed">مكتمل</option>
                <option value="cancelled">ملغي</option>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button
                type="button"
                onClick={() => fetchRequests(filterPhone, filterStatus)}
                style={{
                  width: '100%',
                  padding: '9px 16px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#1e3a8a',
                  color: '#ffffff',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                تطبيق التصفية
              </button>
            </div>
          </div>

          {listError && (
            <div
              style={{
                padding: 12,
                borderRadius: 8,
                background: '#fee2e2',
                color: '#991b1b',
                marginBottom: 16,
              }}
            >
              {listError}
            </div>
          )}

          {loadingList ? (
            <p style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
              جاري تحميل الطلبات...
            </p>
          ) : requests.length === 0 ? (
            <p style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
              لا توجد طلبات مطابقة حالياً.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {requests.map((req) => (
                <div
                  key={req.id}
                  style={{
                    border:
                      selectedRequest?.id === req.id
                        ? '2px solid #1e3a8a'
                        : '1px solid #e2e8f0',
                    borderRadius: 10,
                    padding: 16,
                    background: '#ffffff',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 12,
                  }}
                >
                  <div style={{ flex: 1, minWidth: 240 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                      <strong style={{ fontSize: 16, color: '#0f172a' }}>طلب #{req.id}</strong>
                      {renderStatusBadge(req.status)}
                      {req.rating && (
                        <span style={{ fontSize: 13, color: '#d97706', fontWeight: 700 }}>
                          ⭐ {req.rating}/5
                        </span>
                      )}
                    </div>
                    <p style={{ margin: '0 0 4px', fontWeight: 600, color: '#1e293b' }}>
                      العميل: {req.client_name} ({req.client_phone})
                    </p>
                    <p style={{ margin: '0 0 4px', color: '#475569', fontSize: 14 }}>
                      الموقع: {req.location} | الفني: <strong>{formatWorkerLabel(req)}</strong>
                    </p>
                    <p style={{ margin: 0, color: '#64748b', fontSize: 14 }}>
                      {req.problem_description.length > 90
                        ? `${req.problem_description.slice(0, 90)}...`
                        : req.problem_description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleViewDetails(req.id)}
                    style={{
                      padding: '8px 16px',
                      borderRadius: 8,
                      border: '1px solid #1e3a8a',
                      background: '#eff6ff',
                      color: '#1e3a8a',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {loadingDetails && selectedRequest?.id === req.id
                      ? 'جاري الفتح...'
                      : 'التفاصيل والإجراءات'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* بطاقة عرض التفاصيل الكاملة */}
          {selectedRequest && (
            <div
              style={{
                marginTop: 24,
                padding: 20,
                borderRadius: 12,
                background: '#f8fafc',
                border: '1px solid #bfdbfe',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 12,
                }}
              >
                <h3 style={{ margin: 0, color: '#0f172a' }}>
                  تفاصيل الطلب رقم #{selectedRequest.id}
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedRequest(null)}
                  style={{
                    border: 'none',
                    background: '#e2e8f0',
                    color: '#0f172a',
                    padding: '4px 10px',
                    borderRadius: 6,
                    cursor: 'pointer',
                    fontWeight: 700,
                  }}
                >
                  ✕ إغلاق
                </button>
              </div>

              {actionFeedback && (
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: 8,
                    marginBottom: 14,
                    backgroundColor: actionFeedback.type === 'success' ? '#dcfce7' : '#fee2e2',
                    color: actionFeedback.type === 'success' ? '#166534' : '#991b1b',
                    border: `1px solid ${actionFeedback.type === 'success' ? '#86efac' : '#fca5a5'}`,
                    fontWeight: 600,
                  }}
                >
                  {actionFeedback.text}
                </div>
              )}

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: 12,
                  marginBottom: 14,
                }}
              >
                <div>
                  <span style={{ fontSize: 13, color: '#475569' }}>الحالة الحالية:</span>
                  <div style={{ marginTop: 4 }}>{renderStatusBadge(selectedRequest.status)}</div>
                </div>
                <div>
                  <span style={{ fontSize: 13, color: '#475569' }}>اسم العميل:</span>
                  <div style={{ fontWeight: 700 }}>{selectedRequest.client_name}</div>
                </div>
                <div>
                  <span style={{ fontSize: 13, color: '#475569' }}>رقم هاتف التواصل:</span>
                  <div style={{ fontWeight: 700 }}>{selectedRequest.client_phone}</div>
                </div>
                <div>
                  <span style={{ fontSize: 13, color: '#475569' }}>الموقع / العنوان:</span>
                  <div style={{ fontWeight: 700 }}>{selectedRequest.location}</div>
                </div>
                <div>
                  <span style={{ fontSize: 13, color: '#475569' }}>الفني المسؤول:</span>
                  <div style={{ fontWeight: 700 }}>{formatWorkerLabel(selectedRequest)}</div>
                </div>
                <div>
                  <span style={{ fontSize: 13, color: '#475569' }}>تاريخ الإرسال:</span>
                  <div style={{ fontWeight: 700 }}>
                    {selectedRequest.created_at
                      ? new Date(selectedRequest.created_at).toLocaleString('ar-YE')
                      : 'غير محدد'}
                  </div>
                </div>
              </div>

              <div
                style={{
                  background: '#ffffff',
                  padding: 14,
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  marginBottom: 16,
                }}
              >
                <span style={{ display: 'block', fontSize: 13, color: '#475569', marginBottom: 4 }}>
                  وصف المشكلة الكامل:
                </span>
                <p style={{ margin: 0, lineHeight: 1.7 }}>{selectedRequest.problem_description}</p>
              </div>

              {/* لوحة إجراءات الفني: تظهر حصراً للفني المسجّل دخوله */}
              {isAuthenticatedWorker &&
                ['pending', 'accepted', 'in_progress'].includes(selectedRequest.status) && (
                  <div
                    style={{
                      background: '#ffffff',
                      padding: 14,
                      borderRadius: 8,
                      border: '1px solid #93c5fd',
                      marginBottom: 14,
                    }}
                  >
                    <strong style={{ display: 'block', marginBottom: 8, color: '#1e3a8a' }}>
                      🛠️ إجراءات الفني (تحديث حالة التنفيذ):
                    </strong>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      {selectedRequest.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handleStatusUpdate('accepted')}
                            style={{
                              padding: '8px 16px',
                              borderRadius: 8,
                              border: 'none',
                              background: '#1e3a8a',
                              color: '#fff',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            ✓ قبول الطلب
                          </button>
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handleStatusUpdate('rejected')}
                            style={{
                              padding: '8px 16px',
                              borderRadius: 8,
                              border: 'none',
                              background: '#dc2626',
                              color: '#fff',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            ✕ رفض الطلب
                          </button>
                        </>
                      )}
                      {selectedRequest.status === 'accepted' && (
                        <>
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handleStatusUpdate('in_progress')}
                            style={{
                              padding: '8px 16px',
                              borderRadius: 8,
                              border: 'none',
                              background: '#2563eb',
                              color: '#fff',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            ⚙️ بدء التنفيذ (قيد التنفيذ)
                          </button>
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handleStatusUpdate('completed')}
                            style={{
                              padding: '8px 16px',
                              borderRadius: 8,
                              border: 'none',
                              background: '#16a34a',
                              color: '#fff',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            ✅ إكمال الخدمة
                          </button>
                        </>
                      )}
                      {selectedRequest.status === 'in_progress' && (
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => handleStatusUpdate('completed')}
                          style={{
                            padding: '8px 16px',
                            borderRadius: 8,
                            border: 'none',
                            background: '#16a34a',
                            color: '#fff',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          ✅ إكمال الخدمة
                        </button>
                      )}
                    </div>
                  </div>
                )}

              {/* لوحة إلغاء الطلب للعميل */}
              {!isWorkerPortalRoute &&
                (selectedRequest.status === 'pending' || selectedRequest.status === 'accepted') && (
                  <form
                    onSubmit={handleCancelRequest}
                    style={{
                      background: '#fffbeb',
                      padding: 14,
                      borderRadius: 8,
                      border: '1px solid #fde68a',
                      marginBottom: 14,
                    }}
                  >
                    <strong style={{ display: 'block', marginBottom: 6, color: '#92400e' }}>
                      🚫 إلغاء الطلب (للعميل):
                    </strong>
                    <p style={{ margin: '0 0 10px', fontSize: 13, color: '#78350f' }}>
                      أدخل رقم هاتفك المسجل في الطلب لتأكيد الإلغاء قبل بدء التنفيذ:
                    </p>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        value={cancelPhone}
                        onChange={(e) => setCancelPhone(e.target.value)}
                        placeholder="رقم هاتف العميل"
                        required
                        style={{
                          flex: 1,
                          minWidth: 180,
                          padding: 8,
                          borderRadius: 6,
                          border: '1px solid #fcd34d',
                        }}
                      />
                      <button
                        type="submit"
                        disabled={actionLoading}
                        style={{
                          padding: '8px 16px',
                          borderRadius: 6,
                          border: 'none',
                          background: '#b45309',
                          color: '#fff',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        تأكيد إلغاء الطلب
                      </button>
                    </div>
                  </form>
                )}

              {/* لوحة التقييم بعد اكتمال الخدمة (completed) */}
              {selectedRequest.status === 'completed' && (
                <div
                  style={{
                    background: '#ffffff',
                    padding: 14,
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                  }}
                >
                  {selectedRequest.rating ? (
                    <div>
                      <strong style={{ display: 'block', marginBottom: 6, color: '#166534' }}>
                        ⭐ تقييم العميل للخدمة:
                      </strong>
                      <div style={{ fontSize: 18, color: '#d97706', fontWeight: 700 }}>
                        {'★'.repeat(selectedRequest.rating)}
                        {'☆'.repeat(5 - selectedRequest.rating)} ({selectedRequest.rating} من 5)
                      </div>
                      {selectedRequest.review_comment && (
                        <p style={{ margin: '6px 0 0', color: '#334155' }}>
                          «{selectedRequest.review_comment}»
                        </p>
                      )}
                    </div>
                  ) : (
                    !isWorkerPortalRoute && (
                      <form onSubmit={handleReviewSubmit}>
                        <strong style={{ display: 'block', marginBottom: 8, color: '#0f172a' }}>
                          ⭐ قيّم جودة الخدمة بعد الاكتمال:
                        </strong>
                        <div style={{ display: 'grid', gap: 10 }}>
                          <div>
                            <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                              رقم هاتف العميل للتحقق:
                            </label>
                            <input
                              type="text"
                              value={reviewPhone}
                              onChange={(e) => setReviewPhone(e.target.value)}
                              placeholder="أدخل رقم هاتفك المسجل في الطلب"
                              required
                              style={{
                                width: '100%',
                                padding: 8,
                                borderRadius: 6,
                                border: '1px solid #cbd5e1',
                              }}
                            />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                              التقييم (من 1 إلى 5 نجوم):
                            </label>
                            <select
                              value={ratingValue}
                              onChange={(e) => setRatingValue(e.target.value)}
                              style={{
                                width: '100%',
                                padding: 8,
                                borderRadius: 6,
                                border: '1px solid #cbd5e1',
                              }}
                            >
                              <option value="5">5 - ممتاز جداً ⭐⭐⭐⭐⭐</option>
                              <option value="4">4 - جيد جداً ⭐⭐⭐⭐</option>
                              <option value="3">3 - جيد ⭐⭐⭐</option>
                              <option value="2">2 - مقبول ⭐⭐</option>
                              <option value="1">1 - ضعيف ⭐</option>
                            </select>
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                              تعليقك على الخدمة (اختياري):
                            </label>
                            <textarea
                              rows="2"
                              value={reviewComment}
                              onChange={(e) => setReviewComment(e.target.value)}
                              placeholder="اكتب ملاحظاتك حول التزام الفني وجودة العمل..."
                              style={{
                                width: '100%',
                                padding: 8,
                                borderRadius: 6,
                                border: '1px solid #cbd5e1',
                              }}
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={actionLoading}
                            style={{
                              padding: '10px 16px',
                              borderRadius: 8,
                              border: 'none',
                              background: '#1e3a8a',
                              color: '#ffffff',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            إرسال التقييم
                          </button>
                        </div>
                      </form>
                    )
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* القسم الثاني: إنشاء طلب صيانة جديد للعميل */}
      {!isWorkerPortalRoute && activeTab === 'create' && (
        <div className="card">
          <h2 style={{ marginBottom: 8, color: '#0f172a' }}>طلب خدمة صيانة أو عمل</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
            اختر الفني الموثق المناسب وأدخل بياناتك ووصف المشكلة ليتم إرسال الطلب مباشرة.
          </p>

          {submitMessage && (
            <div
              style={{
                padding: '12px 16px',
                borderRadius: 8,
                marginBottom: 16,
                backgroundColor: submitMessage.type === 'success' ? '#dcfce7' : '#fee2e2',
                color: submitMessage.type === 'success' ? '#166534' : '#991b1b',
                border: `1px solid ${submitMessage.type === 'success' ? '#86efac' : '#fca5a5'}`,
              }}
            >
              {submitMessage.text}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 16 }}>
            <div>
              <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>
                اختر الفني الموثق
              </label>
              <select
                name="worker_id"
                value={form.worker_id}
                onChange={handleChange}
                required
                disabled={loadingWorkers}
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
              >
                <option value="">
                  {loadingWorkers ? 'جارٍ تحميل قائمة الفنيين الموثقين...' : '-- اختر الفني المناسب --'}
                </option>
                {verifiedWorkers.map((worker) => (
                  <option key={worker.id} value={worker.id}>
                    {worker.name} — {worker.profession?.name || 'تخصص عام'} ({worker.region})
                  </option>
                ))}
              </select>
              {fieldErrors.worker_id && (
                <small style={{ color: '#dc2626' }}>{fieldErrors.worker_id[0]}</small>
              )}
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>اسم العميل</label>
              <input
                type="text"
                name="client_name"
                value={form.client_name}
                onChange={handleChange}
                placeholder="مثال: أحمد محمد"
                required
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
              {fieldErrors.client_name && (
                <small style={{ color: '#dc2626' }}>{fieldErrors.client_name[0]}</small>
              )}
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>
                رقم الهاتف للتواصل
              </label>
              <input
                type="text"
                name="client_phone"
                value={form.client_phone}
                onChange={handleChange}
                placeholder="مثال: 777123456"
                required
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
              {fieldErrors.client_phone && (
                <small style={{ color: '#dc2626' }}>{fieldErrors.client_phone[0]}</small>
              )}
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>
                الموقع / العنوان
              </label>
              <input
                type="text"
                name="location"
                value={form.location}
                onChange={handleChange}
                placeholder="مثال: صنعاء - شارع حدة"
                required
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
              {fieldErrors.location && (
                <small style={{ color: '#dc2626' }}>{fieldErrors.location[0]}</small>
              )}
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>
                وصف المشكلة بالتفصيل
              </label>
              <textarea
                name="problem_description"
                value={form.problem_description}
                onChange={handleChange}
                rows="4"
                placeholder="اشرح العطل أو الخدمة المطلوبة بوضوح..."
                required
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
              {fieldErrors.problem_description && (
                <small style={{ color: '#dc2626' }}>{fieldErrors.problem_description[0]}</small>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{
                padding: '12px 20px',
                fontSize: 16,
                borderRadius: 8,
                border: 'none',
                background: '#1e3a8a',
                color: '#ffffff',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {submitting ? 'جاري إرسال الطلب...' : 'إرسال طلب الصيانة'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}