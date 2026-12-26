<template>
  <ul class="space-y-1">
    <li v-for="r in shown" :key="r.key">
      <button
        type="button"
        class="w-full rounded-xl px-2.5 py-2 -mx-2.5 text-left hover:bg-stone-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent transition"
        :aria-label="`${r.label}: ${r.count} cuộc, mở danh sách`"
        @click="$emit('pick', r.key)"
      >
        <span class="flex items-baseline justify-between gap-3 text-sm">
          <span class="truncate text-stone-800" :title="r.label">{{ r.label }}</span>
          <span class="font-mono font-semibold text-stone-900">{{ r.count }}</span>
        </span>
        <span class="mt-1.5 block h-2 rounded-r bg-stone-100">
          <span class="block h-full rounded-r" :class="tone === 'warning' ? 'bg-amber-600' : 'bg-accent'" :style="{ width: `${(r.count / max) * 100}%` }"></span>
        </span>
      </button>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{ rows: { key: string; label: string; count: number }[]; tone?: 'warning' }>();
defineEmits<{ pick: [key: string] }>();

const shown = computed(() => props.rows.slice(0, 8));
const max = computed(() => Math.max(1, ...props.rows.map((r) => r.count)));
</script>
