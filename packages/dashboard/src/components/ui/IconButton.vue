<template>
  <button
    type="button"
    :title="label"
    :aria-label="label"
    class="w-9 h-9 rounded-full border bg-white flex items-center justify-center text-xs shrink-0 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    :class="danger ? 'border-red-200 text-red-600 hover:bg-red-50' : 'border-stone-200 text-stone-600 hover:border-accent hover:text-accent-ink'"
  >
    <i :class="icon"></i>
  </button>
</template>

<script setup lang="ts">
defineProps<{ icon: string; label: string; danger?: boolean }>();
</script>
