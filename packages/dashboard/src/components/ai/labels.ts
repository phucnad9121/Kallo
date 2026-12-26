// Nhãn, màu và cách hiển thị dùng chung cho mọi màn hình AI.
import type { Analysis, AnalysisStatus, CriterionResult, Entity } from '../../api/ai';

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';
interface Look {
  label: string;
  tone: Tone;
  icon: string;
}
const unknown = (label: string): Look => ({ label, tone: 'neutral', icon: 'fa-solid fa-circle-question' });

const STATUS: Record<AnalysisStatus, Look> = {
  pending: { label: 'Đang chờ', tone: 'neutral', icon: 'fa-solid fa-hourglass-half' },
  processing: { label: 'Đang phân tích', tone: 'info', icon: 'fa-solid fa-spinner fa-spin' },
  done: { label: 'Đã xong', tone: 'success', icon: 'fa-solid fa-circle-check' },
  failed: { label: 'Gặp lỗi', tone: 'danger', icon: 'fa-solid fa-circle-exclamation' },
};
export const statusLook = (s: string) => STATUS[s as AnalysisStatus] ?? unknown(s);

const SENTIMENT: Record<string, Look> = {
  positive: { label: 'Tích cực', tone: 'success', icon: 'fa-solid fa-face-smile' },
  neutral: { label: 'Trung tính', tone: 'neutral', icon: 'fa-solid fa-face-meh' },
  negative: { label: 'Tiêu cực', tone: 'danger', icon: 'fa-solid fa-face-frown' },
};
export const sentimentLook = (s?: string) => SENTIMENT[s || ''] ?? unknown('Chưa rõ');

const RESULT: Record<CriterionResult, Look> = {
  pass: { label: 'Đạt', tone: 'success', icon: 'fa-solid fa-check' },
  fail: { label: 'Chưa đạt', tone: 'danger', icon: 'fa-solid fa-xmark' },
  insufficient_data: { label: 'Chưa đủ dữ liệu', tone: 'neutral', icon: 'fa-solid fa-minus' },
};
export const resultLook = (r: string) => RESULT[r as CriterionResult] ?? unknown(r);

const ENTITY_STATUS: Record<Entity['status'], Look> = {
  verified: { label: 'Khớp', tone: 'success', icon: 'fa-solid fa-check' },
  needs_review: { label: 'Cần xác nhận', tone: 'warning', icon: 'fa-solid fa-triangle-exclamation' },
  confirmed_by_user: { label: 'Đã xác nhận', tone: 'success', icon: 'fa-solid fa-user-check' },
};
export const entityStatusLook = (s: Entity['status']) => ENTITY_STATUS[s] ?? unknown(s);

const ENTITY_TYPE: Record<string, { label: string; icon: string }> = {
  phone: { label: 'Số điện thoại', icon: 'fa-solid fa-phone' },
  money: { label: 'Số tiền', icon: 'fa-solid fa-money-bill-wave' },
  datetime: { label: 'Ngày giờ', icon: 'fa-solid fa-calendar-day' },
  name: { label: 'Tên', icon: 'fa-solid fa-user' },
  email: { label: 'Email', icon: 'fa-solid fa-envelope' },
  id_number: { label: 'Số giấy tờ', icon: 'fa-solid fa-id-card' },
  card: { label: 'Số thẻ', icon: 'fa-solid fa-credit-card' },
  number: { label: 'Con số khác', icon: 'fa-solid fa-hashtag' },
};
export const entityType = (t: string) => ENTITY_TYPE[t] ?? { label: t, icon: 'fa-solid fa-tag' };

export const speakerLabel = (s?: string) => (s === 'agent' ? 'Nhân viên' : s === 'customer' ? 'Khách' : 'Người nói');

const SOURCE: Record<string, string> = { call: 'Cuộc gọi', upload: 'File ghi âm', transcript: 'Bản chữ' };
export const sourceLabel = (s: string) => SOURCE[s] ?? s;

const FAILURE: Record<string, string> = {
  ai_disabled: 'Phân tích AI đang tắt cho doanh nghiệp này.',
  budget_exceeded: 'Đã dùng hết hạn mức chi phí AI của tháng. Tăng hạn mức trong Quản trị > Kallo AI rồi thử lại.',
  audio_missing: 'File ghi âm bị thiếu hoặc rỗng.',
  unsupported_audio: 'Định dạng file ghi âm không được hỗ trợ.',
  provider_error: 'Dịch vụ AI không xử lý được cuộc gọi này. Hãy thử lại sau ít phút.',
};
export const failureText = (a: Pick<Analysis, 'error_code'>) => FAILURE[a.error_code || ''] ?? 'Phân tích không hoàn tất. Hãy thử lại.';

export function clock(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const p = (n: number) => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}` : `${p(Math.floor(s / 60))}:${p(s % 60)}`;
}

export function dateText(v: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?/.exec(v);
  return m ? `${m[4] ? `${m[4]} ` : ''}${m[3]}/${m[2]}/${m[1]}` : v;
}

export function entityValue(e: Pick<Entity, 'type' | 'unit'>, value: string): string {
  if (e.type === 'money' && /^\d+$/.test(value)) return `${Number(value).toLocaleString('vi-VN')} ${e.unit === 'VND' || !e.unit ? 'đ' : e.unit}`;
  return e.type === 'datetime' ? dateText(value) : value;
}

export const dateTime = (iso: string) => new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });

export const AREA =
  'w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/15';
export const FIELD =
  'rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/15';
