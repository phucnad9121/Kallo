<template>
  <div
    class="rounded-2xl p-5 flex items-center justify-between gap-4 transition border"
    :class="
      hero
        ? 'bg-[#ECFDF5] border-[#86EFAC] text-slate-900'
        : 'bg-white border-slate-200/80 text-slate-900'
    "
  >
    <div class="min-w-0">
      <div class="text-[13px] font-medium" :class="hero ? 'text-[#15803D]' : 'text-slate-500'">
        {{ label }}
      </div>
      <div
        class="text-3xl font-bold font-mono tracking-tight mt-1.5 leading-none"
        :class="hero ? 'text-[#15803D]' : 'text-slate-900'"
      >
        {{ value }}
      </div>
      <div v-if="hint" class="text-xs mt-2 truncate text-slate-500">
        {{ hint }}
      </div>
    </div>
    <div
      class="w-11 h-11 rounded-xl flex items-center justify-center text-base shrink-0"
      :class="hero ? 'bg-[#16A34A] text-white' : 'bg-[#F4F6F8] text-[#16A34A]'"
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
