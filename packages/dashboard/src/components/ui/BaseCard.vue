<template>
  <section class="bg-white border border-stone-200/90 rounded-3xl shadow-[0_1px_3px_rgba(10,10,10,0.03)] overflow-hidden">
    <header
      v-if="title || $slots.header || $slots.actions"
      class="px-6 py-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3"
    >
      <div class="flex items-center gap-3 min-w-0">
        <span
          v-if="icon"
          class="w-9 h-9 rounded-2xl bg-[#F5F5F4] border border-stone-200/80 text-[#0A0A0A] flex items-center justify-center text-sm shrink-0"
        >
          <i :class="icon"></i>
        </span>
        <div class="min-w-0">
          <h2 v-if="title" class="text-sm font-semibold text-[#0A0A0A] truncate">{{ title }}</h2>
          <p v-if="subtitle" class="text-xs text-stone-500 mt-0.5 truncate">{{ subtitle }}</p>
        </div>
        <slot name="header" />
      </div>
      <div v-if="$slots.actions" class="flex items-center gap-2 shrink-0">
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
