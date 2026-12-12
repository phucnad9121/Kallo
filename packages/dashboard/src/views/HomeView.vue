<template>
  <div class="space-y-6">
    <PageHeader
      title="Tổng quan hệ thống"
      :subtitle="`Xin chào ${auth.email} — kết nối API tại ${API_BASE}`"
      icon="fa-solid fa-gauge-high"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="loadSummary">
          Làm mới
        </BaseButton>
      </template>
    </PageHeader>

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard label="Máy nhánh (Extensions)" :value="extCount" icon="fa-solid fa-phone-volume" hint="Đang cấu hình trong DB" />
      <StatCard label="Hàng đợi (Queues)" :value="queueCount" icon="fa-solid fa-users-line" hint="Phân phối tự động" />
      <StatCard label="Tổng cuộc gọi (CDR)" :value="callTotal" icon="fa-solid fa-clock-rotate-left" hint="Đã lưu lịch sử" />
      <StatCard label="Realtime Gateway" :value="rt.connected ? 'Online' : 'Offline'" icon="fa-solid fa-tower-broadcast" hint="WebSocket trực tiếp" />
    </div>

    <BaseCard title="Truy cập nhanh" icon="fa-solid fa-bolt">
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <RouterLink
          v-for="q in quickLinks"
          :key="q.to"
          :to="q.to"
          class="p-4 rounded-xl border border-slate-200 hover:border-[#16A34A] hover:bg-green-50/40 transition flex items-center gap-3"
        >
          <span class="w-9 h-9 rounded-xl bg-green-50 text-[#16A34A] flex items-center justify-center">
            <i :class="q.icon"></i>
          </span>
          <div>
            <div class="text-sm font-semibold text-slate-800">{{ q.title }}</div>
            <div class="text-xs text-slate-500">{{ q.desc }}</div>
          </div>
        </RouterLink>
      </div>
    </BaseCard>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useRealtimeStore } from '../stores/realtime';
import { API_BASE, api, apiFetch } from '../api/client';
import PageHeader from '../components/ui/PageHeader.vue';
import StatCard from '../components/ui/StatCard.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';

const auth = useAuthStore();
const rt = useRealtimeStore();

const extCount = ref(0);
const queueCount = ref(0);
const callTotal = ref(0);

const quickLinks = [
  { to: '/realtime', title: 'Giám sát Real-time', desc: 'Cuộc gọi & trạng thái agent', icon: 'fa-solid fa-tower-broadcast' },
  { to: '/extensions', title: 'Quản lý Máy nhánh', desc: 'Tạo và cấp phát PJSIP', icon: 'fa-solid fa-phone-volume' },
  { to: '/calls', title: 'Lịch sử & Ghi âm', desc: 'Nghe lại & xem phân tích AI', icon: 'fa-solid fa-microphone-lines' },
  { to: '/stats', title: 'Báo cáo thống kê', desc: 'Hiệu suất ngày và agent', icon: 'fa-solid fa-chart-column' },
];

async function loadSummary() {
  const [exts, queues, calls] = await Promise.all([
    api.listExtensions<unknown[]>().catch(() => []),
    api.listQueues<unknown[]>().catch(() => []),
    apiFetch<{ total: number }>('/calls?page=1&page_size=1').catch(() => ({ total: 0 })),
  ]);
  extCount.value = exts?.length || 0;
  queueCount.value = queues?.length || 0;
  callTotal.value = calls?.total || 0;
}

onMounted(() => {
  rt.connect();
  void loadSummary();
});
</script>
