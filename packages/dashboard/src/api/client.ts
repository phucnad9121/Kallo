import { createApiClient } from '../../../shared/contracts/api-client.gen';

export const API_BASE =
  (import.meta as any).env?.VITE_API_BASE || '/api/v1';

export const WS_BASE =
  (import.meta as any).env?.VITE_WS_BASE || `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws`;

export function getStoredToken(): string | null {
  return localStorage.getItem('kallo_token');
}

// Đọc trường exp của JWT; token hỏng coi như hết hạn.
export function isTokenExpired(token: string): boolean {
  try {
    const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(b64));
    return typeof exp !== 'number' || Date.now() / 1000 > exp;
  } catch {
    return true;
  }
}

// Phiên hết hạn/không hợp lệ: xoá thông tin đăng nhập và quay về trang login.
export function handleUnauthorized() {
  ['kallo_token', 'kallo_role', 'kallo_email'].forEach((k) => localStorage.removeItem(k));
  if (!location.pathname.endsWith('/login')) location.assign(`${import.meta.env.BASE_URL}login`);
}

export const api = createApiClient({
  baseUrl: API_BASE,
  getToken: getStoredToken,
});

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string>) || {}),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (res.status === 401 && token) handleUnauthorized();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
