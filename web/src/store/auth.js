import { create } from 'zustand';
import { api } from '../api/client';
import { queryClient } from '../api/queryClient';

export const useAuthStore = create((set) => ({
  accessToken: sessionStorage.getItem('inventory.access'),
  user: null,

  async signIn(email, password) {
    const { data } = await api.post('/auth/login/', {
      username: email.trim().toLowerCase(),
      password,
    });
    queryClient.clear();
    sessionStorage.setItem('inventory.access', data.access);
    sessionStorage.setItem('inventory.refresh', data.refresh);
    set({ accessToken: data.access, user: data.user });
  },

  setUser(user) {
    set({ user });
  },

  clearSession() {
    sessionStorage.removeItem('inventory.access');
    sessionStorage.removeItem('inventory.refresh');
    queryClient.clear();
    set({ accessToken: null, user: null });
  },
}));
