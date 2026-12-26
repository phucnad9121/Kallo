// Bộ lọc nằm trên thanh địa chỉ: báo cáo và danh sách dùng chung nên con số bấm vào luôn khớp, và gửi link được.
import type { Query } from '../../api/ai';

export const ANY_ALERT = '*';

const KEYS = ['from', 'to', 'agent_id', 'sentiment', 'topic', 'alert', 'criterion', 'result', 'needs_review', 'status'] as const;
export type InsightFilter = Partial<Record<(typeof KEYS)[number], string>>;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n: number) => String(n).padStart(2, '0');
export const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return localDay(d);
}

export function readFilter(q: Record<string, unknown>): InsightFilter & { from: string; to: string } {
  const f: InsightFilter = {};
  for (const k of KEYS) if (typeof q[k] === 'string' && q[k]) f[k] = q[k] as string;
  const to = DAY.test(f.to ?? '') ? f.to! : localDay(new Date());
  const from = DAY.test(f.from ?? '') ? f.from! : daysAgo(29);
  return { ...f, from: from <= to ? from : to, to };
}

// Ngày theo giờ của người xem đổi sang mốc thời gian API cần; until không bao gồm chính nó.
export function toQuery({ from, to, ...rest }: InsightFilter & { from: string; to: string }): Query {
  const end = new Date(`${to}T00:00:00`);
  end.setDate(end.getDate() + 1);
  return { ...rest, since: new Date(`${from}T00:00:00`).toISOString(), until: end.toISOString() };
}
