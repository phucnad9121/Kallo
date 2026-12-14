<template>
  <div class="space-y-1.5">
    <label v-if="label" class="block text-[11px] font-semibold uppercase tracking-wider text-stone-500 pl-0.5">
      {{ label }}
    </label>
    <div
      class="group flex items-center gap-2.5 rounded-2xl bg-[#FAFAF9] border border-stone-200/90 px-3 py-1.5 hover:border-stone-300 focus-within:bg-white focus-within:border-[#0A0A0A] focus-within:ring-4 focus-within:ring-stone-900/5 transition"
    >
      <span
        v-if="icon"
        class="w-7 h-7 rounded-xl bg-white border border-stone-200/80 text-stone-400 group-focus-within:bg-[#0A0A0A] group-focus-within:border-[#0A0A0A] group-focus-within:text-white flex items-center justify-center text-xs shrink-0 transition"
      >
        <i :class="icon"></i>
      </span>
      <input
        :type="type || 'text'"
        :value="modelValue"
        :placeholder="placeholder"
        :required="required"
        :maxlength="maxlength"
        :autocomplete="autocomplete"
        @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
        class="w-full py-1 bg-transparent text-sm text-[#0A0A0A] placeholder:text-stone-400 focus:outline-none"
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
  // Ví dụ "new-password" cho form tạo tài khoản, để trình duyệt không tự điền mật khẩu đã lưu.
  autocomplete?: string;
}>();

defineEmits<{
  'update:modelValue': [value: string];
}>();
</script>
