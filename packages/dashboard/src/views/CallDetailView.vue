<template>
  <div class="space-y-6">
    <PageHeader
      :title="`Chi tiết cuộc gọi ${callId}`"
      subtitle="Nghe lại ghi âm, tra cứu transcript đồng bộ và đánh giá AI"
      icon="fa-solid fa-microphone-lines"
    >
      <template #actions>
        <RouterLink to="/calls">
          <BaseButton variant="secondary" size="sm" icon="fa-solid fa-arrow-left">Quay lại</BaseButton>
        </RouterLink>
        <BaseButton :loading="reanalyzing" size="sm" icon="fa-solid fa-wand-magic-sparkles" @click="onReanalyze">
          {{ reanalyzing ? 'Đang xử lý...' : 'Phân tích AI lại' }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseCard title="Ghi âm cuộc gọi" icon="fa-solid fa-volume-high">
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
    </BaseCard>

    <div class="grid gap-6 lg:grid-cols-3">
      <BaseCard
        class="lg:col-span-2"
        title="Transcript đồng bộ"
        subtitle="Bấm vào từng câu để tua nhanh tới đúng mốc giây"
        icon="fa-solid fa-align-left"
      >
        <div v-if="segments.length" class="space-y-2 max-h-96 overflow-auto pr-1">
          <button
            v-for="(seg, idx) in segments"
            :key="idx"
            type="button"
            @click="seekTo(seg.start)"
            class="w-full text-left p-3 rounded-xl border transition text-sm"
            :class="isActiveSeg(seg) ? 'bg-green-50 border-[#16A34A] text-slate-900 shadow-xs' : 'bg-slate-50 border-slate-200 hover:border-green-300 text-slate-700'"
          >
            <span class="font-mono text-xs text-[#16A34A] font-semibold mr-2">[{{ seg.start.toFixed(1) }}s]</span>
            <span v-if="seg.speaker" class="font-semibold text-slate-900 mr-1">{{ seg.speaker }}:</span>
            <span>{{ seg.text }}</span>
          </button>
        </div>
        <p v-else-if="insight?.transcript" class="text-sm text-slate-700 whitespace-pre-line">
          {{ insight.transcript }}
        </p>
        <p v-else class="text-sm text-slate-400">
          {{ insight?.status === 'pending' || insight?.status === 'processing' ? 'AI đang xử lý cuộc gọi này...' : 'Chưa có transcript.' }}
        </p>
      </BaseCard>

      <BaseCard title="Phân tích AI" icon="fa-solid fa-brain">
        <template #actions>
          <BaseBadge v-if="insight" :tone="insight.status === 'done' ? 'success' : insight.status === 'failed' ? 'danger' : 'warning'">
            {{ insight.status }}
          </BaseBadge>
        </template>

        <div v-if="insight && insight.status === 'done'" class="space-y-4">
          <div>
            <div class="text-xs font-medium text-slate-500">Tóm tắt</div>
            <p class="text-sm text-slate-800 mt-1 leading-relaxed">{{ insight.summary || '-' }}</p>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div class="text-xs text-slate-500">Cảm xúc</div>
              <div class="mt-1">
                <BaseBadge :tone="sentimentTone(insight.sentiment)">{{ insight.sentiment || '-' }}</BaseBadge>
              </div>
            </div>
            <div class="p-3.5 rounded-xl bg-green-50 border border-green-200">
              <div class="text-xs text-slate-600">Điểm Agent</div>
              <div class="text-xl font-bold text-[#16A34A] mt-0.5">{{ insight.agent_score }} / 10</div>
            </div>
          </div>
          <div v-if="insight.agent_feedback">
            <div class="text-xs font-medium text-slate-500">Nhận xét Agent</div>
            <p class="text-sm mt-1 text-slate-700">{{ insight.agent_feedback }}</p>
          </div>
        </div>
        <p v-else class="text-sm text-slate-400">
          {{ insight?.status === 'failed' ? 'Phân tích AI gặp lỗi — hãy bấm Phân tích AI lại.' : 'Chưa có dữ liệu AI.' }}
        </p>
      </BaseCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { API_BASE, apiFetch, getStoredToken } from '../api/client';
import { useRealtimeStore } from '../stores/realtime';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';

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

function sentimentTone(s?: string): 'success' | 'danger' | 'warning' {
  if (s === 'positive') return 'success';
  if (s === 'negative') return 'danger';
  return 'warning';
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
