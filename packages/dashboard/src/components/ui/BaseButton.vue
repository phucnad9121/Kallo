<template>
  <button
    :type="type || 'button'"
    :disabled="disabled || loading"
    class="inline-flex items-center justify-center gap-1.5 rounded-full font-medium transition active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
    :class="[sizeClass, variantClass]"
  >
    <i v-if="loading" class="fa-solid fa-spinner fa-spin text-xs"></i>
    <i v-else-if="icon" :class="icon" class="text-xs"></i>
    <slot />
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  type?: 'button' | 'submit' | 'reset';
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
  icon?: string;
  disabled?: boolean;
  loading?: boolean;
}>();

const sizeClass = computed(() =>
  props.size === 'sm' ? 'px-3.5 py-1.5 text-xs' : 'px-4 py-2 text-[13px]'
);

const variantClass = computed(() => {
  switch (props.variant) {
    case 'secondary':
      return 'bg-white border border-slate-200 text-slate-700 hover:border-[#16A34A] hover:text-[#16A34A]';
    case 'danger':
      return 'bg-white border border-red-200 text-red-600 hover:bg-red-50';
    case 'ghost':
      return 'text-slate-600 hover:bg-[#ECFDF5] hover:text-[#16A34A]';
    default:
      return 'bg-[#16A34A] hover:bg-[#15803D] text-white shadow-[0_1px_2px_rgba(22,163,74,0.25)]';
  }
});
</script>
