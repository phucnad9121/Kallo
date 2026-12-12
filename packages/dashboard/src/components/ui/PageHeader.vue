<template>
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex items-center gap-3">
      <div
        v-if="icon"
        class="w-11 h-11 rounded-2xl bg-green-50 border border-green-100 text-[#16A34A] flex items-center justify-center text-lg"
      >
        <i :class="icon"></i>
      </div>
      <div>
        <h1 class="text-xl font-bold text-slate-900">{{ title }}</h1>
        <p v-if="subtitle" class="text-xs text-slate-500 mt-0.5">{{ subtitle }}</p>
      </div>
    </div>
    <div v-if="$slots.actions" class="flex items-center gap-2">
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
