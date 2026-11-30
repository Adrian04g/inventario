// src/api/auth.js
import { api } from './client';

export const login = ({ email, password }) =>
  api.post('/auth/login/', { username: email, password }).then((r) => r.data);

export const register = (datos) => api.post('/auth/register/', datos).then((r) => r.data);
export const me = () => api.get('/auth/me/').then((r) => r.data);
export const logout = (refresh) => api.post('/auth/logout/', { refresh });