<template>
  <span
    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border"
    :class="toneClass"
  >
    <i v-if="icon" :class="icon" class="text-[11px]"></i>
    <slot />
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  tone?: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  icon?: string;
}>();

const toneClass = computed(() => {
  switch (props.tone) {
    case 'success':
      return 'bg-green-50 text-[#16A34A] border-green-200';
    case 'warning':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'danger':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'info':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
});
</script>
