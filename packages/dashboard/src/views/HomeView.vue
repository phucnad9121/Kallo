<template>
  <div class="space-y-4">
    <h1 class="text-2xl font-bold">Bảng điều khiển Kallo</h1>
    <p class="text-sm text-slate-400">
      Chào mừng {{ auth.email }}. Kết nối API tại <code class="text-blue-400">{{ API_BASE }}</code>.
    </p>
  </div>
</template>

<script setup lang="ts">
import { useAuthStore } from '../stores/auth';
import { API_BASE } from '../api/client';

const auth = useAuthStore();
</script>
