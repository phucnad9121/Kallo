import { API_BASE } from '../../api/client';

export type VideoStatus = 'waiting' | 'active' | 'ended' | 'expired';

export interface VideoCall {
  id: string;
  created_by: string;
  guest_name?: string;
  status: VideoStatus;
  end_reason?: string;
  agent_present: boolean;
  guest_present: boolean;
  invite_expires_at: string;
  created_at: string;
  started_at?: string;
  ended_at?: string;
  duration: number;
}

export interface VideoJoin {
  url: string;
  token: string;
}

export const isLive = (c: { status: VideoStatus }) => c.status === 'waiting' || c.status === 'active';

export const STATUS: Record<VideoStatus, { label: string; tone: 'success' | 'warning' | 'neutral' }> = {
  waiting: { label: 'Đang chờ', tone: 'warning' },
  active: { label: 'Đang gọi', tone: 'success' },
  ended: { label: 'Đã kết thúc', tone: 'neutral' },
  expired: { label: 'Link hết hạn', tone: 'neutral' },
};

export const END_REASON: Record<string, string> = {
  hangup: 'Bấm kết thúc',
  cancelled: 'Hủy trước khi gặp khách',
  empty: 'Hai bên đã rời',
  max_duration: 'Quá 120 phút',
  server_lost: 'Mất máy chủ video',
};

export function clock(sec: number): string {
  const h = Math.floor(sec / 3600);
  const rest = [Math.floor((sec % 3600) / 60), sec % 60].map((n) => String(n).padStart(2, '0')).join(':');
  return h ? `${h}:${rest}` : rest;
}

// Mã HTTP trong lỗi của apiFetch / joinAsGuest ("HTTP 410: ...").
const httpCode = (e: unknown) => Number(/^HTTP (\d+)/.exec(e instanceof Error ? e.message : '')?.[1] || 0);

// Lỗi do giao diện tự đặt, nội dung hiện nguyên văn cho người dùng.
export class NoticeError extends Error {}

export function videoError(e: unknown): string {
  if (e instanceof NoticeError) return e.message;
  switch (httpCode(e)) {
    case 400: return 'Link mời không đúng. Hãy kiểm tra lại link đã nhận.';
    case 403: return 'Chỉ người tạo cuộc gọi mới vào được phòng này.';
    case 404: return 'Không tìm thấy cuộc gọi. Link có thể đã bị sai.';
    case 409: return 'Bạn đang ở trong một phòng video khác. Hãy rời phòng đó trước.';
    case 410: return 'Cuộc gọi đã kết thúc hoặc link đã hết hạn.';
    case 429: return 'Đang có quá nhiều cuộc gọi video. Hãy thử lại sau ít phút.';
    case 503: return 'Máy chủ video chưa hoạt động. Hãy thử lại sau.';
    default: return 'Không kết nối được cuộc gọi. Hãy kiểm tra mạng rồi thử lại.';
  }
}

export const isFinal = (e: unknown) => [400, 404, 410].includes(httpCode(e));

// Khách không đăng nhập: không dùng apiFetch vì hàm đó gửi token nhân viên và chuyển về trang đăng nhập.
export async function joinAsGuest(invite: string, name: string): Promise<VideoJoin> {
  const res = await fetch(`${API_BASE}/video/guest/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ invite, name }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  return (await res.json()) as VideoJoin;
}

// Backend chỉ trả link mời một lần, nên giữ trong phiên của tab để nhân viên sao chép lại được.
export const LINK_PREFIX = 'kallo_video_link_';
export const saveLink = (id: string, url: string) => sessionStorage.setItem(LINK_PREFIX + id, url);
export const getLink = (id: string) => sessionStorage.getItem(LINK_PREFIX + id) || '';

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false; // trang không chạy HTTPS hoặc bị chặn quyền: người dùng tự chọn và sao chép
  }
}
