import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { ApiError } from './types';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

const SESSION_KEY = 'keystone_auth_session';

/**
 * Shared Axios HTTP client connected to the Keystone Django REST Framework backend.
 * Single-company shared architecture with JWT Bearer authentication and automatic token refresh.
 */
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  withCredentials: false,
});

let accessTokenProvider: (() => string | null) | null = null;
let refreshTokenProvider: (() => string | null) | null = null;
let onSessionExpired: (() => void) | null = null;

export function registerApiAuthProviders(providers: {
  getAccessToken: () => string | null;
  getRefreshToken?: () => string | null;
  onExpired?: () => void;
}) {
  accessTokenProvider = providers.getAccessToken;
  refreshTokenProvider = providers.getRefreshToken ?? null;
  onSessionExpired = providers.onExpired ?? null;
}

function readPersistedToken(kind: 'accessToken' | 'refreshToken'): string | null {
  if (typeof window === 'undefined') return null;
  for (const storage of [window.localStorage, window.sessionStorage]) {
    try {
      const raw = storage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.tokens?.[kind]) return parsed.tokens[kind];
      }
    } catch {
      // ignore storage errors
    }
  }
  return null;
}

function updatePersistedAccessToken(newAccess: string, newRefresh?: string) {
  if (typeof window === 'undefined') return;
  for (const storage of [window.localStorage, window.sessionStorage]) {
    try {
      const raw = storage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.tokens) {
          parsed.tokens.accessToken = newAccess;
          if (newRefresh) parsed.tokens.refreshToken = newRefresh;
          storage.setItem(SESSION_KEY, JSON.stringify(parsed));
        }
      }
    } catch {
      // ignore
    }
  }
}

function clearStaleSessionAndRedirect() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SESSION_KEY);
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage errors
  }
  onSessionExpired?.();
  if (!window.location.pathname.startsWith('/auth/')) {
    window.location.replace('/auth/login');
  }
}

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Prefer latest persisted token so refreshed tokens are immediately used
    const token = readPersistedToken('accessToken') || accessTokenProvider?.();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (
    error: AxiosError<{
      detail?: string;
      message?: string;
      code?: string;
      field_errors?: Record<string, string[]>;
      [key: string]: unknown;
    }>
  ) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const status = error.response?.status ?? 0;

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login/') &&
      !originalRequest.url?.includes('/auth/token/refresh/')
    ) {
      const refresh = readPersistedToken('refreshToken') || refreshTokenProvider?.();
      if (refresh) {
        originalRequest._retry = true;
        try {
          const res = await axios.post(`${API_BASE_URL}/auth/token/refresh/`, { refresh });
          const newAccess = res.data?.access;
          const newRefresh = res.data?.refresh;
          if (newAccess) {
            updatePersistedAccessToken(newAccess, newRefresh);
            originalRequest.headers.Authorization = `Bearer ${newAccess}`;
            return apiClient(originalRequest);
          }
          clearStaleSessionAndRedirect();
        } catch {
          clearStaleSessionAndRedirect();
        }
      } else {
        clearStaleSessionAndRedirect();
      }
    }

    const data = error.response?.data;

    // Extract human-readable validation messages from DRF / custom_exception_handler responses
    let extractedMessage =
      (typeof data?.message === 'string' && data.message) ||
      (typeof data?.detail === 'string' && data.detail) ||
      '';

    let extractedFieldErrors: Record<string, string[]> | undefined =
      data?.field_errors || (data?.errors as Record<string, string[]> | undefined);

    const formatFieldErrors = (obj: Record<string, unknown>) => {
      const msgs: string[] = [];
      const fields: Record<string, string[]> = {};
      for (const [key, val] of Object.entries(obj)) {
        if (['status', 'code', 'account_status', 'message', 'detail'].includes(key)) continue;
        if (Array.isArray(val) && val.length > 0) {
          const texts = val.map((v) => String(v));
          fields[key] = texts;
          const label =
            key === 'non_field_errors' ? '' : `${key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}: `;
          msgs.push(`${label}${texts[0]}`);
        } else if (typeof val === 'string' && val.trim()) {
          const label =
            key === 'non_field_errors' ? '' : `${key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}: `;
          msgs.push(`${label}${val}`);
        }
      }
      return { msgs, fields };
    };

    if (extractedFieldErrors && typeof extractedFieldErrors === 'object') {
      const { msgs } = formatFieldErrors(extractedFieldErrors);
      if (msgs.length > 0) {
        extractedMessage = msgs.join(' | ');
      }
    } else if ((!extractedMessage || extractedMessage === 'Validation failed.') && data && typeof data === 'object') {
      const { msgs, fields } = formatFieldErrors(data);
      if (msgs.length > 0) {
        extractedMessage = msgs.join(' | ');
      }
      if (!extractedFieldErrors && Object.keys(fields).length > 0) {
        extractedFieldErrors = fields;
      }
    }

    const normalized: ApiError & { account_status?: string } = {
      status,
      code: typeof data?.code === 'string' ? data.code : status ? `HTTP_${status}` : 'NETWORK_ERROR',
      message:
        extractedMessage ||
        (status === 0
          ? 'Cannot connect to the backend server. Please ensure the Django server is running on port 8000.'
          : error.message || 'An unexpected network error occurred.'),
      fieldErrors: extractedFieldErrors,
      ...(typeof data?.account_status === 'string' ? { account_status: data.account_status } : {}),
    };

    return Promise.reject(normalized);
  }
);
