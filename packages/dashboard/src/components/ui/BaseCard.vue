<template>
  <section class="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
    <header
      v-if="title || $slots.header || $slots.actions"
      class="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3"
    >
      <div class="flex items-center gap-2.5">
        <span
          v-if="icon"
          class="w-8 h-8 rounded-xl bg-green-50 text-[#16A34A] flex items-center justify-center text-sm"
        >
          <i :class="icon"></i>
        </span>
        <div>
          <h2 v-if="title" class="text-sm font-semibold text-slate-800">{{ title }}</h2>
          <p v-if="subtitle" class="text-xs text-slate-500">{{ subtitle }}</p>
        </div>
        <slot name="header" />
      </div>
      <div v-if="$slots.actions" class="flex items-center gap-2">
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
