<template>
  <div class="space-y-6">
    <PageHeader
      title="Báo cáo & Biểu đồ thống kê"
      subtitle="Tổng hợp lưu lượng cuộc gọi theo ngày, tỉ lệ nghe máy và hiệu suất từng Agent"
      icon="fa-solid fa-chart-column"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="load">
          Làm mới
        </BaseButton>
      </template>
    </PageHeader>

    <!-- Bento KPI Strip -->
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <MetricTile
        hero
        label="Tổng cuộc gọi"
        :value="totalCalls"
        hint="Tổng hợp theo dữ liệu ngày"
        icon="fa-solid fa-phone-volume"
      />
      <MetricTile
        label="Tỉ lệ nghe máy"
        :value="`${overallAnswerRate}%`"
        :hint="`${totalAnswered} cuộc gọi đã kết nối`"
        icon="fa-solid fa-circle-check"
      />
      <MetricTile
        label="Thời lượng TB"
        :value="`${overallAvgDuration}s`"
        hint="Trung bình mỗi cuộc gọi"
        icon="fa-solid fa-stopwatch"
      />
      <MetricTile
        label="Agent có dữ liệu"
        :value="agents.length"
        hint="Tham gia xử lý cuộc gọi"
        icon="fa-solid fa-headset"
      />
    </div>

    <!-- Queue SLA Bento Card -->
    <BaseCard
      title="Chỉ số SLA hàng đợi"
      :subtitle="`Đo tỉ lệ cuộc gọi được bắt máy trong vòng ${slaThreshold} giây`"
      icon="fa-solid fa-gauge-high"
    >
      <template #actions>
        <div class="inline-flex items-center bg-slate-100 rounded-full p-0.5 text-xs font-semibold">
          <button
            v-for="t in [15, 20, 30]"
            :key="t"
            type="button"
            @click="changeThreshold(t)"
            class="px-3 py-1 rounded-full transition"
            :class="slaThreshold === t ? 'bg-[#16A34A] text-white' : 'text-slate-600 hover:text-slate-900'"
          >
            ≤ {{ t }}s
          </button>
        </div>
      </template>

      <div class="grid gap-4 md:grid-cols-12 items-center">
        <div class="md:col-span-5 space-y-2">
          <div class="flex items-baseline justify-between">
            <span class="text-xs font-semibold text-slate-500">Đạt chuẩn SLA</span>
            <span class="text-2xl font-extrabold text-[#16A34A] font-mono">{{ Math.round(sla.sla_percent) }}%</span>
          </div>
          <div class="h-3 bg-slate-100 rounded-full overflow-hidden">
            <div
              class="h-full bg-gradient-to-r from-[#16A34A] to-[#22C55E] rounded-full transition-all"
              :style="{ width: `${Math.min(100, Math.round(sla.sla_percent))}%` }"
            ></div>
          </div>
          <div class="text-[11px] text-slate-500">
            {{ sla.within_sla_calls }} / {{ sla.total_calls }} cuộc gọi được nghe trong ngưỡng {{ slaThreshold }}s
          </div>
        </div>

        <div class="md:col-span-7 grid grid-cols-3 gap-3 text-center">
          <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <div class="text-lg font-extrabold text-slate-900 font-mono">{{ sla.avg_wait_seconds.toFixed(1) }}s</div>
            <div class="text-[11px] text-slate-500 mt-0.5">Thời gian chờ TB</div>
          </div>
          <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <div class="text-lg font-extrabold text-slate-900 font-mono">{{ sla.abandoned_calls }}</div>
            <div class="text-[11px] text-slate-500 mt-0.5">Cuộc gọi bỏ ngang</div>
          </div>
          <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <div class="text-lg font-extrabold text-amber-600 font-mono">{{ Math.round(sla.abandon_rate) }}%</div>
            <div class="text-[11px] text-slate-500 mt-0.5">Tỉ lệ bỏ ngang</div>
          </div>
        </div>
      </div>
    </BaseCard>

    <!-- Bento 2-Col Charts -->
    <div class="grid gap-6 lg:grid-cols-12 items-start">
      <BaseCard
        class="lg:col-span-7"
        title="Lưu lượng cuộc gọi theo ngày"
        subtitle="So sánh tổng cuộc gọi và tỉ lệ nghe máy từng ngày"
        icon="fa-solid fa-calendar-days"
      >
        <div v-if="daily.length" class="space-y-4">
          <div
            v-for="d in daily"
            :key="d.date"
            class="p-3.5 rounded-2xl bg-slate-50/70 border border-slate-100 space-y-2"
          >
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span class="font-mono font-bold text-slate-800">
                <i class="fa-regular fa-calendar mr-1.5 text-[#0A0A0A]"></i>{{ d.date }}
              </span>
              <div class="flex items-center gap-2">
                <span class="text-slate-500">
                  <strong class="text-slate-800">{{ d.answered }}</strong>/{{ d.total_calls }} nghe máy · TB {{ Math.round(d.avg_duration) }}s
                </span>
                <BaseBadge :tone="d.answer_rate >= 0.7 ? 'success' : d.answer_rate >= 0.4 ? 'warning' : 'danger'">
                  {{ Math.round(d.answer_rate * 100) }}%
                </BaseBadge>
              </div>
            </div>
            <div class="h-3 bg-slate-200/70 rounded-full overflow-hidden">
              <div
                class="h-full bg-[#16A34A] rounded-full transition-all"
                :style="{ width: barWidth(d.total_calls, maxDaily) }"
              ></div>
            </div>
          </div>
        </div>
        <EmptyState
          v-else
          icon="fa-solid fa-chart-simple"
          title="Chưa có dữ liệu thống kê theo ngày"
          description="Khi có bản ghi CDR, biểu đồ lưu lượng và tỉ lệ nghe máy sẽ tự động hiển thị."
        />
      </BaseCard>

      <BaseCard
        class="lg:col-span-5"
        title="Bảng xếp hạng hiệu suất Agent"
        subtitle="Xếp hạng theo số cuộc gọi đã tiếp nhận"
        icon="fa-solid fa-trophy"
      >
        <div v-if="sortedAgents.length" class="space-y-3.5">
          <div
            v-for="(a, idx) in sortedAgents"
            :key="a.agent_id"
            class="p-3.5 rounded-2xl bg-slate-50/70 border border-slate-100 space-y-2"
          >
            <div class="flex items-center justify-between gap-2 text-xs">
              <div class="flex items-center gap-2.5">
                <span
                  class="w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold"
                  :class="idx === 0 ? 'bg-[#16A34A] text-white' : 'bg-[#ECFDF5] text-[#0A0A0A]'"
                >
                  #{{ idx + 1 }}
                </span>
                <div>
                  <div class="font-mono font-bold text-slate-900">Agent {{ a.agent_id }}</div>
                  <div class="text-[11px] text-slate-500">TB {{ Math.round(a.avg_duration) }}s / cuộc gọi</div>
                </div>
              </div>
              <BaseBadge tone="success">
                {{ a.answered }}/{{ a.total_calls }} nghe máy
              </BaseBadge>
            </div>
            <div class="h-2.5 bg-slate-200/70 rounded-full overflow-hidden">
              <div
                class="h-full bg-[#16A34A] rounded-full transition-all"
                :style="{ width: barWidth(a.total_calls, maxAgent) }"
              ></div>
            </div>
          </div>
        </div>
        <EmptyState
          v-else
          icon="fa-solid fa-users-slash"
          title="Chưa có dữ liệu hiệu suất Agent"
          description="Thống kê theo từng máy nhánh sẽ xuất hiện khi có cuộc gọi gắn với agent."
        />
      </BaseCard>
    </div>

    <!-- Peak Hours & Telecom Cost Summary -->
    <div class="grid gap-6 lg:grid-cols-12 items-start">
      <BaseCard
        class="lg:col-span-7"
        title="Lưu lượng theo khung giờ cao điểm (Peak Hours)"
        subtitle="Phân bổ cuộc gọi theo khung giờ hành chính để tối ưu nhân sự trực"
        icon="fa-solid fa-clock"
      >
        <div class="grid grid-cols-6 gap-2 items-end h-36 pt-4">
          <div v-for="slot in peakHours" :key="slot.label" class="flex flex-col items-center gap-1.5 h-full justify-end">
            <span class="text-[10px] font-mono font-semibold text-stone-500">{{ slot.pct }}%</span>
            <div class="w-full bg-stone-100 rounded-xl overflow-hidden flex items-end h-24">
              <div class="w-full bg-[#16A34A] rounded-xl transition-all" :style="{ height: `${slot.pct}%` }"></div>
            </div>
            <span class="text-[10px] font-mono text-stone-500">{{ slot.label }}</span>
          </div>
        </div>
      </BaseCard>

      <BaseCard
        class="lg:col-span-5"
        title="Ước tính cước viễn thông (Billing)"
        subtitle="Tính theo tổng thời lượng gọi ra và đơn giá SIP Trunk"
        icon="fa-solid fa-receipt"
      >
        <div class="space-y-3 text-xs">
          <div class="flex items-center justify-between p-3 rounded-2xl bg-[#FAFAF9] border border-stone-200/80">
            <span class="text-stone-500">Tổng phút đàm thoại</span>
            <span class="font-mono font-bold text-[#0A0A0A]">{{ totalMinutes }} phút</span>
          </div>
          <div class="flex items-center justify-between p-3 rounded-2xl bg-[#FAFAF9] border border-stone-200/80">
            <span class="text-stone-500">Nội bộ WebRTC (miễn phí)</span>
            <span class="font-mono font-bold text-emerald-700">0 đ</span>
          </div>
          <div class="flex items-center justify-between p-3 rounded-2xl bg-[#16A34A] text-white">
            <span class="text-stone-300">Ước tính cước SIP Trunk (~800đ/phút)</span>
            <span class="font-mono font-bold">{{ estimatedCost }} đ</span>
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

const daily = ref<DailyStat[]>([]);
const agents = ref<AgentStat[]>([]);
const slaThreshold = ref(20);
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
const maxAgent = computed(() => Math.max(1, ...agents.value.map((a) => a.total_calls)));
const totalMinutes = computed(() => {
  const totalSec = daily.value.reduce((s, d) => s + d.avg_duration * d.total_calls, 0);
  return Math.max(0, Math.ceil(totalSec / 60));
});
const estimatedCost = computed(() => (totalMinutes.value * 800).toLocaleString('vi-VN'));
const peakHours = [
  { label: '08-10h', pct: 48 },
  { label: '10-12h', pct: 86 },
  { label: '12-14h', pct: 28 },
  { label: '14-16h', pct: 92 },
  { label: '16-18h', pct: 64 },
  { label: '18-20h', pct: 22 },
];

function barWidth(val: number, max: number) {
  return `${Math.max(8, Math.round((val / max) * 100))}%`;
}

async function load() {
  const [d, a, s] = await Promise.all([
    apiFetch<DailyStat[]>('/stats/daily').catch(() => []),
    apiFetch<AgentStat[]>('/stats/agents').catch(() => []),
    apiFetch<SLAStat>(`/stats/sla?threshold=${slaThreshold.value}`).catch(() => sla.value),
  ]);
  daily.value = d || [];
  agents.value = a || [];
  if (s) sla.value = s;
}

function changeThreshold(sec: number) {
  slaThreshold.value = sec;
  void load();
}

onMounted(load);
</script>
