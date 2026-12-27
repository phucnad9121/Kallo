<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <PageHeader
      title="Báo cáo & Thống kê"
      subtitle="Theo dõi hiệu suất tổng đài, chỉ số SLA, phân bổ giờ cao điểm và ước tính cước viễn thông"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" :loading="loading" @click="load">
          Làm mới dữ liệu
        </BaseButton>
      </template>
    </PageHeader>

    <BaseCard v-if="!loaded">
      <LoadState :error="error" :loading="loading" @retry="load" />
    </BaseCard>
    <template v-else>
    <!-- Row 1: 4 Equal-Height KPI Tiles -->
    <div class="tile-grid xl:grid-cols-4">
      <MetricTile
        hero
        label="Tổng cuộc gọi"
        :value="totalCalls"
        hint="Toàn bộ cuộc gọi đã ghi nhận"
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
        :value="clock(overallAvgDuration)"
        hint="Phút:giây mỗi cuộc"
        icon="fa-solid fa-stopwatch"
      />
      <MetricTile
        label="Nhân viên có cuộc gọi"
        :value="agents.length"
        hint="Máy nhánh đã xử lý cuộc gọi"
        icon="fa-solid fa-headset"
      />
    </div>

    <!-- Row 2: Section A — Queue SLA Dashboard -->
    <BaseCard
      title="Chỉ số SLA tổng đài"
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

      <div class="grid grid-cols-1 gap-6 xl:grid-cols-12 items-center">
        <!-- Prominent SLA Attainment -->
        <div class="xl:col-span-5 space-y-3.5 pr-0 xl:pr-4">
          <div class="flex items-baseline justify-between gap-3">
            <div>
              <div class="text-sm font-semibold text-stone-700">Mức đạt chuẩn SLA</div>
              <div class="text-[13px] text-stone-500 mt-0.5">
                {{ sla.within_sla_calls }} / {{ sla.total_calls }} cuộc gọi trong ngưỡng {{ slaThreshold }}s
              </div>
            </div>
            <div class="text-4xl font-bold font-mono text-accent-ink leading-none">
              {{ Math.round(sla.sla_percent) }}<span class="text-xl font-semibold text-accent-ink">%</span>
            </div>
          </div>

          <div class="space-y-1.5">
            <div class="h-3.5 bg-stone-100 rounded-full overflow-hidden border border-stone-200/70">
              <div
                class="h-full bg-accent rounded-full transition-all duration-500"
                :style="{ width: `${Math.min(100, Math.round(sla.sla_percent))}%` }"
              ></div>
            </div>
            <div class="relative h-4 text-xs font-mono text-stone-500">
              <span class="absolute left-0">0%</span>
              <span class="absolute left-[80%] -translate-x-1/2 text-stone-800 font-semibold whitespace-nowrap">Mục tiêu 80%</span>
            </div>
          </div>
        </div>

        <!-- 3 Balanced SLA Sub-KPIs -->
        <div class="xl:col-span-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div class="p-4 rounded-xl bg-stone-50/80 border border-stone-200/75 space-y-1">
            <div class="text-[13px] font-medium text-stone-500">Thời gian chờ TB</div>
            <div class="text-[22px] font-bold font-mono text-stone-900 leading-tight">
              {{ sla.avg_wait_seconds.toFixed(1) }}<span class="text-sm font-medium text-stone-500 ml-0.5">giây</span>
            </div>
            <div class="text-xs text-stone-500">Trước khi agent nhấc máy</div>
          </div>

          <div class="p-4 rounded-xl bg-stone-50/80 border border-stone-200/75 space-y-1">
            <div class="text-[13px] font-medium text-stone-500">Cuộc gọi bỏ ngang</div>
            <div class="text-[22px] font-bold font-mono text-stone-900 leading-tight">
              {{ sla.abandoned_calls }}<span class="text-sm font-medium text-stone-500 ml-1">cuộc</span>
            </div>
            <div class="text-xs text-stone-500">Nhỡ, bận hoặc cúp sớm</div>
          </div>

          <div class="p-4 rounded-xl bg-stone-50/80 border border-stone-200/75 space-y-1">
            <div class="text-[13px] font-medium text-stone-500">Tỉ lệ bỏ ngang</div>
            <div
              class="text-[22px] font-bold font-mono leading-tight"
              :class="sla.abandon_rate > 20 ? 'text-amber-600' : 'text-stone-900'"
            >
              {{ Math.round(sla.abandon_rate) }}<span class="text-sm font-medium ml-0.5">%</span>
            </div>
            <div class="text-xs text-stone-500">Trên tổng số cuộc gọi</div>
          </div>
        </div>
      </div>
    </BaseCard>

    <!-- Row 3: Section B (Daily Traffic Chart) + Section C (Agent Leaderboard) — Equal Height -->
    <div class="grid grid-cols-1 gap-6 xl:grid-cols-12 items-stretch">
      <ChartContainer
        class="xl:col-span-7"
        title="Lưu lượng cuộc gọi theo ngày"
        subtitle="So sánh tổng cuộc gọi tiếp nhận và số cuộc đã nghe máy"
        icon="fa-solid fa-calendar-days"
        :empty="!daily.length"
        empty-icon="fa-solid fa-chart-column"
        empty-title="Chưa có dữ liệu thống kê theo ngày"
        empty-description="Biểu đồ lưu lượng và tỉ lệ nghe máy sẽ hiển thị ngay khi có cuộc gọi."
      >
        <template #actions>
          <SegmentedControl v-model="span" :options="spanOptions" />
        </template>
        <template #legend>
          <span class="inline-flex items-center gap-2">
            <span class="w-3 h-3 rounded-sm bg-accent"></span>
            <span>Đã nghe máy</span>
          </span>
          <span class="inline-flex items-center gap-2">
            <span class="w-3 h-3 rounded-sm bg-stone-200 border border-stone-300"></span>
            <span>Tổng cuộc gọi</span>
          </span>
        </template>

        <!-- Cột tổng, phần xanh là số đã nghe -->
        <div class="relative h-[240px] mt-2 pl-9">
          <div v-for="t in dailyAxis.ticks" :key="t" class="absolute inset-x-0 flex items-center gap-2 -translate-y-1/2" :style="{ top: `${100 - (t / dailyAxis.top) * 100}%` }">
            <span class="w-7 text-right text-[11px] font-mono text-stone-500">{{ t }}</span>
            <span class="flex-1 border-t border-stone-200/80"></span>
          </div>
          <div class="relative h-full flex items-end">
            <div
              v-for="(d, i) in chartDays"
              :key="d.date"
              class="relative flex-1 min-w-0 h-full flex flex-col justify-end items-center hover:bg-stone-100/70"
              :class="chartDays.length > 45 ? 'px-px' : 'px-0.5'"
              @mouseenter="hoveredDay = d.date"
              @mouseleave="hoveredDay = null"
            >
              <div class="w-full max-w-[32px] rounded-t bg-stone-200 flex flex-col justify-end overflow-hidden" :style="{ height: `${(d.total_calls / dailyAxis.top) * 100}%` }">
                <div class="bg-accent" :style="{ height: d.total_calls ? `${(d.answered / d.total_calls) * 100}%` : '0%' }"></div>
              </div>
              <div v-if="hoveredDay === d.date" class="absolute z-20 top-0 w-48 rounded-xl bg-white border border-stone-200 shadow-lg px-3 py-2 text-xs text-stone-700 pointer-events-none" :class="i < chartDays.length / 2 ? 'left-full' : 'right-full'">
                <b class="block text-stone-900 mb-1">{{ dateText(d.date) }}</b>
                <span class="flex justify-between">Tổng cuộc gọi<b>{{ d.total_calls }}</b></span>
                <span class="flex justify-between">Đã nghe<b>{{ d.answered }} ({{ Math.round(d.answer_rate * 100) }}%)</b></span>
                <span class="flex justify-between">Thời lượng TB<b>{{ clock(d.avg_duration) }}</b></span>
              </div>
            </div>
          </div>
        </div>
        <div class="pl-9 mt-2 flex">
          <span v-for="(d, i) in chartDays" :key="'x-' + d.date" class="flex-1 min-w-0 relative h-4 text-[11px] font-mono text-stone-500">
            <span v-if="i % Math.ceil(chartDays.length / 6) === 0" class="absolute left-1/2 -translate-x-1/2">{{ shortDate(d.date) }}</span>
          </span>
        </div>
      </ChartContainer>

      <!-- Section C: Agent Performance Leaderboard -->
      <BaseCard
        class="xl:col-span-5"
        title="Xếp hạng nhân viên"
        subtitle="Theo số cuộc đã nghe máy"
        icon="fa-solid fa-trophy"
      >
        <div v-if="sortedAgents.length" class="space-y-3.5 flex-1">
          <div
            v-for="(a, idx) in sortedAgents"
            :key="a.agent_id"
            class="p-4 rounded-xl border transition space-y-2.5"
            :class="idx === 0 ? 'bg-stone-100/70 border-stone-300' : 'bg-stone-50/70 border-stone-200/75'"
          >
            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <span
                  class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold font-mono shrink-0"
                  :class="
                    idx === 0
                      ? 'bg-accent text-white shadow-xs'
                      : idx < 3
                        ? 'bg-stone-200 text-stone-800'
                        : 'bg-stone-200 text-stone-700'
                  "
                >
                  #{{ idx + 1 }}
                </span>
                <div class="min-w-0">
                  <div class="text-sm font-semibold text-stone-900 break-words">
                    {{ agentName(a.agent_id) }}
                  </div>
                  <div class="text-xs text-stone-500">
                    Trung bình {{ clock(a.avg_duration) }} / cuộc
                  </div>
                </div>
              </div>
              <BaseBadge :tone="idx === 0 ? 'info' : 'neutral'">
                {{ a.answered }}/{{ a.total_calls }} đã nghe
              </BaseBadge>
            </div>

            <div class="h-2 bg-stone-200/75 rounded-full overflow-hidden">
              <div
                class="h-full bg-accent rounded-full transition-all duration-500"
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
    <div class="grid grid-cols-1 gap-6 xl:grid-cols-12 items-stretch">
      <ChartContainer
        class="xl:col-span-7"
        title="Giờ cao điểm"
        subtitle="Tỉ trọng theo khung giờ của 200 cuộc gần nhất"
        icon="fa-solid fa-clock"
        :empty="!hasPeakData"
        empty-icon="fa-regular fa-clock"
        empty-title="Chưa có dữ liệu phân bổ khung giờ"
        empty-description="Khi có cuộc gọi phát sinh, biểu đồ giờ cao điểm sẽ hiện tại đây."
      >
        <template #legend>
          <span class="inline-flex items-center gap-2">
            <span class="w-3 h-3 rounded-sm bg-accent"></span>
            <span>Khung giờ cao điểm nhất</span>
          </span>
          <span class="inline-flex items-center gap-2">
            <span class="w-3 h-3 rounded-sm bg-stone-300"></span>
            <span>Khung giờ thường</span>
          </span>
        </template>

        <div class="relative h-[230px] mt-2 pl-10">
          <div v-for="t in [100, 75, 50, 25, 0]" :key="t" class="absolute inset-x-0 flex items-center gap-2 -translate-y-1/2" :style="{ top: `${100 - t}%` }">
            <span class="w-8 text-right text-[11px] font-mono text-stone-500">{{ t }}%</span>
            <span class="flex-1 border-t border-stone-200/80"></span>
          </div>
          <div class="relative h-full flex items-end gap-1 sm:gap-4">
            <div v-for="slot in peakHours" :key="slot.label" class="flex-1 min-w-0 h-full flex flex-col justify-end items-center" :title="`${slot.label}: ${slot.count} cuộc`">
              <span class="text-xs font-mono font-semibold text-stone-600 mb-1 bg-white px-1">{{ slot.pct }}%</span>
              <div class="w-full max-w-[48px] rounded-t shrink-0" :class="slot.isPeak ? 'bg-accent' : 'bg-stone-300'" :style="{ height: `${slot.pct * 0.9}%` }"></div>
            </div>
          </div>
        </div>
        <div class="pl-10 flex gap-1 sm:gap-4 mt-2">
          <div v-for="slot in peakHours" :key="'pl-' + slot.label" class="flex-1 min-w-0 text-center text-[11px] font-mono text-stone-500">{{ slot.label }}</div>
        </div>
      </ChartContainer>

      <!-- Section E: Billing Breakdown -->
      <BaseCard
        class="xl:col-span-5"
        title="Ước tính cước viễn thông"
        subtitle="Tổng hợp theo thời lượng đàm thoại và đơn giá SIP Trunk tham khảo"
        icon="fa-solid fa-receipt"
      >
        <div class="flex-1 flex flex-col justify-between gap-6">
          <!-- Prominent Total Minutes KPI -->
          <div class="pb-5 border-b border-stone-100">
            <div class="text-[13px] font-medium text-stone-500">Tổng thời lượng đàm thoại</div>
            <div class="flex items-baseline gap-2 mt-1.5">
              <span class="text-4xl font-bold font-mono text-stone-900 leading-none">{{ totalMinutes }}</span>
              <span class="text-sm font-medium text-stone-500">phút (làm tròn block phút)</span>
            </div>
          </div>

          <!-- Clean Itemized Breakdown (No heavy dark fills) -->
          <div class="space-y-3.5 text-sm">
            <div class="flex items-center justify-between gap-3 py-2 border-b border-stone-100">
              <div>
                <div class="font-medium text-stone-800">Cuộc gọi nội bộ WebRTC</div>
                <div class="text-xs text-stone-500">Giữa máy nhánh qua Internet / LAN</div>
              </div>
              <span class="font-mono font-semibold text-stone-800">0 đ</span>
            </div>

            <div class="flex items-center justify-between gap-3 py-2 border-b border-stone-100">
              <div>
                <div class="font-medium text-stone-800">Đơn giá SIP Trunk tham khảo</div>
                <div class="text-xs text-stone-500">Áp dụng khi đấu nối nhà mạng PSTN</div>
              </div>
              <span class="font-mono font-medium text-stone-700">800 đ / phút</span>
            </div>
          </div>

          <!-- Subtle Highlighted Total Row -->
          <div class="p-4 rounded-xl bg-stone-100 border border-stone-300 flex items-center justify-between gap-3">
            <div>
              <div class="text-sm font-semibold text-stone-800">Ước tính cước SIP Trunk</div>
              <div class="text-xs text-stone-600 mt-0.5">Nếu toàn bộ phút gọi đi qua đầu số PSTN</div>
            </div>
            <div class="text-2xl font-bold font-mono text-stone-800 whitespace-nowrap">
              {{ estimatedCost }} đ
            </div>
          </div>
        </div>
      </BaseCard>
    </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { apiFetch } from '../api/client';
import { agentName } from '../composables/useAgentNames';
import { clock, dateText } from '../components/ai/labels';
import { daysAgo, localDay } from '../components/ai/filter';
import { countAxis } from '../components/ui/axis';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import MetricTile from '../components/ui/MetricTile.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import SegmentedControl from '../components/ui/SegmentedControl.vue';
import ChartContainer from '../components/ui/ChartContainer.vue';
import LoadState from '../components/ui/LoadState.vue';
import { useLoad } from '../composables/useLoad';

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

const daily = ref<DailyStat[]>([]);
const agents = ref<AgentStat[]>([]);
const recentCalls = ref<CallItem[]>([]);
const slaThreshold = ref(20);
const hoveredDay = ref<string | null>(null);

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

// Ngày không có cuộc gọi vẫn chiếm một cột trống, nếu không hai ngày cách xa nhau trông như liền kề.
const spanOptions = [{ label: '30 ngày', value: 30 }, { label: '90 ngày', value: 90 }, { label: 'Tất cả', value: 0 }];
const span = ref<string | number>(30);
const chartDays = computed<DailyStat[]>(() => {
  if (!daily.value.length) return [];
  const byDate = new Map(daily.value.map((d) => [d.date, d]));
  const dates = [...byDate.keys()].sort();
  const today = localDay(new Date());
  const end = dates[dates.length - 1] > today ? dates[dates.length - 1] : today;
  const start = span.value ? daysAgo(Number(span.value) - 1) : dates[0];
  const out: DailyStat[] = [];
  for (const t = new Date(`${start}T00:00:00Z`); ; t.setUTCDate(t.getUTCDate() + 1)) {
    const date = t.toISOString().slice(0, 10);
    if (date > end) return out;
    out.push(byDate.get(date) ?? { date, total_calls: 0, answered: 0, answer_rate: 0, avg_duration: 0 });
  }
});
const dailyAxis = computed(() => countAxis(Math.max(1, ...chartDays.value.map((d) => d.total_calls))));
const maxAgent = computed(() => Math.max(1, ...agents.value.map((a) => a.total_calls)));

const totalMinutes = computed(() => {
  const totalSec = daily.value.reduce((s, d) => s + d.avg_duration * d.total_calls, 0);
  return Math.max(0, Math.ceil(totalSec / 60));
});
const estimatedCost = computed(() => (totalMinutes.value * 800).toLocaleString('vi-VN'));

// Tính Peak Hours hoàn toàn từ dữ liệu CDR thật (không dùng số giả)
const peakHours = computed(() => {
  const buckets = Array.from({ length: 8 }, (_, i) => ({
    label: `${String(i * 3).padStart(2, '0')}-${String(i * 3 + 3).padStart(2, '0')}h`,
    count: 0,
  }));
  for (const c of recentCalls.value) {
    if (c.ended_at) buckets[Math.floor(new Date(c.ended_at).getHours() / 3)].count += 1;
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

function pctWidth(val: number, max: number) {
  return `${(val / max) * 100}%`;
}

function shortDate(iso: string) {
  const parts = iso.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : iso;
}

const { loading, loaded, error, load } = useLoad(async () => {
  const [d, a, s, c] = await Promise.all([
    apiFetch<DailyStat[]>('/stats/daily'),
    apiFetch<AgentStat[]>('/stats/agents'),
    apiFetch<SLAStat>(`/stats/sla?threshold=${slaThreshold.value}`),
    apiFetch<{ items: CallItem[] }>('/calls?page=1&page_size=200'),
  ]);
  daily.value = d || [];
  agents.value = a || [];
  if (s) sla.value = s;
  recentCalls.value = c?.items || [];
});

function onThresholdChange(val: string | number) {
  slaThreshold.value = Number(val);
  void load();
}

onMounted(load);
</script>
