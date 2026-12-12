<template>
  <div class="space-y-1.5">
    <label v-if="label" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 pl-1">
      {{ label }}
    </label>
    <div
      class="group flex items-center gap-2.5 rounded-2xl bg-slate-50/90 border border-slate-200/90 px-3 py-1.5 hover:border-slate-300 focus-within:bg-white focus-within:border-[#16A34A] focus-within:ring-4 focus-within:ring-green-500/10 transition"
    >
      <span
        v-if="icon"
        class="w-7 h-7 rounded-xl bg-white border border-slate-200/80 text-slate-400 group-focus-within:bg-green-50 group-focus-within:border-green-200 group-focus-within:text-[#16A34A] flex items-center justify-center text-xs shrink-0 transition"
      >
        <i :class="icon"></i>
      </span>
      <select
        :value="modelValue"
        @change="$emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
        class="w-full py-1 bg-transparent text-sm text-slate-800 focus:outline-none cursor-pointer"
      >
        <slot />
      </select>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  modelValue: string;
  label?: string;
  icon?: string;
}>();

defineEmits<{
  'update:modelValue': [value: string];
}>();
</script>
