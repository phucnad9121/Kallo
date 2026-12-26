<template>
  <component :is="kind" ref="el" autoplay playsinline :muted="muted" :class="mirror ? '-scale-x-100' : ''"></component>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { Track } from 'livekit-client';

// Gắn một track LiveKit vào thẻ video/audio, tự gỡ khi track đổi hoặc component bị hủy.
const props = defineProps<{ track?: Track; kind: 'video' | 'audio'; muted?: boolean; mirror?: boolean }>();
const el = ref<HTMLMediaElement>();

function swap(next?: Track, prev?: Track) {
  if (!el.value) return;
  prev?.detach(el.value);
  next?.attach(el.value);
}
onMounted(() => swap(props.track));
watch(() => props.track, (next, prev) => swap(next, prev));
onBeforeUnmount(() => swap(undefined, props.track));
</script>
