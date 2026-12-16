<template>
  <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
    <div>
      <h1 class="text-lg font-bold text-slate-900 tracking-tight">{{ title }}</h1>
      <p v-if="subtitle" class="text-xs text-slate-500 mt-0.5">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.actions" class="flex flex-wrap items-center gap-2">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  title: string;
  subtitle?: string;
  icon?: string;
}>();
</script>
