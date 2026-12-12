<template>
  <div class="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
    <!-- Top Unified Navigation Header -->
    <header class="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80">
      <div class="max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
        <RouterLink to="/app" class="flex items-center gap-3 shrink-0">
          <div class="w-10 h-10 rounded-2xl bg-[#16A34A] text-white flex items-center justify-center text-lg shadow-sm">
            <i class="fa-solid fa-headset"></i>
          </div>
          <div class="leading-tight">
            <div class="text-sm font-extrabold text-slate-900">Kallo PBX</div>
            <div class="text-[11px] text-slate-500">Tổng đài ảo AI</div>
          </div>
        </RouterLink>

        <nav class="hidden lg:flex items-center gap-1 text-sm">
          <RouterLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="px-3.5 py-1.5 rounded-full text-slate-600 hover:text-[#16A34A] hover:bg-green-50/70 transition font-medium inline-flex items-center gap-2"
            :active-class="item.exact ? '' : '!bg-green-50 !text-[#16A34A] font-semibold'"
            :exact-active-class="item.exact ? '!bg-green-50 !text-[#16A34A] font-semibold' : ''"
          >
            <i :class="item.icon" class="text-xs"></i>
            <span>{{ item.label }}</span>
          </RouterLink>
        </nav>

        <div class="flex items-center gap-3 shrink-0">
          <!-- Global Softphone Status Pill -->
          <RouterLink
            to="/app/workspace"
            class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-semibold transition"
            :class="
              sp.isOnline
                ? 'bg-green-50 border-green-200 text-[#15803D] hover:bg-green-100'
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-green-300 hover:text-[#16A34A]'
            "
            title="Mở Bàn làm việc & Softphone"
          >
            <i
              class="fa-solid fa-circle text-[7px]"
              :class="sp.isOnline ? 'text-[#16A34A] animate-pulse' : 'text-slate-400'"
            ></i>
            <span>{{ sp.isOnline ? `Ext ${sp.extension}` : 'Softphone' }}</span>
            <span v-if="sp.activeCall && sp.activeCall.state === 'active'" class="font-mono text-[11px] bg-[#16A34A] text-white px-2 py-0.5 rounded-full">
              {{ sp.formattedTimer }}
            </span>
          </RouterLink>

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

    <!-- Global Incoming Call Toast (works on every page) -->
    <div
      v-if="sp.incomingCall && route.path !== '/app/workspace'"
      class="fixed top-20 right-6 z-50 w-80 bg-white border-2 border-[#16A34A] rounded-3xl shadow-xl p-4 space-y-3"
    >
      <div class="flex items-center gap-3">
        <span class="w-11 h-11 rounded-full bg-[#16A34A] text-white flex items-center justify-center animate-pulse shrink-0">
          <i class="fa-solid fa-phone-volume"></i>
        </span>
        <div class="min-w-0">
          <div class="text-[11px] font-bold uppercase text-[#16A34A]">Cuộc gọi đến</div>
          <div class="text-sm font-extrabold text-slate-900 truncate">
            {{ sp.incomingCall.remoteName || sp.incomingCall.remoteNumber }}
          </div>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <button
          type="button"
          @click="answerAndOpenWorkspace"
          class="py-2 px-3 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
        >
          <i class="fa-solid fa-phone"></i> Nghe máy
        </button>
        <button
          type="button"
          @click="sp.hangup()"
          class="py-2 px-3 rounded-full bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
        >
          <i class="fa-solid fa-phone-slash"></i> Từ chối
        </button>
      </div>
    </div>

    <main class="flex-1 py-7 px-6">
      <div class="max-w-[1360px] mx-auto">
        <RouterView />
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useSoftphoneStore } from '../stores/softphone';

const auth = useAuthStore();
const sp = useSoftphoneStore();
const router = useRouter();
const route = useRoute();

const navItems = [
  { to: '/app', label: 'Tổng quan', icon: 'fa-solid fa-house', exact: true },
  { to: '/app/workspace', label: 'Bàn làm việc', icon: 'fa-solid fa-headset', exact: false },
  { to: '/app/calls', label: 'Lịch sử & AI', icon: 'fa-solid fa-microphone-lines', exact: false },
  { to: '/app/analytics', label: 'Giám sát & Thống kê', icon: 'fa-solid fa-chart-column', exact: false },
  { to: '/app/settings', label: 'Cài đặt tổng đài', icon: 'fa-solid fa-sliders', exact: false },
];

async function answerAndOpenWorkspace() {
  await sp.answer().catch(() => undefined);
  await router.push('/app/workspace');
}

function onLogout() {
  void sp.disconnect();
  auth.logout();
  void router.push('/');
}
</script>
