<template>
  <!-- Bọc bằng label để bấm vào nhãn hay viền ô đều vào được ô nhập. -->
  <label class="block space-y-1.5">
    <span v-if="label" class="block text-xs font-medium text-stone-700 pl-0.5">
      {{ label }}
    </span>
    <div
      class="group flex items-center gap-2.5 rounded-xl bg-white border border-stone-200 px-3.5 py-2 hover:border-stone-300 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 transition"
    >
      <i
        v-if="icon"
        :class="icon"
        class="text-sm text-stone-400 group-focus-within:text-accent-ink shrink-0 transition"
      ></i>
      <input
        :type="type || 'text'"
        :value="modelValue"
        :placeholder="placeholder"
        :required="required"
        :maxlength="maxlength"
        :disabled="disabled"
        :autocomplete="autocomplete"
        @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
        class="w-full min-w-0 py-0.5 bg-transparent text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
      />
    </div>
  </label>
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
  disabled?: boolean;
  autocomplete?: string; // khai báo prop để xuống đúng thẻ input, không rơi vào khung ngoài
}>();

defineEmits<{
  'update:modelValue': [value: string];
}>();
</script>
