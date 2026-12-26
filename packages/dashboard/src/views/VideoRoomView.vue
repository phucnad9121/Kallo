<template>
  <div class="space-y-6">
    <!-- Đang gọi trên điện thoại thì nhường chỗ cho hình và hàng nút. -->
    <PageHeader :class="live ? 'max-sm:hidden' : ''" title="Phòng gọi video" :subtitle="call?.guest_name ? `Khách: ${call.guest_name}` : 'Kiểm tra camera và micro trước khi vào.'">
      <template #actions><BaseButton size="sm" variant="ghost" icon="fa-solid fa-list" @click="back">Danh sách</BaseButton></template>
    </PageHeader>

    <EmptyState v-if="problem" icon="fa-solid fa-video-slash" title="Không vào được phòng" :description="problem">
      <template #action><BaseButton variant="secondary" @click="back">Về danh sách</BaseButton></template>
    </EmptyState>
    <VideoStage v-else-if="call" :join="join" peer-label="Khách" @failed="onFailed" @live="live = $event">
      <template #setup>
        <InviteLink v-if="link" :url="link" />
        <p v-if="guestWaiting" class="flex items-center gap-2 text-sm font-medium text-accent-ink"><i class="fa-solid fa-user-clock"></i>Khách đang chờ bạn trong phòng</p>
      </template>
      <template #waiting>
        <i class="fa-solid fa-hourglass-half text-2xl"></i><span class="text-sm">Đang chờ khách vào cuộc gọi</span>
        <InviteLink v-if="link" :url="link" class="w-full max-w-md" />
      </template>
      <template #controls="{ leave }">
        <BaseButton variant="secondary" icon="fa-solid fa-right-from-bracket" @click="leave()">Tạm rời</BaseButton>
        <BaseButton variant="danger" icon="fa-solid fa-phone-slash" :loading="ending" @click="end">Kết thúc</BaseButton>
      </template>
      <template #left><BaseButton variant="secondary" icon="fa-solid fa-list" @click="back">Về danh sách</BaseButton></template>
    </VideoStage>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { apiFetch } from '../api/client';
import { useAuthStore } from '../stores/auth';
import { useRealtimeStore } from '../stores/realtime';
import { useSoftphoneStore } from '../stores/softphone';
import { useToast } from '../composables/useToast';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import InviteLink from './video/InviteLink.vue';
import VideoStage from './video/VideoStage.vue';
import { NoticeError, getLink, isFinal, isLive, videoError, type VideoCall, type VideoJoin } from './video/video';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const rt = useRealtimeStore();
const sp = useSoftphoneStore();
const { show } = useToast();
const id = String(route.params.id);
const link = getLink(id);
const call = ref<VideoCall | null>(null);
const problem = ref('');
const ending = ref(false);
const live = ref(false);
const guestWaiting = computed(() => !!(rt.videoCalls[id] ?? call.value)?.guest_present);
const busyOnPhone = computed(() => !!(sp.activeCall || sp.incomingCall));

const back = () => router.push({ name: 'video' });

async function load() {
  try {
    const c = await apiFetch<VideoCall>(`/video/calls/${id}`);
    if (!call.value) { // chỉ xét điều kiện lúc mở trang; đang trong phòng thì VideoStage tự báo kết thúc
      if (c.created_by !== auth.userId) problem.value = 'Chỉ người tạo cuộc gọi mới vào được phòng này.';
      else if (!isLive(c)) problem.value = 'Cuộc gọi đã kết thúc hoặc link đã hết hạn.';
    }
    call.value = c;
  } catch (e) { if (!call.value) problem.value = videoError(e); }
}
async function join(): Promise<VideoJoin> {
  if (busyOnPhone.value) throw new NoticeError('Bạn đang có cuộc gọi thoại. Hãy kết thúc trước khi vào phòng video.');
  return apiFetch<VideoJoin>(`/video/calls/${id}/join`, { method: 'POST' });
}
function onFailed(e: unknown) { if (isFinal(e)) problem.value = videoError(e); }
async function end() {
  ending.value = true;
  try { await apiFetch(`/video/calls/${id}/end`, { method: 'POST' }); }
  catch (e) { show(videoError(e), 'fa-solid fa-triangle-exclamation'); }
  finally { ending.value = false; }
}

onMounted(load);
watch(() => rt.videoRevision, () => { void load(); }); // lấy tên khách khi khách vào
</script>
