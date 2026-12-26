<template>
  <div
    class="rounded-2xl p-4 sm:p-6 flex items-start justify-between gap-4 border transition h-full"
    :class="
      hero
        ? 'bg-accent-soft border-accent-line shadow-[var(--kallo-shadow-card)]'
        : 'bg-white border-stone-200/85 shadow-[var(--kallo-shadow-card)]'
    "
  >
    <div class="min-w-0 flex flex-col justify-between h-full">
      <div class="text-[13px] font-medium" :class="hero ? 'text-accent-ink' : 'text-stone-500'">
        {{ label }}
      </div>
      <div
        class="text-[26px] sm:text-[34px] font-bold font-mono tracking-tight mt-2 leading-none break-words"
        :class="hero ? 'text-accent-ink' : 'text-stone-900'"
      >
        {{ value }}
      </div>
      <div v-if="hint" class="text-[13px] mt-2.5 text-stone-500 leading-snug">
        {{ hint }}
      </div>
    </div>
    <div
      class="hidden min-[480px]:flex w-11 h-11 rounded-xl items-center justify-center text-base shrink-0"
      :class="hero ? 'bg-accent text-white' : 'bg-[#F5F5F4] text-stone-600'"
    >
      <i :class="icon"></i>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  label: string;
  value: string | number;
  hint?: string;
  icon: string;
  hero?: boolean;
}>();
</script>
