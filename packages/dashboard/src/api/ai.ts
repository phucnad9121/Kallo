// Lớp gọi API của Kallo AI. Mọi màn hình AI chỉ đi qua file này.
import { API_BASE, apiFetch, getStoredToken } from './client';

export type AnalysisStatus = 'pending' | 'processing' | 'done' | 'failed';
export type Speaker = 'agent' | 'customer' | 'unknown';
export type CriterionResult = 'pass' | 'fail' | 'insufficient_data';

export interface Segment {
  id: string;
  start: number;
  end: number;
  speaker: Speaker;
  channel: string;
  text: string;
  low_confidence: boolean;
  original_text?: string;
}
export interface Statement {
  text: string;
  evidence: string[];
  needs_review?: boolean;
}
export interface ActionItem {
  text: string;
  owner?: string;
  due?: string;
  evidence: string[];
}
export interface Entity {
  id: string;
  type: string;
  value: string;
  unit?: string;
  status: 'verified' | 'needs_review' | 'confirmed_by_user';
  reason?: string;
  evidence: string[];
  sensitive?: boolean;
  original_value?: string;
}
export interface Criterion {
  key: string;
  label: string;
  result: CriterionResult;
  reason: string;
  evidence: string[];
}
export interface Alert {
  type: string;
  label: string;
  speaker: Speaker;
  at: number;
  reason: string;
  evidence: string[];
}
export interface Analysis {
  analysis_id: string;
  external_ref?: string;
  call_id?: string;
  source: string;
  direction?: string;
  agent_id?: string;
  status: AnalysisStatus;
  step?: string;
  error_code?: string;
  error?: string;
  profile: { id: string; version: number };
  duration_sec?: number;
  has_audio: boolean;
  segments: Segment[];
  summary: Statement[];
  customer_intent?: string;
  sentiment?: string;
  topics: string[];
  action_items: ActionItem[];
  entities: Entity[];
  fields: Record<string, { label: string; value: string; evidence: string[]; edited?: boolean }>;
  scorecard: Criterion[];
  score: number | null;
  alerts: Alert[];
  review?: { updated_at: string; updated_by: string; original_summary?: Statement[]; original_action_items?: ActionItem[] };
  occurred_at: string;
}
export type AnalysisRow = Omit<Analysis, 'segments'> & { pending_review: number };

export interface ReviewPatch {
  reset?: boolean;
  summary?: string[];
  action_items?: ActionItem[];
  entities?: { id: string; value?: string }[];
  fields?: Record<string, string>;
  segments?: { id: string; text: string }[];
}

export interface AIReport {
  total: number;
  done: number;
  failed: number;
  running: number;
  needs_review: number;
  with_alerts: number;
  score: number | null;
  scored: number;
  sentiment: Record<string, number>;
  topics: { key: string; label: string; count: number }[];
  alerts: { key: string; label: string; count: number }[];
  criteria: { key: string; label: string; pass: number; fail: number; insufficient_data: number }[];
  agents: { agent_id: string; total: number; negative: number; alerts: number; score: number | null }[];
  days: ReportDay[];
  truncated: boolean;
  max_considered: number;
}
export interface ReportDay {
  date: string;
  total: number;
  negative: number;
  alerts: number;
}

export interface ProfileItem {
  key: string;
  label: string;
  description?: string;
  speaker?: string;
}
export interface Profile {
  id: string;
  name: string;
  version: number;
  is_default: boolean;
  vocabulary: string[];
  fields: ProfileItem[];
  criteria: ProfileItem[];
  alerts: ProfileItem[];
  prices: { name: string; amount: number }[];
}
export interface AISettings {
  monthly_budget_usd: number;
  retention_days: number;
  min_duration_sec: number;
  usage: { audio_seconds: number; tokens_in: number; tokens_out: number; cost_usd: number };
  usage_since: string;
}
export interface Privacy {
  recording_notice: boolean;
  ai_enabled: boolean;
  redact_pii: boolean;
}

export type Query = Record<string, string | undefined>;

function qs(q: Query): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
}
const at = (id: string) => `/ai/analyses/${encodeURIComponent(id)}`;
const send = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const aiApi = {
  getByCall: (callId: string, reveal = false) =>
    apiFetch<Analysis>(`/calls/${encodeURIComponent(callId)}/insight${qs({ reveal: reveal ? 'true' : undefined })}`),
  get: (id: string, reveal = false) => apiFetch<Analysis>(`${at(id)}${qs({ reveal: reveal ? 'true' : undefined })}`),
  analyzeCall: (callId: string) =>
    apiFetch<{ analysis_id: string }>(`/calls/${encodeURIComponent(callId)}/reanalyze`, send('POST')),
  retry: (id: string, body: { from_step?: string; profile?: string }) => apiFetch(`${at(id)}/retry`, send('POST', body)),
  review: (id: string, patch: ReviewPatch, reveal = false) =>
    apiFetch<Analysis>(`${at(id)}/review${qs({ reveal: reveal ? 'true' : undefined })}`, send('PATCH', patch)),
  remove: (id: string) => apiFetch<void>(at(id), send('DELETE')),
  list: (q: Query) => apiFetch<{ items: AnalysisRow[]; total: number; page: number; page_size: number }>(`/ai/analyses${qs(q)}`),
  report: (q: Query) => apiFetch<AIReport>(`/ai/reports${qs({ ...q, tz: String(-new Date().getTimezoneOffset()) })}`),
  profiles: async () => (await apiFetch<{ items: Profile[] }>('/ai/profiles')).items,
  saveProfile: (p: Profile) => apiFetch<Profile>(`/ai/profiles/${encodeURIComponent(p.id)}`, send('PUT', p)),
  deleteProfile: (id: string) => apiFetch<void>(`/ai/profiles/${encodeURIComponent(id)}`, send('DELETE')),
  settings: () => apiFetch<AISettings>('/ai/settings'),
  saveSettings: (s: Pick<AISettings, 'monthly_budget_usd' | 'retention_days' | 'min_duration_sec'>) =>
    apiFetch<AISettings>('/ai/settings', send('PUT', s)),
  privacy: () => apiFetch<Privacy>('/pbx/privacy'),
  savePrivacy: (p: Privacy) => apiFetch<Privacy>('/pbx/privacy', send('PUT', p)),
};

// Thẻ <audio> không gửi được header đăng nhập nên tải file về blob; trả null khi không có ghi âm.
export async function fetchAudio(path: string): Promise<string | null> {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return res.ok ? URL.createObjectURL(await res.blob()) : null;
}

export const callRecordingPath = (callId: string) => `/calls/${encodeURIComponent(callId)}/recording`;
export const analysisAudioPath = (id: string) => `${at(id)}/audio`;

export function httpStatus(e: unknown): number {
  return Number(/^HTTP (\d+)/.exec((e as Error)?.message || '')?.[1] || 0);
}

// Đổi lỗi API thành câu người dùng hiểu được và biết làm gì tiếp.
export function aiErrorMessage(e: unknown): string {
  const text = (e as Error)?.message || '';
  if (text.includes('privacy settings')) return 'Phân tích AI đang tắt. Quản trị viên bật lại trong Quản trị > Kallo AI.';
  if (text.includes('no recording')) return 'Cuộc gọi này không có file ghi âm nên không phân tích được.';
  switch (httpStatus(e)) {
    case 400:
      return `Dữ liệu chưa hợp lệ: ${/"error":"([^"]+)"/.exec(text)?.[1] || 'kiểm tra lại các ô vừa nhập'}`;
    case 403:
      return 'Tài khoản của bạn không có quyền làm việc này.';
    case 404:
      return 'Không tìm thấy phân tích này.';
    case 409:
      return 'Phân tích đang chạy, vui lòng đợi xong rồi thử lại.';
    case 503:
      return 'Máy chủ chưa cấu hình Kallo AI.';
  }
  return 'Không kết nối được máy chủ, vui lòng thử lại.';
}
