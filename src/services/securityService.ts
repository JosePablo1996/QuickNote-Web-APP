// src/services/securityService.ts

function resolveApiBaseUrl(): string {
  const envUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const isLocalBrowser =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.startsWith('192.168.') ||
    hostname.startsWith('10.');

  let base: string;

  if (isLocalBrowser) {
    // En local, ignorar URL de Render si aún no se ha desplegado el backend
    const isEnvLocal =
      envUrl.includes('localhost') ||
      envUrl.includes('127.0.0.1') ||
      envUrl.includes('192.168.');
    base = isEnvLocal ? envUrl : 'http://localhost:8000';
  } else {
    base = envUrl || 'https://quicknote-api-app-react.onrender.com';
  }

  return base.endsWith('/api/v1') ? base : `${base}/api/v1`;
}

const API_BASE_URL = resolveApiBaseUrl();

export interface SessionItem {
  id: string;
  device_name: string;
  device_type: string;
  device_brand?: string | null;
  device_model?: string | null;
  browser: string;
  os: string;
  ip_address: string;
  location: string;
  is_current: boolean;
  last_activity: string;
  created_at: string;
}

export interface LoginHistoryItem {
  id: string;
  login_type: string; // password | otp | 2fa | passkey
  ip_address: string;
  device_name: string;
  device_type: string;
  device_brand?: string | null;
  device_model?: string | null;
  browser: string;
  os: string;
  location?: string | null;
  status: string; // success | failed | pending
  is_new_device?: boolean;
  alert_sent?: boolean;
  created_at: string;
}

export interface SecurityChangeItem {
  id: string;
  change_type: string;
  old_value?: string | null;
  new_value?: string | null;
  ip_address?: string | null;
  location?: string | null;
  status: string;
  created_at: string;
}

export interface SecurityStats {
  total_logins: number;
  unique_devices: number;
  last_login: {
    date: string;
    device: string;
    ip: string;
  } | null;
  security_score: number;
  has_2fa: boolean;
  has_passkey: boolean;
  recommendations: string[];
}

export interface TimeoutStatus {
  is_expired: boolean;
  is_revoked: boolean;
  minutes_remaining: number;
  seconds_remaining: number;
  show_warning: boolean;
  last_activity: string | null;
  reason: string | null;
}

function getAuthHeaders(): HeadersInit {
  const token =
    localStorage.getItem('auth_token') ||
    localStorage.getItem('token') ||
    localStorage.getItem('access_token') ||
    sessionStorage.getItem('auth_token') ||
    sessionStorage.getItem('token') ||
    sessionStorage.getItem('access_token') ||
    '';

  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  console.log(`[SecurityService] ${options.method || 'GET'} ${url}`);

  const response = await fetch(url, {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const message = err.detail || err.message || `Error HTTP ${response.status} en ${path}`;
    console.error(`[SecurityService] ${response.status} en ${url}:`, message);
    throw new Error(typeof message === 'string' ? message : JSON.stringify(message));
  }

  return response.json() as Promise<T>;
}

export const securityService = {
  getSessions: () => request<SessionItem[]>('/sessions/'),

  getActiveSessions: () => request<SessionItem[]>('/sessions/active-sessions'),

  revokeSession: (sessionId: string) =>
    request<{ message: string; session_id: string }>(
      `/sessions/revoke-session/${sessionId}`,
      { method: 'POST' }
    ),

  revokeCurrentSession: () =>
    request<{ message: string }>('/sessions/revoke-current', {
      method: 'POST',
    }),

  revokeAllSessions: (includeCurrent = false, clearHistory = false) =>
    request<{ message: string; revoked_count: number }>(
      `/sessions/revoke-all?include_current=${includeCurrent}&clear_history=${clearHistory}`,
      {
        method: 'POST',
        body: JSON.stringify({
          include_current: includeCurrent,
          clear_history: clearHistory,
        }),
      }
    ),

  clearHistory: (includeLoginHistory = true, includeSessions = false) =>
    request<{ message: string }>('/sessions/history', {
      method: 'DELETE',
      body: JSON.stringify({
        include_login_history: includeLoginHistory,
        include_sessions: includeSessions,
      }),
    }),

  checkTimeout: () => request<TimeoutStatus>('/sessions/check-timeout'),

  extendSession: () =>
    request<{
      message: string;
      extended: boolean;
      timeout_minutes: number;
      new_last_activity: string;
    }>('/sessions/extend-session', { method: 'POST' }),

  getLoginHistory: (limit = 20, offset = 0) =>
    request<LoginHistoryItem[]>(
      `/sessions/login-history?limit=${limit}&offset=${offset}`
    ),

  getSecurityChanges: (limit = 20, offset = 0) =>
    request<SecurityChangeItem[]>(
      `/sessions/security-changes?limit=${limit}&offset=${offset}`
    ),

  getSecurityStats: () => request<SecurityStats>('/sessions/security-stats'),
};