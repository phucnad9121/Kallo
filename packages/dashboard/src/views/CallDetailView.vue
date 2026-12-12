<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <RouterLink to="/calls" class="text-xs text-blue-400 hover:underline">← Quay lại lịch sử cuộc gọi</RouterLink>
        <h1 class="text-2xl font-bold mt-1">Chi tiết cuộc gọi {{ callId }}</h1>
      </div>
    </div>

    <div class="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
      <h2 class="text-sm font-semibold text-slate-300 uppercase tracking-wide">Ghi âm cuộc gọi</h2>
      <div v-if="audioUrl">
        <audio
          ref="audioRef"
          :src="audioUrl"
          controls
          class="w-full"
          @timeupdate="onTimeUpdate"
        ></audio>
      </div>
      <p v-else class="text-sm text-slate-500">{{ audioStatus }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { API_BASE, getStoredToken } from '../api/client';

const route = useRoute();
const callId = String(route.params.id || '');
const audioRef = ref<HTMLAudioElement | null>(null);
const audioUrl = ref<string | null>(null);
const audioStatus = ref('Đang tải file ghi âm...');
const currentTime = ref(0);

function onTimeUpdate() {
  if (audioRef.value) currentTime.value = audioRef.value.currentTime;
}

async function loadRecording() {
  try {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/calls/${encodeURIComponent(callId)}/recording`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      audioStatus.value = 'Cuộc gọi này không có file ghi âm.';
      return;
    }
    const blob = await res.blob();
    audioUrl.value = URL.createObjectURL(blob);
  } catch {
    audioStatus.value = 'Không thể tải file ghi âm.';
  }
}

onMounted(loadRecording);
onUnmounted(() => {
  if (audioUrl.value) URL.revokeObjectURL(audioUrl.value);
});
</script>
