<template>
  <div class="space-y-4">
    <PageHeader
      title="Lịch sử cuộc gọi"
      subtitle="Bấm vào một cuộc để nghe ghi âm và xem tóm tắt"
      icon="fa-solid fa-clock-rotate-left"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" :loading="loading" @click="reload">Làm mới</BaseButton>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2.5" role="search" aria-label="Lọc cuộc gọi">
      <SegmentedControl class="col-span-2 justify-self-start" :model-value="preset" :options="PRESETS" @update:model-value="setPreset(String($event))" />
      <label class="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 min-w-0 text-[13px] text-stone-600">Từ<input type="date" :class="FIELD" class="w-full sm:w-auto min-w-0" :value="from" :max="to || today()" @change="setDay('from', $event)" /></label>
      <label class="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 min-w-0 text-[13px] text-stone-600">đến<input type="date" :class="FIELD" class="w-full sm:w-auto min-w-0" :value="to" :min="from" :max="today()" @change="setDay('to', $event)" /></label>
      <input v-model="caller" type="search" inputmode="tel" aria-label="Số gọi" placeholder="Số gọi" :class="FIELD" class="w-full sm:w-32 min-w-0" @input="typed" />
      <input v-model="callee" type="search" inputmode="tel" aria-label="Số nhận" placeholder="Số nhận" :class="FIELD" class="w-full sm:w-32 min-w-0" @input="typed" />
      <BaseButton v-if="hasFilter" variant="ghost" size="sm" icon="fa-solid fa-xmark" @click="clearAll">Xóa bộ lọc</BaseButton>
    </div>

    <SegmentedControl :model-value="status" :options="statusTabs" @update:model-value="go({ status: String($event) })" />

    <BaseCard no-padding class="!h-auto">
      <LoadState v-if="!loaded" :error="error" :loading="loading" @retry="load" />
      <table v-else-if="items.length" class="w-full text-sm text-left transition-opacity" :class="{ 'opacity-60': loading }" :aria-busy="loading">
        <thead class="bg-stone-50/80 text-stone-500 text-xs border-b border-stone-100">
          <tr>
            <th class="px-4 sm:px-6 py-2.5 font-semibold">Cuộc gọi</th>
            <th class="hidden xl:table-cell px-3 py-2.5 font-semibold">Thời gian</th>
            <th class="hidden sm:table-cell px-3 py-2.5 font-semibold">Trạng thái</th>
            <th class="hidden sm:table-cell px-3 py-2.5 font-semibold text-right">Thời lượng</th>
            <th class="px-4 sm:px-6 py-2.5 font-semibold text-right">Chi tiết</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-stone-100">
          <tr
            v-for="c in items"
            :key="c.id"
            class="cursor-pointer transition"
            :class="open?.id === c.id ? 'bg-accent-soft' : 'hover:bg-stone-50/70'"
            @click="open = c"
          >
            <td class="px-4 sm:px-6 py-2">
              <button type="button" class="flex flex-wrap items-center gap-x-2 font-mono text-stone-800 text-left rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" :aria-label="`Xem nhanh cuộc ${partyLabel(c.caller)} gọi ${partyLabel(c.callee)}`">
                <span class="font-bold">{{ partyLabel(c.caller) }}</span>
                <i class="fa-solid fa-arrow-right text-[10px] text-stone-400"></i>
                <span>{{ partyLabel(c.callee) }}</span>
              </button>
              <div class="xl:hidden mt-0.5 text-xs text-stone-500">{{ dateTime(c.ended_at) }}</div>
              <div class="sm:hidden mt-1.5 flex items-center gap-2">
                <BaseBadge :tone="look(c.disposition).tone" :icon="look(c.disposition).icon">{{ look(c.disposition).label }}</BaseBadge>
                <span class="font-mono text-xs text-stone-600">{{ clock(c.duration) }}</span>
              </div>
            </td>
            <td class="hidden xl:table-cell px-3 py-2 text-[13px] text-stone-600 whitespace-nowrap">{{ dateTime(c.ended_at) }}</td>
            <td class="hidden sm:table-cell px-3 py-2">
              <BaseBadge :tone="look(c.disposition).tone" :icon="look(c.disposition).icon">{{ look(c.disposition).label }}</BaseBadge>
            </td>
            <td class="hidden sm:table-cell px-3 py-2 font-mono text-[13px] text-stone-600 text-right">{{ clock(c.duration) }}</td>
            <td class="px-4 sm:px-6 py-2 text-right">
              <RouterLink
                :to="'/app/calls/' + c.id"
                :aria-label="`Mở trang chi tiết cuộc ${partyLabel(c.caller)} gọi ${partyLabel(c.callee)}`"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100 hover:bg-accent text-stone-800 hover:text-white text-xs font-semibold whitespace-nowrap transition"
                @click.stop
              >
                <i class="fa-solid fa-circle-play"></i>
                <span class="hidden sm:inline">Xem &amp; nghe</span>
              </RouterLink>
            </td>
          </tr>
        </tbody>
      </table>
      <EmptyState
        v-else
        icon="fa-solid fa-phone-slash"
        :title="hasFilter ? 'Không có cuộc gọi phù hợp' : 'Chưa có cuộc gọi nào'"
        :description="hasFilter ? 'Thử khoảng ngày rộng hơn hoặc bỏ bớt điều kiện.' : 'Cuộc gọi sẽ hiện tại đây ngay sau khi kết thúc.'"
      >
        <template v-if="hasFilter" #action>
          <BaseButton variant="secondary" size="sm" icon="fa-solid fa-xmark" @click="clearAll">Xóa bộ lọc</BaseButton>
        </template>
      </EmptyState>
    </BaseCard>

    <nav v-if="loaded && total" aria-label="Phân trang" class="flex flex-wrap items-center justify-between gap-3 text-[13px] text-stone-600">
      <label class="flex items-center gap-2">
        Hiện
        <select :class="FIELD" class="!py-1.5" :value="size" @change="go({ size: ($event.target as HTMLSelectElement).value })">
          <option v-for="n in SIZES" :key="n" :value="n">{{ n }}</option>
        </select>
        trên {{ total.toLocaleString('vi-VN') }} cuộc
      </label>
      <div class="flex items-center gap-2">
        <IconButton icon="fa-solid fa-chevron-left" label="Trang trước" :disabled="page <= 1" class="disabled:opacity-40" @click="go({ page: String(page - 1) })" />
        <span>Trang</span>
        <input type="number" min="1" :max="totalPages" :value="page" aria-label="Đi tới trang" :class="FIELD" class="w-20 !py-1.5 text-center" @change="jump" />
        <span>/ {{ totalPages.toLocaleString('vi-VN') }}</span>
        <IconButton icon="fa-solid fa-chevron-right" label="Trang sau" :disabled="page >= totalPages" class="disabled:opacity-40" @click="go({ page: String(page + 1) })" />
      </div>
    </nav>

    <CallQuickView v-if="open" :call="open" @close="open = null" />
  </div>
</template>

<script lang="ts">
// Nhớ vị trí cuộn để bấm Quay lại từ trang chi tiết là về đúng dòng đang xem.
let leftAt = { path: '', y: 0 };
</script>

<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue';
import { RouterLink, onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import { apiFetch } from '../api/client';
import { useLoad } from '../composables/useLoad';
import { daysAgo, localDay, toQuery } from '../components/ai/filter';
import { FIELD, clock, dateTime } from '../components/ai/labels';
import { cleanPhone, phoneForms } from '../components/search';
import { DISPOSITION, dispositionLook as look, partyLabel } from '../components/ui/disposition';
import CallQuickView from '../components/CallQuickView.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import IconButton from '../components/ui/IconButton.vue';
import LoadState from '../components/ui/LoadState.vue';
import SegmentedControl from '../components/ui/SegmentedControl.vue';

interface CallLog {
  id: string;
  caller: string;
  callee: string;
  disposition: string;
  duration: number;
  ended_at: string;
}
type CallPage = { items: CallLog[]; total: number };
// Bộ lọc và số trang nằm trên thanh địa chỉ: gửi link được, bấm Back là về đúng chỗ.
type Change = Partial<Record<'from' | 'to' | 'caller' | 'callee' | 'status' | 'page' | 'size', string>>;

const SIZES = [15, 50, 100];
const PRESETS = [{ label: 'Tất cả', value: 'all' }, { label: 'Hôm nay', value: '1' }, { label: '7 ngày', value: '7' }, { label: '30 ngày', value: '30' }];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const today = () => localDay(new Date());

const route = useRoute();
const router = useRouter();
const str = (k: string) => (typeof route.query[k] === 'string' ? (route.query[k] as string) : '');
const from = computed(() => (DAY.test(str('from')) ? str('from') : ''));
const to = computed(() => (DAY.test(str('to')) ? str('to') : ''));
const status = computed(() => (DISPOSITION[str('status')] ? str('status') : ''));
const size = computed(() => (SIZES.includes(Number(str('size'))) ? Number(str('size')) : SIZES[0]));
const page = computed(() => Math.max(1, Math.floor(Number(str('page'))) || 1));
const hasFilter = computed(() => !!(from.value || to.value || status.value || str('caller') || str('callee')));
const preset = computed(() => {
  if (!from.value && !to.value) return 'all';
  if (to.value && to.value !== today()) return '';
  return PRESETS.find((p) => p.value !== 'all' && daysAgo(Number(p.value) - 1) === from.value)?.value ?? '';
});

const caller = ref('');
const callee = ref('');
const items = ref<CallLog[]>([]);
const total = ref(0);
const open = ref<CallLog | null>(null);
const counts = ref<Record<string, number>>({});
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / size.value)));
const statusTabs = computed(() => [{ label: 'Tất cả', value: '' }, ...Object.entries(DISPOSITION).map(([value, l]) => ({ label: l.label, value }))]
  .map((t) => ({ ...t, label: counts.value[t.value] === undefined ? t.label : `${t.label} ${counts.value[t.value].toLocaleString('vi-VN')}` })));

// Đổi điều kiện thì về trang 1; giá trị rỗng nghĩa là bỏ điều kiện đó.
function go(change: Change, replace = false) {
  const query: Record<string, string> = {};
  for (const [k, v] of Object.entries({ ...route.query, q: '', page: '', ...change })) if (typeof v === 'string' && v) query[k] = v;
  if (query.page === '1') delete query.page;
  void router[replace ? 'replace' : 'push']({ query });
}
function setPreset(v: string) {
  go(v === 'all' ? { from: '', to: '' } : { from: daysAgo(Number(v) - 1), to: today() });
}
function setDay(key: 'from' | 'to', e: Event) {
  go({ [key]: (e.target as HTMLInputElement).value });
}
function clearAll() {
  go({ from: '', to: '', caller: '', callee: '', status: '' });
}
function jump(e: Event) {
  const el = e.target as HTMLInputElement;
  const n = Math.min(totalPages.value, Math.max(1, Math.floor(Number(el.value)) || page.value));
  el.value = String(n);
  if (n !== page.value) go({ page: String(n) });
}

// Gõ xong 300 ms thì tự lọc. Dùng replace để mỗi phím không thành một bước Back.
let typing: ReturnType<typeof setTimeout> | undefined;
function typed() {
  clearTimeout(typing);
  typing = setTimeout(() => go({ caller: cleanPhone(caller.value), callee: cleanPhone(callee.value) }, true), 300);
}

function query(extra: Record<string, string>) {
  const range = from.value || to.value ? toQuery({ from: from.value || '2000-01-01', to: to.value || today() }) : {};
  const qs = new URLSearchParams(extra);
  for (const [k, v] of Object.entries({ ...range, caller: str('caller'), callee: str('callee') })) if (v) qs.set(k, v);
  return apiFetch<CallPage>(`/calls?${qs.toString()}`);
}

// Số trên từng trạng thái chỉ phụ thuộc ngày và số điện thoại: lật trang hay đổi trạng thái thì không đếm lại.
let countedFor = '';
async function loadCounts() {
  const key = [from.value, to.value, str('caller'), str('callee')].join('|');
  if (key === countedFor) return;
  countedFor = key;
  counts.value = {};
  try {
    const got = await Promise.all(['', ...Object.keys(DISPOSITION)].map(async (d) => [d, (await query({ page_size: '1', ...(d ? { disposition: d } : {}) })).total || 0] as const));
    if (key === countedFor) counts.value = Object.fromEntries(got);
  } catch {
    if (key === countedFor) countedFor = ''; // thiếu số đếm thì nhãn không kèm số, lần tải sau đếm lại
  }
}

let seq = 0;
const { loading, loaded, error, load } = useLoad(async () => {
  const mine = ++seq;
  const [res] = await Promise.all([
    query({ page: String(page.value), page_size: String(size.value), ...(status.value ? { disposition: status.value } : {}) }),
    loadCounts(),
  ]);
  if (mine !== seq) return;
  items.value = res.items || [];
  total.value = res.total || 0;
  if (page.value > totalPages.value) go({ page: String(totalPages.value) }, true);
});
function reload() {
  countedFor = '';
  void load();
}

// Ô tìm kiếm trên thanh đầu mở trang này với ?q=số: thử số gọi rồi số nhận, với mọi cách ghi của số đó.
async function searchNumber(q: string) {
  const forms = phoneForms(q);
  const tries = (['caller', 'callee'] as const).flatMap((side) => forms.map((num) => ({ side, num })));
  const totals = await Promise.all(tries.map(({ side, num }) => apiFetch<CallPage>(`/calls?page_size=1&${side}=${encodeURIComponent(num)}`).then((r) => r.total, () => 0)));
  if (str('q') !== q) return;
  const hit = tries[Math.max(0, totals.findIndex((n) => n > 0))];
  void router.replace({ query: { [hit.side]: hit.num } });
}

let restored = false;
watch(() => (route.name === 'calls' ? route.fullPath : null), async (path) => {
  if (path === null) return;
  if (str('q')) return searchNumber(str('q'));
  if (document.activeElement?.getAttribute('aria-label') !== 'Số gọi') caller.value = str('caller');
  if (document.activeElement?.getAttribute('aria-label') !== 'Số nhận') callee.value = str('callee');
  await load();
  if (!restored && leftAt.path === path) {
    await nextTick();
    window.scrollTo(0, leftAt.y);
  }
  restored = true;
}, { immediate: true });

onBeforeRouteLeave(() => { leftAt = { path: route.fullPath, y: window.scrollY }; });
onUnmounted(() => clearTimeout(typing));
</script>
