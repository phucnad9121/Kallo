<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div class="inline-flex items-center bg-white border border-slate-200 rounded-full p-1 shadow-xs">
        <button
          type="button"
          @click="tab = 'live'"
          class="px-4 py-1.5 rounded-full text-xs font-semibold transition inline-flex items-center gap-2"
          :class="tab === 'live' ? 'bg-[#0A0A0A] text-white shadow-2xs' : 'text-stone-600 hover:text-[#0A0A0A]'"
        >
          <i class="fa-solid fa-tower-broadcast"></i>
          <span>Giám sát trực tiếp</span>
        </button>
        <button
          type="button"
          @click="tab = 'stats'"
          class="px-4 py-1.5 rounded-full text-xs font-semibold transition inline-flex items-center gap-2"
          :class="tab === 'stats' ? 'bg-[#0A0A0A] text-white shadow-2xs' : 'text-stone-600 hover:text-[#0A0A0A]'"
        >
          <i class="fa-solid fa-chart-column"></i>
          <span>Báo cáo & Biểu đồ</span>
        </button>
      </div>
    </div>

    <RealtimeView v-if="tab === 'live'" />
    <StatsView v-else />
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import RealtimeView from './RealtimeView.vue';
import StatsView from './StatsView.vue';

const route = useRoute();
const tab = ref<'live' | 'stats'>(route.query.tab === 'stats' ? 'stats' : 'live');

watch(
  () => route.query.tab,
  (val) => {
    if (val === 'stats' || val === 'live') tab.value = val;
  }
);
</script>
