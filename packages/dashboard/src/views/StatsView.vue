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
                <i class="fa-regular fa-calendar mr-1.5 text-[#16A34A]"></i>{{ d.date }}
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
                class="h-full bg-gradient-to-r from-[#16A34A] to-[#22C55E] rounded-full transition-all"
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
                  :class="idx === 0 ? 'bg-[#16A34A] text-white' : 'bg-green-50 text-[#15803D]'"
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

const daily = ref<DailyStat[]>([]);
const agents = ref<AgentStat[]>([]);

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

function barWidth(val: number, max: number) {
  return `${Math.max(8, Math.round((val / max) * 100))}%`;
}

async function load() {
  daily.value = (await apiFetch<DailyStat[]>('/stats/daily').catch(() => [])) || [];
  agents.value = (await apiFetch<AgentStat[]>('/stats/agents').catch(() => [])) || [];
}

onMounted(load);
</script>
