export const AUTH_TOKEN_KEY = 'auth_token';
export const AUTH_ROLE_KEY = 'auth_role';
export const AUTH_USER_KEY = 'auth_user';

export function saveWorkerSession(token, worker) {
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.setItem(AUTH_ROLE_KEY, 'worker');
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(worker));
}

export function updateStoredWorker(worker) {
  if (!worker) return;
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(worker));
}

export function clearAuthSession() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_ROLE_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
}

export function getAuthToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

export function getAuthRole() {
  return localStorage.getItem(AUTH_ROLE_KEY);
}

export function getStoredWorker() {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function isWorkerAuthenticated() {
  return Boolean(getAuthToken()) && getAuthRole() === 'worker';
}

export function getWorkerAuthHeaders(extraHeaders = {}) {
  const token = getAuthToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extraHeaders,
  };
}