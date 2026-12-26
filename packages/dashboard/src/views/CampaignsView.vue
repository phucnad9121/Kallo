<template>
  <div class="space-y-6">
    <PageHeader title="Chiến dịch gọi ra" icon="fa-solid fa-bullhorn" subtitle="Hệ thống gọi nhân viên đang rảnh trước, nhân viên nhấc máy rồi mới gọi khách.">
      <template v-if="canManage" #actions>
        <BaseButton size="sm" icon="fa-solid fa-plus" @click="openForm(null)">Tạo chiến dịch</BaseButton>
      </template>
    </PageHeader>

    <BaseCard v-if="!loaded">
      <LoadState :error="error" :loading="loading" @retry="load" />
    </BaseCard>
    <template v-if="canManage && (loaded || formOpen)">
      <CampaignForm v-if="formOpen" :key="editing?.id || 'new'" :campaign="editing" :extensions="extensions" @close="formOpen = false" @saved="onSaved" />
      <CampaignContacts v-if="selected" :key="selected.id" :campaign="selected" @close="selectedId = ''" @changed="load" />

      <div v-if="campaigns.length" class="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <BaseCard v-for="c in campaigns" :key="c.id" :title="c.name" :subtitle="`${c.start_time}-${c.end_time}, ${days(c)}. Máy ${c.agents.join(', ')}`" icon="fa-solid fa-bullhorn">
          <template #actions><BaseBadge :tone="badge(c).tone">{{ badge(c).label }}</BaseBadge></template>
          <div class="space-y-4">
            <div>
              <div class="flex justify-between text-sm mb-1.5"><span class="text-stone-500">Tiến độ</span><span class="font-semibold text-stone-800">{{ done(c) }} / {{ c.stats.total }} khách</span></div>
              <div class="h-2 bg-stone-100 rounded-full overflow-hidden" role="progressbar" :aria-valuenow="percent(done(c), c.stats.total)" aria-valuemin="0" aria-valuemax="100" :aria-label="`Tiến độ ${c.name}`">
                <div class="h-full bg-accent rounded-full transition-all" :style="{ width: `${percent(done(c), c.stats.total)}%` }"></div>
              </div>
            </div>
            <dl class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div v-for="[label, value] in figures(c)" :key="label"><dt class="text-xs text-stone-500">{{ label }}</dt><dd class="font-semibold text-stone-800">{{ value }}</dd></div>
            </dl>
            <div class="flex flex-wrap items-center gap-2 pt-3 border-t border-stone-100">
              <BaseButton v-if="c.status === 'running'" size="sm" variant="secondary" icon="fa-solid fa-pause" @click="setStatus(c, 'paused')">Tạm dừng</BaseButton>
              <BaseButton v-else size="sm" icon="fa-solid fa-play" :disabled="!open(c)" @click="setStatus(c, 'running')">Chạy</BaseButton>
              <BaseButton size="sm" variant="secondary" icon="fa-solid fa-address-book" @click="selectedId = c.id">Khách hàng</BaseButton>
              <BaseButton size="sm" variant="ghost" icon="fa-solid fa-pen" @click="openForm(c)">Sửa</BaseButton>
              <BaseButton v-if="c.status !== 'running'" size="sm" variant="danger" icon="fa-solid fa-trash" class="ml-auto" @click="remove(c)">{{ confirming === c.id ? 'Bấm lần nữa để xóa hẳn' : 'Xóa' }}</BaseButton>
            </div>
          </div>
        </BaseCard>
      </div>
      <BaseCard v-else-if="loaded && !formOpen">
        <EmptyState icon="fa-solid fa-bullhorn" title="Chưa có chiến dịch nào" description="Tạo chiến dịch, thêm danh sách khách rồi bấm Chạy." />
      </BaseCard>
    </template>

    <MyContactsPanel v-if="loaded && (!canManage || mine.length)" :items="mine" @changed="load" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { api, apiFetch, errorText } from '../api/client';
import { useAuthStore } from '../stores/auth';
import { useSoftphoneStore } from '../stores/softphone';
import { useToast } from '../composables/useToast';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import LoadState from '../components/ui/LoadState.vue';
import CampaignForm from './campaigns/CampaignForm.vue';
import CampaignContacts from './campaigns/CampaignContacts.vue';
import MyContactsPanel from './campaigns/MyContactsPanel.vue';
import { WEEKDAYS, errMsg, type Campaign, type CampaignContact } from './campaigns/campaigns';

const auth = useAuthStore();
const softphone = useSoftphoneStore();
const { show } = useToast();
const canManage = computed(() => auth.role === 'admin' || auth.role === 'supervisor');
const campaigns = ref<Campaign[]>([]);
const mine = ref<CampaignContact[]>([]);
const extensions = ref<{ number: string; display_name?: string }[]>([]);
const loaded = ref(false), formOpen = ref(false), loading = ref(false), error = ref('');
const editing = ref<Campaign | null>(null);
const selectedId = ref(''), confirming = ref('');
const selected = computed(() => campaigns.value.find((c) => c.id === selectedId.value));

const open = (c: Campaign) => c.stats.pending + c.stats.callback + c.stats.in_progress;
const done = (c: Campaign) => c.stats.total - open(c);
const percent = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const days = (c: Campaign) => WEEKDAYS.filter(([d]) => c.weekdays.includes(d)).map(([, l]) => l).join(' ');
function badge(c: Campaign): { label: string; tone: 'success' | 'warning' | 'neutral' } {
  if (c.status === 'completed') return { label: 'Hoàn thành', tone: 'neutral' };
  if (c.status === 'paused') return { label: 'Tạm dừng', tone: 'warning' };
  return c.in_hours ? { label: 'Đang chạy', tone: 'success' } : { label: 'Chờ tới giờ gọi', tone: 'warning' };
}
function figures(c: Campaign): [string, string | number][] {
  const s = c.stats;
  return [
    ['Tỉ lệ kết nối', s.dialed ? `${percent(s.connected, s.dialed)}%` : 'Chưa gọi'], ['Khách nghe máy', s.connected], ['Lượt gọi', s.dials], ['Đang gọi', s.in_progress],
    ['Chờ gọi', s.pending], ['Hẹn gọi lại', s.callback], ['Không liên lạc được', s.unreachable], ['Không gọi', s.blocked],
  ];
}
function openForm(c: Campaign | null) { editing.value = c; formOpen.value = true; }
async function onSaved(c: Campaign) {
  const created = !editing.value;
  formOpen.value = false;
  await load();
  if (created) selectedId.value = c.id; // tạo xong thì mở luôn phần thêm khách
}
// Trang tự tải lại 5 giây một lần nên lỗi khi đã có dữ liệu chỉ giữ số cũ, không báo liên tục.
async function load() {
  loading.value = !loaded.value;
  // Admin không gán máy nhánh: lấy theo softphone đang đăng nhập.
  const ext = softphone.extension ? `?extension=${encodeURIComponent(softphone.extension)}` : '';
  try {
    const [list, own] = await Promise.all([
      canManage.value ? apiFetch<Campaign[]>('/campaigns') : null,
      apiFetch<CampaignContact[]>(`/campaign-contacts/mine${ext}`),
    ]);
    if (list) campaigns.value = list;
    if (own) mine.value = own;
    loaded.value = true;
  } catch (e) {
    error.value = errorText(e);
  } finally {
    loading.value = false;
  }
}
async function act(fn: () => Promise<unknown>) {
  try { await fn(); } catch (e) { show(errMsg(e), 'fa-solid fa-triangle-exclamation'); }
  await load();
}
const setStatus = (c: Campaign, status: string) => act(() => apiFetch(`/campaigns/${c.id}/status`, { method: 'POST', body: JSON.stringify({ status }) }));
async function remove(c: Campaign) {
  if (confirming.value !== c.id) {
    confirming.value = c.id;
    setTimeout(() => { if (confirming.value === c.id) confirming.value = ''; }, 4000);
    return;
  }
  confirming.value = '';
  if (selectedId.value === c.id) selectedId.value = '';
  await act(() => apiFetch(`/campaigns/${c.id}`, { method: 'DELETE' }));
}

let timer: ReturnType<typeof setInterval> | undefined;
onMounted(async () => {
  await load();
  if (canManage.value) extensions.value = (await api.listExtensions<{ number: string; display_name?: string }[]>().catch(() => [])) || [];
  timer = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 5000);
});
onUnmounted(() => clearInterval(timer));
</script>
