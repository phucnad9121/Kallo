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
      return 'bg-green-50 text-green-700 border-green-200';
    case 'warning':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'danger':
      return 'bg-red-50 text-red-600 border-red-200';
    case 'info':
      return 'bg-stone-100 text-stone-800 border-stone-300';
    default:
      return 'bg-stone-50 text-stone-600 border-stone-200';
  }
});

const dotClass = computed(() => {
  switch (props.tone) {
    case 'success':
      return 'bg-green-500';
    case 'info':
      return 'bg-stone-600';
    case 'warning':
      return 'bg-amber-500';
    case 'danger':
      return 'bg-red-500';
    default:
      return 'bg-stone-400';
  }
});
</script>
