<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">Biểu đồ thống kê</h1>
      <button @click="load" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm">
        Tải lại
      </button>
    </div>

    <div class="grid gap-6 lg:grid-cols-2">
      <div class="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <h2 class="text-sm font-semibold text-slate-300 uppercase">Cuộc gọi theo ngày</h2>
        <div v-if="daily.length" class="space-y-3">
          <div v-for="d in daily" :key="d.date" class="space-y-1">
            <div class="flex justify-between text-xs">
              <span class="font-mono text-slate-300">{{ d.date }}</span>
              <span class="text-slate-400">
                {{ d.answered }}/{{ d.total_calls }} nghe máy ({{ Math.round(d.answer_rate * 100) }}%) · TB {{ Math.round(d.avg_duration) }}s
              </span>
            </div>
            <div class="h-3 bg-slate-800 rounded-full overflow-hidden">
              <div
                class="h-full bg-blue-500 rounded-full transition-all"
                :style="{ width: barWidth(d.total_calls, maxDaily) }"
              ></div>
            </div>
          </div>
        </div>
        <p v-else class="text-sm text-slate-500">Chưa có dữ liệu thống kê theo ngày.</p>
      </div>

      <div class="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <h2 class="text-sm font-semibold text-slate-300 uppercase">Hiệu suất theo Agent</h2>
        <div v-if="agents.length" class="space-y-3">
          <div v-for="a in agents" :key="a.agent_id" class="space-y-1">
            <div class="flex justify-between text-xs">
              <span class="font-mono font-semibold text-blue-300">Agent {{ a.agent_id }}</span>
              <span class="text-slate-400">
                {{ a.answered }}/{{ a.total_calls }} nghe máy · TB {{ Math.round(a.avg_duration) }}s
              </span>
            </div>
            <div class="h-3 bg-slate-800 rounded-full overflow-hidden">
              <div
                class="h-full bg-emerald-500 rounded-full transition-all"
                :style="{ width: barWidth(a.total_calls, maxAgent) }"
              ></div>
            </div>
          </div>
        </div>
        <p v-else class="text-sm text-slate-500">Chưa có dữ liệu thống kê theo agent.</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { apiFetch } from '../api/client';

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
