<template>
  <div class="space-y-6">
    <p v-if="report.truncated" class="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-stone-800">
      <i class="fa-solid fa-triangle-exclamation text-amber-600 mr-2"></i>Khoảng thời gian này có nhiều hơn {{ report.max_considered.toLocaleString('vi-VN') }} cuộc, số liệu chỉ tính phần mới nhất. Hãy chọn khoảng ngắn hơn.
    </p>

    <div class="tile-grid xl:grid-cols-4">
      <button v-for="t in tiles" :key="t.label" type="button" class="text-left rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" @click="$emit('drill', t.filter)">
        <MetricTile :label="t.label" :value="t.value" :hint="t.hint" :icon="t.icon" :hero="t.hero" class="hover:border-stone-400" />
      </button>
    </div>

    <div class="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <ChartContainer class="xl:col-span-8" title="Cuộc gọi đã phân tích theo ngày" subtitle="Bấm vào cột để xem các cuộc trong ngày" icon="fa-solid fa-chart-column" :empty="!report.days.length" empty-icon="fa-solid fa-chart-column">
        <template #legend>
          <span class="inline-flex items-center gap-2"><span class="w-3 h-3 rounded-sm bg-stone-400"></span>Không có cảnh báo</span>
          <span class="inline-flex items-center gap-2"><span class="w-3 h-3 rounded-sm bg-amber-600"></span>Có cảnh báo</span>
        </template>
        <DailyCallsChart :days="days" @pick="$emit('drill', { from: $event, to: $event, status: 'done' })" />
      </ChartContainer>

      <BaseCard class="xl:col-span-4" title="Cảm xúc khách" icon="fa-solid fa-face-smile">
        <ul class="space-y-3">
          <li v-for="s in sentiments" :key="s.key">
            <button type="button" class="w-full flex items-center justify-between rounded-xl border border-stone-200 px-4 py-3 text-sm hover:border-stone-400 disabled:opacity-60" :disabled="!s.count" @click="$emit('drill', { sentiment: s.key })">
              <BaseBadge :tone="s.look.tone" :icon="s.look.icon">{{ s.look.label }}</BaseBadge>
              <span class="text-stone-500"><b class="font-mono text-base text-stone-900">{{ s.count }}</b> cuộc ({{ s.pct }}%)</span>
            </button>
          </li>
        </ul>
      </BaseCard>

      <BaseCard class="xl:col-span-6" title="Khách hay hỏi về" icon="fa-solid fa-tags">
        <RankedBars v-if="report.topics.length" :rows="report.topics" @pick="$emit('drill', { topic: $event })" />
        <EmptyState v-else icon="fa-solid fa-tags" title="Chưa có chủ đề" />
      </BaseCard>
      <BaseCard class="xl:col-span-6" title="Cảnh báo thường gặp" icon="fa-solid fa-triangle-exclamation">
        <RankedBars v-if="report.alerts.length" :rows="report.alerts" tone="warning" @pick="$emit('drill', { alert: $event })" />
        <EmptyState v-else icon="fa-solid fa-circle-check" title="Không có cảnh báo nào" />
      </BaseCard>

      <BaseCard class="xl:col-span-7" title="Kết quả theo tiêu chí" subtitle="Tiêu chí hay chưa đạt nhất nằm trên cùng" icon="fa-solid fa-clipboard-check">
        <div v-if="report.criteria.length" class="overflow-x-auto">
          <table class="w-full text-sm text-left">
            <thead class="text-xs text-stone-500">
              <tr><th class="pb-2 font-medium">Tiêu chí</th><th v-for="r in RESULTS" :key="r" class="pb-2 pl-3 font-medium text-right whitespace-nowrap">{{ resultLook(r).label }}</th></tr>
            </thead>
            <tbody>
              <tr v-for="c in report.criteria" :key="c.key" class="border-t border-stone-100">
                <td class="py-2.5 text-stone-800">{{ c.label }}</td>
                <td v-for="r in RESULTS" :key="r" class="py-2.5 pl-3 text-right font-mono">
                  <button v-if="c[r]" type="button" class="font-semibold text-stone-900 underline decoration-stone-300 underline-offset-4 hover:text-accent-ink" @click="$emit('drill', { criterion: c.key, result: r })">{{ c[r] }}</button>
                  <span v-else class="text-stone-400">0</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <EmptyState v-else icon="fa-solid fa-clipboard-check" title="Chưa có kết quả chấm" />
      </BaseCard>

      <BaseCard class="xl:col-span-5" title="Theo nhân viên" subtitle="Điểm AI chỉ để tham khảo" icon="fa-solid fa-headset">
        <div v-if="report.agents.length" class="overflow-x-auto">
          <table class="w-full text-sm text-left">
            <thead class="text-xs text-stone-500">
              <tr><th class="pb-2 font-medium">Nhân viên</th><th class="pb-2 pl-3 font-medium text-right">Cuộc</th><th class="pb-2 pl-3 font-medium text-right">Cảnh báo</th><th class="pb-2 pl-3 font-medium text-right">Điểm</th></tr>
            </thead>
            <tbody>
              <tr v-for="g in report.agents" :key="g.agent_id" class="border-t border-stone-100">
                <td class="py-2.5">
                  <button v-if="g.agent_id" type="button" class="text-left font-medium text-stone-900 underline decoration-stone-300 underline-offset-4 hover:text-accent-ink" @click="$emit('drill', { agent_id: g.agent_id, status: 'done' })">{{ agentName(g.agent_id) }}</button>
                  <span v-else class="text-stone-500">Chưa rõ</span>
                </td>
                <td class="py-2.5 pl-3 text-right font-mono">{{ g.total }}</td>
                <td class="py-2.5 pl-3 text-right font-mono">
                  <button v-if="g.agent_id && g.alerts" type="button" class="underline decoration-stone-300 underline-offset-4 hover:text-accent-ink" @click="$emit('drill', { agent_id: g.agent_id, alert: ANY_ALERT })">{{ g.alerts }}</button>
                  <span v-else>{{ g.alerts }}</span>
                </td>
                <td class="py-2.5 pl-3 text-right font-mono">{{ g.score ?? '--' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <EmptyState v-else icon="fa-solid fa-headset" title="Chưa có dữ liệu" />
      </BaseCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { AIReport, ReportDay } from '../../api/ai';
import { agentName } from '../../composables/useAgentNames';
import BaseBadge from '../ui/BaseBadge.vue';
import BaseCard from '../ui/BaseCard.vue';
import ChartContainer from '../ui/ChartContainer.vue';
import EmptyState from '../ui/EmptyState.vue';
import MetricTile from '../ui/MetricTile.vue';
import DailyCallsChart from './DailyCallsChart.vue';
import RankedBars from './RankedBars.vue';
import { ANY_ALERT, type InsightFilter } from './filter';
import { resultLook, sentimentLook } from './labels';

const props = defineProps<{ report: AIReport; from: string; to: string }>();
defineEmits<{ drill: [f: InsightFilter] }>();

const RESULTS = ['pass', 'fail', 'insufficient_data'] as const;

const tiles = computed<{ label: string; value: string | number; hint: string; icon: string; hero?: boolean; filter: InsightFilter }[]>(() => {
  const r = props.report;
  return [
    { label: 'Đã phân tích', value: r.done, hint: r.running ? `${r.running} cuộc đang chờ` : `Trên ${r.total} cuộc`, icon: 'fa-solid fa-wand-magic-sparkles', hero: true, filter: { status: 'done' } },
    { label: 'Có cảnh báo', value: r.with_alerts, hint: 'Nên nghe lại trước', icon: 'fa-solid fa-triangle-exclamation', filter: { alert: ANY_ALERT } },
    { label: 'Chờ xác nhận', value: r.needs_review, hint: 'Có giá trị AI chưa chắc', icon: 'fa-solid fa-user-check', filter: { needs_review: 'true' } },
    { label: 'Phân tích lỗi', value: r.failed, hint: r.failed ? 'Bấm để xem lý do' : 'Mọi cuộc đều ổn', icon: 'fa-solid fa-circle-exclamation', filter: { status: 'failed' } },
  ];
});

const sentiments = computed(() => {
  const all = Object.values(props.report.sentiment).reduce((a, b) => a + b, 0);
  return ['negative', 'neutral', 'positive'].map((key) => {
    const count = props.report.sentiment[key] ?? 0;
    return { key, count, look: sentimentLook(key), pct: all ? Math.round((count / all) * 100) : 0 };
  });
});

// API chỉ trả ngày có cuộc gọi; điền ngày trống để trục thời gian không bị nhảy cóc.
const days = computed<ReportDay[]>(() => {
  const have = new Map(props.report.days.map((d) => [d.date, d]));
  const out: ReportDay[] = [];
  for (let t = Date.parse(props.from); t <= Date.parse(props.to) && out.length < 400; t += 86_400_000) {
    const date = new Date(t).toISOString().slice(0, 10);
    out.push(have.get(date) ?? { date, total: 0, negative: 0, alerts: 0 });
  }
  return out;
});
</script>
