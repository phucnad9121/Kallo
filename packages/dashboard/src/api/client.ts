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

const ERROR_VI: Record<string, string> = {
  'invalid credentials': 'Email hoặc mật khẩu không đúng.',
  'too many login attempts': 'Đăng nhập sai quá nhiều lần. Hãy đợi ít phút rồi thử lại.',
  'number is required': 'Hãy nhập số máy nhánh.',
  'number must match 1XX (100-199)': 'Số máy nhánh phải từ 100 đến 199.',
  'extension already exists': 'Số máy nhánh này đã có.',
  'extension not found': 'Không tìm thấy máy nhánh.',
  'extension is required': 'Hãy nhập số máy nhánh.',
  'extension must be 2-6 digits': 'Số máy nhánh chưa đúng, hãy kiểm tra lại.',
  'no extension assigned to this agent': 'Tài khoản của bạn chưa được gán máy nhánh. Hãy nhờ quản trị viên gán ở mục Nhân viên.',
  'agent may only use own extension': 'Bạn chỉ dùng được máy nhánh đã gán cho mình.',
  'voice token requires asterisk connection': 'Tổng đài chưa sẵn sàng, hãy thử lại sau ít phút.',
  'sync voice token to asterisk failed': 'Tổng đài chưa sẵn sàng, hãy thử lại sau ít phút.',
  'customer phone already exists': 'Số này đã có trong danh bạ.',
  'customer not found': 'Khách này vừa bị xóa, hãy tải lại trang.',
  'number must have 2-15 digits': 'Số điện thoại chỉ gồm 2 đến 15 chữ số.',
  'queue already exists': 'Tên hàng đợi này đã có.',
  'queue not found': 'Không tìm thấy hàng đợi, hãy làm mới danh sách.',
  "name must be lowercase letters, digits, '-' or '_' (max 32)": 'Tên hàng đợi chỉ gồm chữ thường không dấu, số, dấu - hoặc _ (tối đa 32 ký tự).',
};

// Đổi lỗi của apiFetch / api ("HTTP 401: {...}") thành câu người dùng hiểu được.
export function errorText(e: unknown): string {
  const [, status, body] = /^HTTP (\d+): ([\s\S]*)$/.exec(e instanceof Error ? e.message : '') || [];
  let key = '';
  try { key = JSON.parse(body).error || ''; } catch { /* máy chủ trả về không phải JSON */ }
  if (ERROR_VI[key]) return ERROR_VI[key];
  // Asterisk chỉ cho nghỉ những máy đang nằm trong một hàng đợi.
  if (key.startsWith('sync queue pause failed') && key.includes('Interface not found')) return 'Máy nhánh này chưa thuộc hàng đợi nào. Hãy nhờ quản trị viên thêm ở mục Nhóm & Hàng đợi.';
  switch (Number(status || 0)) {
    case 0: return 'Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.';
    case 400: return 'Thông tin chưa hợp lệ, hãy kiểm tra lại các ô vừa nhập.';
    case 401: return 'Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.';
    case 403: return 'Tài khoản của bạn không có quyền làm việc này.';
    case 404: return 'Không tìm thấy dữ liệu, hãy làm mới trang.';
    case 409: return 'Dữ liệu bị trùng hoặc vừa được người khác thay đổi.';
    case 429: return 'Thao tác quá nhanh, hãy đợi ít phút rồi thử lại.';
    default: return 'Máy chủ đang gặp lỗi, hãy thử lại sau.';
  }
}
