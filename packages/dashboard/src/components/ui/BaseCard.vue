<template>
  <section
    class="bg-white border border-stone-200/85 rounded-2xl shadow-[var(--kallo-shadow-card)] flex flex-col h-full min-w-0 overflow-hidden"
  >
    <header
      v-if="title || $slots.header || $slots.actions"
      class="px-4 sm:px-6 py-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3 shrink-0"
    >
      <div class="flex items-center gap-3 min-w-0">
        <span
          v-if="icon"
          class="w-9 h-9 rounded-xl bg-stone-100 border border-stone-200 text-stone-600 flex items-center justify-center text-sm shrink-0"
        >
          <i :class="icon"></i>
        </span>
        <div class="min-w-0">
          <h2 v-if="title" class="text-[17px] font-semibold text-stone-900 leading-snug break-words">
            {{ title }}
          </h2>
          <p v-if="subtitle" class="text-[13px] text-stone-500 mt-0.5 break-words">
            {{ subtitle }}
          </p>
        </div>
        <slot name="header" />
      </div>
      <div v-if="$slots.actions" class="flex flex-wrap items-center gap-2 max-w-full">
        <slot name="actions" />
      </div>
    </header>
    <div class="flex-1 flex flex-col" :class="noPadding ? 'min-w-0 overflow-x-auto' : 'p-4 sm:p-6'">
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
