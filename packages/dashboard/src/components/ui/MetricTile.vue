<template>
  <div
    class="rounded-2xl p-5 sm:p-6 flex items-start justify-between gap-4 border transition h-full"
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
        class="text-[30px] sm:text-[34px] font-bold font-mono tracking-tight mt-2 leading-none"
        :class="hero ? 'text-accent-ink' : 'text-stone-900'"
      >
        {{ value }}
      </div>
      <div v-if="hint" class="text-[13px] mt-2.5 text-stone-500 truncate">
        {{ hint }}
      </div>
    </div>
    <div
      class="w-11 h-11 rounded-xl flex items-center justify-center text-base shrink-0"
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
