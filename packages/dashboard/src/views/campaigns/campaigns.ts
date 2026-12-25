// Kiểu dữ liệu và tiện ích dùng chung cho màn hình chiến dịch gọi ra.
export interface CampaignStats {
  total: number; pending: number; in_progress: number; answered: number; callback: number;
  unreachable: number; blocked: number; dialed: number; connected: number; dials: number;
}
export interface Campaign {
  id: string; name: string; status: 'paused' | 'running' | 'completed'; agents: string[]; weekdays: number[];
  start_time: string; end_time: string; max_attempts: number; retry_minutes: number; wrap_up_seconds: number;
  in_hours: boolean; stats: CampaignStats;
}
export interface CampaignContact {
  id: string; campaign_id: string; phone: string; name: string; note: string; status: string; attempts: number;
  dials: number; next_at: string; agent?: string; linked_id?: string; last_result?: string; last_dial_at?: string;
  connected_at?: string; billsec: number; outcome?: string; outcome_note?: string;
}
export type ImportRow = { phone: string; name: string; note: string };
type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export const CONTACT_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: 'Chờ gọi', tone: 'neutral' },
  ringing: { label: 'Đang gọi nhân viên', tone: 'warning' },
  dialing: { label: 'Đang gọi khách', tone: 'warning' },
  answered: { label: 'Đã xong', tone: 'success' },
  callback: { label: 'Hẹn gọi lại', tone: 'warning' },
  unreachable: { label: 'Không liên lạc được', tone: 'danger' },
  blocked: { label: 'Không gọi', tone: 'danger' },
};
export const RESULT: Record<string, string> = {
  ANSWERED: 'Khách nghe máy', NO_ANSWER: 'Khách không nghe', BUSY: 'Máy bận', FAILED: 'Không kết nối được',
  AGENT_NO_ANSWER: 'Nhân viên không nhấc máy', ORIGINATE_ERROR: 'Tổng đài từ chối lệnh gọi',
  BLACKLIST: 'Nằm trong danh sách không gọi', UNKNOWN: 'Mất tín hiệu, chưa rõ kết quả', CHECK_ERROR: 'Lỗi hệ thống, sẽ thử lại',
};
export const OUTCOME: Record<string, string> = {
  success: 'Thành công', refused: 'Từ chối', callback: 'Hẹn gọi lại', wrong_number: 'Sai số', dnc: 'Yêu cầu không gọi nữa',
};
export const WEEKDAYS = [[1, 'T2'], [2, 'T3'], [3, 'T4'], [4, 'T5'], [5, 'T6'], [6, 'T7'], [0, 'CN']] as const;

const ERROR_VI: Record<string, string> = {
  'name must have 1-100 characters': 'Tên chiến dịch từ 1 đến 100 ký tự',
  'start_time must be before end_time (HH:MM)': 'Giờ bắt đầu phải trước giờ kết thúc',
  'max_attempts must be 1-10': 'Số lần thử từ 1 đến 10',
  'retry_minutes must be 1-10080': 'Thời gian chờ gọi lại từ 1 phút đến 7 ngày',
  'wrap_up_seconds must be 0-600': 'Thời gian nghỉ giữa hai cuộc từ 0 đến 600 giây',
  'weekdays is required': 'Chọn ít nhất một ngày gọi',
  'agents is required': 'Chọn ít nhất một nhân viên',
  'campaign has no contact left to call': 'Không còn khách nào để gọi, hãy thêm khách',
  'pause the campaign and wait for calls to finish': 'Tạm dừng và chờ các cuộc đang gọi kết thúc rồi mới xóa',
  'callback_at must be in the next 6 months': 'Giờ hẹn phải ở tương lai, trong vòng 6 tháng',
  'contact is being called': 'Khách đang được gọi, kết thúc cuộc gọi rồi ghi kết quả',
};
export function errMsg(e: unknown) {
  const raw = e instanceof Error ? e.message : String(e);
  const key = raw.match(/"error"\s*:\s*"([^"]+)"/)?.[1] || raw;
  return ERROR_VI[key] || key.replace(/^extension (\d+) not found$/, 'Không có máy nhánh $1');
}
export function formatTime(iso?: string) {
  return iso ? new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
}

// Tách một dòng CSV, hỗ trợ ô có dấu ngoặc kép.
function splitRow(line: string): string[] {
  const sep = ['\t', ';', ','].find((s) => line.includes(s));
  if (!sep) return [line];
  const out: string[] = [];
  let cur = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') { cur += '"'; i++; } else quoted = !quoted;
    } else if (ch === sep && !quoted) { out.push(cur); cur = ''; } else cur += ch;
  }
  return [...out, cur];
}
// Mỗi dòng: số điện thoại, tên, ghi chú. Bỏ dòng trống và dòng tiêu đề (cột đầu không có chữ số).
export function parseContacts(text: string): ImportRow[] {
  return text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim()).map((l) => splitRow(l).map((x) => x.trim()))
    .filter((c, i) => i > 0 || /\d/.test(c[0]))
    .map(([phone = '', name = '', ...note]) => ({ phone, name, note: note.filter(Boolean).join(', ') }));
}
