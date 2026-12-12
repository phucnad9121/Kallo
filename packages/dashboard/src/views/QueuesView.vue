<template>
  <div class="space-y-6">
    <PageHeader
      title="Quản lý Hàng đợi (Queues)"
      subtitle="Phân phối cuộc gọi và đồng bộ thành viên động sang Asterisk"
      icon="fa-solid fa-users-line"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="load">Tải lại</BaseButton>
      </template>
    </PageHeader>

    <BaseCard title="Tạo hàng đợi mới" icon="fa-solid fa-plus">
      <form @submit.prevent="onCreateQueue" class="flex flex-wrap gap-3 items-end">
        <BaseInput v-model="name" label="Tên hàng đợi" placeholder="sales" icon="fa-solid fa-tag" required class="w-52" />
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-slate-600">Chiến lược đổ chuông</label>
          <select v-model="strategy" class="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-[#16A34A]">
            <option value="leastrecent">leastrecent (rảnh lâu nhất)</option>
            <option value="ringall">ringall (đổ chuông tất cả)</option>
            <option value="rrmemory">rrmemory (xoay vòng)</option>
          </select>
        </div>
        <BaseButton type="submit" icon="fa-solid fa-circle-plus">Tạo hàng đợi</BaseButton>
      </form>
    </BaseCard>

    <div v-if="error" class="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 p-3.5 rounded-2xl">
      <i class="fa-solid fa-circle-exclamation"></i>
      <span>{{ error }}</span>
    </div>

    <div class="grid gap-4 md:grid-cols-2">
      <BaseCard v-for="q in queues" :key="q.id" :title="q.name" :subtitle="`Chiến lược: ${q.strategy}`" icon="fa-solid fa-layer-group">
        <template #actions>
          <BaseBadge tone="success" icon="fa-solid fa-users">
            {{ (q.members || []).length }} thành viên
          </BaseBadge>
        </template>

        <div class="space-y-4">
          <div class="flex flex-wrap gap-2">
            <span
              v-for="m in q.members || []"
              :key="m"
              class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-green-50 border border-green-200 text-xs font-mono font-semibold text-[#16A34A]"
            >
              <i class="fa-solid fa-headset"></i>
              PJSIP/{{ m }}
              <button @click="onRemoveMember(q.id, m)" class="text-red-500 hover:text-red-700 ml-1" title="Xóa thành viên">
                <i class="fa-solid fa-xmark"></i>
              </button>
            </span>
            <span v-if="!(q.members && q.members.length)" class="text-xs text-slate-400">
              Chưa có thành viên nào trong hàng đợi
            </span>
          </div>

          <form @submit.prevent="onAddMember(q.id)" class="flex gap-2 pt-3 border-t border-slate-100">
            <BaseInput v-model="memberInputs[q.id]" placeholder="Số máy nhánh (vd: 101)" icon="fa-solid fa-phone" class="flex-1" />
            <BaseButton type="submit" size="sm" icon="fa-solid fa-user-plus">Thêm</BaseButton>
          </form>
        </div>
      </BaseCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { api } from '../api/client';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import BaseInput from '../components/ui/BaseInput.vue';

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
