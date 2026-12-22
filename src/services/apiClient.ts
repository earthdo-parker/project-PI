const ENV_API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';

function isLocalhost(): boolean {
  if (typeof window === 'undefined') return false;
  const h = window.location.hostname;
  return h === 'localhost' || h === '127.0.0.1';
}

/**
 * Resolve API base URL safely:
 * - If VITE_API_BASE_URL is explicitly configured, always use it.
 * - On localhost/127.0.0.1 development, default to local Laravel API.
 * - On production static hosting (e.g., GitHub Pages) without VITE_API_BASE_URL,
 *   return empty string so the app NEVER fires doomed requests to localhost.
 */
const API_BASE_URL = ENV_API_BASE_URL || (isLocalhost() ? 'http://127.0.0.1:8000/api' : '');
const TOKEN_KEY = 'medicheck.auth.token.v1';

export function isBackendConfigured(): boolean {
  return API_BASE_URL.length > 0;
}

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
  if (!API_BASE_URL) {
    throw new ApiError(
      'URL backend API produksi belum dikonfigurasi (VITE_API_BASE_URL). Hasil OCR lokal tetap dipertahankan.',
      0,
    );
  }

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
      'Tidak dapat terhubung ke server backend MediCheck. Pastikan server API aktif atau lanjutkan dengan pengisian manual.',
      0,
    );
  }

  const payload = (await response.json().catch(() => null)) as
    | {
        success?: boolean;
        message?: string;
        data?: T;
        errors?: Record<string, string[]>;
        meta?: Record<string, unknown>;
      }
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
