<template>
  <div class="space-y-6">
    <PageHeader title="Gọi video" subtitle="Tạo cuộc gọi rồi gửi link cho khách. Khách mở bằng trình duyệt, không cần tài khoản.">
      <template #actions>
        <BaseButton size="sm" icon="fa-solid fa-video" :loading="creating" @click="create">Tạo cuộc gọi</BaseButton>
      </template>
    </PageHeader>

    <BaseCard no-padding>
      <ul v-if="calls.length" class="divide-y divide-stone-100 text-sm">
        <li v-for="c in calls" :key="c.id" :data-call="c.id" class="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 sm:px-6 py-3.5">
          <div class="flex-1 basis-48 min-w-0">
            <div class="font-semibold text-stone-800 break-words">{{ c.guest_name || 'Khách chưa vào' }}</div>
            <div class="text-xs text-stone-500">{{ dateTime(c.created_at) }}{{ c.duration ? `, dài ${clock(c.duration)}` : '' }}</div>
          </div>
          <div class="basis-40">
            <BaseBadge :tone="STATUS[c.status].tone">{{ isLive(c) && c.guest_present && !c.agent_present ? 'Khách đang chờ' : STATUS[c.status].label }}</BaseBadge>
            <div v-if="c.end_reason" class="text-xs text-stone-500 mt-1">{{ END_REASON[c.end_reason] }}</div>
          </div>
          <div v-if="isLive(c)" class="flex flex-wrap gap-2">
            <BaseButton v-if="getLink(c.id)" size="sm" variant="ghost" icon="fa-solid fa-copy" @click="copy(c.id)">Link</BaseButton>
            <BaseButton v-if="c.created_by === auth.userId" size="sm" variant="secondary" icon="fa-solid fa-video" @click="open(c.id)">Vào phòng</BaseButton>
            <BaseButton size="sm" variant="danger" icon="fa-solid fa-phone-slash" @click="end(c)">{{ confirming === c.id ? 'Bấm lần nữa để kết thúc' : 'Kết thúc' }}</BaseButton>
          </div>
        </li>
      </ul>
      <EmptyState v-else-if="error" icon="fa-solid fa-triangle-exclamation" title="Không tải được danh sách" :description="error" />
      <EmptyState v-else-if="loaded" icon="fa-solid fa-video" title="Chưa có cuộc gọi video nào" description="Bấm Tạo cuộc gọi để lấy link gửi cho khách." />
      <div v-if="pages > 1" class="flex items-center justify-end gap-2 px-6 py-3 border-t border-stone-100 text-sm text-stone-500">
        <BaseButton size="sm" variant="ghost" icon="fa-solid fa-chevron-left" :disabled="page <= 1" @click="go(-1)">Trước</BaseButton>
        <span>Trang {{ page }} / {{ pages }}</span>
        <BaseButton size="sm" variant="ghost" icon="fa-solid fa-chevron-right" :disabled="page >= pages" @click="go(1)">Sau</BaseButton>
      </div>
    </BaseCard>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { apiFetch } from '../api/client';
import { useAuthStore } from '../stores/auth';
import { useRealtimeStore } from '../stores/realtime';
import { useToast } from '../composables/useToast';
import { dateTime } from '../components/ai/labels';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import { END_REASON, STATUS, clock, copyText, getLink, isLive, saveLink, videoError, type VideoCall } from './video/video';

const PAGE_SIZE = 20;
const auth = useAuthStore();
const rt = useRealtimeStore();
const router = useRouter();
const { show } = useToast();
const calls = ref<VideoCall[]>([]);
const total = ref(0), page = ref(1);
const loaded = ref(false), creating = ref(false);
const error = ref(''), confirming = ref('');
const pages = computed(() => Math.ceil(total.value / PAGE_SIZE));

const open = (id: string) => router.push({ name: 'video-room', params: { id } });
const warn = (e: unknown) => show(videoError(e), 'fa-solid fa-triangle-exclamation');

async function load() {
  try {
    const res = await apiFetch<{ items: VideoCall[]; total: number }>(`/video/calls?page=${page.value}&page_size=${PAGE_SIZE}`);
    calls.value = res.items;
    total.value = res.total;
    error.value = '';
  } catch (e) {
    calls.value = [];
    error.value = videoError(e);
  }
  loaded.value = true;
}
function go(step: number) { page.value += step; void load(); }

async function create() {
  creating.value = true;
  try {
    const res = await apiFetch<{ call: VideoCall; invite_url: string }>('/video/calls', { method: 'POST' });
    saveLink(res.call.id, res.invite_url);
    await open(res.call.id);
  } catch (e) { warn(e); } finally { creating.value = false; }
}
async function copy(id: string) {
  if (await copyText(getLink(id))) show('Đã sao chép link mời', 'fa-solid fa-circle-check');
  else await open(id); // trang phòng gọi có ô link để tự sao chép
}
async function end(c: VideoCall) {
  if (confirming.value !== c.id) {
    confirming.value = c.id;
    setTimeout(() => { if (confirming.value === c.id) confirming.value = ''; }, 4000);
    return;
  }
  confirming.value = '';
  await apiFetch(`/video/calls/${c.id}/end`, { method: 'POST' }).catch(warn);
  await load();
}

onMounted(load);
// Sự kiện chỉ mang trạng thái, tên khách phải lấy qua API có kiểm quyền. Nối lại WS cũng tải lại.
watch([() => rt.videoRevision, () => rt.connected], () => { void load(); });
</script>
