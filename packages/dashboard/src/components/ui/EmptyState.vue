<template>
  <div class="flex flex-col items-center justify-center text-center py-12 px-6">
    <div class="w-12 h-12 rounded-2xl bg-stone-100 border border-stone-200 text-stone-600 flex items-center justify-center text-lg mb-3.5">
      <i :class="icon || 'fa-solid fa-inbox'"></i>
    </div>
    <h3 class="text-[15px] font-semibold text-stone-800">{{ title }}</h3>
    <p v-if="description" class="text-[13px] text-stone-500 mt-1.5 max-w-sm leading-relaxed">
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
