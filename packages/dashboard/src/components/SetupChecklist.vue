<template>
  <BaseCard v-if="steps.length && !finished" class="!h-auto" title="Hoàn tất cài đặt" :subtitle="`Đã xong ${doneCount} / ${steps.length} bước`" icon="fa-solid fa-list-check">
    <template #actions>
      <BaseButton variant="ghost" size="sm" :aria-expanded="!folded" @click="toggle">{{ folded ? 'Mở ra' : 'Thu gọn' }}</BaseButton>
    </template>
    <div class="h-2 bg-stone-100 rounded-full overflow-hidden" role="progressbar" aria-label="Tiến độ cài đặt" aria-valuemin="0" :aria-valuenow="doneCount" :aria-valuemax="steps.length">
      <div class="h-full bg-accent rounded-full transition-all" :style="{ width: `${(doneCount / steps.length) * 100}%` }"></div>
    </div>
    <ol v-if="!folded" class="mt-4 grid grid-cols-1 gap-x-6 md:grid-cols-2">
      <li v-for="s in steps" :key="s.title" class="flex items-start gap-3 py-2.5">
        <i class="mt-0.5 text-sm" :class="s.done ? 'fa-solid fa-circle-check text-green-600' : 'fa-regular fa-circle text-stone-400'" :aria-label="s.done ? 'Đã xong' : 'Chưa xong'"></i>
        <div class="min-w-0 flex-1">
          <div class="text-sm font-semibold" :class="s.done ? 'text-stone-500' : 'text-stone-900'">{{ s.title }}</div>
          <div v-if="!s.done" class="text-[13px] text-stone-500">{{ s.why }}</div>
        </div>
        <RouterLink v-if="!s.done" :to="s.to" class="shrink-0 text-[13px] font-semibold text-accent-ink hover:underline">{{ s.action }}</RouterLink>
      </li>
    </ol>
  </BaseCard>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api, apiFetch } from '../api/client';
import BaseButton from './ui/BaseButton.vue';
import BaseCard from './ui/BaseCard.vue';

interface Step { title: string; why: string; action: string; to: string; done: boolean }

const FOLD_KEY = 'kallo_setup_folded';
const steps = ref<Step[]>([]);
const folded = ref(localStorage.getItem(FOLD_KEY) === '1');
const doneCount = computed(() => steps.value.filter((s) => s.done).length);
const finished = computed(() => doneCount.value === steps.value.length);

function toggle() {
  folded.value = !folded.value;
  localStorage.setItem(FOLD_KEY, folded.value ? '1' : '');
}

const count = (rows: unknown[] | null) => rows?.length || 0;
async function load() {
  const [exts, agents, queues, trunks, dids, routes, calls] = await Promise.all([
    api.listExtensions<unknown[]>(),
    api.listAgents<unknown[]>(),
    api.listQueues<{ members?: string[] }[]>(),
    apiFetch<unknown[]>('/pbx/trunks'),
    apiFetch<unknown[]>('/pbx/dids'),
    apiFetch<unknown[]>('/pbx/routes/inbound'),
    apiFetch<{ total: number }>('/calls?page_size=1&disposition=ANSWERED'),
  ]);
  const tab = (t: string) => `/app/settings?tab=${t}`;
  steps.value = [
    { title: 'Tạo máy nhánh', why: 'Mỗi người nghe gọi cần một số riêng.', action: 'Tạo máy nhánh', to: tab('extensions'), done: count(exts) > 0 },
    { title: 'Thêm nhân viên', why: 'Tạo tài khoản và gán máy nhánh cho họ.', action: 'Thêm nhân viên', to: tab('agents'), done: count(agents) > 0 },
    { title: 'Lập hàng đợi có người trực', why: 'Cuộc gọi vào được chia cho người đang rảnh.', action: 'Lập hàng đợi', to: tab('queues'), done: (queues || []).some((q) => q.members?.length) },
    { title: 'Gọi thử', why: 'Gọi số 600 để nghe lại giọng của mình.', action: 'Mở Bàn làm việc', to: '/app/workspace', done: (calls?.total || 0) > 0 },
    { title: 'Nối nhà mạng (SIP Trunk)', why: 'Cần có để gọi ra và nhận cuộc gọi từ số ngoài.', action: 'Thêm trunk', to: tab('trunks'), done: count(trunks) > 0 },
    { title: 'Thêm đầu số', why: 'Số khách sẽ gọi vào. Cần có trunk trước.', action: 'Thêm đầu số', to: tab('dids'), done: count(dids) > 0 },
    { title: 'Định tuyến cuộc gọi vào', why: 'Chọn hàng đợi hoặc máy nhận cuộc gọi của đầu số.', action: 'Định tuyến', to: tab('routing'), done: count(routes) > 0 },
  ];
}

// Khung gợi ý thêm: tải lỗi thì không hiện, các ô chính của trang đã tự báo lỗi.
onMounted(() => void load().catch(() => undefined));
</script>
