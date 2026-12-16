<template>
  <div class="space-y-6">
    <PageHeader
      title="Lịch sử cuộc gọi (CDR)"
      :subtitle="`Tổng cộng ${total} cuộc gọi đã được ghi nhận trong hệ thống`"
      icon="fa-solid fa-clock-rotate-left"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="load">
          Làm mới
        </BaseButton>
      </template>
    </PageHeader>

    <!-- Bento KPI Strip -->
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <MetricTile
        hero
        label="Tổng cuộc gọi"
        :value="total"
        hint="Khớp bộ lọc hiện tại"
        icon="fa-solid fa-clock-rotate-left"
      />
      <MetricTile
        label="Đã nghe máy"
        :value="answeredOnPage"
        hint="Trên trang hiện tại"
        icon="fa-solid fa-phone-volume"
      />
      <MetricTile
        label="Nhỡ / Bận / Hủy"
        :value="missedOnPage"
        hint="Trên trang hiện tại"
        icon="fa-solid fa-phone-slash"
      />
      <MetricTile
        label="Thời lượng TB"
        :value="`${avgDurationOnPage}s`"
        hint="Trung bình trang hiện tại"
        icon="fa-solid fa-stopwatch"
      />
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
            class="px-3 py-1 rounded-full text-xs font-semibold transition border"
            :class="
              disposition === tab.value
                ? 'bg-[#16A34A] text-white border-[#16A34A]'
                : 'bg-white text-slate-600 border-slate-200 hover:border-stone-400 hover:text-[#0A0A0A]'
            "
          >
            {{ tab.label }}
          </button>
        </div>
      </template>

      <form @submit.prevent="applyFilter" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-12 items-end">
        <BaseInput
          v-model="caller"
          label="Số gọi (Caller)"
          placeholder="101"
          icon="fa-solid fa-phone"
          class="lg:col-span-3"
        />
        <BaseInput
          v-model="callee"
          label="Số nhận (Callee)"
          placeholder="102"
          icon="fa-solid fa-headset"
          class="lg:col-span-3"
        />
        <BaseSelect v-model="disposition" label="Trạng thái" icon="fa-solid fa-signal" class="lg:col-span-3">
          <option value="">Tất cả trạng thái</option>
          <option value="ANSWERED">ANSWERED</option>
          <option value="NO_ANSWER">NO_ANSWER</option>
          <option value="BUSY">BUSY</option>
          <option value="ABANDONED">ABANDONED</option>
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

    <!-- CDR Table -->
    <BaseCard title="Danh sách cuộc gọi" :subtitle="`Trang ${page} / ${totalPages}`" icon="fa-solid fa-table-list" no-padding>
      <div v-if="items.length" class="overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="bg-slate-50/80 text-slate-500 text-xs uppercase border-b border-slate-100">
            <tr>
              <th class="px-6 py-3.5">Thời gian</th>
              <th class="px-6 py-3.5">Người gọi</th>
              <th class="px-6 py-3.5">Người nhận</th>
              <th class="px-6 py-3.5">Trạng thái</th>
              <th class="px-6 py-3.5">Thời lượng</th>
              <th class="px-6 py-3.5 text-right">Ghi âm & AI</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="c in items" :key="c.id" class="hover:bg-stone-50/70 transition">
              <td class="px-6 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                <i class="fa-regular fa-clock mr-1.5 text-slate-400"></i>{{ formatDate(c.ended_at) }}
              </td>
              <td class="px-6 py-3.5">
                <span class="font-mono font-bold text-slate-800">{{ c.caller }}</span>
              </td>
              <td class="px-6 py-3.5">
                <span class="inline-flex items-center gap-1.5 font-mono text-slate-700">
                  <i class="fa-solid fa-arrow-right text-[10px] text-slate-400"></i>
                  {{ c.callee }}
                </span>
              </td>
              <td class="px-6 py-3.5">
                <BaseBadge :tone="badgeTone(c.disposition)" :icon="badgeIcon(c.disposition)">
                  {{ c.disposition }}
                </BaseBadge>
              </td>
              <td class="px-6 py-3.5 font-mono text-xs text-slate-600">{{ formatDuration(c.duration) }}</td>
              <td class="px-6 py-3.5 text-right">
                <RouterLink
                  :to="'/app/calls/' + c.id"
                  class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#ECFDF5] hover:bg-[#16A34A] text-[#0A0A0A] hover:text-white text-xs font-semibold transition"
                >
                  <i class="fa-solid fa-circle-play"></i>
                  <span>Xem & Nghe</span>
                </RouterLink>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <EmptyState
        v-else
        icon="fa-solid fa-phone-slash"
        title="Không có cuộc gọi phù hợp"
        description="Thử xóa bộ lọc hoặc thực hiện cuộc gọi mới để xem bản ghi CDR tại đây."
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
        Trang trước
      </BaseButton>
      <span class="px-4 py-1.5 rounded-full bg-white border border-slate-200 text-slate-600 text-xs font-semibold">
        Trang {{ page }} / {{ totalPages }}
      </span>
      <BaseButton
        variant="secondary"
        size="sm"
        icon="fa-solid fa-chevron-right"
        :disabled="page >= totalPages"
        @click="goPage(page + 1)"
      >
        Trang sau
      </BaseButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { apiFetch } from '../api/client';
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

const statusTabs = [
  { label: 'Tất cả', value: '' },
  { label: 'Nghe máy', value: 'ANSWERED' },
  { label: 'Không nghe', value: 'NO_ANSWER' },
  { label: 'Bận', value: 'BUSY' },
  { label: 'Cúp ngang', value: 'ABANDONED' },
];

const items = ref<CallLog[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 15;
const caller = ref('');
const callee = ref('');
const disposition = ref('');

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));
const answeredOnPage = computed(() => items.value.filter((c) => c.disposition === 'ANSWERED').length);
const missedOnPage = computed(() => items.value.length - answeredOnPage.value);
const avgDurationOnPage = computed(() => {
  if (!items.value.length) return 0;
  const sum = items.value.reduce((s, c) => s + (c.duration || 0), 0);
  return Math.round(sum / items.value.length);
});

async function load() {
  const qs = new URLSearchParams({ page: String(page.value), page_size: String(pageSize) });
  if (caller.value.trim()) qs.set('caller', caller.value.trim());
  if (callee.value.trim()) qs.set('callee', callee.value.trim());
  if (disposition.value) qs.set('disposition', disposition.value);
  const res = await apiFetch<{ items: CallLog[]; total: number }>(`/calls?${qs.toString()}`);
  items.value = res.items || [];
  total.value = res.total || 0;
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

function formatDate(s: string) {
  return s ? new Date(s).toLocaleString('vi-VN') : '-';
}

function formatDuration(sec: number) {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return m > 0 ? `${m}m ${String(rem).padStart(2, '0')}s` : `${rem}s`;
}

function badgeTone(d: string): 'success' | 'danger' | 'warning' {
  if (d === 'ANSWERED') return 'success';
  if (d === 'BUSY' || d === 'ABANDONED') return 'danger';
  return 'warning';
}

function badgeIcon(d: string): string {
  if (d === 'ANSWERED') return 'fa-solid fa-circle-check';
  if (d === 'BUSY' || d === 'ABANDONED') return 'fa-solid fa-phone-slash';
  return 'fa-solid fa-clock';
}

onMounted(load);
</script>
