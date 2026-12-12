<template>
  <div class="min-h-screen flex bg-[#FDFCFC] text-[#0A0A0A]">
    <!-- Left Structured Sidebar (Desktop) -->
    <aside class="hidden lg:flex lg:flex-col w-64 shrink-0 bg-[#FAFAF9] border-r border-stone-200/80 sticky top-0 h-screen">
      <!-- Brand -->
      <div class="h-14 px-5 flex items-center justify-between border-b border-stone-200/70">
        <RouterLink to="/app" class="flex items-center gap-2.5">
          <span class="w-8 h-8 rounded-xl bg-[#0A0A0A] text-white flex items-center justify-center text-sm">
            <i class="fa-solid fa-wave-square"></i>
          </span>
          <div class="leading-tight">
            <div class="text-sm font-bold tracking-tight text-[#0A0A0A]">Kallo</div>
            <div class="text-[10px] text-stone-400 font-medium">Voice &amp; CRM</div>
          </div>
        </RouterLink>
        <RouterLink
          to="/"
          title="Về trang giới thiệu"
          class="w-7 h-7 rounded-lg text-stone-400 hover:text-[#0A0A0A] hover:bg-stone-200/60 flex items-center justify-center transition text-xs"
        >
          <i class="fa-solid fa-arrow-up-right-from-square"></i>
        </RouterLink>
      </div>

      <!-- Grouped Navigation -->
      <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <div v-for="group in navGroups" :key="group.title" class="space-y-1">
          <div class="px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-400 mb-1.5">
            {{ group.title }}
          </div>
          <RouterLink
            v-for="item in group.items"
            :key="item.to"
            :to="item.to"
            class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-stone-600 hover:text-[#0A0A0A] hover:bg-stone-200/50 transition"
            :active-class="item.exact ? '' : '!bg-[#0A0A0A] !text-white font-semibold shadow-2xs'"
            :exact-active-class="item.exact ? '!bg-[#0A0A0A] !text-white font-semibold shadow-2xs' : ''"
          >
            <i :class="item.icon" class="w-4 text-center text-xs"></i>
            <span>{{ item.label }}</span>
          </RouterLink>
        </div>
      </nav>

      <!-- Bottom Softphone Card + User Profile -->
      <div class="p-3 border-t border-stone-200/70 space-y-2.5">
        <RouterLink
          to="/app/workspace"
          class="block p-3 rounded-2xl border transition"
          :class="
            sp.isOnline
              ? 'bg-white border-stone-200 hover:border-[#0A0A0A]'
              : 'bg-white/70 border-stone-200/80 hover:border-stone-400'
          "
        >
          <div class="flex items-center justify-between text-xs">
            <span class="inline-flex items-center gap-2 font-semibold text-[#0A0A0A]">
              <span
                class="w-2 h-2 rounded-full"
                :class="sp.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-stone-300'"
              ></span>
              <span>{{ sp.isOnline ? `Ext ${sp.extension}` : 'Softphone Offline' }}</span>
            </span>
            <span
              v-if="sp.activeCall && sp.activeCall.state === 'active'"
              class="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#0A0A0A] text-white"
            >
              {{ sp.formattedTimer }}
            </span>
            <i v-else class="fa-solid fa-headset text-[11px] text-stone-400"></i>
          </div>
          <div class="text-[11px] text-stone-500 mt-1">
            {{ sp.isOnline ? 'Sẵn sàng nghe gọi WebRTC' : 'Bấm để kết nối máy nhánh' }}
          </div>
        </RouterLink>

        <div class="flex items-center justify-between gap-2 px-2 py-1.5">
          <div class="min-w-0">
            <div class="text-xs font-semibold text-[#0A0A0A] truncate">{{ auth.email }}</div>
            <div class="text-[10px] uppercase tracking-wider text-stone-400 font-semibold">{{ auth.role }}</div>
          </div>
          <button
            @click="onLogout"
            title="Đăng xuất"
            class="w-8 h-8 rounded-full border border-stone-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-stone-500 flex items-center justify-center transition shrink-0"
          >
            <i class="fa-solid fa-right-from-bracket text-xs"></i>
          </button>
        </div>
      </div>
    </aside>

    <!-- Main Area -->
    <div class="flex-1 min-w-0 flex flex-col">
      <!-- Top Utility Bar -->
      <header class="sticky top-0 z-30 h-14 bg-white/90 backdrop-blur border-b border-stone-200/80 px-5 sm:px-7 flex items-center justify-between gap-4">
        <div class="flex items-center gap-3 min-w-0">
          <button
            type="button"
            class="lg:hidden w-8 h-8 rounded-xl border border-stone-200 flex items-center justify-center text-stone-600"
            @click="mobileMenu = !mobileMenu"
          >
            <i :class="mobileMenu ? 'fa-solid fa-xmark' : 'fa-solid fa-bars'" class="text-xs"></i>
          </button>
          <div class="flex items-center gap-2 text-xs text-stone-400 truncate">
            <span class="font-semibold text-stone-500">Kallo</span>
            <i class="fa-solid fa-chevron-right text-[9px]"></i>
            <span class="font-semibold text-[#0A0A0A] truncate">{{ currentTitle }}</span>
          </div>
        </div>

        <div class="flex items-center gap-2.5 shrink-0">
          <div
            class="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full border text-[11px] font-medium"
            :class="rt.connected ? 'bg-white border-stone-200 text-stone-700' : 'bg-stone-100 border-stone-200 text-stone-500'"
          >
            <span class="w-1.5 h-1.5 rounded-full" :class="rt.connected ? 'bg-emerald-500' : 'bg-stone-400'"></span>
            <span>Gateway {{ rt.connected ? 'Online' : 'Offline' }}</span>
          </div>

          <RouterLink
            to="/app/workspace"
            class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0A0A0A] hover:bg-stone-800 text-white text-xs font-semibold transition"
          >
            <i class="fa-solid fa-headset text-[11px]"></i>
            <span class="hidden sm:inline">Bàn làm việc</span>
          </RouterLink>
        </div>
      </header>

      <!-- Mobile Nav Drawer -->
      <div v-if="mobileMenu" class="lg:hidden bg-[#FAFAF9] border-b border-stone-200 px-5 py-3 space-y-1">
        <RouterLink
          v-for="item in flatNav"
          :key="item.to"
          :to="item.to"
          @click="mobileMenu = false"
          class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-stone-700 hover:bg-stone-200/60"
        >
          <i :class="item.icon" class="w-4 text-center"></i>
          <span>{{ item.label }}</span>
        </RouterLink>
      </div>

      <!-- Global Incoming Call Toast -->
      <div
        v-if="sp.incomingCall && route.path !== '/app/workspace'"
        class="fixed top-16 right-6 z-50 w-80 bg-white border border-[#0A0A0A] rounded-3xl shadow-2xl p-4 space-y-3"
      >
        <div class="flex items-center gap-3">
          <span class="w-10 h-10 rounded-full bg-[#0A0A0A] text-white flex items-center justify-center animate-pulse shrink-0">
            <i class="fa-solid fa-phone-volume text-sm"></i>
          </span>
          <div class="min-w-0">
            <div class="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Cuộc gọi đến</div>
            <div class="text-sm font-bold text-[#0A0A0A] truncate">
              {{ sp.incomingCall.remoteName || sp.incomingCall.remoteNumber }}
            </div>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <button
            type="button"
            @click="answerAndOpenWorkspace"
            class="py-2 px-3 rounded-full bg-[#0A0A0A] hover:bg-stone-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
          >
            <i class="fa-solid fa-phone text-[11px]"></i> Nghe máy
          </button>
          <button
            type="button"
            @click="sp.hangup()"
            class="py-2 px-3 rounded-full bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
          >
            <i class="fa-solid fa-phone-slash text-[11px]"></i> Từ chối
          </button>
        </div>
      </div>

      <main class="flex-1 py-7 px-5 sm:px-7">
        <div class="max-w-[1280px] mx-auto">
          <RouterView />
        </div>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useSoftphoneStore } from '../stores/softphone';
import { useRealtimeStore } from '../stores/realtime';

const auth = useAuthStore();
const sp = useSoftphoneStore();
const rt = useRealtimeStore();
const router = useRouter();
const route = useRoute();
const mobileMenu = ref(false);

const navGroups = [
  {
    title: 'Vận hành',
    items: [
      { to: '/app', label: 'Tổng quan', icon: 'fa-solid fa-house', exact: true },
      { to: '/app/workspace', label: 'Bàn làm việc', icon: 'fa-solid fa-headset', exact: false },
      { to: '/app/calls', label: 'Lịch sử & AI', icon: 'fa-solid fa-microphone-lines', exact: false },
    ],
  },
  {
    title: 'Điều hành',
    items: [
      { to: '/app/analytics', label: 'Giám sát & Thống kê', icon: 'fa-solid fa-chart-column', exact: false },
    ],
  },
  {
    title: 'Cấu hình',
    items: [
      { to: '/app/settings', label: 'Cài đặt tổng đài', icon: 'fa-solid fa-sliders', exact: false },
    ],
  },
];

const flatNav = navGroups.flatMap((g) => g.items);

const currentTitle = computed(() => {
  if (route.path === '/app') return 'Tổng quan';
  if (route.path.startsWith('/app/workspace')) return 'Bàn làm việc Agent';
  if (route.path.startsWith('/app/calls/')) return 'Chi tiết cuộc gọi & AI';
  if (route.path.startsWith('/app/calls')) return 'Lịch sử cuộc gọi & AI';
  if (route.path.startsWith('/app/analytics')) return 'Giám sát & Thống kê';
  if (route.path.startsWith('/app/settings')) return 'Cài đặt tổng đài';
  return 'Bảng điều khiển';
});

async function answerAndOpenWorkspace() {
  await sp.answer().catch(() => undefined);
  await router.push('/app/workspace');
}

function onLogout() {
  void sp.disconnect();
  auth.logout();
  void router.push('/');
}

onMounted(() => {
  rt.connect();
});
</script>
