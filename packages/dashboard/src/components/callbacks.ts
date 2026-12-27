import { localPhone } from './search';
import { hasNumber } from './ui/disposition';

export interface CallbackItem {
  call_id: string;
  caller: string;
  callee: string;
  disposition: string;
  missed_at: string;
  status: string;
}

export interface MissedGroup {
  key: string;
  caller: string;
  disposition: string;
  last: string;
  ids: string[];
}

// Một người gọi nhỡ nhiều lần chỉ là một việc cần gọi lại. Cuộc giấu số thì không biết ai nên để riêng.
export function groupMissed(items: CallbackItem[]): MissedGroup[] {
  const groups = new Map<string, MissedGroup>();
  for (const c of [...items].sort((a, b) => b.missed_at.localeCompare(a.missed_at))) {
    const key = hasNumber(c.caller) ? localPhone(c.caller) : c.call_id;
    const g = groups.get(key);
    if (g) g.ids.push(c.call_id);
    else groups.set(key, { key, caller: c.caller, disposition: c.disposition, last: c.missed_at, ids: [c.call_id] });
  }
  return [...groups.values()];
}
