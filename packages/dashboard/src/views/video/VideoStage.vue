<template>
  <!-- Đã rời -->
  <EmptyState v-if="v.phase.value === 'left'" :icon="LEFT[v.leftReason.value].icon" :title="LEFT[v.leftReason.value].title" :description="LEFT[v.leftReason.value].text">
    <template #action>
      <div class="flex flex-wrap justify-center gap-2">
        <BaseButton v-if="v.leftReason.value !== 'ended'" icon="fa-solid fa-rotate-right" @click="v.startPreview()">Vào lại</BaseButton>
        <slot name="left" />
      </div>
    </template>
  </EmptyState>

  <!-- Chuẩn bị: xem trước camera -->
  <div v-else-if="v.phase.value !== 'live'" class="grid grid-cols-1 gap-6 lg:grid-cols-5 items-start">
    <div class="lg:col-span-3 relative aspect-video rounded-3xl overflow-hidden bg-stone-100 border border-stone-200">
      <TrackView v-if="v.local.camera.on" kind="video" :track="v.camera.value" muted mirror class="w-full h-full object-cover" />
      <div v-else class="w-full h-full flex flex-col items-center justify-center gap-2 text-stone-500">
        <i class="fa-solid fa-video-slash text-2xl"></i><span class="text-sm">Camera đang tắt</span>
      </div>
      <div class="absolute bottom-3 inset-x-0 flex justify-center gap-2">
        <RoundButton v-for="k in KINDS" :key="k" :icon="icon(k)" :label="toggleLabel(k)" :off="!v.local[k].on" :busy="v.local[k].busy" @click="v.toggle(k)" />
      </div>
    </div>
    <form class="lg:col-span-2 space-y-4" @submit.prevent="submit">
      <slot name="setup" />
      <BaseInput v-if="askName" v-model="name" label="Tên của bạn" icon="fa-solid fa-user" placeholder="Nhập tên để nhân viên nhận ra bạn" required :maxlength="80" autocomplete="name" />
      <DevicePicker :room="v" />
      <p v-for="msg in problems" :key="msg" role="alert" class="flex gap-2 text-[13px] text-amber-700 bg-amber-50 border border-amber-200 rounded-2xl p-3">
        <i class="fa-solid fa-triangle-exclamation mt-0.5"></i><span>{{ msg }}</span>
      </p>
      <p v-if="error" role="alert" class="flex gap-2 text-[13px] text-red-700 bg-red-50 border border-red-200 rounded-2xl p-3">
        <i class="fa-solid fa-circle-exclamation mt-0.5"></i><span>{{ error }}</span>
      </p>
      <BaseButton type="submit" icon="fa-solid fa-video" class="w-full" :loading="v.phase.value === 'joining'" :disabled="askName && !name.trim()">Vào cuộc gọi</BaseButton>
    </form>
  </div>

  <!-- Trong phòng -->
  <div v-else class="space-y-4">
    <div class="relative h-[calc(100dvh-17rem)] sm:h-[calc(100dvh-20rem)] min-h-[240px] rounded-3xl overflow-hidden bg-stone-100 border border-stone-200" data-testid="stage">
      <TrackView v-if="v.remote.cameraOn" kind="video" :track="v.remoteVideo.value" class="w-full h-full object-contain" data-testid="remote-video" />
      <div v-else class="w-full h-full flex flex-col items-center justify-center gap-3 text-stone-500 px-6 text-center">
        <template v-if="v.remote.present">
          <i class="fa-solid fa-circle-user text-5xl text-stone-400"></i><span class="text-sm">{{ peerName }} đang tắt camera</span>
        </template>
        <slot v-else name="waiting"><i class="fa-solid fa-hourglass-half text-2xl"></i><span class="text-sm">Đang chờ bên kia vào cuộc gọi</span></slot>
      </div>
      <TrackView v-if="v.remoteAudio.value" kind="audio" :track="v.remoteAudio.value" />

      <div class="absolute top-3 left-3 right-3 flex flex-wrap gap-2 pointer-events-none">
        <BaseBadge v-if="v.remote.present" tone="success">{{ peerName }}, {{ clock(v.seconds.value) }}</BaseBadge>
        <BaseBadge v-if="v.remote.present && !v.remote.micOn" tone="neutral" icon="fa-solid fa-microphone-slash">Bên kia đang tắt micro</BaseBadge>
        <BaseBadge v-if="v.reconnecting.value" tone="danger" icon="fa-solid fa-rotate">Mất kết nối, đang nối lại</BaseBadge>
        <BaseBadge v-else-if="v.weakNetwork.value" tone="warning" icon="fa-solid fa-signal">Mạng của bạn yếu</BaseBadge>
        <BaseBadge v-else-if="v.remote.weak" tone="warning" icon="fa-solid fa-signal">Mạng bên kia yếu</BaseBadge>
      </div>

      <div class="absolute bottom-3 right-3 w-28 sm:w-48 aspect-video rounded-2xl overflow-hidden bg-white border border-stone-200 shadow-sm">
        <TrackView v-if="v.local.camera.on" kind="video" :track="v.camera.value" muted mirror class="w-full h-full object-cover" />
        <div v-else class="w-full h-full flex items-center justify-center text-stone-400"><i class="fa-solid fa-video-slash"></i></div>
      </div>
    </div>

    <div v-if="v.soundBlocked.value" class="flex justify-center">
      <BaseButton icon="fa-solid fa-volume-high" @click="v.allowSound()">Bấm để nghe tiếng bên kia</BaseButton>
    </div>
    <p v-for="msg in problems" :key="msg" role="alert" class="text-center text-[13px] text-amber-700">{{ msg }}</p>

    <div class="flex flex-wrap items-center justify-center gap-2.5">
      <RoundButton v-for="k in KINDS" :key="k" :icon="icon(k)" :label="toggleLabel(k)" :off="!v.local[k].on" :busy="v.local[k].busy" @click="v.toggle(k)" />
      <RoundButton icon="fa-solid fa-gear" label="Chọn thiết bị" @click="picking = !picking" />
      <slot name="controls" :leave="v.leave"><BaseButton variant="danger" icon="fa-solid fa-phone-slash" @click="v.leave()">Rời cuộc gọi</BaseButton></slot>
    </div>
    <div v-if="picking" class="max-w-xl mx-auto"><DevicePicker :room="v" /></div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import BaseBadge from '../../components/ui/BaseBadge.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import EmptyState from '../../components/ui/EmptyState.vue';
import DevicePicker from './DevicePicker.vue';
import RoundButton from './RoundButton.vue';
import TrackView from './TrackView.vue';
import { useVideoRoom, type Kind } from './useVideoRoom';
import { clock, videoError, type VideoJoin } from './video';

const props = defineProps<{ join: (name: string) => Promise<VideoJoin>; askName?: boolean; peerLabel: string }>();
const emit = defineEmits<{ failed: [error: unknown]; live: [on: boolean] }>();

const KINDS: Kind[] = ['microphone', 'camera'];
const LEFT = {
  self: { icon: 'fa-solid fa-phone-slash', title: 'Bạn đã rời cuộc gọi', text: 'Có thể vào lại khi cuộc gọi chưa kết thúc.' },
  ended: { icon: 'fa-solid fa-circle-check', title: 'Cuộc gọi đã kết thúc', text: 'Bạn có thể đóng trang này.' },
  replaced: { icon: 'fa-solid fa-window-restore', title: 'Cuộc gọi đang mở ở nơi khác', text: 'Bạn vừa vào cuộc gọi này từ một tab hoặc thiết bị khác.' },
  lost: { icon: 'fa-solid fa-plug-circle-xmark', title: 'Mất kết nối', text: 'Hãy kiểm tra mạng rồi vào lại.' },
};

const v = useVideoRoom();
const name = ref('');
const error = ref('');
const picking = ref(false);
const peerName = computed(() => v.remote.name || props.peerLabel);
const problems = computed(() => KINDS.map((k) => v.local[k].error).filter(Boolean));

const icon = (k: Kind) => `fa-solid ${k === 'camera' ? 'fa-video' : 'fa-microphone'}${v.local[k].on ? '' : '-slash'}`;
const toggleLabel = (k: Kind) => `${v.local[k].on ? 'Tắt' : 'Bật'} ${k === 'camera' ? 'camera' : 'micro'}`;

async function submit() {
  error.value = '';
  try {
    await v.connect(() => props.join(name.value.trim()));
  } catch (e) {
    error.value = videoError(e);
    emit('failed', e);
  }
}
watch(() => v.phase.value === 'live', (on) => emit('live', on));
onMounted(() => v.startPreview());
</script>
