<template>
  <button
    :type="type || 'button'"
    :disabled="disabled || loading"
    class="inline-flex items-center justify-center gap-2 rounded-full font-semibold transition active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed"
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
  props.size === 'sm' ? 'px-4 py-1.5 text-xs' : 'px-5 py-2.5 text-xs sm:text-sm'
);

const variantClass = computed(() => {
  switch (props.variant) {
    case 'secondary':
      return 'bg-white border border-stone-200/90 text-stone-700 hover:border-[#0A0A0A] hover:text-[#0A0A0A]';
    case 'danger':
      return 'bg-red-50 border border-red-200/90 text-red-700 hover:bg-red-100';
    case 'ghost':
      return 'text-stone-600 hover:bg-stone-100 hover:text-[#0A0A0A]';
    default:
      return 'bg-[#0A0A0A] hover:bg-stone-800 text-white shadow-xs';
  }
});
</script>
