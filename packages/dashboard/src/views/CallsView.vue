<template>
  <div class="space-y-6">
    <PageHeader
      title="Lịch sử cuộc gọi"
      subtitle="Xem lại, nghe ghi âm và kết quả phân tích của từng cuộc gọi"
      icon="fa-solid fa-clock-rotate-left"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="load">
          Làm mới
        </BaseButton>
      </template>
    </PageHeader>

    <!-- Bento KPI Strip -->
    <div class="tile-grid xl:grid-cols-4">
      <MetricTile hero :label="filtered ? 'Cuộc khớp bộ lọc' : 'Tổng cuộc gọi'" :value="counts.all" icon="fa-solid fa-clock-rotate-left" />
      <MetricTile label="Đã nghe máy" :value="counts.ANSWERED" icon="fa-solid fa-phone-volume" />
      <MetricTile label="Không nghe máy" :value="counts.NO_ANSWER" icon="fa-solid fa-phone-slash" />
      <MetricTile label="Bận, cúp ngang, lỗi" :value="counts.other" icon="fa-solid fa-ban" />
    </div>

    <!-- Filter Card -->
    <BaseCard title="Bộ lọc tìm kiếm" icon="fa-solid fa-filter">
      <template #actions>
        <div class="flex flex-wrap items-center gap-1.5">
          <button
            v-for="tab in statusTabs"
            :key="tab.value"
            type="button"
            @click="selectDisposition(tab.value)"
            class="px-3 py-1.5 rounded-full text-xs font-semibold transition border"
            :class="
              disposition === tab.value
                ? 'bg-accent text-white border-accent'
                : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400 hover:text-accent-ink'
            "
          >
            {{ tab.label }}
          </button>
        </div>
      </template>

      <form @submit.prevent="applyFilter" class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 items-end">
        <BaseInput
          v-model="caller"
          label="Số gọi"
          placeholder="101"
          icon="fa-solid fa-phone"
          class="lg:col-span-3"
        />
        <BaseInput
          v-model="callee"
          label="Số nhận"
          placeholder="102"
          icon="fa-solid fa-headset"
          class="lg:col-span-3"
        />
        <BaseSelect v-model="disposition" label="Trạng thái" icon="fa-solid fa-signal" class="lg:col-span-3">
          <option value="">Tất cả trạng thái</option>
          <option v-for="(l, k) in DISPOSITION" :key="k" :value="k">{{ l.label }}</option>
        </BaseSelect>
        <div class="lg:col-span-3 flex items-center gap-2">
          <BaseButton type="submit" icon="fa-solid fa-magnifying-glass" class="flex-1">Lọc dữ liệu</BaseButton>
          <BaseButton
            v-if="caller || callee || disposition"
            variant="ghost"
            icon="fa-solid fa-xmark"
            @click="resetFilter"
          >
            Xóa
          </BaseButton>
        </div>
      </form>
    </BaseCard>

    <BaseCard title="Danh sách cuộc gọi" :subtitle="`Trang ${page} / ${totalPages}`" icon="fa-solid fa-table-list" no-padding>
      <table v-if="items.length" class="w-full text-sm text-left">
        <thead class="bg-stone-50/80 text-stone-500 text-xs border-b border-stone-100">
          <tr>
            <th class="px-4 sm:px-6 py-3.5 font-semibold">Cuộc gọi</th>
            <th class="hidden xl:table-cell px-3 py-3.5 font-semibold">Thời gian</th>
            <th class="hidden sm:table-cell px-3 py-3.5 font-semibold">Trạng thái</th>
            <th class="hidden sm:table-cell px-3 py-3.5 font-semibold text-right">Thời lượng</th>
            <th class="px-4 sm:px-6 py-3.5 font-semibold text-right">Chi tiết</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-stone-100">
          <tr v-for="c in items" :key="c.id" class="hover:bg-stone-50/70 transition">
            <td class="px-4 sm:px-6 py-3.5">
              <div class="flex flex-wrap items-center gap-x-2 font-mono text-stone-800">
                <span class="font-bold">{{ partyLabel(c.caller) }}</span>
                <i class="fa-solid fa-arrow-right text-[10px] text-stone-400" aria-label="gọi tới"></i>
                <span>{{ partyLabel(c.callee) }}</span>
              </div>
              <div class="xl:hidden mt-0.5 text-xs text-stone-500">{{ dateTime(c.ended_at) }}</div>
              <div class="sm:hidden mt-1.5 flex items-center gap-2">
                <BaseBadge :tone="look(c.disposition).tone" :icon="look(c.disposition).icon">{{ look(c.disposition).label }}</BaseBadge>
                <span class="font-mono text-xs text-stone-600">{{ clock(c.duration) }}</span>
              </div>
            </td>
            <td class="hidden xl:table-cell px-3 py-3.5 text-[13px] text-stone-600 whitespace-nowrap">{{ dateTime(c.ended_at) }}</td>
            <td class="hidden sm:table-cell px-3 py-3.5">
              <BaseBadge :tone="look(c.disposition).tone" :icon="look(c.disposition).icon">{{ look(c.disposition).label }}</BaseBadge>
            </td>
            <td class="hidden sm:table-cell px-3 py-3.5 font-mono text-[13px] text-stone-600 text-right">{{ clock(c.duration) }}</td>
            <td class="px-4 sm:px-6 py-3.5 text-right">
              <RouterLink
                :to="'/app/calls/' + c.id"
                :aria-label="`Xem và nghe cuộc ${c.caller} gọi ${c.callee}`"
                class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-stone-100 hover:bg-accent text-stone-800 hover:text-white text-xs font-semibold whitespace-nowrap transition"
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
        title="Không có cuộc gọi phù hợp"
        description="Thử xóa bộ lọc hoặc thực hiện cuộc gọi mới để thấy bản ghi tại đây."
      />
    </BaseCard>

    <div class="flex items-center justify-between text-sm">
      <BaseButton
        variant="secondary"
        size="sm"
        icon="fa-solid fa-chevron-left"
        :disabled="page <= 1"
        @click="goPage(page - 1)"
      >
        Trước
      </BaseButton>
      <span class="px-4 py-1.5 whitespace-nowrap rounded-full bg-white border border-stone-200 text-stone-600 text-xs font-semibold">
        Trang {{ page }} / {{ totalPages }}
      </span>
      <BaseButton
        variant="secondary"
        size="sm"
        icon="fa-solid fa-chevron-right"
        :disabled="page >= totalPages"
        @click="goPage(page + 1)"
      >
        Sau
      </BaseButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { apiFetch } from '../api/client';
import { clock, dateTime } from '../components/ai/labels';
import { DISPOSITION, dispositionLook as look, partyLabel } from '../components/ui/disposition';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import BaseSelect from '../components/ui/BaseSelect.vue';
import MetricTile from '../components/ui/MetricTile.vue';
import EmptyState from '../components/ui/EmptyState.vue';

interface CallLog {
  id: string;
  caller: string;
  callee: string;
  disposition: string;
  duration: number;
  ended_at: string;
}

const statusTabs = [{ label: 'Tất cả', value: '' }, ...Object.entries(DISPOSITION).map(([value, l]) => ({ label: l.label, value }))];

const items = ref<CallLog[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 15;
const caller = ref('');
const callee = ref('');
const disposition = ref('');

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));
const filtered = computed(() => !!(caller.value.trim() || callee.value.trim()));
// Số liệu tính trên toàn bộ cuộc gọi theo số đang lọc, không phải riêng trang đang xem.
const counts = ref({ all: 0, ANSWERED: 0, NO_ANSWER: 0, other: 0 });

const route = useRoute();
let seq = 0;

type CallPage = { items: CallLog[]; total: number };
function query(extra: Record<string, string>) {
  const qs = new URLSearchParams(extra);
  if (caller.value.trim()) qs.set('caller', caller.value.trim());
  if (callee.value.trim()) qs.set('callee', callee.value.trim());
  return apiFetch<CallPage>(`/calls?${qs.toString()}`);
}

async function load() {
  const mine = ++seq;
  const base: Record<string, string> = { page: String(page.value), page_size: String(pageSize) };
  if (disposition.value) base.disposition = disposition.value;
  const count = (d: string) => query({ page_size: '1', ...(d ? { disposition: d } : {}) }).then((r) => r.total || 0);
  const [res, all, answered, noAnswer] = await Promise.all([query(base), count(''), count('ANSWERED'), count('NO_ANSWER')]);
  if (mine !== seq) return;
  items.value = res.items || [];
  total.value = res.total || 0;
  counts.value = { all, ANSWERED: answered, NO_ANSWER: noAnswer, other: all - answered - noAnswer };
}

// Ô tìm kiếm trên thanh đầu mở trang này với ?q=số: tìm theo số gọi, không có thì theo số nhận.
async function searchNumber(q: string) {
  disposition.value = '';
  page.value = 1;
  caller.value = q;
  callee.value = '';
  await load();
  if (total.value || caller.value !== q) return;
  caller.value = '';
  callee.value = q;
  await load();
}

function applyFilter() {
  page.value = 1;
  void load();
}

function selectDisposition(val: string) {
  disposition.value = val;
  applyFilter();
}

function resetFilter() {
  caller.value = '';
  callee.value = '';
  disposition.value = '';
  applyFilter();
}

function goPage(p: number) {
  page.value = p;
  void load();
}

watch(() => (route.name === 'calls' ? String(route.query.q || '') : null), (q) => {
  if (q === null) return;
  void (q ? searchNumber(q) : load());
}, { immediate: true });
</script>
