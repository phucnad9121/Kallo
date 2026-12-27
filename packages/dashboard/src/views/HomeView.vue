<template>
  <div class="space-y-5">
    <PageHeader title="Bảng điều khiển tổng đài">
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="refresh">Làm mới</BaseButton>
      </template>
    </PageHeader>

    <!-- Việc cần làm: chỉ hiện khi có việc hoặc khi không đếm được. -->
    <BaseCard v-if="tasks.length || taskErrors.length" class="!h-auto" title="Việc cần làm" icon="fa-solid fa-bell" no-padding>
      <ul class="divide-y divide-stone-100">
        <li v-for="t in tasks" :key="t.to">
          <RouterLink :to="t.to" class="flex items-center gap-3 px-4 py-3 transition hover:bg-stone-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent sm:px-6">
            <span class="flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 px-2 font-mono text-sm font-bold text-amber-800">{{ t.count.toLocaleString('vi-VN') }}</span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-semibold text-stone-900">{{ t.title }}</span>
              <span class="block text-[13px] text-stone-500">{{ t.note }}</span>
            </span>
            <span class="shrink-0 text-[13px] font-semibold text-accent-ink">{{ t.action }}</span>
          </RouterLink>
        </li>
        <li v-if="taskErrors.length" role="alert" class="flex items-center gap-3 px-4 py-3 text-[13px] text-stone-600 sm:px-6">
          <i class="fa-solid fa-triangle-exclamation text-amber-600"></i>
          <span class="flex-1">Không tải được {{ taskErrors.join(', ') }}.</span>
          <button type="button" class="font-semibold text-accent-ink hover:underline" @click="loadTasks">Thử lại</button>
        </li>
      </ul>
    </BaseCard>

    <SetupChecklist v-if="auth.isAdmin" />

    <!-- Hàng trạng thái nhanh -->
    <div class="tile-grid xl:grid-cols-4">
      <component
        :is="canOpen(auth, t.to) ? RouterLink : 'div'"
        v-for="t in statusTiles"
        :key="t.label"
        :to="canOpen(auth, t.to) ? t.to : undefined"
        class="flex items-center gap-4 rounded-2xl border border-stone-200/85 bg-white p-4 sm:p-5 shadow-[var(--kallo-shadow-card)]"
        :class="{ 'transition hover:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent': canOpen(auth, t.to) }"
      >
        <span class="hidden sm:flex w-11 h-11 rounded-full bg-accent-soft text-accent-ink items-center justify-center shrink-0">
          <i :class="t.icon"></i>
        </span>
        <div class="min-w-0">
          <div class="text-[13px] font-medium text-stone-500">{{ t.label }}</div>
          <div class="text-2xl font-bold font-mono text-stone-900 leading-tight">{{ loaded ? t.value : '–' }}</div>
          <div class="text-xs text-stone-500">{{ loaded ? t.note : error ? 'Không tải được' : 'Đang tải...' }}</div>
        </div>
      </component>
    </div>

    <div class="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
      <!-- Lưu lượng cuộc gọi hôm nay theo giờ -->
      <BaseCard class="lg:col-span-8" title="Lưu lượng cuộc gọi hôm nay" icon="fa-solid fa-chart-column">
        <LoadState v-if="!loaded" :error="error" :loading="loading" @retry="loadSummary" />
        <EmptyState v-else-if="!todayCalls.length" icon="fa-solid fa-chart-column" title="Hôm nay chưa có cuộc gọi nào" description="Biểu đồ theo giờ sẽ hiện ngay khi có cuộc gọi đầu tiên." />
        <template v-else>
        <div class="flex flex-wrap gap-4 text-xs text-stone-500 mb-4">
          <span v-for="d in directions" :key="d.key" class="inline-flex items-center gap-1.5">
            <span class="w-3 h-3 rounded-sm" :class="d.color"></span>{{ d.label }}
          </span>
        </div>
        <div class="h-44 flex items-end gap-1 border-b border-stone-200">
          <div v-for="(h, i) in hourly" :key="i" class="flex-1 h-full flex flex-col justify-end" :title="`${i}:00 - ${h.total} cuộc`">
            <div v-for="d in directions" :key="d.key" :class="d.color" :style="{ height: `${(h[d.key] / maxHour) * 100}%` }"></div>
          </div>
        </div>
        <div class="flex justify-between text-[11px] font-mono text-stone-400 mt-1.5">
          <span v-for="h in [0, 4, 8, 12, 16, 20, 24]" :key="h">{{ String(h).padStart(2, '0') }}:00</span>
        </div>
        <div class="grid grid-cols-3 divide-x divide-stone-100 mt-5 text-center">
          <div v-for="d in directions" :key="d.key">
            <div class="text-xl font-bold font-mono text-stone-900">{{ totals[d.key] }}</div>
            <div class="text-xs text-stone-500">{{ d.label }}</div>
          </div>
        </div>
        </template>
      </BaseCard>

      <!-- Dịch vụ hệ thống -->
      <BaseCard class="lg:col-span-4" title="Dịch vụ hệ thống" icon="fa-solid fa-server">
        <ul class="space-y-4">
          <li v-for="s in services" :key="s.label" class="flex items-center gap-3">
            <span class="w-9 h-9 rounded-full border border-stone-200 text-stone-600 flex items-center justify-center shrink-0 text-xs">
              <i :class="s.icon"></i>
            </span>
            <div class="min-w-0 flex-1">
              <div class="text-[13px] font-semibold text-stone-800">{{ s.label }}</div>
            </div>
            <BaseBadge :tone="s.ok ? 'success' : 'neutral'">{{ s.ok ? 'Hoạt động' : 'Ngắt kết nối' }}</BaseBadge>
          </li>
        </ul>
      </BaseCard>

      <!-- Truy cập nhanh -->
      <BaseCard class="lg:col-span-12" title="Truy cập nhanh" icon="fa-solid fa-bolt">
        <div class="grid grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-4 gap-3">
          <RouterLink
            v-for="q in quickLinks"
            :key="q.to"
            :to="q.to"
            class="group flex items-center gap-3 rounded-xl border border-stone-200/80 p-3 hover:border-accent transition"
          >
            <span class="w-8 h-8 rounded-lg bg-stone-100 text-stone-600 flex items-center justify-center shrink-0 text-xs"><i :class="q.icon"></i></span>
            <span class="text-[13px] font-semibold text-stone-800 group-hover:text-accent-ink">{{ q.title }}</span>
          </RouterLink>
        </div>
      </BaseCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useRealtimeStore } from '../stores/realtime';
import { useSoftphoneStore } from '../stores/softphone';
import { useAuthStore } from '../stores/auth';
import { canOpen } from '../router/access';
import { api, apiFetch } from '../api/client';
import { aiApi } from '../api/ai';
import { ANY_ALERT, daysAgo, localDay, toQuery } from '../components/ai/filter';
import { groupMissed, type CallbackItem } from '../components/callbacks';
import SetupChecklist from '../components/SetupChecklist.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import LoadState from '../components/ui/LoadState.vue';
import { useLoad } from '../composables/useLoad';

type Dir = 'inbound' | 'outbound' | 'internal';
interface CallLog {
  id: string;
  direction: string;
  ended_at: string;
}

const rt = useRealtimeStore();
const sp = useSoftphoneStore();
const auth = useAuthStore();
const extCount = ref(0);
const queues = ref<{ members?: string[] }[]>([]);
const callTotal = ref(0);
const apiOk = ref(false);
const todayTotal = ref(0);
const todayCalls = ref<CallLog[]>([]);

const liveCalls = computed(() => Object.keys(rt.activeCalls).length);
const onlineAgents = computed(() => Object.values(rt.agents).filter((a) => a.status !== 'offline').length);

const today = localDay(new Date());
const statusTiles = computed(() => [
  { label: 'Máy nhánh', value: extCount.value, note: `${onlineAgents.value} đang trực tuyến`, icon: 'fa-solid fa-phone', to: '/app/settings?tab=extensions' },
  { label: 'Hàng đợi', value: queues.value.length, note: 'đang cấu hình', icon: 'fa-solid fa-users-line', to: '/app/settings?tab=queues' },
  { label: 'Cuộc gọi hôm nay', value: todayTotal.value, note: `${callTotal.value} cuộc từ trước tới nay`, icon: 'fa-solid fa-phone-volume', to: `/app/calls?from=${today}&to=${today}` },
  { label: 'Đang diễn ra', value: liveCalls.value, note: 'cuộc gọi lúc này', icon: 'fa-solid fa-headset', to: '/app/analytics?tab=live' },
]);

const directions: { key: Dir; label: string; color: string }[] = [
  { key: 'outbound', label: 'Gọi ra', color: 'bg-accent' },
  { key: 'inbound', label: 'Gọi vào', color: 'bg-stone-500' },
  { key: 'internal', label: 'Nội bộ', color: 'bg-stone-300' },
];

function dirOf(c: CallLog): Dir {
  if (c.direction === 'outbound' || c.direction === 'inbound') return c.direction;
  return 'internal';
}

const hourly = computed(() => {
  const rows = Array.from({ length: 24 }, () => ({ inbound: 0, outbound: 0, internal: 0, total: 0 }));
  for (const c of todayCalls.value) {
    const r = rows[new Date(c.ended_at).getHours()];
    r[dirOf(c)]++;
    r.total++;
  }
  return rows;
});
const maxHour = computed(() => Math.max(1, ...hourly.value.map((h) => h.total)));
const totals = computed(() => {
  const t = { inbound: 0, outbound: 0, internal: 0 };
  for (const c of todayCalls.value) t[dirOf(c)]++;
  return t;
});

const services = computed(() => [
  { label: 'API Backend', icon: 'fa-solid fa-code', ok: apiOk.value },
  { label: 'Realtime Gateway', icon: 'fa-solid fa-tower-broadcast', ok: rt.connected },
  { label: 'Softphone WebRTC', icon: 'fa-solid fa-phone', ok: sp.isOnline },
]);

const quickLinks = computed(() => [
  { to: '/app/settings?tab=extensions', title: 'Máy nhánh', icon: 'fa-solid fa-phone-volume' },
  { to: '/app/settings?tab=queues', title: 'Hàng đợi', icon: 'fa-solid fa-users-line' },
  { to: '/app/calls', title: 'Lịch sử & Ghi âm', icon: 'fa-solid fa-microphone-lines' },
  { to: '/app/analytics?tab=live', title: 'Giám sát trực tiếp', icon: 'fa-solid fa-tower-broadcast' },
  { to: '/app/workspace', title: 'Bàn làm việc', icon: 'fa-solid fa-headset' },
  { to: '/app/video', title: 'Gọi video', icon: 'fa-solid fa-video' },
].filter((q) => canOpen(auth, q.to)).slice(0, 4));

const { loading, loaded, error, load: loadSummary } = useLoad(async () => {
  apiOk.value = (await apiFetch<{ status: string }>('/health').catch(() => ({ status: 'down' }))).status === 'ok';
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  type CallPage = { items: CallLog[]; total: number };
  const since = encodeURIComponent(midnight.toISOString());
  const pageOf = (n: number) => apiFetch<CallPage>(`/calls?page=${n}&page_size=500&since=${since}`);
  const [exts, queueRows, all, first] = await Promise.all([
    api.listExtensions<unknown[]>(),
    api.listQueues<{ members?: string[] }[]>(),
    apiFetch<CallPage>('/calls?page_size=1'),
    pageOf(1),
  ]);
  extCount.value = exts?.length || 0;
  queues.value = queueRows || [];
  callTotal.value = all?.total || 0;
  todayTotal.value = first?.total || 0;
  // Ngày đông cuộc gọi có nhiều trang. Cuộc mới chen vào giữa lúc tải làm lệch trang nên lọc trùng theo mã.
  const rest = await Promise.all(Array.from({ length: Math.max(0, Math.ceil(todayTotal.value / 500) - 1) }, (_, i) => pageOf(i + 2)));
  todayCalls.value = [...new Map([first, ...rest].flatMap((p) => p?.items || []).map((c) => [c.id, c])).values()];
});

const missed = ref(0);
const alerts = ref(0);
const taskErrors = ref<string[]>([]);
const alertRange = { from: daysAgo(6), to: today };
async function loadTasks() {
  const failed: string[] = [];
  await Promise.all([
    apiFetch<CallbackItem[]>('/callbacks?status=pending').then((r) => { missed.value = groupMissed(r || []).length; }).catch(() => failed.push('danh sách cần gọi lại')),
    canOpen(auth, '/app/insights') && aiApi.report(toQuery(alertRange)).then((r) => { alerts.value = r.with_alerts; }).catch(() => failed.push('cảnh báo AI')),
  ]);
  taskErrors.value = failed;
}
const emptyQueues = computed(() => (canOpen(auth, '/app/settings') ? queues.value.filter((q) => !q.members?.length).length : 0));
const tasks = computed(() => [
  { count: missed.value, title: 'Người gọi nhỡ chờ gọi lại', note: 'Mỗi người chỉ tính một lần dù gọi nhiều cuộc.', action: 'Gọi lại', to: '/app/workspace?view=callbacks' },
  { count: emptyQueues.value, title: 'Hàng đợi chưa có người trực', note: 'Khách gọi vào các hàng đợi này sẽ không ai nghe.', action: 'Thêm người', to: '/app/settings?tab=queues' },
  { count: alerts.value, title: 'Cuộc gọi có cảnh báo AI', note: 'Trong 7 ngày qua, nên nghe lại trước.', action: 'Xem', to: `/app/insights?${new URLSearchParams({ view: 'list', alert: ANY_ALERT, ...alertRange })}` },
].filter((t) => t.count > 0));

function refresh() {
  void loadSummary();
  void loadTasks();
}

onMounted(refresh);
</script>
