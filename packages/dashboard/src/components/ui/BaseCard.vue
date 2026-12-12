<template>
  <section class="bg-white border border-slate-200/80 rounded-3xl shadow-[0_2px_12px_rgba(15,23,42,0.04)] overflow-hidden">
    <header
      v-if="title || $slots.header || $slots.actions"
      class="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3"
    >
      <div class="flex items-center gap-3">
        <span
          v-if="icon"
          class="w-9 h-9 rounded-2xl bg-green-50 text-[#16A34A] flex items-center justify-center text-sm shrink-0"
        >
          <i :class="icon"></i>
        </span>
        <div>
          <h2 v-if="title" class="text-sm font-bold text-slate-900">{{ title }}</h2>
          <p v-if="subtitle" class="text-xs text-slate-500 mt-0.5">{{ subtitle }}</p>
        </div>
        <slot name="header" />
      </div>
      <div v-if="$slots.actions" class="flex items-center gap-2">
        <slot name="actions" />
      </div>
    </header>
    <div :class="noPadding ? '' : 'p-6'">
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
