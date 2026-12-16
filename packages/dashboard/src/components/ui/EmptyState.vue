<template>
  <div class="flex flex-col items-center justify-center text-center py-10 px-4">
    <div class="w-11 h-11 rounded-2xl bg-[#ECFDF5] border border-[#BBF7D0] text-[#16A34A] flex items-center justify-center text-base mb-3">
      <i :class="icon || 'fa-solid fa-inbox'"></i>
    </div>
    <h3 class="text-sm font-semibold text-slate-800">{{ title }}</h3>
    <p v-if="description" class="text-xs text-slate-500 mt-1 max-w-xs leading-relaxed">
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
