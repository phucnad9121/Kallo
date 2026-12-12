<template>
  <span
    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border"
    :class="toneClass"
  >
    <i v-if="icon" :class="icon" class="text-[10px]"></i>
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
      return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
    case 'warning':
      return 'bg-amber-50 text-amber-700 border-amber-200/80';
    case 'danger':
      return 'bg-red-50 text-red-700 border-red-200/80';
    case 'info':
      return 'bg-stone-900 text-white border-stone-900';
    default:
      return 'bg-[#F5F5F4] text-stone-600 border-stone-200/80';
  }
});
</script>
