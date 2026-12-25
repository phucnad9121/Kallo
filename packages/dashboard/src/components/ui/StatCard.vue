<template>
  <div class="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm flex items-center gap-4">
    <div class="w-12 h-12 rounded-2xl bg-stone-100 text-stone-600 flex items-center justify-center text-xl shrink-0">
      <i :class="icon"></i>
    </div>
    <div class="min-w-0">
      <div class="text-xs font-medium text-stone-500 truncate">{{ label }}</div>
      <div class="text-2xl font-bold text-stone-900 mt-0.5">{{ value }}</div>
      <div v-if="hint" class="text-xs text-stone-400 mt-0.5">{{ hint }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  label: string;
  value: string | number;
  icon: string;
  hint?: string;
}>();
</script>
