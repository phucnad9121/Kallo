<template>
  <div
    class="rounded-3xl p-5 flex items-center justify-between gap-4 transition"
    :class="
      hero
        ? 'bg-gradient-to-br from-[#16A34A] to-[#15803D] text-white shadow-md'
        : 'bg-white border border-slate-200/80 shadow-[0_2px_12px_rgba(15,23,42,0.04)]'
    "
  >
    <div class="min-w-0">
      <div class="text-xs font-medium" :class="hero ? 'text-green-100' : 'text-slate-500'">
        {{ label }}
      </div>
      <div
        class="text-3xl font-extrabold tracking-tight mt-1 leading-none"
        :class="hero ? 'text-white' : 'text-slate-900'"
      >
        {{ value }}
      </div>
      <div
        v-if="hint"
        class="text-xs mt-1.5 truncate"
        :class="hero ? 'text-green-100/90' : 'text-slate-400'"
      >
        {{ hint }}
      </div>
    </div>
    <div
      class="w-12 h-12 rounded-2xl flex items-center justify-center text-lg shrink-0"
      :class="hero ? 'bg-white/15 text-white' : 'bg-green-50 text-[#16A34A]'"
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
