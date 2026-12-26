<template>
  <div class="space-y-6">
    <PageHeader title="Lời chào IVR" icon="fa-solid fa-sitemap" subtitle="Lời chào phát khi khách gọi vào tổng đài trong giờ làm việc (bấm phím 1 vào hàng đợi sales)." />
    <ReadOnlyNote />
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
      <BaseCard title="Lời chào hiện tại" icon="fa-solid fa-volume-high">
        <LoadState v-if="!loaded" :error="error" :loading="loading" @retry="load" />
        <div v-else class="space-y-4">
          <div class="flex items-center gap-3">
            <BaseBadge :tone="status.custom ? 'success' : 'neutral'">{{ status.custom ? 'Lời chào riêng' : 'Lời chào mặc định' }}</BaseBadge>
            <span v-if="status.custom" class="text-sm text-stone-500">{{ sizeKB }} KB · cập nhật {{ updated }}</span>
          </div>
          <audio v-if="audioUrl" :src="audioUrl" controls class="w-full"></audio>
          <div class="flex gap-2">
            <BaseButton v-if="status.custom && !audioUrl" variant="secondary" icon="fa-solid fa-play" @click="preview">Nghe thử</BaseButton>
            <BaseButton v-if="status.custom && auth.isAdmin" variant="danger" icon="fa-solid fa-rotate-left" @click="removeGreeting">Dùng lời chào mặc định</BaseButton>
          </div>
        </div>
      </BaseCard>
      <BaseCard v-if="auth.isAdmin" title="Tải lời chào mới" icon="fa-solid fa-upload">
        <div class="space-y-4">
          <label class="flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border border-dashed border-stone-300 bg-[#FAFAF9] cursor-pointer hover:border-stone-400">
            <i class="fa-solid fa-file-audio text-2xl text-stone-400"></i>
            <span class="text-sm text-stone-600">{{ file ? file.name : 'Chọn file WAV' }}</span>
            <input type="file" accept=".wav,audio/wav" class="hidden" @change="pick" />
          </label>
          <p class="text-xs text-stone-500 leading-relaxed">
            Định dạng WAV PCM 16-bit, mono, 8000 Hz, tối đa 5 MB. Chuyển đổi bằng:
            <span class="font-mono">ffmpeg -i loichao.mp3 -ar 8000 -ac 1 -acodec pcm_s16le ivr-greeting.wav</span>
          </p>
          <BaseButton icon="fa-solid fa-cloud-arrow-up" class="w-full" :disabled="!file || busy" @click="upload">Tải lên</BaseButton>
        </div>
      </BaseCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useConfirm } from '../../composables/useConfirm';
import { apiFetch, errorText, getStoredToken, API_BASE } from '../../api/client';
import { useToast } from '../../composables/useToast';
import { useAuthStore } from '../../stores/auth';
import ReadOnlyNote from '../../components/ui/ReadOnlyNote.vue';
import PageHeader from '../../components/ui/PageHeader.vue';
import BaseCard from '../../components/ui/BaseCard.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseBadge from '../../components/ui/BaseBadge.vue';
import LoadState from '../../components/ui/LoadState.vue';
import { useLoad } from '../../composables/useLoad';

const toast = useToast();
const auth = useAuthStore();
const status = reactive<{ custom: boolean; size?: number; updated_at?: string }>({ custom: false });
const file = ref<File | null>(null);
const busy = ref(false);
const audioUrl = ref('');
const sizeKB = computed(() => Math.round((status.size || 0) / 1024));
const updated = computed(() => (status.updated_at ? new Date(status.updated_at).toLocaleString('vi-VN') : ''));
const ERROR_VI: Record<string, string> = {
  'WAV must be PCM 16-bit mono 8000 Hz': 'File phải là WAV PCM 16-bit, mono, 8000 Hz',
  'file must be a WAV (RIFF/WAVE)': 'File không phải định dạng WAV',
  'file too large (max 5 MB)': 'File quá 5 MB',
  'greeting storage is not configured': 'Máy chủ chưa cấu hình nơi lưu lời chào (GREETINGS_DIR)',
};

function pick(e: Event) { file.value = (e.target as HTMLInputElement).files?.[0] || null; }
const { loading, loaded, error, load } = useLoad(async () => {
  Object.assign(status, { custom: false, size: 0, updated_at: '' }, await apiFetch<typeof status>('/pbx/greeting'));
  if (audioUrl.value) URL.revokeObjectURL(audioUrl.value);
  audioUrl.value = '';
});
async function preview() {
  try {
    const res = await fetch(`${API_BASE}/pbx/greeting?download=1`, { headers: { Authorization: `Bearer ${getStoredToken()}` } });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    audioUrl.value = URL.createObjectURL(await res.blob());
  } catch (e) {
    toast.error(`Chưa nghe thử được. ${errorText(e)}`);
  }
}
async function upload() {
  if (!file.value) return;
  busy.value = true;
  try {
    await apiFetch('/pbx/greeting', { method: 'PUT', body: file.value, headers: { 'Content-Type': 'audio/wav' } });
    toast.success('Đã cập nhật lời chào');
    file.value = null;
    await load();
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e);
    const key = raw.match(/"error"\s*:\s*"([^"]+)"/)?.[1] || raw;
    toast.error(ERROR_VI[key] || key);
  } finally {
    busy.value = false;
  }
}
const { confirm } = useConfirm();
async function removeGreeting() {
  if (!(await confirm({ title: 'Dùng lời chào mặc định?', message: 'File lời chào đang dùng bị xóa. Muốn dùng lại phải tải lên lần nữa.', action: 'Xóa file và dùng mặc định', danger: true }))) return;
  try {
    await apiFetch('/pbx/greeting', { method: 'DELETE' });
    toast.success('Đã quay về lời chào mặc định');
  } catch (e) {
    toast.error(`Chưa đổi được lời chào. ${errorText(e)}`);
  }
  await load();
}
onMounted(load);
</script>
