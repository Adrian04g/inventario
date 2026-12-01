import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';
const AUTH_ENDPOINT = /\/auth\/(login|refresh)\//;

export const api = axios.create({
  baseURL: API_URL,
  timeout: 15_000,
});

function clearStoredSession() {
  sessionStorage.removeItem('inventory.access');
  sessionStorage.removeItem('inventory.refresh');
  window.dispatchEvent(new Event('inventory:session-expired'));
}

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('inventory.access');
  if (token && !AUTH_ENDPOINT.test(config.url ?? '')) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshRequest = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status !== 401
      || !original
      || original._retry
      || AUTH_ENDPOINT.test(original.url ?? '')
    ) {
      return Promise.reject(error);
    }

    original._retry = true;
    const refresh = sessionStorage.getItem('inventory.refresh');
    if (!refresh) {
      clearStoredSession();
      return Promise.reject(error);
    }

    try {
      refreshRequest ??= axios
        .post(`${API_URL}/auth/refresh/`, { refresh }, { timeout: 15_000 })
        .then(({ data }) => {
          sessionStorage.setItem('inventory.access', data.access);
          if (data.refresh) sessionStorage.setItem('inventory.refresh', data.refresh);
          return data.access;
        })
        .finally(() => {
          refreshRequest = null;
        });
      const access = await refreshRequest;
      original.headers.Authorization = `Bearer ${access}`;
      return api(original);
    } catch (refreshError) {
      if (refreshError.response?.status === 401) clearStoredSession();
      return Promise.reject(error);
    }
  },
);
