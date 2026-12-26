<template>
  <BaseCard no-padding>
    <ul v-if="rows.length" class="divide-y divide-stone-100">
      <li v-for="r in rows" :key="r.analysis_id">
        <RouterLink :to="link(r)" class="flex flex-wrap sm:flex-nowrap items-start gap-x-4 gap-y-2 px-4 sm:px-6 py-4 hover:bg-stone-50 focus:outline-none focus-visible:bg-stone-100">
          <div class="order-1 flex-1 sm:flex-none sm:w-36 text-[13px] text-stone-600">
            <div class="font-medium text-stone-900">{{ dateTime(r.occurred_at) }}</div>
            <div>{{ sourceLabel(r.source) }}{{ r.duration_sec ? `, ${clock(r.duration_sec)}` : '' }}</div>
            <div v-if="r.agent_id">{{ agentName(r.agent_id) }}</div>
          </div>
          <div class="order-3 sm:order-2 min-w-0 basis-full sm:basis-0 flex-1 text-sm text-stone-800">
            <p class="line-clamp-2 leading-relaxed">{{ headline(r) }}</p>
            <div class="mt-2 flex flex-wrap gap-1.5">
              <BaseBadge v-if="r.status !== 'done'" :tone="statusLook(r.status).tone" :icon="statusLook(r.status).icon">{{ statusLook(r.status).label }}</BaseBadge>
              <BaseBadge v-for="t in alertLabels(r)" :key="t" tone="warning" icon="fa-solid fa-triangle-exclamation">{{ t }}</BaseBadge>
              <BaseBadge v-if="r.pending_review" tone="warning" icon="fa-solid fa-user-check">{{ r.pending_review }} giá trị chờ xác nhận</BaseBadge>
              <BaseBadge v-if="r.sentiment" :tone="sentimentLook(r.sentiment).tone" :icon="sentimentLook(r.sentiment).icon">{{ sentimentLook(r.sentiment).label }}</BaseBadge>
            </div>
          </div>
          <div class="order-2 sm:order-3 w-16 shrink-0 text-right font-mono text-sm text-stone-900">
            <template v-if="r.status === 'done'"><b>{{ r.score ?? '--' }}</b><span class="text-stone-500">/10</span></template>
          </div>
        </RouterLink>
      </li>
    </ul>
    <EmptyState v-else class="py-14" icon="fa-solid fa-magnifying-glass" title="Không có cuộc nào khớp bộ lọc" description="Bỏ bớt điều kiện lọc hoặc chọn khoảng thời gian dài hơn." />
    <div v-if="pages > 1" class="flex items-center justify-between border-t border-stone-100 px-6 py-3 text-[13px] text-stone-600">
      <span>Trang {{ page }} / {{ pages }}</span>
      <div class="flex gap-2">
        <BaseButton variant="secondary" size="sm" :disabled="page <= 1" @click="$emit('page', page - 1)">Trước</BaseButton>
        <BaseButton variant="secondary" size="sm" :disabled="page >= pages" @click="$emit('page', page + 1)">Sau</BaseButton>
      </div>
    </div>
  </BaseCard>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import type { AnalysisRow } from '../../api/ai';
import BaseBadge from '../ui/BaseBadge.vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseCard from '../ui/BaseCard.vue';
import EmptyState from '../ui/EmptyState.vue';
import { agentName } from '../../composables/useAgentNames';
import { clock, dateTime, failureText, sentimentLook, sourceLabel, statusLook } from './labels';

const props = defineProps<{ rows: AnalysisRow[]; total: number; page: number; pageSize: number }>();
defineEmits<{ page: [n: number] }>();

const pages = computed(() => Math.ceil(props.total / props.pageSize));
const link = (r: AnalysisRow) =>
  r.call_id ? { name: 'call-detail', params: { id: r.call_id } } : { name: 'insight-detail', params: { id: r.analysis_id } };
const alertLabels = (r: AnalysisRow) => [...new Set(r.alerts.map((a) => a.label))];

function headline(r: AnalysisRow): string {
  if (r.status === 'failed') return failureText(r);
  if (r.status !== 'done') return 'Kết quả sẽ có sau ít phút.';
  return r.summary.map((s) => s.text).join(' ') || r.customer_intent || 'Cuộc gọi không đủ nội dung để tóm tắt.';
}
</script>
