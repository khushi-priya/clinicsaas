import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || '/api/v1';

/**
 * Local media paths follow the backend API origin when VITE_API_URL is absolute.
 * In local development (relative API URL), Vite proxies /uploads to Express.
 */
export const mediaUrl = (value) => {
  if (!value || typeof value !== 'string') return '';
  try {
    const apiOrigin = /^https?:\/\//i.test(import.meta.env.VITE_API_URL || '')
      ? new URL(import.meta.env.VITE_API_URL).origin
      : window.location.origin;
    return new URL(value, apiOrigin).toString();
  } catch (_) {
    return value;
  }
};

// Cookie-based session auth: nothing sensitive is kept in localStorage. The CSRF token lives only in memory.
const api = axios.create({ baseURL, withCredentials: true, headers: { Accept: 'application/json' } });

let csrfToken = null;
let csrfPromise = null;

export const setCsrfToken = (token) => { csrfToken = token || null; };

async function fetchCsrf() {
  if (!csrfPromise) {
    csrfPromise = axios
      .post(`${baseURL}/auth/refresh-csrf`, {}, { withCredentials: true })
      .then((res) => { csrfToken = res.data.data.csrfToken; return csrfToken; })
      .finally(() => { csrfPromise = null; });
  }
  return csrfPromise;
}
export const refreshCsrf = fetchCsrf;

api.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase();
  if (!['get', 'head', 'options'].includes(method)) {
    if (!csrfToken) await fetchCsrf();
    config.headers['X-CSRF-Token'] = csrfToken;
  }
  return config;
});

api.interceptors.response.use(
  (res) => {
    const token = res.data?.data?.csrfToken;
    if (token) csrfToken = token;
    return res;
  },
  async (error) => {
    const { response, config } = error;
    const code = response?.data?.code;

    // token went stale (session rotated elsewhere): fetch a new one and retry once
    if (code === 'CSRF_INVALID' && config && !config._csrfRetried) {
      config._csrfRetried = true;
      await fetchCsrf();
      config.headers['X-CSRF-Token'] = csrfToken;
      return api(config);
    }
    if (response?.status === 401 && ['SESSION_EXPIRED', 'UNAUTHENTICATED'].includes(code) && !config?.url?.startsWith('/auth/me')) {
      window.dispatchEvent(new CustomEvent('auth:expired'));
    }
    if (['ACCOUNT_SUSPENDED', 'ACCOUNT_INACTIVE'].includes(code) && !config?.url?.startsWith('/auth/login')) {
      window.dispatchEvent(new CustomEvent('auth:suspended'));
    }
    return Promise.reject(error);
  }
);

export const errorMessage = (err, fallback = 'Something went wrong. Please try again.') => {
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.code === 'ERR_NETWORK') return 'Cannot reach the server. Check your connection and try again.';
  return fallback;
};

/** Maps backend validation errors to { field: message }. */
export const fieldErrors = (err) => {
  const out = {};
  (err?.response?.data?.errors || []).forEach((e) => {
    if (e && e.field && !out[e.field]) out[e.field] = e.message;
  });
  return out;
};

export const errorCode = (err) => err?.response?.data?.code;
export const retryAfter = (err) => err?.response?.data?.errors?.[0]?.retryAfterSeconds;

export default api;
