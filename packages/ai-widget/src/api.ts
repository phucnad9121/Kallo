// Gọi API Kallo bằng token ngắn hạn do máy chủ của web tích hợp cấp. Khóa API không bao giờ xuống trình duyệt.

export interface Segment {
  id: string;
  start: number;
  end: number;
  speaker: string;
  text: string;
  low_confidence: boolean;
}
export interface Entity {
  id: string;
  type: string;
  value: string;
  unit?: string;
  status: string;
  reason?: string;
  evidence: string[];
  original_value?: string;
}
export interface Insight {
  schema_version: number;
  analysis_id: string;
  external_ref?: string;
  call_id?: string;
  status: 'pending' | 'processing' | 'done' | 'failed';
  has_audio: boolean;
  segments: Segment[];
  summary: { text: string; evidence: string[]; needs_review?: boolean }[];
  customer_intent?: string;
  sentiment?: string;
  topics: string[];
  action_items: { text: string; owner?: string; due?: string; evidence: string[] }[];
  entities: Entity[];
  fields: Record<string, { label: string; value: string; evidence: string[] }>;
  scorecard: { key: string; label: string; result: string; reason: string; evidence: string[] }[];
  score: number | null;
  alerts: { label: string; speaker: string; at: number; reason: string; evidence: string[] }[];
}
export interface ReviewPatch {
  entities: { id: string; value?: string }[];
}

export class WidgetError extends Error {}

interface Token {
  token: string;
  can_edit?: boolean;
}

export class InsightClient {
  canEdit = false;
  private token = '';

  private readonly analysisId: string;
  private readonly tokenUrl: string;
  private readonly apiBase: string;

  constructor(analysisId: string, tokenUrl: string, apiBase: string) {
    this.analysisId = analysisId;
    this.tokenUrl = tokenUrl;
    this.apiBase = apiBase;
  }

  get = () => this.json('');
  review = (patch: ReviewPatch) => this.json('/review', { method: 'PATCH', body: JSON.stringify(patch) });

  async audio(): Promise<Blob> {
    return (await this.request('/audio')).blob();
  }

  private async json(path: string, init?: RequestInit): Promise<Insight> {
    return (await this.request(path, init)).json() as Promise<Insight>;
  }

  private async refresh(): Promise<void> {
    const url = new URL(this.tokenUrl, document.baseURI);
    url.searchParams.set('analysis_id', this.analysisId);
    const res = await fetch(url, { credentials: 'include', headers: { Accept: 'application/json' } }).catch(() => null);
    if (!res?.ok) throw new WidgetError(res && [401, 403].includes(res.status) ? 'Bạn không có quyền xem phân tích này.' : 'Không lấy được quyền xem phân tích.');
    const t = (await res.json().catch(() => ({}))) as Token;
    if (!t.token) throw new WidgetError('Không lấy được quyền xem phân tích.');
    this.token = t.token;
    this.canEdit = t.can_edit === true;
  }

  private async request(path: string, init: RequestInit = {}): Promise<Response> {
    const fresh = !this.token;
    if (fresh) await this.refresh();
    const send = () =>
      fetch(`${this.apiBase}/ai/analyses/${encodeURIComponent(this.analysisId)}${path}`, {
        ...init,
        headers: { Authorization: `Bearer ${this.token}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
      }).catch(() => {
        throw new WidgetError('Không kết nối được máy chủ phân tích.');
      });
    let res = await send();
    if (res.status === 401 && !fresh) {
      await this.refresh(); // token hết hạn trong lúc mở trang
      res = await send();
    }
    if (res.ok) return res;
    if (res.status === 404) throw new WidgetError('Không tìm thấy phân tích này.');
    if (res.status === 400) throw new WidgetError('Giá trị chưa đúng định dạng, vui lòng kiểm tra lại.');
    throw new WidgetError([401, 403].includes(res.status) ? 'Bạn không có quyền xem phân tích này.' : 'Máy chủ phân tích đang gặp lỗi.');
  }
}
