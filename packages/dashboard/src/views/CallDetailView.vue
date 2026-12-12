<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <RouterLink to="/calls" class="text-xs text-blue-400 hover:underline">← Quay lại lịch sử cuộc gọi</RouterLink>
        <h1 class="text-2xl font-bold mt-1">Chi tiết cuộc gọi {{ callId }}</h1>
      </div>
      <button
        @click="onReanalyze"
        :disabled="reanalyzing"
        class="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-semibold"
      >
        {{ reanalyzing ? 'Đang đưa vào hàng đợi...' : 'Phân tích AI lại' }}
      </button>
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

    <div class="grid gap-6 lg:grid-cols-3">
      <div class="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
        <h2 class="text-sm font-semibold text-slate-300 uppercase tracking-wide">
          Transcript đồng bộ (bấm vào câu để tua)
        </h2>
        <div v-if="segments.length" class="space-y-2 max-h-96 overflow-auto pr-1">
          <button
            v-for="(seg, idx) in segments"
            :key="idx"
            type="button"
            @click="seekTo(seg.start)"
            class="w-full text-left p-2.5 rounded-lg border transition text-sm"
            :class="isActiveSeg(seg) ? 'bg-blue-600/20 border-blue-500 text-white' : 'bg-slate-800/50 border-slate-800 hover:border-slate-600 text-slate-300'"
          >
            <span class="font-mono text-xs text-blue-400 mr-2">[{{ seg.start.toFixed(1) }}s]</span>
            <span v-if="seg.speaker" class="font-semibold text-amber-300 mr-1">{{ seg.speaker }}:</span>
            <span>{{ seg.text }}</span>
          </button>
        </div>
        <p v-else-if="insight?.transcript" class="text-sm text-slate-300 whitespace-pre-line">
          {{ insight.transcript }}
        </p>
        <p v-else class="text-sm text-slate-500">
          {{ insight?.status === 'pending' || insight?.status === 'processing' ? 'AI đang xử lý cuộc gọi này...' : 'Chưa có transcript.' }}
        </p>
      </div>

      <div class="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-semibold text-slate-300 uppercase tracking-wide">Phân tích AI</h2>
          <span v-if="insight" class="px-2 py-0.5 rounded-full text-xs bg-slate-800 text-slate-300">
            {{ insight.status }}
          </span>
        </div>

        <template v-if="insight && insight.status === 'done'">
          <div>
            <div class="text-xs text-slate-400">Tóm tắt</div>
            <p class="text-sm mt-1">{{ insight.summary || '-' }}</p>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div class="p-3 rounded-lg bg-slate-800/70">
              <div class="text-xs text-slate-400">Cảm xúc</div>
              <div class="text-sm font-bold mt-1" :class="sentimentColor(insight.sentiment)">
                {{ insight.sentiment || '-' }}
              </div>
            </div>
            <div class="p-3 rounded-lg bg-slate-800/70">
              <div class="text-xs text-slate-400">Điểm Agent</div>
              <div class="text-lg font-bold text-blue-400 mt-0.5">{{ insight.agent_score }} / 10</div>
            </div>
          </div>
          <div v-if="insight.agent_feedback">
            <div class="text-xs text-slate-400">Nhận xét Agent</div>
            <p class="text-sm mt-1 text-slate-300">{{ insight.agent_feedback }}</p>
          </div>
        </template>
        <p v-else class="text-sm text-slate-500">
          {{ insight?.status === 'failed' ? 'Phân tích AI gặp lỗi — hãy bấm Phân tích AI lại.' : 'Chưa có dữ liệu AI.' }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { API_BASE, apiFetch, getStoredToken } from '../api/client';
import { useRealtimeStore } from '../stores/realtime';

interface Segment {
  start: number;
  end: number;
  speaker?: string;
  text: string;
}

interface Insight {
  call_id: string;
  status: string;
  transcript?: string;
  segments?: Segment[];
  summary?: string;
  sentiment?: string;
  agent_score?: number;
  agent_feedback?: string;
}

const route = useRoute();
const rt = useRealtimeStore();
const callId = String(route.params.id || '');
const audioRef = ref<HTMLAudioElement | null>(null);
const audioUrl = ref<string | null>(null);
const audioStatus = ref('Đang tải file ghi âm...');
const currentTime = ref(0);
const insight = ref<Insight | null>(null);
const reanalyzing = ref(false);

const segments = computed<Segment[]>(() => {
  if (insight.value?.segments?.length) return insight.value.segments;
  if (insight.value?.transcript?.startsWith('[')) {
    try {
      const parsed = JSON.parse(insight.value.transcript);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return [];
    }
  }
  return [];
});

function onTimeUpdate() {
  if (audioRef.value) currentTime.value = audioRef.value.currentTime;
}

function seekTo(sec: number) {
  if (!audioRef.value) return;
  audioRef.value.currentTime = sec;
  void audioRef.value.play().catch(() => undefined);
}

function isActiveSeg(seg: Segment) {
  return currentTime.value >= seg.start && currentTime.value <= seg.end;
}

function sentimentColor(s?: string) {
  if (s === 'positive') return 'text-emerald-400';
  if (s === 'negative') return 'text-red-400';
  return 'text-amber-300';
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

async function loadInsight() {
  try {
    insight.value = await apiFetch<Insight>(`/calls/${encodeURIComponent(callId)}/insight`);
  } catch {
    insight.value = null;
  }
}

async function onReanalyze() {
  reanalyzing.value = true;
  try {
    await apiFetch(`/calls/${encodeURIComponent(callId)}/reanalyze`, { method: 'POST' });
    insight.value = { call_id: callId, status: 'pending' };
  } finally {
    reanalyzing.value = false;
  }
}

watch(
  () => rt.lastAIDone,
  (ev) => {
    if (ev && ev.call_id === callId) void loadInsight();
  }
);

onMounted(() => {
  rt.connect();
  void loadRecording();
  void loadInsight();
});

onUnmounted(() => {
  if (audioUrl.value) URL.revokeObjectURL(audioUrl.value);
});
</script>
