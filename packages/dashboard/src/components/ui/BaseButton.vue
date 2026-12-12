<template>
  <button
    :type="type || 'button'"
    :disabled="disabled || loading"
    class="inline-flex items-center justify-center gap-2 rounded-xl font-medium transition disabled:opacity-50 disabled:cursor-not-allowed"
    :class="[sizeClass, variantClass]"
  >
    <i v-if="loading" class="fa-solid fa-spinner fa-spin"></i>
    <i v-else-if="icon" :class="icon"></i>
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
  props.size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm'
);

const variantClass = computed(() => {
  switch (props.variant) {
    case 'secondary':
      return 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300';
    case 'danger':
      return 'bg-red-50 border border-red-200 text-red-700 hover:bg-red-100';
    case 'ghost':
      return 'text-slate-600 hover:bg-slate-100 hover:text-slate-900';
    default:
      return 'bg-[#16A34A] hover:bg-[#15803D] text-white shadow-sm';
  }
});
</script>
