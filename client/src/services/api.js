import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
  timeout: 15000,
});

let accessToken = null; // memory only, never localStorage
export const setAccessToken = (token) => { accessToken = token; };

let pending = null;
// One refresh at a time (also across tabs): reusing a rotated token ends the session.
export function refreshSession() {
  pending ??= navigator.locks
    .request('refresh', () => api.post('/auth/refresh'))
    .then((res) => {
      setAccessToken(res.data.data.accessToken);
      return res.data.data.user;
    })
    .finally(() => { pending = null; });
  return pending;
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use(undefined, async (error) => {
  const { config, response } = error;
  const isAuthCall = /\/auth\/(login|register|refresh|logout)/.test(config?.url);
  if (response?.status !== 401 || isAuthCall || config.retried) throw error;
  config.retried = true;
  await refreshSession();
  return api(config);
});
