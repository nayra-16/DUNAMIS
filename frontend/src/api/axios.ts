import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { API_ENDPOINTS } from '@/api/endpoints';
import type { ApiErrorResponse, ApiResponse, AuthSessionData } from '@/types/api';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL?.trim() || '/api',
  timeout: 15_000,
  withCredentials: true,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

let accessToken: string | null = null;
let refreshRequest: Promise<AuthSessionData> | null = null;
const sessionExpiredListeners = new Set<() => void>();
const authRequestsWithoutRefresh = new Set<string>([
  API_ENDPOINTS.auth.register,
  API_ENDPOINTS.auth.login,
  API_ENDPOINTS.auth.google,
  API_ENDPOINTS.auth.refresh,
  API_ENDPOINTS.auth.logout,
  API_ENDPOINTS.auth.forgotPassword,
  API_ENDPOINTS.auth.resetPassword,
  API_ENDPOINTS.auth.verifyEmail,
  API_ENDPOINTS.auth.resendVerification,
]);

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly code?: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function subscribeToSessionExpired(listener: () => void): () => void {
  sessionExpiredListeners.add(listener);
  return () => sessionExpiredListeners.delete(listener);
}

export function normalizeApiError(error: unknown): ApiRequestError {
  if (error instanceof ApiRequestError) {
    return error;
  }

  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const payload = error.response?.data;
    const details = payload?.error?.details;
    const validationMessages = Array.isArray(details)
      ? details
          .map(detail =>
            typeof detail === 'object' && detail !== null && 'message' in detail
              ? String(detail.message)
              : null
          )
          .filter((message): message is string => message !== null)
      : [];

    return new ApiRequestError(
      validationMessages.length > 0
        ? validationMessages.join(' ')
        : payload?.error?.message || error.message || 'La requête a échoué.',
      error.response?.status,
      payload?.error?.code,
      details
    );
  }

  return new ApiRequestError(
    error instanceof Error ? error.message : 'Une erreur inattendue est survenue.'
  );
}

function isAuthRequest(url: string | undefined): boolean {
  return authRequestsWithoutRefresh.has(url ?? '');
}

export function refreshAccessSession(): Promise<AuthSessionData> {
  if (!refreshRequest) {
    refreshRequest = api
      .post<ApiResponse<AuthSessionData>>(API_ENDPOINTS.auth.refresh, {})
      .then(response => {
        setAccessToken(response.data.data.accessToken);
        return response.data.data;
      })
      .finally(() => {
        refreshRequest = null;
      });
  }

  return refreshRequest;
}

api.interceptors.request.use(config => {
  if (accessToken) {
    config.headers.set('Authorization', `Bearer ${accessToken}`);
  }
  return config;
});

api.interceptors.response.use(
  response => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const originalRequest = error.config as RetriableRequestConfig | undefined;

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      isAuthRequest(originalRequest.url)
    ) {
      return Promise.reject(normalizeApiError(error));
    }

    originalRequest._retry = true;

    try {
      const session = await refreshAccessSession();
      originalRequest.headers.set('Authorization', `Bearer ${session.accessToken}`);
      return api(originalRequest);
    } catch (refreshError) {
      setAccessToken(null);
      sessionExpiredListeners.forEach(listener => listener());
      return Promise.reject(normalizeApiError(refreshError));
    }
  }
);

export default api;
