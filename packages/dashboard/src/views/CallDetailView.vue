<template>
  <div class="space-y-6">
    <PageHeader
      :title="`Chi tiết cuộc gọi #${callId}`"
      subtitle="Nghe lại bản ghi âm, tra cứu hội thoại đồng bộ và đánh giá chất lượng AI"
      icon="fa-solid fa-microphone-lines"
    >
      <template #actions>
        <RouterLink to="/app/calls">
          <BaseButton variant="secondary" size="sm" icon="fa-solid fa-arrow-left">Quay lại</BaseButton>
        </RouterLink>
        <BaseButton
          :loading="reanalyzing"
          size="sm"
          icon="fa-solid fa-wand-magic-sparkles"
          @click="onReanalyze"
        >
          {{ reanalyzing ? 'Đang xử lý...' : 'Phân tích AI lại' }}
        </BaseButton>
      </template>
    </PageHeader>

    <!-- Audio Player Bento Card -->
    <div class="rounded-3xl bg-white border border-slate-200/80 shadow-[0_2px_12px_rgba(15,23,42,0.04)] p-6 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <span class="w-10 h-10 rounded-2xl bg-green-50 text-[#16A34A] flex items-center justify-center">
            <i class="fa-solid fa-volume-high"></i>
          </span>
          <div>
            <h2 class="text-sm font-bold text-slate-900">Trình phát ghi âm cuộc gọi</h2>
            <p class="text-xs text-slate-500">Hỗ trợ tua nhanh bằng HTTP Range và đồng bộ theo từng câu thoại</p>
          </div>
        </div>

        <div v-if="audioUrl" class="flex items-center gap-2">
          <span class="font-mono text-xs font-semibold text-[#15803D] bg-green-50 border border-green-200 px-3 py-1 rounded-full">
            {{ formatSec(currentTime) }} / {{ formatSec(duration) }}
          </span>
          <div class="inline-flex items-center bg-slate-100 rounded-full p-0.5">
            <button
              v-for="rate in [1, 1.25, 1.5, 2]"
              :key="rate"
              type="button"
              @click="setPlaybackRate(rate)"
              class="px-2.5 py-1 rounded-full text-[11px] font-bold transition"
              :class="playbackRate === rate ? 'bg-[#16A34A] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'"
            >
              {{ rate }}x
            </button>
          </div>
        </div>
      </div>

      <div v-if="audioUrl" class="bg-slate-50 border border-slate-200/80 rounded-2xl p-3">
        <audio
          ref="audioRef"
          :src="audioUrl"
          controls
          class="w-full"
          @timeupdate="onTimeUpdate"
          @loadedmetadata="onLoadedMetadata"
        ></audio>
      </div>
      <div v-else class="text-sm text-slate-500 bg-slate-50 border border-slate-200/80 rounded-2xl px-4 py-3 flex items-center gap-2">
        <i class="fa-solid fa-circle-info text-slate-400"></i>
        <span>{{ audioStatus }}</span>
      </div>
    </div>

    <!-- Bento 12-Col Layout: Transcript + AI Insights -->
    <div class="grid gap-6 lg:grid-cols-12 items-start">
      <!-- Left: Chat-bubble Synchronized Transcript -->
      <BaseCard
        class="lg:col-span-7"
        title="Hội thoại đồng bộ (Transcript)"
        subtitle="Bấm vào từng câu thoại để tua audio tới đúng mốc giây"
        icon="fa-solid fa-comments"
      >
        <div v-if="segments.length" class="space-y-3 max-h-[500px] overflow-auto pr-1">
          <button
            v-for="(seg, idx) in segments"
            :key="idx"
            type="button"
            @click="seekTo(seg.start)"
            class="w-full flex flex-col gap-1 text-left"
            :class="isAgent(seg.speaker) ? 'items-end' : 'items-start'"
          >
            <div class="flex items-center gap-2 text-[11px] px-1">
              <span class="font-semibold text-slate-600">
                <i
                  :class="isAgent(seg.speaker) ? 'fa-solid fa-headset text-[#16A34A]' : 'fa-solid fa-user text-slate-400'"
                  class="mr-1"
                ></i>
                {{ seg.speaker || 'Người nói' }}
              </span>
              <span class="font-mono text-slate-400">{{ formatSec(seg.start) }}</span>
            </div>
            <div
              class="max-w-[88%] px-4 py-3 rounded-2xl border text-sm leading-relaxed transition"
              :class="[
                isAgent(seg.speaker)
                  ? 'bg-green-50/80 border-green-200 text-slate-900 rounded-tr-sm'
                  : 'bg-slate-50 border-slate-200 text-slate-800 rounded-tl-sm',
                isActiveSeg(seg) ? 'ring-2 ring-[#16A34A] border-[#16A34A] shadow-xs' : 'hover:border-green-300',
              ]"
            >
              {{ seg.text }}
            </div>
          </button>
        </div>
        <div
          v-else-if="insight?.transcript"
          class="text-sm text-slate-700 whitespace-pre-line bg-slate-50 border border-slate-200/80 rounded-2xl p-4 leading-relaxed"
        >
          {{ insight.transcript }}
        </div>
        <EmptyState
          v-else
          :icon="insight?.status === 'pending' || insight?.status === 'processing' ? 'fa-solid fa-spinner fa-spin' : 'fa-solid fa-align-left'"
          :title="insight?.status === 'pending' || insight?.status === 'processing' ? 'AI đang chuyển giọng nói thành văn bản...' : 'Chưa có transcript'"
          description="Bấm nút Phân tích AI lại ở góc trên phải để chạy Groq Whisper STT và LLM."
        />
      </BaseCard>

      <!-- Right: AI Insights Stack -->
      <div class="lg:col-span-5 space-y-5">
        <BaseCard title="Đánh giá chất lượng AI" icon="fa-solid fa-brain">
          <template #actions>
            <BaseBadge
              v-if="insight"
              :tone="insight.status === 'done' ? 'success' : insight.status === 'failed' ? 'danger' : 'warning'"
            >
              {{ insight.status }}
            </BaseBadge>
          </template>

          <div v-if="insight && insight.status === 'done'" class="space-y-5">
            <!-- Score & Sentiment Tiles -->
            <div class="grid grid-cols-2 gap-3">
              <div class="p-4 rounded-2xl bg-gradient-to-br from-[#16A34A] to-[#15803D] text-white">
                <div class="text-xs text-green-100">Điểm Agent</div>
                <div class="text-3xl font-extrabold mt-1">
                  {{ insight.agent_score ?? 0 }}<span class="text-sm font-medium text-green-100"> / 10</span>
                </div>
                <div class="h-1.5 bg-white/25 rounded-full overflow-hidden mt-3">
                  <div
                    class="h-full bg-white rounded-full transition-all"
                    :style="{ width: `${Math.min(100, Math.max(0, ((insight.agent_score ?? 0) / 10) * 100))}%` }"
                  ></div>
                </div>
              </div>

              <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col justify-between">
                <div class="text-xs text-slate-500">Cảm xúc khách</div>
                <div class="mt-2">
                  <BaseBadge :tone="sentimentTone(insight.sentiment)" :icon="sentimentIcon(insight.sentiment)">
                    {{ sentimentLabel(insight.sentiment) }}
                  </BaseBadge>
                </div>
                <div class="text-[11px] text-slate-400 mt-2">Phân loại tự động bởi LLM</div>
              </div>
            </div>

            <!-- Summary -->
            <div class="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-1.5">
              <div class="text-xs font-bold text-slate-600 uppercase flex items-center gap-1.5">
                <i class="fa-solid fa-file-lines text-[#16A34A]"></i>
                <span>Tóm tắt nội dung</span>
              </div>
              <p class="text-sm text-slate-800 leading-relaxed">{{ insight.summary || '-' }}</p>
            </div>

            <!-- Agent Feedback -->
            <div
              v-if="insight.agent_feedback"
              class="p-4 rounded-2xl bg-green-50/60 border border-green-200/80 space-y-1.5"
            >
              <div class="text-xs font-bold text-[#15803D] uppercase flex items-center gap-1.5">
                <i class="fa-solid fa-lightbulb text-[#16A34A]"></i>
                <span>Góp ý cải thiện Agent</span>
              </div>
              <p class="text-sm text-slate-700 leading-relaxed">{{ insight.agent_feedback }}</p>
            </div>
          </div>

          <EmptyState
            v-else
            icon="fa-solid fa-wand-magic-sparkles"
            :title="insight?.status === 'failed' ? 'Phân tích AI gặp lỗi' : 'Chưa có dữ liệu phân tích'"
            :description="insight?.status === 'failed' ? 'Bấm Phân tích AI lại để hệ thống chạy lại pipeline.' : 'Kết quả tóm tắt, cảm xúc và điểm chấm sẽ xuất hiện tại đây sau khi phân tích xong.'"
          />
        </BaseCard>
      </div>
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
import EmptyState from '../components/ui/EmptyState.vue';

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
const duration = ref(0);
const playbackRate = ref(1);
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

function onLoadedMetadata() {
  if (audioRef.value) duration.value = audioRef.value.duration || 0;
}

function setPlaybackRate(rate: number) {
  playbackRate.value = rate;
  if (audioRef.value) audioRef.value.playbackRate = rate;
}

function seekTo(sec: number) {
  if (!audioRef.value) return;
  audioRef.value.currentTime = sec;
  void audioRef.value.play().catch(() => undefined);
}

function isActiveSeg(seg: Segment) {
  return currentTime.value >= seg.start && currentTime.value <= seg.end;
}

function isAgent(speaker?: string) {
  return (speaker || '').toLowerCase().includes('agent');
}

function formatSec(sec: number) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function sentimentTone(s?: string): 'success' | 'danger' | 'warning' {
  if (s === 'positive') return 'success';
  if (s === 'negative') return 'danger';
  return 'warning';
}

function sentimentIcon(s?: string): string {
  if (s === 'positive') return 'fa-solid fa-face-smile';
  if (s === 'negative') return 'fa-solid fa-face-frown';
  return 'fa-solid fa-face-meh';
}

function sentimentLabel(s?: string): string {
  if (s === 'positive') return 'Tích cực';
  if (s === 'negative') return 'Tiêu cực';
  if (s === 'neutral') return 'Trung tính';
  return s || '-';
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
