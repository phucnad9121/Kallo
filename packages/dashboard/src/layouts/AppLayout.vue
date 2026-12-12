<template>
  <div class="min-h-screen flex bg-slate-950 text-slate-100">
    <aside class="w-60 bg-slate-900 border-r border-slate-800 flex flex-col">
      <div class="p-4 border-b border-slate-800">
        <div class="text-lg font-bold tracking-tight text-blue-400">Kallo PBX</div>
        <div class="text-xs text-slate-400 mt-0.5">{{ auth.email }} ({{ auth.role }})</div>
      </div>
      <nav class="flex-1 p-3 space-y-1 text-sm">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="block px-3 py-2 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition"
          active-class="bg-blue-600/20 text-blue-300 font-semibold"
        >
          {{ item.label }}
        </RouterLink>
      </nav>
      <div class="p-3 border-t border-slate-800">
        <button
          @click="onLogout"
          class="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-red-900/50 text-slate-300 hover:text-red-200 text-sm transition"
        >
          Đăng xuất
        </button>
      </div>
    </aside>
    <main class="flex-1 p-6 overflow-auto">
      <RouterView />
    </main>
  </div>
</template>

<script setup lang="ts">
import { RouterLink, RouterView, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const auth = useAuthStore();
const router = useRouter();

const navItems = [
  { to: '/', label: 'Tổng quan' },
  { to: '/realtime', label: 'Giám sát Real-time' },
  { to: '/extensions', label: 'Máy nhánh' },
  { to: '/queues', label: 'Hàng đợi (Queue)' },
  { to: '/calls', label: 'Lịch sử cuộc gọi' },
  { to: '/stats', label: 'Thống kê' },
  { to: '/ivr', label: 'Cấu hình IVR' },
];

function onLogout() {
  auth.logout();
  void router.push('/login');
}
</script>
