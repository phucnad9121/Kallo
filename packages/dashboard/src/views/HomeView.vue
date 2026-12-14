<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold text-[#0A0A0A] tracking-[-0.02em]">Tổng quan hệ thống</h1>
        <p class="text-xs text-stone-500 mt-0.5">Xin chào {{ auth.email }} · {{ API_BASE }}</p>
      </div>
      <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="loadSummary">
        Làm mới
      </BaseButton>
    </div>

    <div class="grid gap-5 lg:grid-cols-12 items-start">
      <div class="lg:col-span-8 space-y-5">
        <div class="grid gap-5 sm:grid-cols-12">
          <!-- Hero Monochrome CDR Card -->
          <div class="sm:col-span-7 rounded-3xl bg-[#0A0A0A] text-white p-6 shadow-[0_14px_40px_rgba(10,10,10,0.14)] flex flex-col justify-between min-h-[220px]">
            <div class="flex items-center justify-between">
              <span class="text-xs font-medium text-stone-400 uppercase tracking-wider">Tổng cuộc gọi (CDR)</span>
              <span class="w-9 h-9 rounded-2xl bg-white/10 flex items-center justify-center text-white text-sm">
                <i class="fa-solid fa-clock-rotate-left"></i>
              </span>
            </div>

            <div class="my-5 flex items-baseline gap-3">
              <span class="text-6xl font-bold font-mono tracking-tight leading-none">{{ callTotal }}</span>
              <span class="text-xs text-stone-400">cuộc gọi đã lưu</span>
            </div>

            <div class="flex flex-wrap items-center gap-2.5">
              <RouterLink
                to="/app/calls"
                class="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-white text-[#0A0A0A] hover:bg-stone-100 text-xs font-semibold transition"
              >
                <i class="fa-solid fa-microphone-lines"></i>
                <span>Nghe lại &amp; AI</span>
              </RouterLink>
              <RouterLink
                to="/app/workspace"
                class="inline-flex items-center gap-2 px-5 py-2 rounded-full border border-white/25 text-white hover:bg-white/10 text-xs font-semibold transition"
              >
                <i class="fa-solid fa-headset"></i>
                <span>Mở Bàn làm việc</span>
              </RouterLink>
            </div>
          </div>

          <!-- Stacked White Metric Cards -->
          <div class="sm:col-span-5 flex flex-col gap-5">
            <MetricTile
              class="flex-1"
              label="Máy nhánh"
              :value="extCount"
              hint="Đang cấu hình trong DB"
              icon="fa-solid fa-phone-volume"
            />
            <MetricTile
              class="flex-1"
              label="Hàng đợi"
              :value="queueCount"
              hint="Phân phối tự động"
              icon="fa-solid fa-users-line"
            />
          </div>
        </div>

        <!-- Setup Guide Card -->
        <BaseCard title="Thiết lập tổng đài" :subtitle="setupSubtitle" icon="fa-solid fa-list-check">
          <div class="grid gap-4 md:grid-cols-3">
            <div
              v-for="step in setupSteps"
              :key="step.num"
              class="rounded-2xl p-4 border flex flex-col justify-between gap-4 transition"
              :class="step.active ? 'bg-[#FAFAF9] border-[#0A0A0A]' : 'bg-white border-stone-200/80 hover:border-stone-400'"
            >
              <div class="space-y-2">
                <div
                  class="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold font-mono"
                  :class="step.active ? 'bg-[#0A0A0A] text-white' : 'bg-[#F5F5F4] text-stone-700'"
                >
                  <i v-if="step.done" class="fa-solid fa-check"></i>
                  <span v-else>{{ step.num }}</span>
                </div>
                <div class="text-sm font-semibold text-[#0A0A0A]">{{ step.title }}</div>
                <p class="text-xs text-stone-500 leading-relaxed">{{ step.desc }}</p>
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
      </div>

      <!-- Right Column: Quick Access -->
      <BaseCard class="lg:col-span-4" title="Truy cập nhanh" icon="fa-solid fa-bolt">
        <div class="space-y-2">
          <RouterLink
            v-for="q in quickLinks"
            :key="q.to"
            :to="q.to"
            class="group p-3 rounded-2xl border border-transparent hover:border-stone-200 hover:bg-[#FAFAF9] transition flex items-center justify-between gap-3"
          >
            <div class="flex items-center gap-3 min-w-0">
              <span class="w-9 h-9 rounded-xl bg-[#F5F5F4] text-[#0A0A0A] group-hover:bg-[#0A0A0A] group-hover:text-white flex items-center justify-center shrink-0 transition text-sm">
                <i :class="q.icon"></i>
              </span>
              <div class="min-w-0">
                <div class="text-sm font-semibold text-[#0A0A0A]">{{ q.title }}</div>
                <div class="text-xs text-stone-500 truncate">{{ q.desc }}</div>
              </div>
            </div>
            <i class="fa-solid fa-arrow-right text-xs text-stone-300 group-hover:text-[#0A0A0A] group-hover:translate-x-0.5 transition"></i>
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
import { API_BASE, api, apiFetch } from '../api/client';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import MetricTile from '../components/ui/MetricTile.vue';

const auth = useAuthStore();
const extCount = ref(0);
const queueCount = ref(0);
const callTotal = ref(0);

const setupSubtitle = computed(() => {
  if (extCount.value === 0 && queueCount.value === 0) {
    return 'Chưa có máy nhánh và hàng đợi. Làm lần lượt theo các bước sau.';
  }
  return `Đã có ${extCount.value} máy nhánh và ${queueCount.value} hàng đợi trong hệ thống.`;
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
  void loadSummary();
});
</script>
