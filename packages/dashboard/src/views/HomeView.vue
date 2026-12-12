<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-slate-900 tracking-tight">Tổng quan hệ thống</h1>
        <p class="text-sm text-slate-500 mt-0.5">Xin chào {{ auth.email }}</p>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <div
          class="inline-flex items-center gap-2.5 px-4 py-2 rounded-full border text-xs font-medium shadow-xs"
          :class="rt.connected ? 'bg-green-50/90 border-green-200 text-[#15803D]' : 'bg-slate-100 border-slate-200 text-slate-600'"
        >
          <i class="fa-solid fa-circle text-[8px]" :class="rt.connected ? 'text-[#16A34A]' : 'text-slate-400'"></i>
          <span class="font-semibold">Realtime Gateway {{ rt.connected ? 'Online' : 'Offline' }}</span>
          <span class="text-slate-500 font-normal hidden sm:inline">{{ API_BASE }}</span>
        </div>

        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="loadSummary">
          Làm mới
        </BaseButton>
      </div>
    </div>

    <div class="grid gap-5 lg:grid-cols-12 items-start">
      <div class="lg:col-span-8 space-y-5">
        <div class="grid gap-5 sm:grid-cols-12">
          <!-- Hero Green CDR Card -->
          <div class="sm:col-span-7 rounded-3xl bg-gradient-to-br from-[#16A34A] to-[#15803D] text-white p-6 shadow-md flex flex-col justify-between min-h-[220px]">
            <div class="flex items-center justify-between">
              <span class="text-sm font-medium text-green-50">Tổng cuộc gọi (CDR)</span>
              <span class="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center text-white">
                <i class="fa-solid fa-clock-rotate-left"></i>
              </span>
            </div>

            <div class="my-5 flex items-baseline gap-3">
              <span class="text-6xl font-extrabold tracking-tight leading-none">{{ callTotal }}</span>
              <span class="text-sm text-green-100">cuộc gọi đã lưu</span>
            </div>

            <div class="flex flex-wrap items-center gap-2.5">
              <RouterLink
                to="/app/calls"
                class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#15803D] hover:bg-green-50 text-xs font-bold shadow-xs transition"
              >
                <i class="fa-solid fa-microphone-lines"></i>
                <span>Nghe lại & phân tích AI</span>
              </RouterLink>
              <RouterLink
                to="/app/workspace"
                class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/40 text-white hover:bg-white/10 text-xs font-semibold transition"
              >
                <i class="fa-solid fa-headset"></i>
                <span>Mở Bàn làm việc</span>
              </RouterLink>
            </div>
          </div>

          <!-- Two Stacked White Metric Cards -->
          <div class="sm:col-span-5 flex flex-col gap-5">
            <div class="flex-1 bg-white border border-slate-200/80 rounded-3xl p-5 shadow-xs flex items-center justify-between">
              <div>
                <div class="text-xs font-medium text-slate-500">Máy nhánh</div>
                <div class="text-3xl font-extrabold text-slate-900 mt-1">{{ extCount }}</div>
                <div class="text-xs text-slate-400 mt-1">Đang cấu hình trong DB</div>
              </div>
              <div class="w-12 h-12 rounded-2xl bg-green-50 text-[#16A34A] flex items-center justify-center text-lg">
                <i class="fa-solid fa-phone-volume"></i>
              </div>
            </div>

            <div class="flex-1 bg-white border border-slate-200/80 rounded-3xl p-5 shadow-xs flex items-center justify-between">
              <div>
                <div class="text-xs font-medium text-slate-500">Hàng đợi</div>
                <div class="text-3xl font-extrabold text-slate-900 mt-1">{{ queueCount }}</div>
                <div class="text-xs text-slate-400 mt-1">Phân phối tự động</div>
              </div>
              <div class="w-12 h-12 rounded-2xl bg-green-50 text-[#16A34A] flex items-center justify-center text-lg">
                <i class="fa-solid fa-users-line"></i>
              </div>
            </div>
          </div>
        </div>

        <!-- Onboarding 3-Step Card -->
        <div class="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs space-y-4">
          <div>
            <h2 class="text-base font-bold text-slate-900">Thiết lập tổng đài</h2>
            <p class="text-xs text-slate-500 mt-0.5">
              {{ setupSubtitle }}
            </p>
          </div>

          <div class="grid gap-4 md:grid-cols-3">
            <div
              v-for="step in setupSteps"
              :key="step.num"
              class="rounded-2xl p-4 border flex flex-col justify-between gap-4 transition"
              :class="step.active ? 'bg-green-50/60 border-[#16A34A]' : 'bg-white border-slate-200 hover:border-green-200'"
            >
              <div class="space-y-2">
                <div
                  class="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                  :class="step.active ? 'bg-[#16A34A] text-white' : 'bg-green-50 text-[#16A34A]'"
                >
                  <i v-if="step.done" class="fa-solid fa-check"></i>
                  <span v-else>{{ step.num }}</span>
                </div>
                <div class="text-sm font-bold text-slate-900">{{ step.title }}</div>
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
        </div>
      </div>

      <!-- Right Column: Quick Access -->
      <div class="lg:col-span-4 bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs space-y-4">
        <h2 class="text-base font-bold text-slate-900">Truy cập nhanh</h2>
        <div class="space-y-2.5">
          <RouterLink
            v-for="q in quickLinks"
            :key="q.to"
            :to="q.to"
            class="group p-3.5 rounded-2xl border border-transparent hover:border-green-200 hover:bg-green-50/50 transition flex items-center justify-between gap-3"
          >
            <div class="flex items-center gap-3.5 min-w-0">
              <span class="w-10 h-10 rounded-xl bg-green-50 text-[#16A34A] flex items-center justify-center shrink-0">
                <i :class="q.icon"></i>
              </span>
              <div class="min-w-0">
                <div class="text-sm font-semibold text-slate-800 group-hover:text-[#15803D] transition">{{ q.title }}</div>
                <div class="text-xs text-slate-500 truncate">{{ q.desc }}</div>
              </div>
            </div>
            <i class="fa-solid fa-arrow-right text-xs text-slate-300 group-hover:text-[#16A34A] group-hover:translate-x-0.5 transition"></i>
          </RouterLink>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useRealtimeStore } from '../stores/realtime';
import { API_BASE, api, apiFetch } from '../api/client';
import BaseButton from '../components/ui/BaseButton.vue';

const auth = useAuthStore();
const rt = useRealtimeStore();

const extCount = ref(0);
const queueCount = ref(0);
const callTotal = ref(0);

const setupSubtitle = computed(() => {
  if (extCount.value === 0 && queueCount.value === 0) {
    return 'Chưa có máy nhánh và hàng đợi. Làm lần lượt theo các bước sau.';
  }
  return `Đã có ${extCount.value} máy nhánh và ${queueCount.value} hàng đợi. Bạn có thể tinh chỉnh nhanh bên dưới.`;
});

const setupSteps = computed(() => [
  {
    num: 1,
    title: 'Tạo máy nhánh',
    desc: 'Tạo và cấp phát tài khoản PJSIP cho agent.',
    cta: 'Tạo máy nhánh',
    to: '/app/settings?tab=extensions',
    done: extCount.value > 0,
    active: extCount.value === 0,
  },
  {
    num: 2,
    title: 'Tạo hàng đợi',
    desc: 'Gom agent vào nhóm để phân phối cuộc gọi tự động.',
    cta: 'Mở hàng đợi',
    to: '/app/settings?tab=queues',
    done: queueCount.value > 0,
    active: extCount.value > 0 && queueCount.value === 0,
  },
  {
    num: 3,
    title: 'Cấu hình IVR',
    desc: 'Thiết lập lời chào và phím bấm chuyển tới hàng đợi.',
    cta: 'Mở IVR',
    to: '/app/settings?tab=ivr',
    done: false,
    active: extCount.value > 0 && queueCount.value > 0,
  },
]);

const quickLinks = [
  { to: '/app/workspace', title: 'Bàn làm việc Agent', desc: 'Softphone, hồ sơ khách & Screen Pop', icon: 'fa-solid fa-headset' },
  { to: '/app/calls', title: 'Lịch sử & Ghi âm AI', desc: 'Nghe lại & xem phân tích AI', icon: 'fa-solid fa-microphone-lines' },
  { to: '/app/analytics', title: 'Giám sát & Thống kê', desc: 'Cuộc gọi realtime và hiệu suất', icon: 'fa-solid fa-chart-column' },
  { to: '/app/settings', title: 'Cài đặt tổng đài', desc: 'Máy nhánh, hàng đợi & kịch bản IVR', icon: 'fa-solid fa-sliders' },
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
