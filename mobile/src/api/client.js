// src/api/client.js
import axios from 'axios';
import { clearAuth, getAccessToken, getRefreshToken, saveTokens } from './tokens';

export const BASE_URL = process.env.EXPO_PUBLIC_API_URL;
export const api = axios.create({ baseURL: BASE_URL, timeout: 15000 });

const AUTH_PUBLICA = /\/auth\/(login|register|refresh)\//;
let onSessionExpired = () => {};
export const setOnSessionExpired = (fn) => { onSessionExpired = fn; };

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token && !AUTH_PUBLICA.test(config.url)) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Una sola renovación a la vez: con refresh rotatorio, dos renovaciones en paralelo
// invalidarían el token una de la otra y cerrarían la sesión sin motivo.
let refreshing = null;

async function renovarTokens() {
  const refresh = getRefreshToken();
  if (!refresh) throw new Error('SIN_REFRESH');
  const { data } = await axios.post(`${BASE_URL}/auth/refresh/`, { refresh }, { timeout: 15000 });
  await saveTokens({ access: data.access, refresh: data.refresh ?? refresh });
  return data.access;
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && original && !original._retry && !AUTH_PUBLICA.test(original.url)) {
      original._retry = true;
      try {
        refreshing = refreshing ?? renovarTokens().finally(() => { refreshing = null; });
        const access = await refreshing;
        original.headers.Authorization = `Bearer ${access}`;
        return api(original);
      } catch (e) {
        // solo cerramos sesión si el servidor rechazó la renovación, NO si simplemente no hay red
        if (e.response?.status === 401 || e.message === 'SIN_REFRESH') {
          await clearAuth();
          onSessionExpired();
        }
        return Promise.reject(error);
      }
    }
    return Promise.reject(error);
  },
);