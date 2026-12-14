<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div class="inline-flex flex-wrap items-center bg-white border border-slate-200 rounded-full p-1 shadow-xs">
        <button
          v-for="item in tabs"
          :key="item.id"
          type="button"
          @click="tab = item.id"
          class="px-4 py-1.5 rounded-full text-xs font-semibold transition inline-flex items-center gap-2"
          :class="tab === item.id ? 'bg-[#0A0A0A] text-white shadow-2xs' : 'text-stone-600 hover:text-[#0A0A0A]'"
        >
          <i :class="item.icon"></i>
          <span>{{ item.label }}</span>
        </button>
      </div>
    </div>

    <ExtensionsView v-if="tab === 'extensions'" />
    <AgentsView v-else-if="tab === 'agents'" />
    <QueuesView v-else-if="tab === 'queues'" />
    <IvrView v-else-if="tab === 'ivr'" />
    <BlacklistView v-else />
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import ExtensionsView from './ExtensionsView.vue';
import QueuesView from './QueuesView.vue';
import IvrView from './IvrView.vue';
import BlacklistView from './BlacklistView.vue';
import AgentsView from './AgentsView.vue';

type TabId = 'extensions' | 'agents' | 'queues' | 'ivr' | 'blacklist';
const TAB_IDS: TabId[] = ['extensions', 'agents', 'queues', 'ivr', 'blacklist'];

const tabs: { id: TabId; label: string; icon: string }[] = [
  { id: 'extensions', label: 'Máy nhánh (Extensions)', icon: 'fa-solid fa-phone-volume' },
  { id: 'agents', label: 'Nhân viên', icon: 'fa-solid fa-id-badge' },
  { id: 'queues', label: 'Hàng đợi (Queues)', icon: 'fa-solid fa-users-line' },
  { id: 'ivr', label: 'Kịch bản IVR', icon: 'fa-solid fa-sitemap' },
  { id: 'blacklist', label: 'Chặn số (Blacklist)', icon: 'fa-solid fa-ban' },
];

const route = useRoute();
const initialTab = (route.query.tab as TabId) || 'extensions';
const tab = ref<TabId>(TAB_IDS.includes(initialTab) ? initialTab : 'extensions');

watch(
  () => route.query.tab,
  (val) => {
    if (TAB_IDS.includes(val as TabId)) tab.value = val as TabId;
  }
);
</script>
