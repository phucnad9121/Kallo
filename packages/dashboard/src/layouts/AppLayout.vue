<template>
  <div class="min-h-screen flex flex-col bg-[#F4F6F8] text-slate-900">
    <!-- Global Top Bar (Ommicom clean floating rail) -->
    <header class="sticky top-0 z-30 h-14 bg-[#F4F6F8]/95 backdrop-blur px-4 flex items-center justify-between gap-4">
      <!-- Left: Brand Logo -->
      <div class="flex items-center gap-3 shrink-0">
        <button
          type="button"
          class="lg:hidden w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-600"
          @click="mobileOpen = !mobileOpen"
        >
          <i :class="mobileOpen ? 'fa-solid fa-xmark' : 'fa-solid fa-bars'" class="text-xs"></i>
        </button>
        <RouterLink to="/app" class="flex items-center gap-2">
          <BrandLogo class="h-7" />
        </RouterLink>
      </div>

      <!-- Center: Pill Global Search + Green Quick Action Circle -->
      <div class="hidden md:flex items-center gap-2.5 flex-1 max-w-lg">
        <div class="flex-1 flex items-center gap-2.5 bg-white border border-slate-200/90 rounded-full px-4 py-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] focus-within:border-[#16A34A] transition">
          <i class="fa-solid fa-magnifying-glass text-xs text-slate-400"></i>
          <input
            v-model="globalSearch"
            type="text"
            placeholder="Tìm kiếm trong Kallo..."
            @keyup.enter="onGlobalSearch"
            class="w-full bg-transparent text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none"
          />
          <i class="fa-solid fa-sliders text-xs text-slate-400"></i>
        </div>

        <RouterLink
          to="/app/workspace"
          title="Mở nhanh Bàn làm việc & Softphone"
          class="w-9 h-9 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white flex items-center justify-center shadow-sm transition shrink-0"
        >
          <i class="fa-solid fa-plus text-sm"></i>
        </RouterLink>
      </div>

      <!-- Right: Softphone Pill + Gateway Status + User Pill -->
      <div class="flex items-center gap-2 shrink-0">
        <RouterLink
          to="/app/workspace"
          class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-slate-200/90 hover:border-[#16A34A] text-xs font-medium text-slate-700 transition"
        >
          <span
            class="w-2 h-2 rounded-full"
            :class="sp.isOnline ? 'bg-[#16A34A] animate-pulse' : 'bg-slate-300'"
          ></span>
          <span>{{ sp.isOnline ? `Ext ${sp.extension}` : 'Softphone' }}</span>
          <span
            v-if="sp.activeCall && sp.activeCall.state === 'active'"
            class="font-mono text-[11px] font-bold text-[#16A34A]"
          >
            {{ sp.formattedTimer }}
          </span>
        </RouterLink>

        <div
          class="relative w-9 h-9 rounded-full bg-white border border-slate-200/90 flex items-center justify-center text-slate-600"
          :title="rt.connected ? 'Realtime Gateway Online' : 'Realtime Gateway Offline'"
        >
          <i class="fa-regular fa-bell text-sm"></i>
          <span
            class="absolute -top-0.5 -right-0.5 px-1.5 min-w-[18px] h-[18px] rounded-full text-[10px] font-bold flex items-center justify-center text-white"
            :class="rt.connected ? 'bg-[#16A34A]' : 'bg-slate-400'"
          >
            {{ activeCallCount }}
          </span>
        </div>

        <div class="hidden sm:flex items-center gap-2 pl-3 pr-1.5 py-1 rounded-full bg-white border border-slate-200/90 text-xs">
          <i class="fa-solid fa-building text-slate-400 text-[11px]"></i>
          <span class="font-medium text-slate-700 max-w-[140px] truncate">{{ auth.email }}</span>
          <button
            @click="onLogout"
            title="Đăng xuất"
            class="w-6 h-6 rounded-full hover:bg-red-50 hover:text-red-600 text-slate-400 flex items-center justify-center transition"
          >
            <i class="fa-solid fa-right-from-bracket text-[11px]"></i>
          </button>
        </div>
      </div>
    </header>

    <!-- Body: Dual-Rail Left Nav + Floating White Content Sheet -->
    <div class="flex-1 flex gap-3 px-3 pb-4 min-h-0">
      <!-- RAIL 1: Circular Icon Rail (Desktop) -->
      <aside class="hidden lg:flex flex-col items-center gap-2.5 pt-1 w-12 shrink-0">
        <RouterLink
          v-for="mod in iconModules"
          :key="mod.id"
          :to="mod.to"
          :title="mod.label"
          class="w-10 h-10 rounded-full flex items-center justify-center transition shadow-[0_1px_2px_rgba(15,23,42,0.05)]"
          :class="
            activeModuleId === mod.id
              ? 'bg-[#16A34A] text-white shadow-[0_3px_10px_rgba(22,163,74,0.28)]'
              : 'bg-white text-slate-500 hover:text-[#16A34A] hover:bg-[#ECFDF5]'
          "
        >
          <i :class="mod.icon" class="text-sm"></i>
        </RouterLink>

        <div class="mt-auto">
          <RouterLink
            to="/"
            title="Về trang giới thiệu"
            class="w-10 h-10 rounded-full bg-white text-slate-400 hover:text-[#16A34A] flex items-center justify-center shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition"
          >
            <i class="fa-solid fa-globe text-sm"></i>
          </RouterLink>
        </div>
      </aside>

      <!-- RAIL 2: Contextual Floating White Sub-Menu Panel (Collapsible) -->
      <aside
        v-if="!subCollapsed"
        class="hidden lg:flex flex-col w-56 shrink-0 bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] py-4 relative self-start sticky top-16 max-h-[calc(100vh-5rem)] overflow-y-auto"
      >
        <div class="px-4 pb-2.5 text-[11px] font-bold uppercase tracking-wider text-[#16A34A]">
          {{ activeSubHeader }}
        </div>

        <nav class="space-y-4">
          <div v-for="grp in activeSubGroups" :key="grp.title || 'main'" class="space-y-0.5">
            <div v-if="grp.title" class="px-4 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {{ grp.title }}
            </div>
            <RouterLink
              v-for="link in grp.items"
              :key="link.to"
              :to="link.to"
              class="flex items-center gap-2.5 px-4 py-2 text-[13px] transition border-l-[3px]"
              :class="
                isSubLinkActive(link)
                  ? 'bg-[#ECFDF5] border-[#16A34A] text-[#16A34A] font-semibold'
                  : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-normal'
              "
            >
              <i :class="link.icon" class="w-4 text-center text-xs opacity-80"></i>
              <span class="truncate">{{ link.label }}</span>
            </RouterLink>
          </div>
        </nav>

        <!-- Collapse Chevron Pill on Right Edge (Ommicom signature) -->
        <button
          type="button"
          @click="subCollapsed = true"
          title="Thu gọn menu phụ"
          class="absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-9 rounded-full bg-white border border-slate-200 text-slate-400 hover:text-[#16A34A] hover:border-[#16A34A] flex items-center justify-center shadow-2xs transition"
        >
          <i class="fa-solid fa-chevron-left text-[9px]"></i>
        </button>
      </aside>

      <!-- Expand Button when Sub-Menu Collapsed -->
      <div v-else class="hidden lg:flex items-start pt-3">
        <button
          type="button"
          @click="subCollapsed = false"
          title="Mở rộng menu phụ"
          class="w-6 h-9 rounded-full bg-white border border-slate-200 text-slate-400 hover:text-[#16A34A] flex items-center justify-center shadow-2xs transition"
        >
          <i class="fa-solid fa-chevron-right text-[9px]"></i>
        </button>
      </div>

      <!-- Mobile Drawer -->
      <div
        v-if="mobileOpen"
        class="lg:hidden fixed inset-x-3 top-16 z-40 bg-white rounded-2xl border border-slate-200 shadow-xl p-3 space-y-1"
      >
        <RouterLink
          v-for="mod in iconModules"
          :key="mod.id"
          :to="mod.to"
          @click="mobileOpen = false"
          class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 hover:bg-[#ECFDF5] hover:text-[#16A34A]"
        >
          <i :class="mod.icon" class="w-4 text-center"></i>
          <span>{{ mod.label }}</span>
        </RouterLink>
      </div>

      <!-- MAIN FLOATING WHITE SHEET -->
      <main class="flex-1 min-w-0 bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <!-- Ommicom Breadcrumb Trail -->
        <div class="flex items-center gap-1.5 text-xs mb-2">
          <RouterLink to="/app" class="text-[#16A34A] hover:underline font-medium">Trang chủ</RouterLink>
          <span class="text-slate-300">/</span>
          <span class="text-[#16A34A] font-medium">{{ activeSubHeader }}</span>
          <span class="text-slate-300">/</span>
          <span class="text-slate-700 font-medium">{{ currentTitle }}</span>
        </div>

        <RouterView />
      </main>
    </div>

    <!-- Global Incoming Call Toast -->
    <div
      v-if="sp.incomingCall && route.path !== '/app/workspace'"
      class="fixed bottom-5 right-5 z-50 w-80 bg-white border-2 border-[#16A34A] rounded-2xl shadow-xl p-4 space-y-3"
    >
      <div class="flex items-center gap-3">
        <span class="w-10 h-10 rounded-full bg-[#16A34A] text-white flex items-center justify-center animate-pulse shrink-0">
          <i class="fa-solid fa-phone-volume text-sm"></i>
        </span>
        <div class="min-w-0">
          <div class="text-[10px] font-bold uppercase tracking-wider text-[#16A34A]">Cuộc gọi đến</div>
          <div class="text-sm font-bold text-slate-900 truncate">
            {{ sp.incomingCall.remoteName || sp.incomingCall.remoteNumber }}
          </div>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <button
          type="button"
          @click="answerAndOpenWorkspace"
          class="py-2 px-3 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
        >
          <i class="fa-solid fa-phone text-[11px]"></i> Nghe máy
        </button>
        <button
          type="button"
          @click="sp.hangup()"
          class="py-2 px-3 rounded-full bg-white hover:bg-red-50 border border-red-200 text-red-600 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
        >
          <i class="fa-solid fa-phone-slash text-[11px]"></i> Từ chối
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import BrandLogo from '../components/ui/BrandLogo.vue';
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

const subCollapsed = ref(false);
const mobileOpen = ref(false);
const globalSearch = ref('');

const activeCallCount = computed(() => Object.keys(rt.activeCalls).length);

const iconModules = [
  { id: 'home', label: 'Bảng điều khiển', to: '/app', icon: 'fa-solid fa-house' },
  { id: 'workspace', label: 'Khách hàng & Softphone', to: '/app/workspace', icon: 'fa-solid fa-address-book' },
  { id: 'calls', label: 'Lịch sử cuộc gọi', to: '/app/calls', icon: 'fa-solid fa-phone-volume' },
  { id: 'analytics', label: 'Báo cáo & Giám sát', to: '/app/analytics', icon: 'fa-solid fa-chart-column' },
  { id: 'campaigns', label: 'Chiến dịch gọi ra', to: '/app/campaigns', icon: 'fa-solid fa-bullhorn' },
  { id: 'settings', label: 'Cài đặt tổng đài', to: '/app/settings', icon: 'fa-solid fa-sliders' },
];

const activeModuleId = computed(() => {
  if (route.path === '/app') return 'home';
  if (route.path.startsWith('/app/workspace')) return 'workspace';
  if (route.path.startsWith('/app/calls')) return 'calls';
  if (route.path.startsWith('/app/analytics')) return 'analytics';
  if (route.path.startsWith('/app/campaigns')) return 'campaigns';
  if (route.path.startsWith('/app/settings')) return 'settings';
  return 'home';
});

const activeSubHeader = computed(() =>
  activeModuleId.value === 'settings' ? 'CÀI ĐẶT TỔNG ĐÀI' : 'TỔNG ĐÀI KALLO'
);

interface SubLink {
  to: string;
  label: string;
  icon: string;
  matchPath?: string;
  matchTab?: string;
}

const activeSubGroups = computed<{ title?: string; items: SubLink[] }[]>(() => {
  if (activeModuleId.value === 'settings') {
    return [
      {
        title: 'A. Người dùng & Máy nhánh',
        items: [
          { to: '/app/settings?tab=extensions', label: 'Máy nhánh', icon: 'fa-solid fa-phone-volume', matchTab: 'extensions' },
          { to: '/app/settings?tab=agents', label: 'Nhân viên', icon: 'fa-solid fa-id-badge', matchTab: 'agents' },
          { to: '/app/settings?tab=queues', label: 'Nhóm & Hàng đợi', icon: 'fa-solid fa-users-line', matchTab: 'queues' },
          { to: '/app/settings?tab=roles', label: 'Phân quyền', icon: 'fa-solid fa-user-shield', matchTab: 'roles' },
        ],
      },
      {
        title: 'B. Viễn thông & Định tuyến',
        items: [
          { to: '/app/settings?tab=trunks', label: 'SIP Trunks', icon: 'fa-solid fa-tower-cell', matchTab: 'trunks' },
          { to: '/app/settings?tab=dids', label: 'Đầu số Hotline', icon: 'fa-solid fa-hashtag', matchTab: 'dids' },
          { to: '/app/settings?tab=routing', label: 'Định tuyến Vào / Ra', icon: 'fa-solid fa-route', matchTab: 'routing' },
        ],
      },
      {
        title: 'C. Kịch bản & Tự động hóa',
        items: [
          { to: '/app/settings?tab=ivr', label: 'Lời chào IVR', icon: 'fa-solid fa-sitemap', matchTab: 'ivr' },
          { to: '/app/settings?tab=business-hours', label: 'Giờ làm việc', icon: 'fa-solid fa-business-time', matchTab: 'business-hours' },
          { to: '/app/settings?tab=blacklist', label: 'Danh sách chặn', icon: 'fa-solid fa-ban', matchTab: 'blacklist' },
        ],
      },
      {
        title: 'D. Tích hợp & Hệ thống',
        items: [
          { to: '/app/settings?tab=integrations', label: 'CRM / Webhook / SDK', icon: 'fa-solid fa-plug', matchTab: 'integrations' },
          { to: '/app/settings?tab=recording', label: 'Ghi âm & Lưu trữ', icon: 'fa-solid fa-hard-drive', matchTab: 'recording' },
          { to: '/app/settings?tab=security', label: 'Bảo mật', icon: 'fa-solid fa-shield-halved', matchTab: 'security' },
        ],
      },
    ];
  }

  return [
    {
      items: [
        { to: '/app', label: 'Bảng điều khiển', icon: 'fa-solid fa-house', matchPath: '/app' },
        { to: '/app/workspace', label: 'Khách hàng & Softphone', icon: 'fa-solid fa-address-book', matchPath: '/app/workspace' },
        { to: '/app/calls', label: 'Lịch sử cuộc gọi', icon: 'fa-solid fa-clock-rotate-left', matchPath: '/app/calls' },
        { to: '/app/analytics?tab=live', label: 'Giám sát trực tiếp', icon: 'fa-solid fa-tower-broadcast', matchTab: 'live' },
        { to: '/app/analytics?tab=stats', label: 'Báo cáo & Thống kê', icon: 'fa-solid fa-chart-column', matchTab: 'stats' },
        { to: '/app/campaigns', label: 'Chiến dịch gọi ra', icon: 'fa-solid fa-bullhorn', matchPath: '/app/campaigns' },
        { to: '/app/settings', label: 'Cài đặt tổng đài', icon: 'fa-solid fa-sliders', matchPath: '/app/settings' },
      ],
    },
  ];
});

function isSubLinkActive(link: SubLink) {
  if (activeModuleId.value === 'settings' && link.matchTab) {
    const cur = (route.query.tab as string) || 'extensions';
    return cur === link.matchTab;
  }
  if (route.path.startsWith('/app/analytics') && link.matchTab) {
    const cur = (route.query.tab as string) || 'live';
    return cur === link.matchTab;
  }
  if (link.matchPath === '/app') return route.path === '/app';
  if (link.matchPath) return route.path.startsWith(link.matchPath);
  return false;
}

const currentTitle = computed(() => {
  if (route.path === '/app') return 'Bảng điều khiển';
  if (route.path.startsWith('/app/workspace')) return 'Khách hàng & Softphone';
  if (route.path.startsWith('/app/calls/')) return 'Chi tiết cuộc gọi & AI';
  if (route.path.startsWith('/app/calls')) return 'Lịch sử cuộc gọi';
  if (route.path.startsWith('/app/analytics')) {
    return route.query.tab === 'stats' ? 'Báo cáo & Thống kê' : 'Giám sát trực tiếp';
  }
  if (route.path.startsWith('/app/campaigns')) return 'Chiến dịch gọi ra';
  if (route.path.startsWith('/app/settings')) {
    const cur = (route.query.tab as string) || 'extensions';
    for (const g of activeSubGroups.value) {
      const found = g.items.find((i) => i.matchTab === cur);
      if (found) return found.label;
    }
    return 'Cài đặt tổng đài';
  }
  return 'Bảng điều khiển';
});

function onGlobalSearch() {
  const q = globalSearch.value.trim();
  if (!q) return;
  void router.push({ path: '/app/calls', query: { q } });
}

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
