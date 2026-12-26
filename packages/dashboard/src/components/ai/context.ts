import { inject, provide, type InjectionKey } from 'vue';
import type { Segment } from '../../api/ai';

// Cho các khối kết luận tua tới câu làm bằng chứng mà không phải chuyền qua từng tầng component.
export interface InsightContext {
  segment: (id: string) => Segment | undefined;
  open: (id: string) => void;
}
const KEY: InjectionKey<InsightContext> = Symbol('insight');

export const provideInsight = (ctx: InsightContext) => provide(KEY, ctx);
export const useInsight = () => inject(KEY)!;
