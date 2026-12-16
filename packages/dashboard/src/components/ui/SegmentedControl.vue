<template>
  <div
    class="inline-flex items-center bg-slate-100/90 border border-slate-200/80 rounded-xl p-1 gap-0.5"
    role="tablist"
  >
    <button
      v-for="opt in options"
      :key="String(opt.value)"
      type="button"
      role="tab"
      :aria-selected="modelValue === opt.value"
      @click="$emit('update:modelValue', opt.value)"
      class="px-3.5 py-1.5 rounded-lg text-[13px] font-semibold transition whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]"
      :class="
        modelValue === opt.value
          ? 'bg-white text-[#15803D] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
          : 'text-slate-600 hover:text-slate-900'
      "
    >
      {{ opt.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
export interface SegmentedOption {
  label: string;
  value: string | number;
}

defineProps<{
  modelValue: string | number;
  options: SegmentedOption[];
}>();

defineEmits<{
  'update:modelValue': [value: string | number];
}>();
</script>
