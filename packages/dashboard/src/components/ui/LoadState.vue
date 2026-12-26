<template>
  <EmptyState v-if="error && !loading" role="alert" icon="fa-solid fa-triangle-exclamation" title="Không tải được" :description="error">
    <template #action>
      <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="$emit('retry')">Thử lại</BaseButton>
    </template>
  </EmptyState>
  <div v-else role="status" class="flex items-center justify-center gap-2 py-12 px-6 text-[13px] text-stone-500">
    <i class="fa-solid fa-spinner fa-spin text-xs"></i>
    <span>Đang tải...</span>
  </div>
</template>

<script setup lang="ts">
import BaseButton from './BaseButton.vue';
import EmptyState from './EmptyState.vue';

// Đặt vào chỗ của danh sách khi chưa có dữ liệu: đang tải, hoặc lỗi kèm nút Thử lại.
defineProps<{ error?: string; loading?: boolean }>();
defineEmits<{ retry: [] }>();
</script>
