import { onUnmounted, ref } from 'vue';
import { aiApi, aiErrorMessage, httpStatus, type Analysis, type ReviewPatch } from '../../api/ai';
import { useToast } from '../../composables/useToast';

const POLL_MS = 4000;

// Đọc một phân tích (theo cuộc gọi hoặc theo mã), tự hỏi lại khi AI còn chạy, và lưu phần người dùng sửa.
export function useAnalysis(source: { callId?: string; analysisId?: string }) {
  const { show } = useToast();
  const analysis = ref<Analysis | null>(null);
  const loading = ref(true);
  const saving = ref(false);
  const loadError = ref('');
  const revealed = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  const fail = (e: unknown) => show(aiErrorMessage(e), 'fa-solid fa-circle-exclamation');

  async function load() {
    clearTimeout(timer);
    try {
      const a = source.callId ? await aiApi.getByCall(source.callId, revealed.value) : await aiApi.get(source.analysisId!, revealed.value);
      analysis.value = a;
      loadError.value = '';
    } catch (e) {
      // Cuộc gọi chưa từng phân tích là chuyện bình thường, không phải lỗi.
      if (httpStatus(e) === 404 && source.callId) analysis.value = null;
      else loadError.value = aiErrorMessage(e);
    } finally {
      loading.value = false;
    }
    const s = analysis.value?.status;
    if (!stopped && (s === 'pending' || s === 'processing')) timer = setTimeout(() => void load(), POLL_MS);
  }

  async function run(work: () => Promise<unknown>): Promise<boolean> {
    if (saving.value) return false;
    saving.value = true;
    try {
      await work();
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      saving.value = false;
    }
  }

  const save = (patch: ReviewPatch) =>
    run(async () => {
      analysis.value = await aiApi.review(analysis.value!.analysis_id, patch, revealed.value);
    });

  const analyze = (fromStep = 'transcribe', profile?: string) =>
    run(async () => {
      if (analysis.value) await aiApi.retry(analysis.value.analysis_id, { from_step: fromStep, profile });
      else await aiApi.analyzeCall(source.callId!);
      await load();
    });

  const setRevealed = (on: boolean) =>
    run(async () => {
      const a = await aiApi.get(analysis.value!.analysis_id, on);
      revealed.value = on;
      analysis.value = a;
    });

  onUnmounted(() => {
    stopped = true;
    clearTimeout(timer);
  });

  return { analysis, loading, saving, loadError, revealed, load, save, analyze, setRevealed };
}
