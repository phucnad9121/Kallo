<template>
  <div class="space-y-1">
    <label v-if="label" class="block text-[11px] font-medium text-slate-600 pl-0.5">
      {{ label }}
    </label>
    <div
      class="group flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-3 py-1.5 hover:border-slate-300 focus-within:border-[#16A34A] focus-within:ring-2 focus-within:ring-green-500/15 transition"
    >
      <i
        v-if="icon"
        :class="icon"
        class="text-xs text-slate-400 group-focus-within:text-[#16A34A] shrink-0 transition"
      ></i>
      <input
        :type="type || 'text'"
        :value="modelValue"
        :placeholder="placeholder"
        :required="required"
        :maxlength="maxlength"
        @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
        class="w-full py-0.5 bg-transparent text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none"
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
