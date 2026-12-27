<template>
  <BaseCard title="Ghi âm" :subtitle="subtitle" icon="fa-solid fa-volume-high">
    <template v-if="url" #actions>
      <SegmentedControl :model-value="rate" :options="RATES" @update:model-value="setRate(Number($event))" />
    </template>
    <audio
      v-if="url"
      ref="el"
      :src="url"
      controls
      class="w-full"
      @timeupdate="$emit('time', el?.currentTime ?? 0)"
      @loadedmetadata="onReady"
    ></audio>
    <p v-else class="text-sm text-stone-500"><i class="fa-solid fa-circle-info text-stone-400 mr-1.5"></i>{{ message }}</p>
  </BaseCard>
</template>

<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue';
import { fetchAudio } from '../../api/ai';
import BaseCard from '../ui/BaseCard.vue';
import SegmentedControl from '../ui/SegmentedControl.vue';

const props = withDefaults(defineProps<{ path: string; subtitle?: string }>(), { subtitle: 'Bấm vào câu thoại hoặc mốc giây để nghe đúng đoạn đó' });
defineEmits<{ time: [sec: number] }>();

const RATES = [1, 1.25, 1.5, 2].map((v) => ({ label: `${v}x`, value: v }));
const el = ref<HTMLAudioElement | null>(null);
const url = ref<string | null>(null);
const rate = ref(1);
const message = ref('Đang tải ghi âm...');
let pendingSeek: number | null = null;
let closed = false;

function release() {
  if (url.value) URL.revokeObjectURL(url.value);
  url.value = null;
}

watch(
  () => props.path,
  async (path) => {
    release();
    if (!path) {
      message.value = 'Không có file ghi âm.';
      return;
    }
    message.value = 'Đang tải ghi âm...';
    const got = await fetchAudio(path).catch(() => undefined);
    if (closed || path !== props.path) {
      if (got) URL.revokeObjectURL(got);
      return;
    }
    url.value = got ?? null;
    if (got === null) message.value = 'Không có file ghi âm.';
    if (got === undefined) message.value = 'Không tải được file ghi âm.';
  },
  { immediate: true }
);

function setRate(v: number) {
  rate.value = v;
  if (el.value) el.value.playbackRate = v;
}

function onReady() {
  setRate(rate.value);
  if (pendingSeek !== null) seek(pendingSeek);
  pendingSeek = null;
}

function seek(sec: number) {
  if (!el.value || !el.value.readyState) {
    pendingSeek = sec;
    return;
  }
  el.value.currentTime = sec;
  void el.value.play().catch(() => undefined);
}
defineExpose({ seek });

onUnmounted(() => {
  closed = true;
  release();
});
</script>
