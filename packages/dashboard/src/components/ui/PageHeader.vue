<template>
  <div class="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-slate-200/75">
    <div class="space-y-1">
      <h1 class="text-2xl sm:text-[26px] font-bold text-slate-900 tracking-[-0.02em] leading-tight">
        {{ title }}
      </h1>
      <p v-if="subtitle" class="text-sm text-slate-500 leading-relaxed">
        {{ subtitle }}
      </p>
    </div>
    <div v-if="$slots.actions" class="flex flex-wrap items-center gap-2.5">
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
