<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">Quản lý Hàng đợi (Queues)</h1>
      <button @click="load" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm">
        Tải lại
      </button>
    </div>

    <form @submit.prevent="onCreateQueue" class="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap gap-3 items-end">
      <div>
        <label class="block text-xs text-slate-400 mb-1">Tên hàng đợi</label>
        <input v-model="name" required placeholder="sales" class="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm w-44" />
      </div>
      <div>
        <label class="block text-xs text-slate-400 mb-1">Chiến lược đổ chuông</label>
        <select v-model="strategy" class="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm">
          <option value="leastrecent">leastrecent (rảnh lâu nhất)</option>
          <option value="ringall">ringall (đổ chuông tất cả)</option>
          <option value="rrmemory">rrmemory (xoay vòng)</option>
        </select>
      </div>
      <button type="submit" class="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold">
        + Tạo hàng đợi
      </button>
    </form>

    <p v-if="error" class="text-sm text-red-400 bg-red-950/50 p-3 rounded-lg">{{ error }}</p>

    <div class="grid gap-4 md:grid-cols-2">
      <div v-for="q in queues" :key="q.id" class="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="font-bold text-lg text-blue-300">{{ q.name }}</h2>
            <span class="text-xs text-slate-400">Chiến lược: {{ q.strategy }}</span>
          </div>
          <span class="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
            {{ (q.members || []).length }} thành viên
          </span>
        </div>

        <div class="flex flex-wrap gap-2">
          <span
            v-for="m in q.members || []"
            :key="m"
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-mono"
          >
            PJSIP/{{ m }}
            <button @click="onRemoveMember(q.id, m)" class="text-red-400 hover:text-red-300 font-bold">×</button>
          </span>
          <span v-if="!(q.members && q.members.length)" class="text-xs text-slate-500">Chưa có thành viên</span>
        </div>

        <form @submit.prevent="onAddMember(q.id)" class="flex gap-2 pt-2 border-t border-slate-800">
          <input
            v-model="memberInputs[q.id]"
            placeholder="Số máy nhánh (vd: 101)"
            class="flex-1 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs"
          />
          <button type="submit" class="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-xs font-semibold">
            + Thêm
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { api } from '../api/client';

interface QueueItem {
  id: string;
  name: string;
  strategy: string;
  members?: string[];
}

const queues = ref<QueueItem[]>([]);
const name = ref('');
const strategy = ref('leastrecent');
const memberInputs = reactive<Record<string, string>>({});
const error = ref('');

async function load() {
  error.value = '';
  try {
    queues.value = (await api.listQueues<QueueItem[]>()) || [];
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
}

async function onCreateQueue() {
  error.value = '';
  try {
    await api.createQueue({ name: name.value.trim(), strategy: strategy.value });
    name.value = '';
    await load();
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
}

async function onAddMember(queueId: string) {
  const ext = (memberInputs[queueId] || '').trim();
  if (!ext) return;
  error.value = '';
  try {
    await api.addQueueMember(queueId, { extension: ext });
    memberInputs[queueId] = '';
    await load();
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
}

async function onRemoveMember(queueId: string, ext: string) {
  error.value = '';
  try {
    await api.removeQueueMember(queueId, { extension: ext });
    await load();
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
}

onMounted(load);
</script>
