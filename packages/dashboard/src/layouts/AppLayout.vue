<template>
  <div class="min-h-screen flex bg-slate-50 text-slate-900">
    <aside class="w-64 bg-white border-r border-slate-200 flex flex-col shrink-0">
      <div class="p-5 border-b border-slate-100 flex items-center gap-3">
        <div class="w-10 h-10 rounded-2xl bg-[#16A34A] text-white flex items-center justify-center text-lg shadow-sm">
          <i class="fa-solid fa-headset"></i>
        </div>
        <div class="min-w-0">
          <div class="text-base font-bold tracking-tight text-slate-900">Kallo PBX</div>
          <div class="text-xs text-slate-500 truncate">Tổng đài ảo AI</div>
        </div>
      </div>

      <nav class="flex-1 p-3 space-y-1 text-sm">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-slate-600 hover:bg-green-50/70 hover:text-[#16A34A] transition font-medium"
          exact-active-class="bg-green-50 text-[#16A34A] font-semibold border border-green-100"
        >
          <i :class="item.icon" class="w-4 text-center"></i>
          <span>{{ item.label }}</span>
        </RouterLink>
      </nav>

      <div class="p-4 border-t border-slate-100 space-y-3">
        <div class="flex items-center gap-2.5 px-2">
          <div class="w-8 h-8 rounded-full bg-green-50 text-[#16A34A] flex items-center justify-center text-xs font-bold">
            <i class="fa-solid fa-user"></i>
          </div>
          <div class="min-w-0">
            <div class="text-xs font-semibold text-slate-800 truncate">{{ auth.email }}</div>
            <div class="text-[11px] text-slate-400 uppercase">{{ auth.role }}</div>
          </div>
        </div>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-right-from-bracket" class="w-full" @click="onLogout">
          Đăng xuất
        </BaseButton>
      </div>
    </aside>

    <main class="flex-1 p-6 lg:p-8 overflow-auto">
      <div class="max-w-7xl mx-auto">
        <RouterView />
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { RouterLink, RouterView, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import BaseButton from '../components/ui/BaseButton.vue';

const auth = useAuthStore();
const router = useRouter();

const navItems = [
  { to: '/', label: 'Tổng quan', icon: 'fa-solid fa-gauge-high' },
  { to: '/realtime', label: 'Giám sát Real-time', icon: 'fa-solid fa-tower-broadcast' },
  { to: '/extensions', label: 'Máy nhánh', icon: 'fa-solid fa-phone-volume' },
  { to: '/queues', label: 'Hàng đợi (Queue)', icon: 'fa-solid fa-users-line' },
  { to: '/calls', label: 'Lịch sử cuộc gọi', icon: 'fa-solid fa-clock-rotate-left' },
  { to: '/stats', label: 'Thống kê', icon: 'fa-solid fa-chart-column' },
  { to: '/ivr', label: 'Cấu hình IVR', icon: 'fa-solid fa-sitemap' },
];

function onLogout() {
  auth.logout();
  void router.push('/login');
}
</script>
