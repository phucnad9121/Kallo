<template>
  <div
    class="inline-flex max-w-full overflow-x-auto [scrollbar-width:none] items-center bg-stone-100/90 border border-stone-200/80 rounded-xl p-1 gap-0.5"
    role="tablist"
  >
    <button
      v-for="opt in options"
      :key="String(opt.value)"
      type="button"
      role="tab"
      :aria-selected="modelValue === opt.value"
      @click="$emit('update:modelValue', opt.value)"
      class="px-3.5 py-1.5 rounded-lg text-[13px] font-semibold transition whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      :class="
        modelValue === opt.value
          ? 'bg-white text-accent-ink shadow-[0_1px_2px_rgba(10,10,10,0.08)]'
          : 'text-stone-600 hover:text-stone-900'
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
