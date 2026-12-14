<template>
  <div
    class="rounded-3xl p-5 flex items-center justify-between gap-4 transition border"
    :class="
      hero
        ? 'bg-[#0A0A0A] border-[#0A0A0A] text-white shadow-[0_10px_30px_rgba(10,10,10,0.12)]'
        : 'bg-white border-stone-200/90 shadow-[0_1px_3px_rgba(10,10,10,0.03)]'
    "
  >
    <div class="min-w-0">
      <div class="text-xs font-medium" :class="hero ? 'text-stone-400' : 'text-stone-500'">
        {{ label }}
      </div>
      <div
        class="text-3xl font-bold font-mono tracking-tight mt-1.5 leading-none"
        :class="hero ? 'text-white' : 'text-[#0A0A0A]'"
      >
        {{ value }}
      </div>
      <div
        v-if="hint"
        class="text-[11px] mt-2 truncate"
        :class="hero ? 'text-stone-400' : 'text-stone-400'"
      >
        {{ hint }}
      </div>
    </div>
    <div
      class="w-11 h-11 rounded-2xl flex items-center justify-center text-base shrink-0"
      :class="hero ? 'bg-white/10 text-white' : 'bg-[#F5F5F4] border border-stone-200/80 text-[#0A0A0A]'"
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
