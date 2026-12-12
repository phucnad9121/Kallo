<template>
  <div class="space-y-6">
    <PageHeader
      title="Biểu đồ thống kê"
      subtitle="Tổng hợp số lượng cuộc gọi, tỉ lệ nghe máy và thời lượng trung bình"
      icon="fa-solid fa-chart-column"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="load">Tải lại</BaseButton>
      </template>
    </PageHeader>

    <div class="grid gap-6 lg:grid-cols-2">
      <BaseCard title="Cuộc gọi theo ngày" icon="fa-solid fa-calendar-days">
        <div v-if="daily.length" class="space-y-4">
          <div v-for="d in daily" :key="d.date" class="space-y-1.5">
            <div class="flex justify-between text-xs">
              <span class="font-mono font-semibold text-slate-700">{{ d.date }}</span>
              <span class="text-slate-500">
                {{ d.answered }}/{{ d.total_calls }} nghe máy ({{ Math.round(d.answer_rate * 100) }}%) · TB {{ Math.round(d.avg_duration) }}s
              </span>
            </div>
            <div class="h-3 bg-slate-100 rounded-full overflow-hidden">
              <div class="h-full bg-[#16A34A] rounded-full transition-all" :style="{ width: barWidth(d.total_calls, maxDaily) }"></div>
            </div>
          </div>
        </div>
        <p v-else class="text-sm text-slate-400 py-4 text-center">
          <i class="fa-solid fa-chart-simple mr-1.5"></i>Chưa có dữ liệu thống kê theo ngày.
        </p>
      </BaseCard>

      <BaseCard title="Hiệu suất theo Agent" icon="fa-solid fa-user-check">
        <div v-if="agents.length" class="space-y-4">
          <div v-for="a in agents" :key="a.agent_id" class="space-y-1.5">
            <div class="flex justify-between text-xs">
              <span class="font-mono font-semibold text-[#16A34A]">Agent {{ a.agent_id }}</span>
              <span class="text-slate-500">
                {{ a.answered }}/{{ a.total_calls }} nghe máy · TB {{ Math.round(a.avg_duration) }}s
              </span>
            </div>
            <div class="h-3 bg-slate-100 rounded-full overflow-hidden">
              <div class="h-full bg-[#16A34A] rounded-full transition-all" :style="{ width: barWidth(a.total_calls, maxAgent) }"></div>
            </div>
          </div>
        </div>
        <p v-else class="text-sm text-slate-400 py-4 text-center">
          <i class="fa-solid fa-users-slash mr-1.5"></i>Chưa có dữ liệu thống kê theo agent.
        </p>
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

const maxDaily = computed(() => Math.max(1, ...daily.value.map((d) => d.total_calls)));
const maxAgent = computed(() => Math.max(1, ...agents.value.map((a) => a.total_calls)));

function barWidth(val: number, max: number) {
  return `${Math.max(6, Math.round((val / max) * 100))}%`;
}

async function load() {
  daily.value = (await apiFetch<DailyStat[]>('/stats/daily').catch(() => [])) || [];
  agents.value = (await apiFetch<AgentStat[]>('/stats/agents').catch(() => [])) || [];
}

onMounted(load);
</script>
