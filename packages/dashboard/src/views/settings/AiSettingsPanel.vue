<template>
  <div class="space-y-6">
    <PageHeader title="Kallo AI" subtitle="Bật tắt phân tích, giới hạn chi phí và chọn điều AI cần tìm trong cuộc gọi" />

    <div v-if="error" class="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700 flex flex-wrap items-center justify-between gap-3">
      <span><i class="fa-solid fa-circle-exclamation mr-2"></i>{{ error }}</span>
      <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate-right" @click="load">Tải lại</BaseButton>
    </div>
    <p v-else-if="!settings || !privacy" class="text-sm text-stone-500" role="status"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Đang tải...</p>

    <template v-else>
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <BaseCard title="Quyền riêng tư" icon="fa-solid fa-user-shield">
          <ul class="divide-y divide-stone-100 -my-4">
            <li v-for="o in OPTIONS" :key="o.key">
              <label class="flex items-start gap-4 py-4" :class="admin ? 'cursor-pointer' : ''">
                <input type="checkbox" class="mt-1 h-4 w-4 accent-[#16a34a]" :checked="privacy[o.key]" :disabled="!admin || saving" @change="toggle(o.key, $event)" />
                <span>
                  <span class="block text-sm font-medium text-stone-900">{{ o.label }}</span>
                  <span class="block text-[13px] text-stone-500 leading-relaxed">{{ o.help }}</span>
                </span>
              </label>
            </li>
          </ul>
        </BaseCard>

        <BaseCard title="Chi phí và lưu trữ" :subtitle="`Đã dùng từ ${since}`" icon="fa-solid fa-coins">
          <div class="space-y-5">
            <div>
              <div class="flex items-baseline justify-between text-sm">
                <span class="text-stone-600"><b class="font-mono text-xl text-stone-900">{{ usd(settings.usage.cost_usd) }}</b>{{ settings.monthly_budget_usd ? ` / ${usd(settings.monthly_budget_usd)}` : '' }}</span>
                <span class="text-[13px] text-stone-500">{{ hours }} ghi âm</span>
              </div>
              <div v-if="settings.monthly_budget_usd" class="mt-2 h-2 rounded-full bg-stone-100 overflow-hidden">
                <div class="h-full" :class="usedPct >= 80 ? 'bg-amber-600' : 'bg-accent'" :style="{ width: `${usedPct}%` }"></div>
              </div>
              <p v-if="settings.monthly_budget_usd && usedPct >= 100" class="mt-2 text-[13px] text-amber-700"><i class="fa-solid fa-triangle-exclamation mr-1.5"></i>Đã hết hạn mức tháng, cuộc gọi mới sẽ không được phân tích.</p>
            </div>
            <form class="space-y-4" @submit.prevent="saveLimits">
              <BaseInput v-model="budget" type="number" label="Hạn mức mỗi tháng (USD), 0 là không giới hạn" :disabled="!admin" />
              <BaseInput v-model="retention" type="number" label="Tự xóa kết quả sau số ngày, 0 là giữ mãi" :disabled="!admin" />
              <BaseInput v-model="minimum" type="number" label="Bỏ qua cuộc gọi ngắn hơn số giây" :disabled="!admin" />
              <div v-if="admin" class="flex justify-end"><BaseButton type="submit" size="sm" :loading="saving">Lưu</BaseButton></div>
            </form>
          </div>
        </BaseCard>
      </div>

      <BaseCard title="Hồ sơ phân tích" subtitle="Quy định tiêu chí chấm, cảnh báo và thông tin cần lấy" icon="fa-solid fa-clipboard-list">
        <template v-if="admin && !editing" #actions>
          <BaseButton variant="secondary" size="sm" icon="fa-solid fa-plus" @click="editing = blank()">Thêm hồ sơ</BaseButton>
        </template>
        <ProfileEditor v-if="editing" :key="editing.id" :profile="editing" :taken-ids="profiles.map((p) => p.id)" :saving="saving" @save="saveProfile" @cancel="editing = null" />
        <ul v-else class="divide-y divide-stone-100 -my-4">
          <li v-for="p in profiles" :key="p.id" class="py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div class="flex items-center gap-2 text-sm font-semibold text-stone-900">{{ p.name }}<BaseBadge v-if="p.is_default" tone="success" icon="fa-solid fa-check">Đang dùng</BaseBadge></div>
              <div class="text-[13px] text-stone-500 mt-0.5">{{ p.criteria.length }} tiêu chí, {{ p.alerts.length }} cảnh báo, {{ p.fields.length }} thông tin, {{ p.prices.length }} giá. Mã {{ p.id }}, phiên bản {{ p.version }}</div>
            </div>
            <div v-if="admin" class="flex items-center gap-1">
              <BaseButton v-if="!p.is_default" variant="ghost" size="sm" :disabled="saving" @click="saveProfile({ ...p, is_default: true })">Dùng hồ sơ này</BaseButton>
              <BaseButton variant="ghost" size="sm" icon="fa-solid fa-pen-to-square" @click="editing = p">Sửa</BaseButton>
              <BaseButton v-if="!p.is_default" variant="ghost" size="sm" icon="fa-solid fa-trash-can" :disabled="saving" @click="removeProfile(p)">Xóa</BaseButton>
            </div>
          </li>
        </ul>
      </BaseCard>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useConfirm } from '../../composables/useConfirm';
import { aiApi, aiErrorMessage, type AISettings, type Privacy, type Profile } from '../../api/ai';
import ProfileEditor from '../../components/ai/ProfileEditor.vue';
import BaseBadge from '../../components/ui/BaseBadge.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseCard from '../../components/ui/BaseCard.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import PageHeader from '../../components/ui/PageHeader.vue';
import { useToast } from '../../composables/useToast';
import { useAuthStore } from '../../stores/auth';

const OPTIONS: { key: keyof Privacy; label: string; help: string }[] = [
  { key: 'ai_enabled', label: 'Phân tích cuộc gọi bằng AI', help: 'Ghi âm được gửi tới nhà cung cấp AI để chép lời và phân tích. Tắt thì không cuộc nào được gửi đi.' },
  { key: 'redact_pii', label: 'Che số cá nhân', help: 'Số điện thoại, số thẻ, số giấy tờ được che trước khi AI phân tích nội dung và khi hiển thị. Chỉ quản lý mở xem đầy đủ được.' },
  { key: 'recording_notice', label: 'Phát thông báo ghi âm', help: 'Khách nghe câu thông báo cuộc gọi được ghi âm trước khi gặp nhân viên.' },
];

const toast = useToast();
const auth = useAuthStore();
const admin = computed(() => auth.role === 'admin');
const settings = ref<AISettings | null>(null);
const privacy = ref<Privacy | null>(null);
const profiles = ref<Profile[]>([]);
const editing = ref<Profile | null>(null);
const saving = ref(false);
const error = ref('');
const budget = ref('0');
const retention = ref('0');
const minimum = ref('0');

const usd = (v: number) => `$${v.toFixed(2)}`;
const since = computed(() => new Date(settings.value!.usage_since).toLocaleDateString('vi-VN'));
const usedPct = computed(() => Math.min(100, (settings.value!.usage.cost_usd / (settings.value!.monthly_budget_usd || Infinity)) * 100));
const hours = computed(() => {
  const m = settings.value!.usage.audio_seconds / 60;
  return m < 60 ? `${Math.round(m)} phút` : `${(m / 60).toFixed(1)} giờ`;
});
const blank = (): Profile => ({ id: '', name: '', version: 0, is_default: false, vocabulary: [], fields: [], criteria: [], alerts: [], prices: [] });

function setSettings(s: AISettings) {
  settings.value = s;
  budget.value = String(s.monthly_budget_usd);
  retention.value = String(s.retention_days);
  minimum.value = String(s.min_duration_sec);
}

async function load() {
  error.value = '';
  try {
    const [s, p, list] = await Promise.all([aiApi.settings(), aiApi.privacy(), aiApi.profiles()]);
    setSettings(s);
    privacy.value = p;
    profiles.value = list;
  } catch (e) {
    error.value = aiErrorMessage(e);
  }
}

async function run(work: () => Promise<unknown>, done: string) {
  if (saving.value) return;
  saving.value = true;
  try {
    await work();
    toast.success(done);
  } catch (e) {
    toast.error(aiErrorMessage(e));
  } finally {
    saving.value = false;
  }
}

async function toggle(key: keyof Privacy, e: Event) {
  const box = e.target as HTMLInputElement;
  await run(async () => (privacy.value = await aiApi.savePrivacy({ ...privacy.value!, [key]: box.checked })), 'Đã lưu');
  box.checked = privacy.value![key]; // lưu hỏng thì trả ô về trạng thái thật
}

const saveLimits = () =>
  run(async () => setSettings(await aiApi.saveSettings({ monthly_budget_usd: Number(budget.value) || 0, retention_days: Math.round(Number(retention.value)) || 0, min_duration_sec: Math.round(Number(minimum.value)) || 0 })), 'Đã lưu');

const saveProfile = (p: Profile) =>
  run(async () => {
    await aiApi.saveProfile(p);
    profiles.value = await aiApi.profiles();
    editing.value = null;
  }, 'Đã lưu hồ sơ, áp dụng cho các cuộc phân tích từ bây giờ');

const { confirm } = useConfirm();
async function removeProfile(p: Profile) {
  if (!(await confirm({ title: `Xóa hồ sơ "${p.name}"?`, message: 'Kết quả đã phân tích vẫn được giữ.', action: 'Xóa hồ sơ', danger: true }))) return;
  void run(async () => {
    await aiApi.deleteProfile(p.id);
    profiles.value = await aiApi.profiles();
  }, 'Đã xóa hồ sơ');
}

onMounted(load);
</script>
