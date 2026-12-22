const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://127.0.0.1:8000/api';
const TOKEN_KEY = 'medicheck.auth.token.v1';

export function getAuthToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  meta?: Record<string, unknown>;
}

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<ApiResponse<T>> {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      'Tidak dapat terhubung ke server backend MediCheck. Pastikan server API aktif atau gunakan mode demo lokal.',
      0,
    );
  }

  const payload = (await response.json().catch(() => null)) as
    | { success?: boolean; message?: string; data?: T; errors?: Record<string, string[]>; meta?: Record<string, unknown> }
    | null;

  if (!response.ok) {
    throw new ApiError(
      payload?.message || 'Terjadi kesalahan saat memproses permintaan.',
      response.status,
      payload?.errors,
    );
  }

  return {
    success: payload?.success ?? true,
    message: payload?.message,
    data: (payload?.data ?? payload) as T,
    meta: payload?.meta,
  };
}

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}
