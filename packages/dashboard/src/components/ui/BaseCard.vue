<template>
  <section class="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.03)] overflow-hidden">
    <header
      v-if="title || $slots.header || $slots.actions"
      class="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3"
    >
      <div class="flex items-center gap-2.5 min-w-0">
        <span
          v-if="icon"
          class="w-7 h-7 rounded-lg bg-[#ECFDF5] text-[#16A34A] flex items-center justify-center text-xs shrink-0"
        >
          <i :class="icon"></i>
        </span>
        <div class="min-w-0">
          <h2 v-if="title" class="text-[15px] font-semibold text-slate-900 truncate">{{ title }}</h2>
          <p v-if="subtitle" class="text-xs text-slate-500 mt-0.5 truncate">{{ subtitle }}</p>
        </div>
        <slot name="header" />
      </div>
      <div v-if="$slots.actions" class="flex items-center gap-2 shrink-0">
        <slot name="actions" />
      </div>
    </header>
    <div :class="noPadding ? '' : 'p-5'">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  title?: string;
  subtitle?: string;
  icon?: string;
  noPadding?: boolean;
}>();
</script>
