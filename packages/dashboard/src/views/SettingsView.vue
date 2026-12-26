<template>
  <div class="min-w-0">
    <ExtensionsView v-if="tab === 'extensions'" />
    <AgentsView v-else-if="tab === 'agents'" />
    <QueuesView v-else-if="tab === 'queues'" />
    <TrunksRoutingPanel v-else-if="tab === 'trunks' || tab === 'dids' || tab === 'routing'" :section="tab" />
    <BusinessHoursPanel v-else-if="tab === 'business-hours'" />
    <RingGroupsPanel v-else-if="tab === 'ring-groups'" />
    <GreetingPanel v-else-if="tab === 'ivr'" />
    <TenantsPanel v-else-if="tab === 'tenants'" />
    <IntegrationsSystemPanel v-else-if="tab === 'integrations' || tab === 'recording' || tab === 'security'" :section="tab" />
    <AiSettingsPanel v-else-if="tab === 'ai'" />
    <BlacklistView v-else />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import ExtensionsView from './ExtensionsView.vue';
import AgentsView from './AgentsView.vue';
import QueuesView from './QueuesView.vue';
import BlacklistView from './BlacklistView.vue';
import TrunksRoutingPanel from './settings/TrunksRoutingPanel.vue';
import BusinessHoursPanel from './settings/BusinessHoursPanel.vue';
import RingGroupsPanel from './settings/RingGroupsPanel.vue';
import GreetingPanel from './settings/GreetingPanel.vue';
import TenantsPanel from './settings/TenantsPanel.vue';
import AiSettingsPanel from './settings/AiSettingsPanel.vue';
import IntegrationsSystemPanel from './settings/IntegrationsSystemPanel.vue';

// Chỉ các tab đã nối API thật; tab chưa làm hiển thị "sắp ra mắt" ở menu
type TabId = 'extensions' | 'agents' | 'queues' | 'ring-groups' | 'trunks' | 'dids' | 'routing' | 'ivr' | 'business-hours' | 'blacklist' | 'tenants' | 'integrations' | 'recording' | 'security' | 'ai';
const VALID_TABS = new Set<TabId>(['extensions', 'agents', 'queues', 'ring-groups', 'trunks', 'dids', 'routing', 'ivr', 'business-hours', 'blacklist', 'tenants', 'integrations', 'recording', 'security', 'ai']);

const route = useRoute();
const tab = computed<TabId>(() => {
  const raw = route.query.tab as TabId;
  return VALID_TABS.has(raw) ? raw : 'extensions';
});
</script>
