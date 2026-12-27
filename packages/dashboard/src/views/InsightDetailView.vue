<template>
  <div class="space-y-6">
    <PageHeader :title="callId ? 'Chi tiết cuộc gọi' : 'Chi tiết phân tích'" :subtitle="subtitle">
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-arrow-left" @click="back">Quay lại</BaseButton>
        <BaseButton
          v-if="panel?.manager && a && (a.status === 'done' || a.status === 'failed')"
          size="sm"
          icon="fa-solid fa-wand-magic-sparkles"
          :loading="panel.saving"
          @click="again"
        >
          Phân tích lại
        </BaseButton>
      </template>
    </PageHeader>
    <InsightPanel :key="`${callId}|${analysisId}`" ref="panel" :call-id="callId" :analysis-id="analysisId" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useConfirm } from '../composables/useConfirm';
import { useRouter } from 'vue-router';
import { agentName } from '../composables/useAgentNames';
import InsightPanel from '../components/ai/InsightPanel.vue';
import { dateTime, sourceLabel } from '../components/ai/labels';
import BaseButton from '../components/ui/BaseButton.vue';
import PageHeader from '../components/ui/PageHeader.vue';

const props = defineProps<{ callId?: string; analysisId?: string }>();
const router = useRouter();
const panel = ref<InstanceType<typeof InsightPanel> | null>(null);
const a = computed(() => panel.value?.analysis ?? null);

const subtitle = computed(() => {
  if (!a.value) return props.callId ? `Mã cuộc gọi ${props.callId}` : '';
  const parts = [dateTime(a.value.occurred_at), sourceLabel(a.value.source)];
  if (a.value.agent_id) parts.push(agentName(a.value.agent_id));
  if (a.value.external_ref) parts.push(`mã ngoài ${a.value.external_ref}`);
  return parts.join(', ');
});

const { confirm } = useConfirm();
async function again() {
  if (await confirm({ title: 'Chạy lại phân tích?', message: 'Phần bạn đã sửa vẫn được giữ.', action: 'Chạy lại' })) void panel.value?.analyze('transcribe');
}

// Quay lại đúng trang và bộ lọc trước đó; mở thẳng bằng link thì về danh sách.
function back() {
  if (window.history.state?.back) router.back();
  else void router.push(props.callId ? '/app/calls' : { name: 'insights', query: { view: 'list' } });
}
</script>
