import axios, { type InternalAxiosRequestConfig } from "axios";
import { getAccessToken, getRefreshToken, setAccessToken, setRefreshToken, clearRefreshToken, clearStoredUser } from "../utils/tokenStorage";

export const API_BASE_URL = import.meta.env.VITE_BASE_URL || 'http://localhost:8000/api';

let onAuthFailure: (() => void) | null = null;

export function registerAuthFailureHandler(handler: () => void): void {
  onAuthFailure = handler;
}

// Keep backwards-compatible alias for existing imports
export const regusterAuthFailureHandler = registerAuthFailureHandler;

export const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

axiosClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    const url = originalRequest?.url || '';
    const isLoginRequest = url.includes('/login/');
    const isRefreshRequest = url.includes('/token/refresh/');

    if (error.response?.status === 401 && !isLoginRequest && !isRefreshRequest && originalRequest && !originalRequest._retry) {
      const refreshToken = getRefreshToken();

      if (!refreshToken) {
        if (onAuthFailure) onAuthFailure();
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((newToken) => {
            if (newToken && originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
            }
            return axiosClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const { data } = await axios.post<{ access: string; refresh?: string }>(
          `${API_BASE_URL}/token/refresh/`,
          { refresh: refreshToken },
          { withCredentials: true }
        );

        const newAccessToken = data.access;
        setAccessToken(newAccessToken);
        if (data.refresh) {
          setRefreshToken(data.refresh);
        }

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        }

        processQueue(null, newAccessToken);
        return axiosClient(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        setAccessToken(null);
        clearRefreshToken();
        clearStoredUser();
        if (onAuthFailure) {
          onAuthFailure();
        }
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    if (error.response?.status === 401 && !isLoginRequest && onAuthFailure) {
      onAuthFailure();
    }

    return Promise.reject(error);
  }
);




