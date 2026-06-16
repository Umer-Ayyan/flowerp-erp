import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { api } from '../lib/api';

interface User {
  id: string;
  email: string;
  full_name: string;
  role: string;
  permissions: string[];
}

interface AuthState {
  user: User | null;
  orgSlug: string | null;
  isLoading: boolean;
  login: (orgSlug: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  loadSession: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  orgSlug: null,
  isLoading: true,

  login: async (orgSlug, email, password) => {
    await SecureStore.setItemAsync('org_slug', orgSlug);
    const res = await api.post('/auth/login', { email, password }, {
      headers: { 'X-Tenant-Slug': orgSlug },
    });
    await SecureStore.setItemAsync('access_token', res.data.access_token);
    await SecureStore.setItemAsync('refresh_token', res.data.refresh_token);
    await SecureStore.setItemAsync('org_slug', orgSlug);
    set({ user: res.data.user, orgSlug });
  },

  logout: async () => {
    await api.post('/auth/logout').catch(() => {});
    await SecureStore.deleteItemAsync('access_token');
    await SecureStore.deleteItemAsync('refresh_token');
    await SecureStore.deleteItemAsync('org_slug');
    set({ user: null, orgSlug: null });
  },

  loadSession: async () => {
    try {
      const orgSlug = await SecureStore.getItemAsync('org_slug');
      const token = await SecureStore.getItemAsync('access_token');
      if (token && orgSlug) {
        const res = await api.get('/auth/me');
        set({ user: res.data, orgSlug, isLoading: false });
      } else {
        set({ isLoading: false });
      }
    } catch {
      set({ isLoading: false });
    }
  },

  hasPermission: (permission) => {
    const { user } = get();
    return user?.permissions?.includes(permission) ?? false;
  },
}));
