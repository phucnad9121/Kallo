<template>
  <div class="flex flex-wrap items-center justify-between gap-4 pb-1">
    <div class="flex items-center gap-3.5">
      <div
        v-if="icon"
        class="w-11 h-11 rounded-2xl bg-[#F5F5F4] border border-stone-200/90 text-[#0A0A0A] flex items-center justify-center text-base shrink-0"
      >
        <i :class="icon"></i>
      </div>
      <div>
        <h1 class="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#0A0A0A]">{{ title }}</h1>
        <p v-if="subtitle" class="text-xs text-stone-500 mt-0.5">{{ subtitle }}</p>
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
