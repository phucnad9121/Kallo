<template>
  <section class="rounded-2xl border border-amber-200 bg-amber-50/70 p-5" aria-label="Cảnh báo">
    <h2 class="text-[15px] font-semibold text-stone-900 flex items-center gap-2">
      <i class="fa-solid fa-triangle-exclamation text-amber-600"></i>Có {{ alerts.length }} điểm cần chú ý
    </h2>
    <ul class="mt-3 space-y-3">
      <li v-for="(a, i) in alerts" :key="i" class="text-sm text-stone-800">
        <span class="font-semibold">{{ a.label }}</span>
        <span class="text-stone-600"> ({{ speakerLabel(a.speaker) }}, {{ clock(a.at) }})</span>
        <p class="mt-0.5 leading-relaxed">{{ a.reason }} <EvidenceLinks :ids="a.evidence" /></p>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import type { Alert } from '../../api/ai';
import EvidenceLinks from './EvidenceLinks.vue';
import { clock, speakerLabel } from './labels';

defineProps<{ alerts: Alert[] }>();
</script>
