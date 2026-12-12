<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-3">
        <h1 class="text-2xl font-bold">Giám sát thời gian thực</h1>
        <span
          class="px-2.5 py-0.5 rounded-full text-xs font-semibold"
          :class="rt.connected ? 'bg-emerald-900/70 text-emerald-300' : 'bg-red-900/70 text-red-300'"
        >
          {{ rt.connected ? 'WebSocket Online' : 'Đang ngắt kết nối' }}
        </span>
      </div>
      <div class="flex items-center gap-2 text-xs">
        <input v-model="myExt" placeholder="Ext của tôi (101)" class="px-2.5 py-1.5 rounded bg-slate-800 border border-slate-700 w-32" />
        <button @click="setStatus('available')" class="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 font-semibold">Sẵn sàng</button>
        <button @click="setStatus('break')" class="px-3 py-1.5 rounded bg-amber-700 hover:bg-amber-600 font-semibold">Nghỉ (Pause Queue)</button>
      </div>
    </div>

    <div class="grid gap-6 lg:grid-cols-2">
      <div class="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <h2 class="text-sm font-semibold text-slate-300 uppercase">Cuộc gọi đang diễn ra ({{ callList.length }})</h2>
        <div v-for="c in callList" :key="c.linked_id" class="p-3 rounded-lg bg-slate-800/70 flex items-center justify-between text-sm">
          <div>
            <span class="font-mono font-bold text-blue-300">{{ c.caller }}</span>
            <span class="mx-2 text-slate-500">→</span>
            <span class="font-mono font-bold">{{ c.agent_ext || c.callee }}</span>
            <span v-if="c.queue" class="ml-2 text-xs text-slate-400">({{ c.queue }})</span>
          </div>
          <span class="px-2 py-0.5 rounded-full text-xs" :class="c.state === 'answered' ? 'bg-emerald-900 text-emerald-300' : 'bg-amber-900 text-amber-300'">
            {{ c.state === 'answered' ? 'Đang nói chuyện' : 'Đang đổ chuông' }}
          </span>
        </div>
        <p v-if="!callList.length" class="text-sm text-slate-500">Hiện không có cuộc gọi nào đang hoạt động.</p>
      </div>

      <div class="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <h2 class="text-sm font-semibold text-slate-300 uppercase">Trạng thái Agent ({{ agentList.length }})</h2>
        <div class="grid grid-cols-2 gap-2">
          <div v-for="a in agentList" :key="a.extension" class="p-3 rounded-lg bg-slate-800/70 flex items-center justify-between text-sm">
            <span class="font-mono font-semibold">Ext {{ a.extension }}</span>
            <span class="px-2 py-0.5 rounded-full text-xs" :class="agentClass(a.status)">
              {{ a.status }}{{ a.paused ? ' (paused)' : '' }}
            </span>
          </div>
        </div>
        <p v-if="!agentList.length" class="text-sm text-slate-500">Chưa nhận được sự kiện trạng thái agent.</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { apiFetch } from '../api/client';
import { useRealtimeStore } from '../stores/realtime';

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

function agentClass(st: string) {
  if (st === 'available') return 'bg-emerald-900 text-emerald-300';
  if (st === 'busy' || st === 'ringing') return 'bg-blue-900 text-blue-300';
  if (st === 'break') return 'bg-amber-900 text-amber-300';
  return 'bg-slate-700 text-slate-400';
}

onMounted(() => rt.connect());
</script>
