<template>
  <div class="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
    <header class="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80">
      <div class="max-w-[1320px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
        <RouterLink to="/" class="flex items-center gap-3 shrink-0">
          <div class="w-10 h-10 rounded-2xl bg-[#16A34A] text-white flex items-center justify-center text-lg shadow-sm">
            <i class="fa-solid fa-headset"></i>
          </div>
          <div class="leading-tight">
            <div class="text-sm font-bold text-slate-900">Kallo PBX</div>
            <div class="text-[11px] text-slate-500">Tổng đài ảo AI</div>
          </div>
        </RouterLink>

        <nav class="hidden md:flex items-center gap-1 text-sm">
          <RouterLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="px-3.5 py-1.5 rounded-full text-slate-600 hover:text-[#16A34A] hover:bg-green-50/70 transition font-medium"
            exact-active-class="!bg-green-50 !text-[#16A34A] font-semibold"
          >
            {{ item.label }}
          </RouterLink>
        </nav>

        <div class="flex items-center gap-3 shrink-0">
          <div class="text-right leading-tight hidden sm:block">
            <div class="text-xs font-semibold text-slate-800">{{ auth.email }}</div>
            <div class="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">{{ auth.role }}</div>
          </div>
          <button
            @click="onLogout"
            title="Đăng xuất"
            class="w-9 h-9 rounded-full border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-500 flex items-center justify-center transition"
          >
            <i class="fa-solid fa-right-from-bracket text-sm"></i>
          </button>
        </div>
      </div>
    </header>

    <main class="flex-1 py-7 px-6">
      <div class="max-w-[1320px] mx-auto">
        <RouterView />
      </div>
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
  { to: '/realtime', label: 'Giám sát' },
  { to: '/extensions', label: 'Máy nhánh' },
  { to: '/queues', label: 'Hàng đợi' },
  { to: '/calls', label: 'Lịch sử cuộc gọi' },
  { to: '/stats', label: 'Thống kê' },
  { to: '/ivr', label: 'Cấu hình IVR' },
];

function onLogout() {
  auth.logout();
  void router.push('/login');
}
</script>
