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
      <input
        :type="type || 'text'"
        :value="modelValue"
        :placeholder="placeholder"
        :required="required"
        :maxlength="maxlength"
        @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
        class="w-full py-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  modelValue: string;
  label?: string;
  type?: string;
  placeholder?: string;
  icon?: string;
  required?: boolean;
  maxlength?: number;
}>();

defineEmits<{
  'update:modelValue': [value: string];
}>();
</script>
