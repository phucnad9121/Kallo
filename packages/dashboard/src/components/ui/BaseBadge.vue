<template>
  <span
    class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap"
    :class="toneClass"
  >
    <span v-if="!icon" class="w-1.5 h-1.5 rounded-full" :class="dotClass"></span>
    <i v-else :class="icon" class="text-[10px]"></i>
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
      return 'bg-[#ECFDF5] text-[#16A34A] border-[#86EFAC]';
    case 'warning':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'danger':
      return 'bg-red-50 text-red-600 border-red-200';
    case 'info':
      return 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]';
    default:
      return 'bg-slate-50 text-slate-600 border-slate-200';
  }
});

const dotClass = computed(() => {
  switch (props.tone) {
    case 'success':
    case 'info':
      return 'bg-[#16A34A]';
    case 'warning':
      return 'bg-amber-500';
    case 'danger':
      return 'bg-red-500';
    default:
      return 'bg-slate-400';
  }
});
</script>
