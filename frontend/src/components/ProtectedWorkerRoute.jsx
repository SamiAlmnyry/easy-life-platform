import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { isWorkerAuthenticated } from '../utils/workerAuth';

export default function ProtectedWorkerRoute({ children }) {
  const location = useLocation();

  if (!isWorkerAuthenticated()) {
    return (
      <Navigate
        to="/worker/login"
        replace
        state={{
          from: location.pathname,
          message: 'يرجى تسجيل الدخول بحسابك المهني للوصول إلى هذه الصفحة.',
        }}
      />
    );
  }

  return children || <Outlet />;
}