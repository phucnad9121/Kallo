<template>
  <div class="space-y-1.5">
    <label v-if="label" class="block text-xs font-medium text-slate-600">{{ label }}</label>
    <div class="relative">
      <i
        v-if="icon"
        :class="icon"
        class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none"
      ></i>
      <input
        :type="type || 'text'"
        :value="modelValue"
        :placeholder="placeholder"
        :required="required"
        :maxlength="maxlength"
        @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
        class="w-full py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#16A34A] focus:ring-2 focus:ring-green-100 transition"
        :class="icon ? 'pl-9 pr-3.5' : 'px-3.5'"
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
