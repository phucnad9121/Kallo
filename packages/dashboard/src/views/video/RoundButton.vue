<template>
  <button
    type="button"
    :title="label"
    :aria-label="label"
    :disabled="busy"
    class="w-11 h-11 rounded-full border flex items-center justify-center transition disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    :class="off ? 'bg-red-50 border-red-200 text-red-600 hover:bg-red-100' : 'bg-white border-stone-200 text-stone-700 hover:border-accent hover:text-accent-ink'"
  >
    <i :class="busy ? 'fa-solid fa-spinner fa-spin' : icon"></i>
  </button>
</template>

<script setup lang="ts">
defineProps<{ icon: string; label: string; off?: boolean; busy?: boolean }>();
</script>
