<template>
  <BaseCard title="Đánh giá theo tiêu chí" subtitle="Điểm do AI chấm, chỉ để tham khảo" icon="fa-solid fa-clipboard-check">
    <template #actions>
      <span class="font-mono text-2xl font-bold" :class="score === null ? 'text-stone-400' : 'text-accent-ink'">
        {{ score === null ? '--' : score }}<span class="text-sm font-medium text-stone-500">/10</span>
      </span>
    </template>
    <p v-if="score === null" class="text-[13px] text-stone-500 mb-4">Chưa đủ dữ liệu để chấm điểm cuộc gọi này.</p>
    <ul class="divide-y divide-stone-100 -my-3">
      <li v-for="c in scorecard" :key="c.key" class="py-3">
        <div class="flex items-center justify-between gap-3">
          <span class="text-sm font-medium text-stone-900">{{ c.label }}</span>
          <BaseBadge :tone="resultLook(c.result).tone" :icon="resultLook(c.result).icon">{{ resultLook(c.result).label }}</BaseBadge>
        </div>
        <p class="mt-1 text-[13px] text-stone-600 leading-relaxed">{{ c.reason }} <EvidenceLinks :ids="c.evidence" /></p>
      </li>
    </ul>
  </BaseCard>
</template>

<script setup lang="ts">
import type { Criterion } from '../../api/ai';
import BaseBadge from '../ui/BaseBadge.vue';
import BaseCard from '../ui/BaseCard.vue';
import EvidenceLinks from './EvidenceLinks.vue';
import { resultLook } from './labels';

defineProps<{ scorecard: Criterion[]; score: number | null }>();
</script>
