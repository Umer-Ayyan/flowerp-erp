import axios, { AxiosError, AxiosRequestConfig } from "axios";
import Cookies from "js-cookie";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
const isSecure = typeof window !== "undefined" && window.location.protocol === "https:";

export const api = axios.create({
  baseURL: API_BASE,
  headers: { "Content-Type": "application/json" },
  timeout: 30000,
});

const ADMIN_SECRET = process.env.NEXT_PUBLIC_ADMIN_SECRET || "";

api.interceptors.request.use((config) => {
  const token = Cookies.get("access_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;

  const orgSlug = Cookies.get("org_slug");
  if (orgSlug) config.headers["X-Tenant-Slug"] = orgSlug;

  // Attach admin secret for superadmin routes
  if (ADMIN_SECRET && config.url?.includes("/superadmin")) {
    config.headers["X-Admin-Secret"] = ADMIN_SECRET;
  }

  return config;
});

let isRefreshing = false;
let failedQueue: Array<{ resolve: (v: any) => void; reject: (e: any) => void }> = [];

function processQueue(error: any, token: string | null = null) {
  failedQueue.forEach(({ resolve, reject }) => {
    error ? reject(error) : resolve(token);
  });
  failedQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

    // Trial expired → redirect to paywall
    if (error.response?.status === 402) {
      if (typeof window !== "undefined" && !window.location.pathname.includes("/expired")) {
        window.location.href = "/expired";
      }
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          if (originalRequest.headers) originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = Cookies.get("refresh_token");
      if (!refreshToken) {
        window.location.href = "/login";
        return Promise.reject(error);
      }

      try {
        const { data } = await axios.post(`${API_BASE}/auth/refresh`, {
          refresh_token: refreshToken,
        });
        Cookies.set("access_token", data.access_token, { expires: 1, secure: isSecure, sameSite: "lax" });
        Cookies.set("refresh_token", data.refresh_token, { expires: 30, secure: isSecure, sameSite: "lax" });
        processQueue(null, data.access_token);
        if (originalRequest.headers) originalRequest.headers.Authorization = `Bearer ${data.access_token}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        Cookies.remove("access_token");
        Cookies.remove("refresh_token");
        Cookies.remove("org_slug");
        window.location.href = "/login";
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

// Parse FastAPI validation errors into readable string
export function getErrorMessage(error: any): string {
  const detail = error?.response?.data?.detail;
  if (!detail) return error?.message || 'Something went wrong';
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    // FastAPI 422 validation errors: [{loc, msg, type}]
    return detail.map((e: any) => {
      const field = Array.isArray(e.loc) ? e.loc[e.loc.length - 1] : '';
      return field ? `${field}: ${e.msg}` : e.msg;
    }).join(', ');
  }
  return JSON.stringify(detail);
}
