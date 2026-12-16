<template>
  <RealtimeView v-if="tab === 'live'" />
  <StatsView v-else />
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import RealtimeView from './RealtimeView.vue';
import StatsView from './StatsView.vue';

const route = useRoute();
const tab = computed<'live' | 'stats'>(() => (route.query.tab === 'stats' ? 'stats' : 'live'));
</script>
