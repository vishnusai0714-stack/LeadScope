import type { ApiResponse, ApiError } from './types.js';

const BASE_URL = '/api';
const ACCESS_TOKEN_KEY = 'leadscope_access_token';
const NO_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

class ApiErrorClass extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, string[]>;
  readonly requestId?: string;

  constructor({
    status,
    code,
    message,
    details,
    requestId,
  }: {
    status: number;
    code: string;
    message: string;
    details?: Record<string, string[]>;
    requestId?: string;
  }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

function readXsrfToken(): string | undefined {
  if (typeof document === 'undefined') return undefined;
  return document.cookie
    .split('; ')
    .find((row) => row.startsWith('XSRF-TOKEN='))
    ?.split('=')[1];
}

function buildHeaders(init: RequestInit, token: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(init.headers as Record<string, string> | undefined),
  };
  if (init.method && !['GET', 'HEAD'].includes(init.method)) {
    const xsrf = readXsrfToken();
    if (xsrf) headers['X-XSRF-TOKEN'] = xsrf;
  }
  return headers;
}

function emitSessionEvent(name: 'leadscope:session-expired' | 'leadscope:session-refreshed', detail?: unknown) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

let refreshPromise: Promise<string | null> | null = null;

/**
 * Rotate the HttpOnly refresh cookie once, even when several API calls receive
 * 401 at the same time. The server rotates and revokes the old token.
 */
export async function refreshSession(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const xsrf = readXsrfToken();
      const response = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(xsrf ? { 'X-XSRF-TOKEN': xsrf } : {}),
        },
        body: '{}',
      });

      if (!response.ok) {
        setAccessToken(null);
        emitSessionEvent('leadscope:session-expired');
        return null;
      }

      const body = (await response.json()) as {
        data?: { accessToken?: string; user?: unknown };
      };
      const token = body.data?.accessToken;
      if (!token) {
        setAccessToken(null);
        emitSessionEvent('leadscope:session-expired');
        return null;
      }

      setAccessToken(token);
      if (body.data?.user) {
        emitSessionEvent('leadscope:session-refreshed', body.data.user);
      }
      return token;
    } catch {
      setAccessToken(null);
      emitSessionEvent('leadscope:session-expired');
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function fetchWithAuth(path: string, init: RequestInit = {}): Promise<Response> {
  const canRefresh = !NO_REFRESH_PATHS.some((prefix) => path.startsWith(prefix));
  let token = getAccessToken();
  let response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    credentials: init.credentials ?? 'include',
    headers: buildHeaders(init, token),
  });

  if (response.status === 401 && token && canRefresh) {
    const refreshed = await refreshSession();
    if (refreshed) {
      token = refreshed;
      response = await fetch(`${BASE_URL}${path}`, {
        ...init,
        credentials: init.credentials ?? 'include',
        headers: buildHeaders(init, token),
      });
    }
  }

  if (response.status === 401 && canRefresh) {
    setAccessToken(null);
    emitSessionEvent('leadscope:session-expired');
  }

  return response;
}

async function request<T>(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<ApiResponse<T>> {
  const path = String(input);
  const response = await fetchWithAuth(path, init);

  let body: any = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    body = await response.json();
  }

  if (!response.ok) {
    const error = (body && body.error) || { code: 'UNKNOWN_ERROR', message: 'Request failed' };
    throw new ApiErrorClass({
      status: response.status,
      code: error.code,
      message: error.message || 'Request failed',
      details: error.details,
      requestId: error.requestId,
    });
  }

  return body as ApiResponse<T>;
}

export interface DownloadResult {
  blob: Blob;
  filename: string;
}

async function downloadFile(path: string, init: RequestInit = {}): Promise<DownloadResult> {
  const response = await fetchWithAuth(path, init);
  if (!response.ok) {
    let body: any = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    const error = (body && body.error) || { code: 'UNKNOWN_ERROR', message: 'Download failed' };
    throw new ApiErrorClass({
      status: response.status,
      code: error.code,
      message: error.message || 'Download failed',
      details: error.details,
      requestId: error.requestId,
    });
  }

  const disposition = response.headers.get('content-disposition') ?? '';
  const match = disposition.match(/filename="([^"]+)"/i);
  return {
    blob: await response.blob(),
    filename: match?.[1] ?? 'leadscope-download',
  };
}

export const api = {
  get: <T>(path: string, init?: RequestInit) => request<T>(path, { ...init, method: 'GET' }),
  post: <T>(path: string, body?: unknown, init?: RequestInit) =>
    request<T>(path, { ...init, method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  patch: <T>(path: string, body?: unknown, init?: RequestInit) =>
    request<T>(path, { ...init, method: 'PATCH', body: body ? JSON.stringify(body) : undefined }),
  del: <T>(path: string, init?: RequestInit) => request<T>(path, { ...init, method: 'DELETE' }),
  download: downloadFile,
};

export { ApiErrorClass };

export function setAccessToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (token) localStorage.setItem(ACCESS_TOKEN_KEY, token);
  else localStorage.removeItem(ACCESS_TOKEN_KEY);
}

export function getStoredAccessToken(): string | null {
  return getAccessToken();
}
