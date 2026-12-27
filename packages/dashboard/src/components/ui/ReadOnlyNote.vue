<template>
  <p v-if="auth.role !== 'admin'" class="flex items-center gap-2 text-[13px] text-stone-600 bg-stone-50 border border-stone-200 rounded-2xl px-4 py-2.5">
    <i class="fa-solid fa-lock text-xs text-stone-400"></i>Bạn đang xem ở chế độ chỉ đọc. Chỉ quản trị viên sửa được phần này.
  </p>
</template>

<script setup lang="ts">
import { useAuthStore } from '../../stores/auth';

const auth = useAuthStore();
</script>
