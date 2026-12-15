<template>
  <div class="grid gap-6 lg:grid-cols-12 items-start">
    <!-- Left Vertical Settings Navigation (4 Standard PBX Groups A/B/C/D) -->
    <aside class="lg:col-span-3 bg-white border border-stone-200/90 rounded-3xl p-4 space-y-5 lg:sticky lg:top-20">
      <div v-for="group in groups" :key="group.label" class="space-y-1">
        <div class="px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-stone-400 mb-1.5">
          {{ group.label }}
        </div>
        <button
          v-for="item in group.items"
          :key="item.id"
          type="button"
          @click="selectTab(item.id)"
          class="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-left transition"
          :class="
            tab === item.id
              ? 'bg-[#0A0A0A] text-white font-semibold shadow-2xs'
              : 'text-stone-600 hover:bg-[#F5F5F4] hover:text-[#0A0A0A]'
          "
        >
          <i :class="item.icon" class="w-4 text-center text-[11px]"></i>
          <span class="truncate">{{ item.label }}</span>
        </button>
      </div>
    </aside>

    <!-- Right Active Settings Module -->
    <div class="lg:col-span-9 min-w-0">
      <ExtensionsView v-if="tab === 'extensions'" />
      <AgentsView v-else-if="tab === 'agents'" />
      <QueuesView v-else-if="tab === 'queues'" />
      <RolesPermissionsPanel v-else-if="tab === 'roles'" />

      <TrunksRoutingPanel v-else-if="tab === 'trunks'" section="trunks" />
      <TrunksRoutingPanel v-else-if="tab === 'dids'" section="dids" />
      <TrunksRoutingPanel v-else-if="tab === 'routing'" section="routing" />

      <IvrView v-else-if="tab === 'ivr'" />
      <BusinessHoursPanel v-else-if="tab === 'business-hours'" />
      <BlacklistView v-else-if="tab === 'blacklist'" />

      <IntegrationsSystemPanel v-else-if="tab === 'integrations'" section="integrations" />
      <IntegrationsSystemPanel v-else-if="tab === 'recording'" section="recording" />
      <IntegrationsSystemPanel v-else section="security" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ExtensionsView from './ExtensionsView.vue';
import AgentsView from './AgentsView.vue';
import QueuesView from './QueuesView.vue';
import IvrView from './IvrView.vue';
import BlacklistView from './BlacklistView.vue';
import RolesPermissionsPanel from './settings/RolesPermissionsPanel.vue';
import TrunksRoutingPanel from './settings/TrunksRoutingPanel.vue';
import BusinessHoursPanel from './settings/BusinessHoursPanel.vue';
import IntegrationsSystemPanel from './settings/IntegrationsSystemPanel.vue';

type TabId =
  | 'extensions'
  | 'agents'
  | 'queues'
  | 'roles'
  | 'trunks'
  | 'dids'
  | 'routing'
  | 'ivr'
  | 'business-hours'
  | 'blacklist'
  | 'integrations'
  | 'recording'
  | 'security';

const groups: { label: string; items: { id: TabId; label: string; icon: string }[] }[] = [
  {
    label: 'A. Người dùng & Máy nhánh',
    items: [
      { id: 'extensions', label: 'Máy nhánh (Extensions)', icon: 'fa-solid fa-phone-volume' },
      { id: 'agents', label: 'Nhân viên (Agents)', icon: 'fa-solid fa-id-badge' },
      { id: 'queues', label: 'Nhóm & Hàng đợi', icon: 'fa-solid fa-users-line' },
      { id: 'roles', label: 'Phân quyền (Roles)', icon: 'fa-solid fa-user-shield' },
    ],
  },
  {
    label: 'B. Viễn thông & Định tuyến',
    items: [
      { id: 'trunks', label: 'Đường truyền (SIP Trunks)', icon: 'fa-solid fa-tower-cell' },
      { id: 'dids', label: 'Đầu số Hotline (DIDs)', icon: 'fa-solid fa-hashtag' },
      { id: 'routing', label: 'Định tuyến Vào / Ra', icon: 'fa-solid fa-route' },
    ],
  },
  {
    label: 'C. Kịch bản & Tự động hóa',
    items: [
      { id: 'ivr', label: 'Lời chào tự động (IVR)', icon: 'fa-solid fa-sitemap' },
      { id: 'business-hours', label: 'Giờ làm việc & Voicemail', icon: 'fa-solid fa-business-time' },
      { id: 'blacklist', label: 'Danh sách chặn (Blacklist)', icon: 'fa-solid fa-ban' },
    ],
  },
  {
    label: 'D. Tích hợp & Hệ thống',
    items: [
      { id: 'integrations', label: 'CRM / Webhook / SDK', icon: 'fa-solid fa-plug' },
      { id: 'recording', label: 'Ghi âm & Lưu trữ', icon: 'fa-solid fa-hard-drive' },
      { id: 'security', label: 'Bảo mật hệ thống', icon: 'fa-solid fa-shield-halved' },
    ],
  },
];

const validTabs = new Set<TabId>(groups.flatMap((g) => g.items.map((i) => i.id)));
const route = useRoute();
const router = useRouter();
const initial = route.query.tab as TabId;
const tab = ref<TabId>(validTabs.has(initial) ? initial : 'extensions');

function selectTab(id: TabId) {
  tab.value = id;
  void router.replace({ query: { ...route.query, tab: id } });
}

watch(
  () => route.query.tab,
  (val) => {
    if (validTabs.has(val as TabId)) tab.value = val as TabId;
  }
);
</script>
