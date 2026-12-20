import { createApiClient } from '../../../shared/contracts/api-client.gen';

export const API_BASE =
  (import.meta as any).env?.VITE_API_BASE || '/api/v1';

export const WS_BASE =
  (import.meta as any).env?.VITE_WS_BASE || `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws`;

export function getStoredToken(): string | null {
  return localStorage.getItem('kallo_token');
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
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
