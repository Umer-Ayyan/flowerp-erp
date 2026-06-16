import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

export const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('access_token');
  const orgSlug = await SecureStore.getItemAsync('org_slug');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (orgSlug) config.headers['X-Tenant-Slug'] = orgSlug;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    if (error.response?.status === 401) {
      try {
        const refreshToken = await SecureStore.getItemAsync('refresh_token');
        const orgSlug = await SecureStore.getItemAsync('org_slug');
        if (!refreshToken) throw new Error('No refresh token');

        const res = await axios.post(`${API_URL}/auth/refresh`, { refresh_token: refreshToken }, {
          headers: { 'X-Tenant-Slug': orgSlug },
        });

        await SecureStore.setItemAsync('access_token', res.data.access_token);
        await SecureStore.setItemAsync('refresh_token', res.data.refresh_token);

        error.config.headers.Authorization = `Bearer ${res.data.access_token}`;
        return api.request(error.config);
      } catch {
        await SecureStore.deleteItemAsync('access_token');
        await SecureStore.deleteItemAsync('refresh_token');
      }
    }
    return Promise.reject(error);
  }
);
