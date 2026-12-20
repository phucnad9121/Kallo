<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <PageHeader
      title="Báo cáo & Thống kê"
      subtitle="Theo dõi hiệu suất tổng đài, chỉ số SLA hàng đợi, phân bổ giờ cao điểm và ước tính cước viễn thông"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" :loading="loading" @click="load">
          Làm mới dữ liệu
        </BaseButton>
      </template>
    </PageHeader>

    <!-- Row 1: 4 Equal-Height KPI Tiles -->
    <div class="grid gap-5 sm:grid-cols-2 xl:grid-cols-4 items-stretch">
      <MetricTile
        hero
        label="Tổng cuộc gọi"
        :value="totalCalls"
        hint="Tổng hợp từ dữ liệu CDR"
        icon="fa-solid fa-phone-volume"
      />
      <MetricTile
        label="Tỉ lệ nghe máy"
        :value="`${overallAnswerRate}%`"
        :hint="`${totalAnswered} cuộc gọi đã kết nối`"
        icon="fa-solid fa-circle-check"
      />
      <MetricTile
        label="Thời lượng trung bình"
        :value="`${overallAvgDuration}s`"
        hint="Tính trên toàn bộ cuộc gọi"
        icon="fa-solid fa-stopwatch"
      />
      <MetricTile
        label="Agent có dữ liệu"
        :value="agents.length"
        hint="Máy nhánh đã xử lý cuộc gọi"
        icon="fa-solid fa-headset"
      />
    </div>

    <!-- Row 2: Section A — Queue SLA Dashboard -->
    <BaseCard
      title="Chỉ số SLA hàng đợi"
      :subtitle="`Tỉ lệ cuộc gọi được bắt máy trong ngưỡng mục tiêu ≤ ${slaThreshold} giây`"
      icon="fa-solid fa-gauge-high"
    >
      <template #actions>
        <SegmentedControl
          :model-value="slaThreshold"
          :options="slaOptions"
          @update:model-value="onThresholdChange"
        />
      </template>

      <div class="grid gap-6 lg:grid-cols-12 items-center">
        <!-- Prominent SLA Attainment -->
        <div class="lg:col-span-5 space-y-3.5 pr-0 lg:pr-4">
          <div class="flex items-baseline justify-between gap-3">
            <div>
              <div class="text-sm font-semibold text-slate-700">Mức đạt chuẩn SLA</div>
              <div class="text-[13px] text-slate-500 mt-0.5">
                {{ sla.within_sla_calls }} / {{ sla.total_calls }} cuộc gọi trong ngưỡng {{ slaThreshold }}s
              </div>
            </div>
            <div class="text-4xl font-bold font-mono text-[#16A34A] leading-none">
              {{ Math.round(sla.sla_percent) }}<span class="text-xl font-semibold text-[#15803D]">%</span>
            </div>
          </div>

          <div class="space-y-1.5">
            <div class="h-3.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/70">
              <div
                class="h-full bg-[#16A34A] rounded-full transition-all duration-500"
                :style="{ width: `${Math.min(100, Math.round(sla.sla_percent))}%` }"
              ></div>
            </div>
            <div class="flex justify-between text-xs font-mono text-slate-400">
              <span>0%</span>
              <span>50%</span>
              <span class="text-[#16A34A] font-semibold">80% mục tiêu</span>
              <span>100%</span>
            </div>
          </div>
        </div>

        <!-- 3 Balanced SLA Sub-KPIs -->
        <div class="lg:col-span-7 grid gap-4 sm:grid-cols-3">
          <div class="p-4 rounded-xl bg-slate-50/80 border border-slate-200/75 space-y-1">
            <div class="text-[13px] font-medium text-slate-500">Thời gian chờ TB</div>
            <div class="text-[22px] font-bold font-mono text-slate-900 leading-tight">
              {{ sla.avg_wait_seconds.toFixed(1) }}<span class="text-sm font-medium text-slate-500 ml-0.5">giây</span>
            </div>
            <div class="text-xs text-slate-500">Trước khi agent nhấc máy</div>
          </div>

          <div class="p-4 rounded-xl bg-slate-50/80 border border-slate-200/75 space-y-1">
            <div class="text-[13px] font-medium text-slate-500">Cuộc gọi bỏ ngang</div>
            <div class="text-[22px] font-bold font-mono text-slate-900 leading-tight">
              {{ sla.abandoned_calls }}<span class="text-sm font-medium text-slate-500 ml-1">cuộc</span>
            </div>
            <div class="text-xs text-slate-500">Nhỡ, bận hoặc cúp sớm</div>
          </div>

          <div class="p-4 rounded-xl bg-slate-50/80 border border-slate-200/75 space-y-1">
            <div class="text-[13px] font-medium text-slate-500">Tỉ lệ bỏ ngang</div>
            <div
              class="text-[22px] font-bold font-mono leading-tight"
              :class="sla.abandon_rate > 20 ? 'text-amber-600' : 'text-slate-900'"
            >
              {{ Math.round(sla.abandon_rate) }}<span class="text-sm font-medium ml-0.5">%</span>
            </div>
            <div class="text-xs text-slate-500">Trên tổng số cuộc gọi</div>
          </div>
        </div>
      </div>
    </BaseCard>

    <!-- Row 3: Section B (Daily Traffic Chart) + Section C (Agent Leaderboard) — Equal Height -->
    <div class="grid gap-6 lg:grid-cols-12 items-stretch">
      <ChartContainer
        class="lg:col-span-7"
        title="Lưu lượng cuộc gọi theo ngày"
        subtitle="So sánh tổng cuộc gọi tiếp nhận và số cuộc đã nghe máy"
        icon="fa-solid fa-calendar-days"
        :empty="!daily.length"
        empty-icon="fa-solid fa-chart-column"
        empty-title="Chưa có dữ liệu thống kê theo ngày"
        empty-description="Biểu đồ lưu lượng và tỉ lệ nghe máy sẽ hiển thị ngay khi hệ thống ghi nhận bản ghi CDR."
      >
        <template #legend>
          <span class="inline-flex items-center gap-2">
            <span class="w-3 h-3 rounded-sm bg-[#16A34A]"></span>
            <span>Đã nghe máy</span>
          </span>
          <span class="inline-flex items-center gap-2">
            <span class="w-3 h-3 rounded-sm bg-[#DCFCE7] border border-[#86EFAC]"></span>
            <span>Tổng cuộc gọi</span>
          </span>
        </template>

        <!-- Vertical Bar Chart with Y-axis Gridlines & Hover Tooltip -->
        <div class="relative pt-8 pb-2">
          <!-- Y-axis Reference Gridlines -->
          <div class="relative h-[240px] flex flex-col justify-between pointer-events-none select-none">
            <div
              v-for="tick in dailyTicks"
              :key="tick"
              class="flex items-center gap-3 w-full"
            >
              <span class="w-8 text-right text-xs font-mono text-slate-400 shrink-0">{{ tick }}</span>
              <div class="flex-1 border-t border-dashed border-slate-200/80"></div>
            </div>
          </div>

          <!-- Bars Overlay -->
          <div class="absolute inset-x-0 top-8 bottom-2 pl-11 flex items-end gap-3 sm:gap-4">
            <div
              v-for="d in daily"
              :key="d.date"
              class="group relative flex-1 h-full flex flex-col justify-end items-center min-w-[36px]"
              @mouseenter="hoveredDay = d.date"
              @mouseleave="hoveredDay = null"
            >
              <!-- Hover Tooltip -->
              <div
                v-if="hoveredDay === d.date"
                class="absolute -top-2 -translate-y-full z-20 w-48 rounded-xl bg-slate-900 text-white px-3.5 py-2.5 text-xs shadow-lg pointer-events-none"
              >
                <div class="font-mono font-semibold text-slate-200 mb-1">{{ d.date }}</div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Tổng cuộc gọi:</span>
                  <span class="font-mono font-bold">{{ d.total_calls }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Đã nghe máy:</span>
                  <span class="font-mono font-bold text-[#4ADE80]">{{ d.answered }} ({{ Math.round(d.answer_rate * 100) }}%)</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Thời lượng TB:</span>
                  <span class="font-mono">{{ Math.round(d.avg_duration) }}s</span>
                </div>
              </div>

              <!-- Total + Answered Layered Bar -->
              <div
                class="w-full max-w-[48px] rounded-t-xl bg-[#DCFCE7] border border-[#86EFAC]/80 relative overflow-hidden transition-all duration-300 group-hover:brightness-95"
                :style="{ height: pctHeight(d.total_calls, maxDaily) }"
              >
                <div
                  class="absolute inset-x-0 bottom-0 bg-[#16A34A] rounded-t-lg transition-all duration-300"
                  :style="{ height: d.total_calls ? `${Math.round((d.answered / d.total_calls) * 100)}%` : '0%' }"
                ></div>
              </div>
            </div>
          </div>
        </div>

        <!-- X-axis Labels -->
        <div class="pl-11 flex items-center gap-3 sm:gap-4 mt-2.5">
          <div
            v-for="d in daily"
            :key="'x-' + d.date"
            class="flex-1 text-center text-xs font-mono text-slate-600 truncate"
          >
            {{ shortDate(d.date) }}
          </div>
        </div>
      </ChartContainer>

      <!-- Section C: Agent Performance Leaderboard -->
      <BaseCard
        class="lg:col-span-5"
        title="Bảng xếp hạng hiệu suất Agent"
        subtitle="Sắp xếp theo số cuộc gọi đã tiếp nhận thành công"
        icon="fa-solid fa-trophy"
      >
        <div v-if="sortedAgents.length" class="space-y-3.5 flex-1">
          <div
            v-for="(a, idx) in sortedAgents"
            :key="a.agent_id"
            class="p-4 rounded-xl border transition space-y-2.5"
            :class="idx === 0 ? 'bg-[#F0FDF4]/70 border-[#BBF7D0]' : 'bg-slate-50/70 border-slate-200/75'"
          >
            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <span
                  class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold font-mono shrink-0"
                  :class="
                    idx === 0
                      ? 'bg-[#16A34A] text-white shadow-xs'
                      : idx < 3
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-slate-200 text-slate-700'
                  "
                >
                  #{{ idx + 1 }}
                </span>
                <div class="min-w-0">
                  <div class="text-sm font-semibold text-slate-900 font-mono truncate">
                    Agent {{ a.agent_id }}
                  </div>
                  <div class="text-xs text-slate-500">
                    Thời lượng TB {{ Math.round(a.avg_duration) }}s / cuộc
                  </div>
                </div>
              </div>
              <BaseBadge :tone="idx === 0 ? 'success' : 'neutral'">
                {{ a.answered }}/{{ a.total_calls }} nghe máy
              </BaseBadge>
            </div>

            <div class="h-2 bg-slate-200/75 rounded-full overflow-hidden">
              <div
                class="h-full bg-[#16A34A] rounded-full transition-all duration-500"
                :style="{ width: pctWidth(a.total_calls, maxAgent) }"
              ></div>
            </div>
          </div>
        </div>

        <EmptyState
          v-else
          class="flex-1"
          icon="fa-solid fa-users-slash"
          title="Chưa có dữ liệu hiệu suất Agent"
          description="Bảng xếp hạng sẽ tự động cập nhật khi có cuộc gọi gắn với máy nhánh Agent."
        />
      </BaseCard>
    </div>

    <!-- Row 4: Section D (Peak Hours Real Chart) + Section E (Billing Breakdown) — Equal Height -->
    <div class="grid gap-6 lg:grid-cols-12 items-stretch">
      <ChartContainer
        class="lg:col-span-7"
        title="Phân bổ cuộc gọi theo khung giờ (Peak Hours)"
        subtitle="Tính trực tiếp từ thời điểm phát sinh các bản ghi CDR thực tế"
        icon="fa-solid fa-clock"
        :empty="!hasPeakData"
        empty-icon="fa-regular fa-clock"
        empty-title="Chưa có dữ liệu phân bổ khung giờ"
        empty-description="Khi có cuộc gọi phát sinh, biểu đồ khung giờ cao điểm sẽ tự động tổng hợp từ lịch sử CDR."
      >
        <template #legend>
          <span class="inline-flex items-center gap-2">
            <span class="w-3 h-3 rounded-sm bg-[#16A34A]"></span>
            <span>Khung giờ cao điểm nhất</span>
          </span>
          <span class="inline-flex items-center gap-2">
            <span class="w-3 h-3 rounded-sm bg-[#86EFAC]"></span>
            <span>Khung giờ thường</span>
          </span>
        </template>

        <div class="relative pt-8 pb-2">
          <!-- Y-axis Reference Gridlines -->
          <div class="relative h-[230px] flex flex-col justify-between pointer-events-none select-none">
            <div v-for="t in [100, 75, 50, 25, 0]" :key="t" class="flex items-center gap-3 w-full">
              <span class="w-9 text-right text-xs font-mono text-slate-400 shrink-0">{{ t }}%</span>
              <div class="flex-1 border-t border-dashed border-slate-200/80"></div>
            </div>
          </div>

          <!-- Peak Columns -->
          <div class="absolute inset-x-0 top-8 bottom-2 pl-12 flex items-end gap-3 sm:gap-5">
            <div
              v-for="slot in peakHours"
              :key="slot.label"
              class="group relative flex-1 h-full flex flex-col justify-end items-center"
              @mouseenter="hoveredPeak = slot.label"
              @mouseleave="hoveredPeak = null"
            >
              <!-- Hover Tooltip -->
              <div
                v-if="hoveredPeak === slot.label"
                class="absolute -top-2 -translate-y-full z-20 w-44 rounded-xl bg-slate-900 text-white px-3.5 py-2.5 text-xs shadow-lg pointer-events-none"
              >
                <div class="font-mono font-semibold text-slate-200 mb-1">Khung {{ slot.label }}</div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Số cuộc gọi:</span>
                  <span class="font-mono font-bold">{{ slot.count }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Tỉ trọng:</span>
                  <span class="font-mono font-bold text-[#4ADE80]">{{ slot.pct }}%</span>
                </div>
              </div>

              <span class="text-xs font-mono font-semibold text-slate-600 mb-1.5">{{ slot.pct }}%</span>
              <div
                class="w-full max-w-[56px] rounded-t-xl transition-all duration-300 group-hover:brightness-95"
                :class="slot.isPeak ? 'bg-[#16A34A]' : 'bg-[#86EFAC]'"
                :style="{ height: slot.pct > 0 ? `${Math.max(6, slot.pct)}%` : '2px' }"
              ></div>
            </div>
          </div>
        </div>

        <!-- X-axis Time Buckets -->
        <div class="pl-12 flex items-center gap-3 sm:gap-5 mt-2.5">
          <div
            v-for="slot in peakHours"
            :key="'pl-' + slot.label"
            class="flex-1 text-center text-xs font-mono text-slate-600"
          >
            {{ slot.label }}
          </div>
        </div>
      </ChartContainer>

      <!-- Section E: Billing Breakdown -->
      <BaseCard
        class="lg:col-span-5"
        title="Ước tính cước viễn thông (Billing)"
        subtitle="Tổng hợp theo thời lượng đàm thoại và đơn giá SIP Trunk tham khảo"
        icon="fa-solid fa-receipt"
      >
        <div class="flex-1 flex flex-col justify-between gap-6">
          <!-- Prominent Total Minutes KPI -->
          <div class="pb-5 border-b border-slate-100">
            <div class="text-[13px] font-medium text-slate-500">Tổng thời lượng đàm thoại</div>
            <div class="flex items-baseline gap-2 mt-1.5">
              <span class="text-4xl font-bold font-mono text-slate-900 leading-none">{{ totalMinutes }}</span>
              <span class="text-sm font-medium text-slate-500">phút (làm tròn block phút)</span>
            </div>
          </div>

          <!-- Clean Itemized Breakdown (No heavy dark fills) -->
          <div class="space-y-3.5 text-sm">
            <div class="flex items-center justify-between gap-3 py-2 border-b border-slate-100">
              <div>
                <div class="font-medium text-slate-800">Cuộc gọi nội bộ WebRTC</div>
                <div class="text-xs text-slate-500">Giữa máy nhánh qua Internet / LAN</div>
              </div>
              <span class="font-mono font-semibold text-[#16A34A]">0 đ</span>
            </div>

            <div class="flex items-center justify-between gap-3 py-2 border-b border-slate-100">
              <div>
                <div class="font-medium text-slate-800">Đơn giá SIP Trunk tham khảo</div>
                <div class="text-xs text-slate-500">Áp dụng khi đấu nối nhà mạng PSTN</div>
              </div>
              <span class="font-mono font-medium text-slate-700">800 đ / phút</span>
            </div>
          </div>

          <!-- Subtle Highlighted Total Row -->
          <div class="p-4 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] flex items-center justify-between gap-3">
            <div>
              <div class="text-sm font-semibold text-[#15803D]">Ước tính cước SIP Trunk</div>
              <div class="text-xs text-slate-600 mt-0.5">Nếu toàn bộ phút gọi đi qua đầu số PSTN</div>
            </div>
            <div class="text-2xl font-bold font-mono text-[#15803D] whitespace-nowrap">
              {{ estimatedCost }} đ
            </div>
          </div>
        </div>
      </BaseCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { apiFetch } from '../api/client';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import MetricTile from '../components/ui/MetricTile.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import SegmentedControl from '../components/ui/SegmentedControl.vue';
import ChartContainer from '../components/ui/ChartContainer.vue';

interface DailyStat {
  date: string;
  total_calls: number;
  answered: number;
  answer_rate: number;
  avg_duration: number;
}

interface AgentStat {
  agent_id: string;
  total_calls: number;
  answered: number;
  avg_duration: number;
}

interface SLAStat {
  threshold_seconds: number;
  total_calls: number;
  answered_calls: number;
  abandoned_calls: number;
  within_sla_calls: number;
  sla_percent: number;
  avg_wait_seconds: number;
  abandon_rate: number;
}

interface CallItem {
  ended_at?: string;
}

const slaOptions = [
  { label: '≤ 15s', value: 15 },
  { label: '≤ 20s', value: 20 },
  { label: '≤ 30s', value: 30 },
];

const loading = ref(false);
const daily = ref<DailyStat[]>([]);
const agents = ref<AgentStat[]>([]);
const recentCalls = ref<CallItem[]>([]);
const slaThreshold = ref(20);
const hoveredDay = ref<string | null>(null);
const hoveredPeak = ref<string | null>(null);

const sla = ref<SLAStat>({
  threshold_seconds: 20,
  total_calls: 0,
  answered_calls: 0,
  abandoned_calls: 0,
  within_sla_calls: 0,
  sla_percent: 0,
  avg_wait_seconds: 0,
  abandon_rate: 0,
});

const sortedAgents = computed(() =>
  [...agents.value].sort((a, b) => b.answered - a.answered || b.total_calls - a.total_calls)
);
const totalCalls = computed(() => daily.value.reduce((s, d) => s + d.total_calls, 0));
const totalAnswered = computed(() => daily.value.reduce((s, d) => s + d.answered, 0));
const overallAnswerRate = computed(() =>
  totalCalls.value ? Math.round((totalAnswered.value / totalCalls.value) * 100) : 0
);
const overallAvgDuration = computed(() => {
  if (!daily.value.length) return 0;
  const weighted = daily.value.reduce((s, d) => s + d.avg_duration * d.total_calls, 0);
  return totalCalls.value ? Math.round(weighted / totalCalls.value) : 0;
});

const maxDaily = computed(() => Math.max(1, ...daily.value.map((d) => d.total_calls)));
const dailyTicks = computed(() => {
  const m = maxDaily.value;
  return [m, Math.round((m * 2) / 3), Math.round(m / 3), 0];
});
const maxAgent = computed(() => Math.max(1, ...agents.value.map((a) => a.total_calls)));

const totalMinutes = computed(() => {
  const totalSec = daily.value.reduce((s, d) => s + d.avg_duration * d.total_calls, 0);
  return Math.max(0, Math.ceil(totalSec / 60));
});
const estimatedCost = computed(() => (totalMinutes.value * 800).toLocaleString('vi-VN'));

// Tính Peak Hours hoàn toàn từ dữ liệu CDR thật (không dùng số giả)
const peakHours = computed(() => {
  const buckets = [
    { label: '08-10h', min: 8, max: 10, count: 0 },
    { label: '10-12h', min: 10, max: 12, count: 0 },
    { label: '12-14h', min: 12, max: 14, count: 0 },
    { label: '14-16h', min: 14, max: 16, count: 0 },
    { label: '16-18h', min: 16, max: 18, count: 0 },
    { label: 'Khác', min: -1, max: -1, count: 0 },
  ];
  for (const c of recentCalls.value) {
    if (!c.ended_at) continue;
    const h = new Date(c.ended_at).getHours();
    const match = buckets.find((b) => b.min >= 0 && h >= b.min && h < b.max);
    if (match) match.count += 1;
    else buckets[buckets.length - 1].count += 1;
  }
  const total = buckets.reduce((s, b) => s + b.count, 0);
  const maxCnt = Math.max(0, ...buckets.map((b) => b.count));
  return buckets.map((b) => ({
    label: b.label,
    count: b.count,
    pct: total ? Math.round((b.count / total) * 100) : 0,
    isPeak: maxCnt > 0 && b.count === maxCnt,
  }));
});

const hasPeakData = computed(() => peakHours.value.some((b) => b.count > 0));

function pctHeight(val: number, max: number) {
  if (!val || !max) return '4%';
  return `${Math.max(8, Math.round((val / max) * 100))}%`;
}

function pctWidth(val: number, max: number) {
  return `${Math.max(8, Math.round((val / max) * 100))}%`;
}

function shortDate(iso: string) {
  const parts = iso.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : iso;
}

async function load() {
  loading.value = true;
  try {
    const [d, a, s, c] = await Promise.all([
      apiFetch<DailyStat[]>('/stats/daily').catch(() => []),
      apiFetch<AgentStat[]>('/stats/agents').catch(() => []),
      apiFetch<SLAStat>(`/stats/sla?threshold=${slaThreshold.value}`).catch(() => sla.value),
      apiFetch<{ items: CallItem[] }>('/calls?page=1&page_size=200').catch(() => ({ items: [] })),
    ]);
    daily.value = d || [];
    agents.value = a || [];
    if (s) sla.value = s;
    recentCalls.value = c?.items || [];
  } finally {
    loading.value = false;
  }
}

function onThresholdChange(val: string | number) {
  slaThreshold.value = Number(val);
  void load();
}

onMounted(load);
</script>
