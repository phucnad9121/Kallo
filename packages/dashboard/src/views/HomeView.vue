<template>
  <div class="space-y-5">
    <PageHeader
      title="Bảng điều khiển tổng quan"
      :subtitle="`Xin chào ${auth.email} · Theo dõi nhanh lưu lượng cuộc gọi, máy nhánh và hàng đợi`"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="loadSummary">
          Làm mới
        </BaseButton>
        <RouterLink to="/app/workspace">
          <BaseButton size="sm" icon="fa-solid fa-headset">Mở Bàn làm việc</BaseButton>
        </RouterLink>
      </template>
    </PageHeader>

    <!-- 4 Crisp Straight-Aligned KPI Tiles -->
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <MetricTile hero label="Tổng cuộc gọi (CDR)" :value="callTotal" hint="Đã lưu trong hệ thống" icon="fa-solid fa-phone-volume" />
      <MetricTile label="Máy nhánh" :value="extCount" hint="Đang cấu hình PJSIP" icon="fa-solid fa-hashtag" />
      <MetricTile label="Hàng đợi" :value="queueCount" hint="Nhóm phân phối tự động" icon="fa-solid fa-users-line" />
      <MetricTile label="Cuộc gọi đang trực" :value="liveCalls" hint="Cập nhật thời gian thực" icon="fa-solid fa-tower-broadcast" />
    </div>

    <div class="grid gap-5 lg:grid-cols-12 items-start">
      <!-- Setup Checklist -->
      <BaseCard class="lg:col-span-8" title="Thiết lập tổng đài nhanh" :subtitle="setupSubtitle" icon="fa-solid fa-list-check">
        <div class="grid gap-3.5 md:grid-cols-3">
          <div
            v-for="step in setupSteps"
            :key="step.num"
            class="rounded-xl p-4 border flex flex-col justify-between gap-4 transition"
            :class="step.active ? 'bg-[#ECFDF5]/60 border-[#86EFAC]' : 'bg-white border-slate-200/80 hover:border-slate-300'"
          >
            <div class="space-y-1.5">
              <div
                class="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold font-mono"
                :class="step.active ? 'bg-[#16A34A] text-white' : 'bg-slate-100 text-slate-600'"
              >
                <i v-if="step.done" class="fa-solid fa-check"></i>
                <span v-else>{{ step.num }}</span>
              </div>
              <div class="text-[13px] font-semibold text-slate-900">{{ step.title }}</div>
              <p class="text-xs text-slate-500 leading-relaxed">{{ step.desc }}</p>
            </div>
            <div>
              <RouterLink :to="step.to">
                <BaseButton :variant="step.active ? 'primary' : 'secondary'" size="sm">
                  {{ step.cta }}
                </BaseButton>
              </RouterLink>
            </div>
          </div>
        </div>
      </BaseCard>

      <!-- Quick Access -->
      <BaseCard class="lg:col-span-4" title="Truy cập nhanh" icon="fa-solid fa-bolt">
        <div class="divide-y divide-slate-100 -my-1">
          <RouterLink
            v-for="q in quickLinks"
            :key="q.to"
            :to="q.to"
            class="group py-2.5 flex items-center justify-between gap-3 hover:text-[#16A34A] transition"
          >
            <div class="flex items-center gap-3 min-w-0">
              <span class="w-8 h-8 rounded-lg bg-[#ECFDF5] text-[#16A34A] flex items-center justify-center shrink-0 text-xs">
                <i :class="q.icon"></i>
              </span>
              <div class="min-w-0">
                <div class="text-[13px] font-semibold text-slate-800 group-hover:text-[#16A34A] transition">{{ q.title }}</div>
                <div class="text-[11px] text-slate-500 truncate">{{ q.desc }}</div>
              </div>
            </div>
            <i class="fa-solid fa-chevron-right text-[10px] text-slate-300 group-hover:text-[#16A34A]"></i>
          </RouterLink>
        </div>
      </BaseCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useRealtimeStore } from '../stores/realtime';
import { api, apiFetch } from '../api/client';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import MetricTile from '../components/ui/MetricTile.vue';

const auth = useAuthStore();
const rt = useRealtimeStore();
const extCount = ref(0);
const queueCount = ref(0);
const callTotal = ref(0);
const liveCalls = computed(() => Object.keys(rt.activeCalls).length);

const setupSubtitle = computed(() => {
  if (extCount.value === 0 && queueCount.value === 0) {
    return 'Hoàn thành 3 bước bên dưới để bắt đầu nhận cuộc gọi';
  }
  return `Đã có ${extCount.value} máy nhánh và ${queueCount.value} hàng đợi trong hệ thống`;
});

const setupSteps = computed(() => [
  {
    num: 1,
    title: 'Tạo máy nhánh',
    desc: 'Cấp phát tài khoản PJSIP cho nhân viên trực.',
    cta: 'Mở máy nhánh',
    to: '/app/settings?tab=extensions',
    done: extCount.value > 0,
    active: extCount.value === 0,
  },
  {
    num: 2,
    title: 'Tạo hàng đợi',
    desc: 'Gom nhân viên vào nhóm phân phối cuộc gọi.',
    cta: 'Mở hàng đợi',
    to: '/app/settings?tab=queues',
    done: queueCount.value > 0,
    active: extCount.value > 0 && queueCount.value === 0,
  },
  {
    num: 3,
    title: 'Cấu hình IVR',
    desc: 'Thiết lập lời chào và phím bấm rẽ nhánh.',
    cta: 'Mở IVR',
    to: '/app/settings?tab=ivr',
    done: false,
    active: extCount.value > 0 && queueCount.value > 0,
  },
]);

const quickLinks = [
  { to: '/app/workspace', title: 'Khách hàng & Softphone', desc: 'Screen Pop, ghi chú & nghe gọi', icon: 'fa-solid fa-headset' },
  { to: '/app/calls', title: 'Lịch sử & Ghi âm AI', desc: 'Nghe lại & xem phân tích AI', icon: 'fa-solid fa-microphone-lines' },
  { to: '/app/analytics?tab=stats', title: 'Báo cáo & SLA', desc: 'Hiệu suất ngày, SLA & giờ cao điểm', icon: 'fa-solid fa-chart-column' },
  { to: '/app/campaigns', title: 'Chiến dịch gọi ra', desc: 'Preview Dialer & Auto Call', icon: 'fa-solid fa-bullhorn' },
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
  void loadSummary();
});
</script>
