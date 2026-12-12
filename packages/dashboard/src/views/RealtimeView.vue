<template>
  <div class="space-y-6">
    <PageHeader
      title="Giám sát thời gian thực"
      subtitle="Cập nhật cuộc gọi đang diễn ra và trạng thái agent qua WebSocket"
      icon="fa-solid fa-tower-broadcast"
    >
      <template #actions>
        <BaseBadge :tone="rt.connected ? 'success' : 'danger'" :icon="rt.connected ? 'fa-solid fa-circle-dot' : 'fa-solid fa-plug-circle-xmark'">
          {{ rt.connected ? 'WebSocket Online' : 'Đang ngắt kết nối' }}
        </BaseBadge>
      </template>
    </PageHeader>

    <BaseCard title="Đổi trạng thái Agent (đồng bộ QueuePause)" icon="fa-solid fa-sliders">
      <div class="flex flex-wrap items-end gap-3">
        <BaseInput v-model="myExt" label="Máy nhánh của tôi" placeholder="101" icon="fa-solid fa-phone" class="w-44" />
        <BaseButton icon="fa-solid fa-circle-check" @click="setStatus('available')">Sẵn sàng nhận cuộc gọi</BaseButton>
        <BaseButton variant="secondary" icon="fa-solid fa-mug-hot" @click="setStatus('break')">Tạm nghỉ (Pause Queue)</BaseButton>
      </div>
    </BaseCard>

    <div class="grid gap-6 lg:grid-cols-2">
      <BaseCard :title="`Cuộc gọi đang diễn ra (${callList.length})`" icon="fa-solid fa-phone-volume">
        <div class="space-y-2.5">
          <div
            v-for="c in callList"
            :key="c.linked_id"
            class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-sm"
          >
            <div class="flex items-center gap-2">
              <span class="font-mono font-bold text-[#16A34A]">{{ c.caller }}</span>
              <i class="fa-solid fa-arrow-right text-xs text-slate-400"></i>
              <span class="font-mono font-bold text-slate-800">{{ c.agent_ext || c.callee }}</span>
              <span v-if="c.queue" class="text-xs text-slate-500">({{ c.queue }})</span>
            </div>
            <BaseBadge :tone="c.state === 'answered' ? 'success' : 'warning'" :icon="c.state === 'answered' ? 'fa-solid fa-headset' : 'fa-solid fa-bell'">
              {{ c.state === 'answered' ? 'Đang nói chuyện' : 'Đang đổ chuông' }}
            </BaseBadge>
          </div>
          <p v-if="!callList.length" class="text-sm text-slate-400 py-4 text-center">
            <i class="fa-solid fa-phone-slash mr-1.5"></i>Hiện không có cuộc gọi nào đang hoạt động.
          </p>
        </div>
      </BaseCard>

      <BaseCard :title="`Trạng thái Agent (${agentList.length})`" icon="fa-solid fa-users">
        <div v-if="agentList.length" class="grid grid-cols-2 gap-3">
          <div
            v-for="a in agentList"
            :key="a.extension"
            class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-sm"
          >
            <span class="font-mono font-semibold text-slate-800">
              <i class="fa-solid fa-user-headset text-slate-400 mr-1.5"></i>{{ a.extension }}
            </span>
            <BaseBadge :tone="agentTone(a.status)">
              {{ a.status }}{{ a.paused ? ' (paused)' : '' }}
            </BaseBadge>
          </div>
        </div>
        <p v-else class="text-sm text-slate-400 py-4 text-center">
          <i class="fa-solid fa-user-clock mr-1.5"></i>Chưa nhận được sự kiện trạng thái agent.
        </p>
      </BaseCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { apiFetch } from '../api/client';
import { useRealtimeStore } from '../stores/realtime';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import BaseInput from '../components/ui/BaseInput.vue';

const rt = useRealtimeStore();
const myExt = ref('101');

const callList = computed(() => Object.values(rt.activeCalls));
const agentList = computed(() => Object.values(rt.agents));

async function setStatus(status: 'available' | 'break') {
  await apiFetch('/agents/status', {
    method: 'POST',
    body: JSON.stringify({ extension: myExt.value.trim(), status }),
  });
}

function agentTone(st: string): 'success' | 'info' | 'warning' | 'neutral' {
  if (st === 'available') return 'success';
  if (st === 'busy' || st === 'ringing') return 'info';
  if (st === 'break') return 'warning';
  return 'neutral';
}

onMounted(() => rt.connect());
</script>
