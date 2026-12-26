<template>
  <div>
    <div class="relative h-[220px] pl-9">
      <div v-for="t in ticks" :key="t" class="absolute inset-x-0 flex items-center gap-2 -translate-y-1/2" :style="{ top: `${100 - (t / top) * 100}%` }">
        <span class="w-7 text-right text-[11px] font-mono text-stone-500">{{ t }}</span>
        <span class="flex-1 border-t border-stone-200/80"></span>
      </div>
      <div class="relative h-full flex items-end">
        <button
          v-for="(d, i) in days"
          :key="d.date"
          type="button"
          :disabled="!d.total"
          :aria-label="`${dateText(d.date)}: ${d.total} cuộc, ${d.alerts} có cảnh báo`"
          class="relative flex-1 min-w-0 h-full flex flex-col justify-end items-center px-px focus:outline-none focus-visible:bg-stone-100 enabled:hover:bg-stone-100/70"
          @mouseenter="hovered = i"
          @mouseleave="hovered = -1"
          @focus="hovered = i"
          @blur="hovered = -1"
          @click="$emit('pick', d.date)"
        >
          <span class="w-full max-w-[24px] flex flex-col justify-end gap-[2px]" :style="{ height: `${(d.total / top) * 100}%` }">
            <span v-if="d.alerts" class="block w-full rounded-t bg-amber-600" :style="{ flex: d.alerts }"></span>
            <span v-if="d.total > d.alerts" class="block w-full bg-stone-400" :class="d.alerts ? '' : 'rounded-t'" :style="{ flex: d.total - d.alerts }"></span>
          </span>
          <span
            v-if="hovered === i"
            class="absolute z-20 top-0 w-44 rounded-xl bg-white border border-stone-200 shadow-lg px-3 py-2 text-left text-xs text-stone-700 pointer-events-none"
            :class="i < days.length / 2 ? 'left-full' : 'right-full'"
          >
            <b class="block text-stone-900 mb-1">{{ dateText(d.date) }}</b>
            <span class="flex justify-between">Đã phân tích<b>{{ d.total }}</b></span>
            <span class="flex justify-between">Có cảnh báo<b>{{ d.alerts }}</b></span>
            <span class="flex justify-between">Khách tiêu cực<b>{{ d.negative }}</b></span>
          </span>
        </button>
      </div>
    </div>
    <div class="pl-9 mt-2 flex" aria-hidden="true">
      <span v-for="(d, i) in days" :key="d.date" class="flex-1 min-w-0 relative h-4 text-[11px] font-mono text-stone-500">
        <span v-if="i % labelEvery === 0" class="absolute left-1/2 -translate-x-1/2">{{ d.date.slice(8) }}/{{ d.date.slice(5, 7) }}</span>
      </span>
    </div>
    <details class="mt-4 text-[13px] text-stone-600">
      <summary class="cursor-pointer font-medium">Xem dạng bảng</summary>
      <table class="mt-2 w-full text-left">
        <thead class="text-xs text-stone-500"><tr><th class="py-1 font-medium">Ngày</th><th class="font-medium">Đã phân tích</th><th class="font-medium">Có cảnh báo</th><th class="font-medium">Khách tiêu cực</th></tr></thead>
        <tbody>
          <tr v-for="d in days.filter((x) => x.total)" :key="d.date" class="border-t border-stone-100">
            <td class="py-1.5">{{ dateText(d.date) }}</td><td>{{ d.total }}</td><td>{{ d.alerts }}</td><td>{{ d.negative }}</td>
          </tr>
        </tbody>
      </table>
    </details>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { ReportDay } from '../../api/ai';
import { dateText } from './labels';

const props = defineProps<{ days: ReportDay[] }>();
defineEmits<{ pick: [date: string] }>();

const hovered = ref(-1);
// Trục chỉ dùng mốc nguyên vì đơn vị là số cuộc gọi.
const step = computed(() => {
  const max = Math.max(1, ...props.days.map((d) => d.total));
  const unit = 10 ** Math.floor(Math.log10(Math.max(1, max / 4)));
  return [1, 2, 5, 10].map((m) => m * unit).find((s) => s * 4 >= max)!;
});
const top = computed(() => Math.max(1, Math.ceil(Math.max(1, ...props.days.map((d) => d.total)) / step.value)) * step.value);
const ticks = computed(() => Array.from({ length: Math.round(top.value / step.value) + 1 }, (_, i) => i * step.value));
const labelEvery = computed(() => Math.ceil(props.days.length / 8));
</script>
