<template>
  <div class="space-y-1.5">
    <label v-if="label" class="block text-xs font-medium text-slate-700 pl-0.5">
      {{ label }}
    </label>
    <div
      class="group flex items-center gap-2.5 rounded-xl bg-white border border-slate-200 px-3.5 py-2 hover:border-slate-300 focus-within:border-[#16A34A] focus-within:ring-2 focus-within:ring-green-500/15 transition"
    >
      <i
        v-if="icon"
        :class="icon"
        class="text-sm text-slate-400 group-focus-within:text-[#16A34A] shrink-0 transition"
      ></i>
      <select
        :value="modelValue"
        @change="$emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
        class="w-full py-0.5 bg-transparent text-sm text-slate-900 focus:outline-none cursor-pointer"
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
