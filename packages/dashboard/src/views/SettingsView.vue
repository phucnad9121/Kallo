<template>
  <div class="min-w-0">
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
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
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

const VALID_TABS = new Set<TabId>([
  'extensions', 'agents', 'queues', 'roles',
  'trunks', 'dids', 'routing',
  'ivr', 'business-hours', 'blacklist',
  'integrations', 'recording', 'security',
]);

const route = useRoute();
const tab = computed<TabId>(() => {
  const raw = route.query.tab as TabId;
  return VALID_TABS.has(raw) ? raw : 'extensions';
});
</script>
