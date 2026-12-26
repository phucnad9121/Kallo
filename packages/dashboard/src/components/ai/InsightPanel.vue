<template>
  <div class="space-y-6">
    <div v-if="state.loadError.value" class="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700 flex flex-wrap items-center justify-between gap-3">
      <span><i class="fa-solid fa-circle-exclamation mr-2"></i>{{ state.loadError.value }}</span>
      <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate-right" @click="state.load()">Tải lại</BaseButton>
    </div>

    <div v-if="a && a.status !== 'done'" class="rounded-2xl border border-stone-200 bg-white px-5 py-4 flex flex-wrap items-center justify-between gap-3" role="status">
      <div class="flex items-center gap-3 text-sm text-stone-800">
        <BaseBadge :tone="statusLook(a.status).tone" :icon="statusLook(a.status).icon">{{ statusLook(a.status).label }}</BaseBadge>
        <span v-if="a.status === 'failed'">{{ failureText(a) }}</span>
        <span v-else>{{ a.step === 'analyze' ? 'Đã có hội thoại, AI đang rút ra kết luận.' : 'AI đang chép lời cuộc gọi.' }} Trang tự cập nhật khi xong.</span>
        <span v-if="hasResult" class="text-stone-500">Bên dưới là kết quả của lần phân tích trước.</span>
      </div>
      <BaseButton v-if="a.status === 'failed' && manager" size="sm" icon="fa-solid fa-rotate-right" :loading="saving" @click="state.analyze(a.step || 'transcribe')">
        Thử lại
      </BaseButton>
    </div>

    <div class="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      <div class="min-w-0 lg:col-span-7 space-y-6 lg:sticky lg:top-20">
        <InsightAudio ref="audio" :path="audioPath" @time="time = $event" />
        <InsightTranscript
          v-if="a && (a.segments.length || a.status === 'done')"
          ref="transcript"
          :segments="a.segments"
          :active="activeSegment"
          :saving="saving"
          :save="state.save"
          :before-edit="prepareEdit"
        />
      </div>

      <div class="min-w-0 lg:col-span-5 space-y-6">
        <template v-if="a && hasResult">
          <InsightAlerts v-if="a.alerts.length" :alerts="a.alerts" />
          <InsightSummary :analysis="a" :saving="saving" :save="state.save" :before-edit="prepareEdit" />
          <InsightEntities
            :entities="a.entities"
            :can-reveal="manager && (revealed || masked)"
            :revealed="revealed"
            :saving="saving"
            :save="state.save"
            @reveal="state.setRevealed"
          />
          <InsightFields v-if="Object.keys(a.fields).length" :fields="a.fields" :saving="saving" :save="state.save" :before-edit="prepareEdit" />
          <InsightScorecard v-if="a.scorecard.length" :scorecard="a.scorecard" :score="a.score" />
          <p class="text-xs text-stone-500 leading-relaxed px-1">
            Hồ sơ {{ a.profile.id }}, phiên bản {{ a.profile.version }}.
            <template v-if="a.review">
              Sửa lần cuối lúc {{ dateTime(a.review.updated_at) }}.
              <button type="button" class="font-medium text-stone-700 hover:underline" @click="resetReview">Bỏ mọi phần đã sửa</button>
            </template>
          </p>
        </template>
        <BaseCard v-else-if="!a && !loading && !state.loadError.value" title="Phân tích AI" icon="fa-solid fa-wand-magic-sparkles">
          <EmptyState icon="fa-solid fa-wand-magic-sparkles" title="Cuộc gọi chưa được phân tích" description="AI sẽ chép lời, tóm tắt và chỉ ra điểm cần chú ý, kèm mốc giây để nghe lại." />
          <BaseButton v-if="manager" class="self-center" size="sm" icon="fa-solid fa-play" :loading="saving" @click="state.analyze()">Phân tích cuộc gọi</BaseButton>
        </BaseCard>
        <p v-else-if="loading" class="text-sm text-stone-500" role="status"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Đang tải kết quả...</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useConfirm } from '../../composables/useConfirm';
import { analysisAudioPath, callRecordingPath } from '../../api/ai';
import { useAuthStore } from '../../stores/auth';
import { useRealtimeStore } from '../../stores/realtime';
import BaseBadge from '../ui/BaseBadge.vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseCard from '../ui/BaseCard.vue';
import EmptyState from '../ui/EmptyState.vue';
import InsightAlerts from './InsightAlerts.vue';
import InsightAudio from './InsightAudio.vue';
import InsightEntities from './InsightEntities.vue';
import InsightFields from './InsightFields.vue';
import InsightScorecard from './InsightScorecard.vue';
import InsightSummary from './InsightSummary.vue';
import InsightTranscript from './InsightTranscript.vue';
import { provideInsight } from './context';
import { dateTime, failureText, statusLook } from './labels';
import { useAnalysis } from './useAnalysis';

const props = defineProps<{ callId?: string; analysisId?: string }>();

const auth = useAuthStore();
const rt = useRealtimeStore();
const state = useAnalysis(props);
const { analysis: a, loading, saving, revealed } = state;
const audio = ref<InstanceType<typeof InsightAudio> | null>(null);
const transcript = ref<InstanceType<typeof InsightTranscript> | null>(null);
const time = ref(0);

const manager = computed(() => ['admin', 'supervisor'].includes(auth.role));
const audioPath = computed(() => {
  if (props.callId) return callRecordingPath(props.callId);
  return a.value?.has_audio ? analysisAudioPath(a.value.analysis_id) : '';
});
const masked = computed(() => !!a.value && JSON.stringify([a.value.segments, a.value.entities, a.value.summary]).includes('***'));

// Chạy lại mà chưa xong hoặc bị lỗi thì vẫn cho xem kết quả cũ.
const hasResult = computed(() => !!a.value && (a.value.status === 'done' || a.value.summary.length + a.value.scorecard.length > 0));

const byId = computed(() => new Map((a.value?.segments ?? []).map((s) => [s.id, s])));
// Hai người có thể nói chồng nhau: tô câu bắt đầu gần nhất.
const activeSegment = computed(() => {
  if (!time.value) return '';
  let found = '';
  for (const s of a.value?.segments ?? []) if (s.start <= time.value + 0.05 && time.value <= s.end) found = s.id;
  return found;
});

provideInsight({
  segment: (id) => byId.value.get(id),
  open: (id) => {
    const s = byId.value.get(id);
    if (!s) return;
    audio.value?.seek(s.start);
    void transcript.value?.reveal(id);
  },
});

// Sửa trên chữ đang che sẽ ghi đè số thật bằng dấu sao, nên quản lý được mở đủ số trước khi sửa.
async function prepareEdit(): Promise<boolean> {
  return !masked.value || revealed.value || !manager.value || state.setRevealed(true);
}

const { confirm } = useConfirm();
async function resetReview() {
  if (await confirm({ title: 'Quay về bản gốc của AI?', message: 'Mọi phần đã sửa trong bản phân tích này sẽ bị bỏ.', action: 'Bỏ phần đã sửa', danger: true })) void state.save({ reset: true });
}

watch(
  () => rt.lastAIDone,
  (ev) => {
    if (ev && (ev.call_id === props.callId || ev.analysis_id === a.value?.analysis_id)) void state.load();
  }
);
onMounted(() => {
  rt.connect();
  void state.load();
});

defineExpose({ analysis: a, saving, analyze: state.analyze, manager });
</script>
