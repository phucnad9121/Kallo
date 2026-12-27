<template>
  <div class="min-h-screen flex flex-col bg-[#F5F5F4] text-stone-900" :class="{ 'workspace-shell': route.path === '/app/workspace' }">
    <!-- Global Top Bar (Unified Alignment & Focus States) -->
    <header class="sticky top-0 z-30 h-16 bg-[#F5F5F4]/95 backdrop-blur px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-4">
      <!-- Left: Brand Logo -->
      <div class="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          aria-label="Mở menu điều hướng"
          class="lg:hidden w-10 h-10 rounded-full bg-white border border-stone-200 flex items-center justify-center text-stone-600 hover:border-accent hover:text-accent-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent transition"
          @click="mobileOpen = !mobileOpen"
        >
          <i :class="mobileOpen ? 'fa-solid fa-xmark' : 'fa-solid fa-bars'" class="text-sm"></i>
        </button>
        <RouterLink to="/app" class="flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg">
          <BrandLogo class="h-7" />
        </RouterLink>
      </div>

      <!-- Center: Pill Global Search + Quick Action Circle -->
      <div class="hidden md:flex items-center gap-2.5 flex-1 max-w-xl">
        <div class="flex-1 h-10 flex items-center gap-2.5 bg-white border border-stone-200/90 rounded-full px-4 shadow-[0_1px_2px_rgba(10,10,10,0.03)] focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 transition">
          <i class="fa-solid fa-magnifying-glass text-sm text-stone-400"></i>
          <input
            v-model="globalSearch"
            type="text"
            placeholder="Tìm cuộc gọi theo số điện thoại hoặc máy nhánh"
            @keyup.enter="onGlobalSearch"
            class="w-full min-w-0 bg-transparent text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none"
          />
          <button type="button" title="Tìm nhanh khách, số, trang (Ctrl + K)" aria-label="Tìm nhanh" class="-mr-1.5 hidden shrink-0 rounded-full border border-stone-200 px-2 py-0.5 text-xs text-stone-500 transition hover:border-accent hover:text-accent-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent lg:block" @click="paletteOpen = true">Ctrl K</button>
        </div>

        <RouterLink
          to="/app/workspace?dial=1"
          title="Gọi nhanh"
          aria-label="Gọi nhanh"
          class="w-10 h-10 rounded-full bg-accent hover:bg-accent-hover text-white flex items-center justify-center shadow-sm transition shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-accent"
        >
          <i class="fa-solid fa-keyboard text-sm"></i>
        </RouterLink>
      </div>

      <!-- Right: Softphone Pill + Gateway Status + User Pill (Uniform 40px height) -->
      <div class="flex items-center gap-2 sm:gap-2.5 shrink-0">
        <label
          v-if="sp.isOnline"
          class="h-10 flex items-center gap-1.5 pl-3 pr-2 rounded-full border text-[13px] font-medium cursor-pointer transition focus-within:ring-2 focus-within:ring-accent"
          :class="sp.agentStatus === 'break' ? 'bg-amber-50 border-amber-300 text-amber-800' : 'bg-white border-stone-200/90 text-stone-700 hover:border-accent'"
        >
          <i class="text-xs" :class="sp.agentStatus === 'break' ? 'fa-solid fa-mug-hot' : 'fa-solid fa-circle-check text-green-500'"></i>
          <select :value="sp.agentStatus" aria-label="Trạng thái nhận cuộc gọi của bạn" class="bg-transparent cursor-pointer focus:outline-none" @change="changeStatus">
            <option value="available">Sẵn sàng</option>
            <option value="break">Tạm nghỉ</option>
          </select>
        </label>
        <RouterLink
          to="/app/workspace"
          :class="{ 'max-sm:!hidden': sp.isOnline }"
          class="h-10 inline-flex items-center gap-2 px-3 sm:px-4 rounded-full bg-white border border-stone-200/90 hover:border-accent whitespace-nowrap text-[13px] font-medium text-stone-700 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span
            class="w-2 h-2 rounded-full shrink-0"
            :class="sp.isOnline ? 'bg-green-500 animate-pulse' : 'bg-stone-300'"
          ></span>
          <span>{{ sp.isOnline ? `Máy ${sp.extension}` : sp.connectionLabel }}</span>
          <span
            v-if="sp.activeCall && sp.activeCall.state === 'active'"
            class="font-mono text-xs font-bold text-green-700"
          >
            {{ sp.formattedTimer }}
          </span>
        </RouterLink>

        <RouterLink
          v-if="canOpen(auth, '/app/analytics')"
          to="/app/analytics?tab=live"
          class="relative w-10 h-10 rounded-full bg-white border border-stone-200/90 hover:border-accent hover:text-accent-ink flex items-center justify-center text-stone-600 shrink-0 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          :title="liveCallsTitle"
          :aria-label="liveCallsTitle"
        >
          <i class="fa-solid fa-tower-broadcast text-sm" :class="rt.connected ? '' : 'text-stone-300'"></i>
          <span
            v-if="activeCallCount"
            class="absolute -top-0.5 -right-0.5 px-1 min-w-[18px] h-[18px] rounded-full bg-accent text-xs font-bold flex items-center justify-center text-white"
          >
            {{ activeCallCount }}
          </span>
        </RouterLink>

        <div :title="auth.email" class="hidden sm:flex h-10 items-center gap-2.5 pl-4 pr-2 rounded-full bg-white border border-stone-200/90 text-[13px]">
          <i class="fa-solid fa-building text-stone-400 text-xs"></i>
          <span class="hidden lg:inline font-medium text-stone-700 max-w-[160px] truncate">{{ auth.email }}</span>
          <button
            @click="onLogout"
            title="Đăng xuất"
            class="w-7 h-7 rounded-full hover:bg-red-50 hover:text-red-600 text-stone-400 flex items-center justify-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
          >
            <i class="fa-solid fa-right-from-bracket text-xs"></i>
          </button>
        </div>
      </div>
    </header>

    <!-- Body: Dual-Rail Left Nav + Full-Height Floating White Content Sheet -->
    <div class="app-body flex-1 flex gap-3.5 px-2.5 sm:px-4 pb-4 min-h-[calc(100vh-3.5rem)]">
      <!-- RAIL 1: Circular Icon Rail (Desktop) -->
      <aside class="hidden lg:flex flex-col items-center gap-1.5 pt-1 w-[72px] shrink-0 sticky top-14 h-[calc(100vh-4.5rem)]">
        <RouterLink
          v-for="mod in modules"
          :key="mod.id"
          :to="isModuleSoon(mod) ? route.fullPath : mod.to"
          :title="mod.label"
          @click="isModuleSoon(mod) && comingSoon(mod.label)"
          class="group w-full flex flex-col items-center gap-1 py-2 rounded-2xl transition"
          :class="activeModuleId === mod.id ? 'text-accent-ink' : 'text-stone-500 hover:text-accent-ink'"
        >
          <span
            class="w-10 h-10 rounded-full flex items-center justify-center transition shadow-[0_1px_2px_rgba(10,10,10,0.05)]"
            :class="
              activeModuleId === mod.id
                ? 'bg-accent text-white shadow-[0_3px_10px_rgba(22,163,74,0.25)]'
                : 'bg-white group-hover:bg-stone-100'
            "
          >
            <i :class="mod.icon" class="text-[15px]"></i>
          </span>
          <span class="text-xs font-semibold leading-none whitespace-nowrap">{{ mod.short }}</span>
        </RouterLink>

        <div class="mt-auto pb-1">
          <RouterLink
            to="/"
            title="Về trang giới thiệu"
            class="w-10 h-10 rounded-full bg-white text-stone-400 hover:text-accent-ink flex items-center justify-center shadow-[0_1px_2px_rgba(10,10,10,0.05)] transition"
          >
            <i class="fa-solid fa-globe text-[15px]"></i>
          </RouterLink>
        </div>
      </aside>

      <!-- RAIL 2: Contextual Floating White Sub-Menu Panel (CHỈ hiện khi phân hệ có mục con, kéo xuống tận chân trang) -->
      <aside
        v-if="hasSubMenu && !subCollapsed"
        class="hidden lg:flex flex-col w-60 shrink-0 bg-white rounded-2xl border border-stone-200/80 shadow-[0_1px_3px_rgba(10,10,10,0.04)] py-4 relative sticky top-14 h-[calc(100vh-4.5rem)]"
      >
        <div class="px-4 pb-3 text-xs font-bold uppercase tracking-wider text-accent-ink shrink-0">
          {{ activeSubHeader }}
        </div>

        <nav class="flex-1 overflow-y-auto overflow-x-hidden space-y-1">
          <div v-for="grp in activeSubGroups" :key="grp.title || 'main'" class="space-y-0.5">
            <button
              v-if="grp.title"
              type="button"
              class="w-full px-4 pt-2 pb-1.5 flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-stone-400 hover:text-stone-700 transition"
              @click="toggleGroup(grp.title)"
            >
              <span class="truncate">{{ grp.title }}</span>
              <i class="fa-solid text-[10px]" :class="isGroupOpen(grp) ? 'fa-minus' : 'fa-plus'"></i>
            </button>
            <template v-for="link in isGroupOpen(grp) ? grp.items : []" :key="link.to">
            <button
              v-if="link.soon"
              type="button"
              class="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm border-l-[3px] border-transparent text-stone-400 hover:bg-stone-50 transition"
              @click="comingSoon(link.label)"
            >
              <i :class="link.icon" class="w-4 text-center text-xs shrink-0"></i>
              <span class="truncate flex-1 text-left">{{ link.label }}</span>
              <i class="fa-solid fa-hourglass-half text-[10px]"></i>
            </button>
            <RouterLink
              v-else
              :to="link.to"
              class="flex items-center gap-2.5 px-4 py-2.5 text-sm transition border-l-[3px]"
              :class="
                isSubLinkActive(link)
                  ? 'bg-accent-soft border-accent text-accent-ink font-semibold'
                  : 'border-transparent text-stone-600 hover:bg-stone-50 hover:text-stone-900 font-normal'
              "
            >
              <i :class="link.icon" class="w-4 text-center text-xs opacity-85 shrink-0"></i>
              <span class="truncate">{{ link.label }}</span>
            </RouterLink>
            </template>
          </div>
        </nav>

        <!-- Collapse Chevron Pill on Right Edge -->
        <button
          type="button"
          @click="subCollapsed = true"
          title="Thu gọn menu phụ"
          class="absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-9 rounded-full bg-white border border-stone-200 text-stone-400 hover:text-accent-ink hover:border-accent flex items-center justify-center shadow-2xs transition z-10"
        >
          <i class="fa-solid fa-chevron-left text-[9px]"></i>
        </button>
      </aside>

      <!-- Expand Button when Sub-Menu Collapsed -->
      <div v-else-if="hasSubMenu && subCollapsed" class="hidden lg:flex items-start pt-3">
        <button
          type="button"
          @click="subCollapsed = false"
          title="Mở rộng menu phụ"
          class="w-6 h-9 rounded-full bg-white border border-stone-200 text-stone-400 hover:text-accent-ink flex items-center justify-center shadow-2xs transition"
        >
          <i class="fa-solid fa-chevron-right text-[9px]"></i>
        </button>
      </div>

      <!-- Mobile Drawer (includes active sub-menu items for mobile/tablet) -->
      <div
        v-if="mobileOpen"
        class="lg:hidden fixed inset-x-3 top-[68px] z-40 bg-white rounded-2xl border border-stone-200 shadow-xl p-4 space-y-3 max-h-[80vh] overflow-y-auto"
      >
        <!-- Ô tìm kiếm và đăng xuất trên thanh đầu bị ẩn ở màn hình nhỏ nên có thêm ở đây. -->
        <form class="md:hidden h-11 flex items-center gap-2.5 border border-stone-200 rounded-full px-4 focus-within:border-accent" @submit.prevent="onGlobalSearch">
          <i class="fa-solid fa-magnifying-glass text-sm text-stone-400"></i>
          <input v-model="globalSearch" type="search" aria-label="Tìm cuộc gọi" placeholder="Tìm theo số điện thoại" class="w-full min-w-0 bg-transparent text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none" />
        </form>
        <div class="space-y-1">
          <RouterLink
            v-for="mod in modules"
            :key="mod.id"
            :to="isModuleSoon(mod) ? route.fullPath : mod.to"
            @click="isModuleSoon(mod) ? comingSoon(mod.label) : (mobileOpen = false)"
            class="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition"
            :class="activeModuleId === mod.id ? 'bg-accent-soft text-accent-ink font-semibold' : 'text-stone-700 hover:bg-stone-50'"
          >
            <i :class="mod.icon" class="w-4 text-center"></i>
            <span>{{ mod.label }}</span>
          </RouterLink>
        </div>

        <div v-if="hasSubMenu" class="pt-3 border-t border-stone-100 space-y-2">
          <div class="px-3 text-xs font-bold uppercase tracking-wider text-accent-ink">{{ activeSubHeader }}</div>
          <div v-for="grp in activeSubGroups" :key="grp.title || 'm'" class="space-y-0.5">
            <div v-if="grp.title" class="px-3 pt-1 text-xs font-semibold uppercase text-stone-400">{{ grp.title }}</div>
            <RouterLink
              v-for="link in grp.items"
              :key="link.to"
              :to="link.soon ? route.fullPath : link.to"
              @click="link.soon ? comingSoon(link.label) : (mobileOpen = false)"
              class="flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-sm text-stone-600 hover:bg-stone-100 hover:text-accent-ink"
            >
              <i :class="link.icon" class="w-4 text-center text-xs"></i>
              <span>{{ link.label }}</span>
            </RouterLink>
          </div>
        </div>

        <div class="sm:hidden pt-3 border-t border-stone-100 flex items-center justify-between gap-3">
          <span class="min-w-0 truncate px-3 text-[13px] text-stone-600">{{ auth.email }}</span>
          <BaseButton variant="danger" size="sm" icon="fa-solid fa-right-from-bracket" @click="onLogout">Đăng xuất</BaseButton>
        </div>
      </div>

      <!-- MAIN FLOATING WHITE SHEET (Full Viewport Height) -->
      <main class="app-content flex-1 min-w-0 bg-white rounded-2xl border border-stone-200/80 shadow-[0_1px_3px_rgba(10,10,10,0.04)] p-4 sm:p-7 flex flex-col min-h-[calc(100vh-4.5rem)]">
        <!-- Breadcrumb Trail -->
        <div class="shrink-0 flex items-center gap-1.5 text-[13px] mb-2.5 whitespace-nowrap overflow-hidden">
          <RouterLink to="/app" class="text-accent-ink hover:underline font-medium">Trang chủ</RouterLink>
          <template v-if="hasSubMenu">
            <span class="text-stone-300">/</span>
            <span class="text-stone-500">{{ activeSubHeader }}</span>
          </template>
          <span class="text-stone-300">/</span>
          <span class="text-stone-700 font-medium truncate">{{ currentTitle }}</span>
        </div>

        <div class="app-route-content flex-1">
          <RouterView />
        </div>
      </main>
    </div>

    <!-- Thông báo ngắn (toast) -->
    <div class="fixed top-20 inset-x-3 sm:inset-x-0 sm:mx-auto sm:w-96 z-50 space-y-2 pointer-events-none">
      <div
        v-for="t in toasts"
        :key="t.id"
        :role="t.type === 'error' ? 'alert' : 'status'"
        class="pointer-events-auto flex items-start gap-2.5 pl-4 pr-2 py-2.5 rounded-2xl bg-white border text-stone-800 text-sm shadow-xl"
        :class="t.type === 'error' ? 'border-red-200' : 'border-stone-200'"
      >
        <i :class="[t.icon, TOAST_COLOR[t.type]]" class="mt-1 text-sm" aria-hidden="true"></i>
        <span class="min-w-0 flex-1 py-0.5 break-words">{{ t.message }}</span>
        <button v-if="t.action" type="button" class="shrink-0 rounded-full px-2 py-0.5 font-semibold text-accent-ink hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" @click="runToast(t)">{{ t.action.label }}</button>
        <button type="button" aria-label="Đóng thông báo" class="w-6 h-6 shrink-0 rounded-full text-stone-400 hover:bg-stone-100 hover:text-stone-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" @click="dismiss(t.id)"><i class="fa-solid fa-xmark text-xs"></i></button>
      </div>
    </div>

    <ConfirmDialog />
    <CommandPalette v-model:open="paletteOpen" :pages="pages" />

    <!-- Khách chờ video và cuộc gọi đến xếp chồng, không đè nhau trên màn hình hẹp. -->
    <div class="fixed bottom-4 inset-x-3 sm:left-auto sm:right-5 sm:w-80 z-50 space-y-3">
    <div v-if="guestWaiting" role="status" class="bg-white border border-accent rounded-2xl shadow-xl p-4 flex items-center gap-3">
      <span class="w-10 h-10 rounded-full bg-accent text-white flex items-center justify-center shrink-0"><i class="fa-solid fa-video text-sm"></i></span>
      <div class="min-w-0 flex-1 text-sm font-semibold text-stone-900">Khách đang chờ bạn trong phòng video</div>
      <BaseButton size="sm" @click="router.push(`/app/video/${guestWaiting.call_id}`)">Vào</BaseButton>
    </div>

    <AfterCallPanel />
    <CallBar v-if="route.path !== '/app/workspace'" />

    <!-- Global Incoming Call Toast -->
    <div
      v-if="sp.incomingCall && route.path !== '/app/workspace'"
      role="alert"
      class="bg-white border-2 border-accent rounded-2xl shadow-xl p-4 space-y-3"
    >
      <div class="flex items-center gap-3">
        <span class="w-10 h-10 rounded-full bg-accent text-white flex items-center justify-center animate-pulse shrink-0">
          <i class="fa-solid fa-phone-volume text-sm"></i>
        </span>
        <div class="min-w-0">
          <div class="text-xs font-bold uppercase tracking-wider text-accent-ink">Cuộc gọi đến</div>
          <div class="text-sm font-bold text-stone-900 truncate">
            {{ book.nameOf(sp.incomingCall.remoteNumber) || sp.incomingCall.remoteName || sp.incomingCall.remoteNumber }}
          </div>
          <div v-if="book.nameOf(sp.incomingCall.remoteNumber)" class="font-mono text-xs text-stone-600">{{ sp.incomingCall.remoteNumber }}</div>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <button
          type="button"
          @click="answerAndOpenWorkspace"
          class="py-2 px-3 rounded-full bg-accent hover:bg-accent-hover text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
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
  </div>
</template>

<script setup lang="ts">
import BrandLogo from '../components/ui/BrandLogo.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import CommandPalette from '../components/CommandPalette.vue';
import ConfirmDialog from '../components/ui/ConfirmDialog.vue';
import AfterCallPanel from '../components/AfterCallPanel.vue';
import CallBar from '../components/CallBar.vue';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useCustomersStore } from '../stores/customers';
import { useSoftphoneStore } from '../stores/softphone';
import { useRealtimeStore } from '../stores/realtime';
import { useCallShortcuts } from '../composables/useCallShortcuts';
import { useToast, type Toast, type ToastType } from '../composables/useToast';
import { apiFetch } from '../api/client';
import { canOpen } from '../router/access';
import type { VideoCall } from '../views/video/video';

const auth = useAuthStore();
const sp = useSoftphoneStore();
const rt = useRealtimeStore();
const book = useCustomersStore();
const router = useRouter();
const route = useRoute();

// Màn hình 1024-1279px không đủ chỗ cho cả hai menu: thu gọn sẵn menu phụ, người dùng tự mở khi cần.
const subCollapsed = ref(window.innerWidth < 1280);
const mobileOpen = ref(false);
const globalSearch = ref('');
const { toasts, dismiss, comingSoon } = useToast();
const TOAST_COLOR: Record<ToastType, string> = { info: 'text-stone-500', success: 'text-green-600', warning: 'text-amber-600', error: 'text-red-600' };
function runToast(t: Toast) {
  dismiss(t.id);
  void t.action?.run();
}

const activeCallCount = computed(() => Object.keys(rt.activeCalls).length);
const liveCallsTitle = computed(() => !rt.connected ? 'Mất kết nối dữ liệu trực tiếp'
  : activeCallCount.value ? `${activeCallCount.value} cuộc gọi đang diễn ra` : 'Chưa có cuộc gọi đang diễn ra');

interface SubLink {
  to: string;
  label: string;
  icon: string;
  path: string;
  tab?: string;
  exact?: boolean;
  soon?: boolean; // chưa nối API: bấm vào chỉ báo "sắp ra mắt"
}
interface SubGroup {
  title?: string;
  items: SubLink[];
}
interface NavModule {
  id: string;
  label: string;
  short: string;
  to: string;
  icon: string;
  groups: SubGroup[];
}

// Tab mặc định của từng trang có tab con
const DEFAULT_TAB: Record<string, string> = { '/app/settings': 'extensions', '/app/analytics': 'live' };

function st(tab: string, label: string, icon: string, soon = false): SubLink {
  return { to: `/app/settings?tab=${tab}`, label, icon, path: '/app/settings', tab, soon };
}

// Phân hệ theo mô hình tổng đài: Vận hành / Tổng đài / Báo cáo / Quản trị
const iconModules: NavModule[] = [
  { id: 'home', label: 'Tổng quan', short: 'Tổng quan', to: '/app', icon: 'fa-solid fa-gauge-high', groups: [] },
  {
    id: 'ops',
    label: 'Vận hành',
    short: 'Vận hành',
    to: '/app/workspace',
    icon: 'fa-solid fa-headset',
    groups: [
      {
        items: [
          { to: '/app/workspace', label: 'Bàn làm việc', icon: 'fa-solid fa-address-book', path: '/app/workspace' },
          { to: '/app/video', label: 'Gọi video', icon: 'fa-solid fa-video', path: '/app/video' },
          { to: '/app/campaigns', label: 'Chiến dịch gọi ra', icon: 'fa-solid fa-bullhorn', path: '/app/campaigns' },
        ],
      },
    ],
  },
  {
    id: 'pbx',
    label: 'Tổng đài',
    short: 'Tổng đài',
    to: '/app/settings?tab=extensions',
    icon: 'fa-solid fa-phone',
    groups: [
      {
        title: 'Máy nhánh & Nhân viên',
        items: [
          st('extensions', 'Máy nhánh', 'fa-solid fa-phone-volume'),
          st('agents', 'Nhân viên', 'fa-solid fa-id-badge'),
          st('queues', 'Hàng đợi', 'fa-solid fa-users-line'),
          st('ring-groups', 'Nhóm đổ chuông', 'fa-solid fa-people-group'),
        ],
      },
      {
        title: 'Định tuyến cuộc gọi',
        items: [
          st('trunks', 'SIP Trunk', 'fa-solid fa-tower-cell'),
          st('dids', 'Đầu số Hotline', 'fa-solid fa-hashtag'),
          st('routing', 'Định tuyến Vào / Ra', 'fa-solid fa-route'),
        ],
      },
      {
        title: 'Công cụ cuộc gọi đến',
        items: [
          st('ivr', 'Lời chào IVR', 'fa-solid fa-sitemap'),
          st('business-hours', 'Giờ làm việc', 'fa-solid fa-business-time'),
          st('blacklist', 'Danh sách chặn', 'fa-solid fa-ban'),
        ],
      },
      {
        title: 'Nền tảng',
        items: [st('tenants', 'Doanh nghiệp', 'fa-solid fa-building')],
      },
    ],
  },
  {
    id: 'reports',
    label: 'Báo cáo',
    short: 'Báo cáo',
    to: '/app/calls',
    icon: 'fa-solid fa-file-lines',
    groups: [
      {
        title: 'Nhật ký cuộc gọi',
        items: [{ to: '/app/calls', label: 'Lịch sử cuộc gọi', icon: 'fa-solid fa-list', path: '/app/calls' }],
      },
      {
        title: 'Chất lượng cuộc gọi',
        items: [{ to: '/app/insights', label: 'Phân tích AI', icon: 'fa-solid fa-wand-magic-sparkles', path: '/app/insights' }],
      },
      {
        title: 'Báo cáo tổng đài',
        items: [
          { to: '/app/analytics?tab=live', label: 'Giám sát trực tiếp', icon: 'fa-solid fa-tower-broadcast', path: '/app/analytics', tab: 'live' },
          { to: '/app/analytics?tab=stats', label: 'Thống kê & SLA', icon: 'fa-solid fa-chart-column', path: '/app/analytics', tab: 'stats' },
        ],
      },
    ],
  },
  {
    id: 'admin',
    label: 'Quản trị',
    short: 'Quản trị',
    to: '/app/settings?tab=integrations',
    icon: 'fa-solid fa-user-gear',
    groups: [
      {
        title: 'Hệ thống',
        items: [
          st('ai', 'Kallo AI', 'fa-solid fa-wand-magic-sparkles'),
          st('recording', 'Ghi âm & Lưu trữ', 'fa-solid fa-hard-drive'),
          st('security', 'Bảo mật', 'fa-solid fa-shield-halved'),
        ],
      },
      { title: 'Tích hợp', items: [st('integrations', 'CRM / Webhook / SDK', 'fa-solid fa-plug')] },
    ],
  },
];

// Chỉ hiện mục mà vai trò này dùng được; phân hệ không còn mục nào thì ẩn luôn.
const modules = computed(() => iconModules.flatMap((m) => {
  if (!m.groups.length) return [m];
  const groups = m.groups
    .map((g) => ({ ...g, items: g.items.filter((i) => canOpen(auth, i.path, i.tab)) }))
    .filter((g) => g.items.length);
  return groups.length ? [{ ...m, groups }] : [];
}));

useCallShortcuts();
const paletteOpen = ref(false);
const pages = computed(() => modules.value.flatMap((m): { label: string; to: string; icon: string }[] => (m.groups.length ? m.groups.flatMap((g) => g.items.filter((i) => !i.soon)) : [m])));

function isSubLinkActive(link: SubLink) {
  if (link.soon) return false;
  if (link.exact ? route.path !== link.path : !route.path.startsWith(link.path)) return false;
  if (!link.tab) return true;
  const cur = (route.query.tab as string) || DEFAULT_TAB[link.path];
  return cur === link.tab;
}

const activeModule = computed(() => {
  if (route.path === '/app') return modules.value[0];
  return (
    modules.value.find((m) => m.groups.some((g) => g.items.some(isSubLinkActive))) ??
    modules.value.find((m) => m.groups.some((g) => g.items.some((i) => !i.soon && route.path.startsWith(i.path)))) ??
    modules.value[0]
  );
});
// Phân hệ chưa có mục nào dùng được thì cả phân hệ báo "sắp ra mắt"
function isModuleSoon(mod: NavModule) {
  return mod.groups.length > 0 && mod.groups.every((g) => g.items.every((i) => i.soon));
}
const activeModuleId = computed(() => activeModule.value.id);
const activeSubHeader = computed(() => activeModule.value.label);
const activeSubGroups = computed(() => activeModule.value.groups);
const hasSubMenu = computed(() => activeSubGroups.value.length > 0);

// Nhóm menu dạng accordion: nhóm chứa trang hiện tại luôn mở
const collapsedGroups = ref<Set<string>>(new Set());
function toggleGroup(title: string) {
  const s = new Set(collapsedGroups.value);
  if (s.has(title)) s.delete(title);
  else s.add(title);
  collapsedGroups.value = s;
}
function isGroupOpen(grp: SubGroup) {
  if (!grp.title) return true;
  return !collapsedGroups.value.has(grp.title) || grp.items.some(isSubLinkActive);
}

const currentTitle = computed(() => {
  if (route.path === '/app') return 'Tổng quan';
  if (route.path.startsWith('/app/video/')) return 'Phòng gọi video';
  if (route.path.startsWith('/app/calls/')) return 'Chi tiết cuộc gọi & AI';
  if (route.path.startsWith('/app/insights')) return 'Phân tích AI';
  for (const g of activeSubGroups.value) {
    const found = g.items.find(isSubLinkActive);
    if (found) return found.label;
  }
  return activeModule.value.label;
});

function onGlobalSearch() {
  const q = globalSearch.value.trim();
  if (!q) return;
  mobileOpen.value = false;
  void router.push({ path: '/app/calls', query: { q } });
}

async function answerAndOpenWorkspace() {
  await sp.answer().catch(() => undefined);
  await router.push('/app/workspace');
}

async function onLogout() {
  // disconnect() hủy ý định kết nối đồng bộ; không giữ UI đăng nhập trong lúc chờ SIP đóng.
  const stopped = sp.disconnect();
  auth.logout();
  await router.push('/');
  await stopped.catch(() => undefined);
}

async function changeStatus(e: Event) {
  const el = e.target as HTMLSelectElement;
  await sp.setAgentStatus(el.value as 'available' | 'break');
  el.value = sp.agentStatus; // máy chủ từ chối thì ô chọn quay về trạng thái thật
}
// Quản lý có thể đổi hộ: ô chọn đi theo. Sự kiện thiết bị (agent_id là số máy) không nói gì về việc nghỉ.
watch(() => rt.agents[sp.extension], (a) => {
  if (a?.paused || a?.status === 'break') sp.rememberStatus('break');
  else if (a?.status === 'available' && a.agent_id !== a.extension) sp.rememberStatus('available');
});

const guestWaiting = computed(() => Object.values(rt.videoCalls).find((c) =>
  c.owner_user_id === auth.userId && c.guest_present && !c.agent_present && route.path !== `/app/video/${c.call_id}`));
// Sự kiện video không được phát lại khi vừa kết nối: tự hỏi xem có khách nào đang chờ sẵn.
watch(() => rt.connected, async (on) => {
  if (!on) return;
  const res = await apiFetch<{ items: VideoCall[] }>('/video/calls?status=waiting').catch(() => null);
  res?.items.forEach((c) => {
    if (!rt.videoCalls[c.id]) rt.setVideoCall({ call_id: c.id, owner_user_id: c.created_by, status: c.status, agent_present: c.agent_present, guest_present: c.guest_present });
  });
});

// Đóng hoặc tải lại trang giữa cuộc gọi sẽ làm rớt máy: hỏi lại, và chỉ hỏi khi đang có cuộc gọi.
function warnLeave(e: BeforeUnloadEvent) { e.preventDefault(); }
watch(() => !!sp.activeCall, (inCall) => {
  if (inCall) window.addEventListener('beforeunload', warnLeave);
  else window.removeEventListener('beforeunload', warnLeave);
}, { immediate: true });
onUnmounted(() => window.removeEventListener('beforeunload', warnLeave));

onMounted(() => {
  // Chỉ để hiện tên người gọi; chưa tải được thì hiện số như cũ.
  if (!book.items.length) void book.load().catch(() => undefined);
  rt.connect();
  void sp.autoConnect();
});
</script>

<style scoped>
/* Chỉ khóa chiều cao Bàn làm việc trên desktop; các trang và màn hình nhỏ vẫn cuộn tự nhiên. */
@media (min-width: 1280px) {
  .workspace-shell {
    height: 100dvh;
    min-height: 0;
    overflow: hidden;
  }
  .workspace-shell > header {
    flex-shrink: 0;
  }
  .workspace-shell .app-body {
    min-height: 0;
    overflow: hidden;
  }
  .workspace-shell .app-body > aside {
    position: relative;
    top: auto;
    height: 100%;
    min-height: 0;
  }
  /* Menu phụ đã tự cuộn bên trong; để tràn thì nút thu gọn ở mép không bị cắt. */
  .workspace-shell .app-body > aside + aside {
    overflow: visible;
  }
  .workspace-shell .app-content {
    min-height: 0;
    padding: 1.25rem;
    overflow: hidden;
  }
  .workspace-shell .app-route-content {
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
  }
}
</style>
