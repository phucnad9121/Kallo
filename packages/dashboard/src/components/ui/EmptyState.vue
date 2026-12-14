<template>
  <div class="flex flex-col items-center justify-center text-center py-10 px-4">
    <div class="w-12 h-12 rounded-2xl bg-[#F5F5F4] border border-stone-200/80 text-[#0A0A0A] flex items-center justify-center text-base mb-3">
      <i :class="icon || 'fa-solid fa-inbox'"></i>
    </div>
    <h3 class="text-sm font-semibold text-[#0A0A0A]">{{ title }}</h3>
    <p v-if="description" class="text-xs text-stone-500 mt-1 max-w-xs leading-relaxed">
      {{ description }}
    </p>
    <div v-if="$slots.action" class="mt-4">
      <slot name="action" />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  icon?: string;
  title: string;
  description?: string;
}>();
</script>
