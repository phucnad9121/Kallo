<template>
  <div class="space-y-6">
    <PageHeader
      title="Lịch sử cuộc gọi (CDR)"
      :subtitle="`Tổng cộng ${total} cuộc gọi đã ghi nhận`"
      icon="fa-solid fa-clock-rotate-left"
    />

    <BaseCard title="Bộ lọc tìm kiếm" icon="fa-solid fa-filter">
      <form @submit.prevent="applyFilter" class="flex flex-wrap gap-3 items-end">
        <BaseInput v-model="caller" label="Số gọi (Caller)" placeholder="101" icon="fa-solid fa-phone-arrow-up-right" class="w-40" />
        <BaseInput v-model="callee" label="Số nhận (Callee)" placeholder="102" icon="fa-solid fa-phone-arrow-down-left" class="w-40" />
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-slate-600">Trạng thái</label>
          <select v-model="disposition" class="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-[#16A34A]">
            <option value="">Tất cả</option>
            <option value="ANSWERED">ANSWERED</option>
            <option value="NO_ANSWER">NO_ANSWER</option>
            <option value="BUSY">BUSY</option>
            <option value="ABANDONED">ABANDONED</option>
          </select>
        </div>
        <BaseButton type="submit" icon="fa-solid fa-magnifying-glass">Lọc dữ liệu</BaseButton>
      </form>
    </BaseCard>

    <BaseCard no-padding>
      <table class="w-full text-sm text-left">
        <thead class="bg-slate-50 text-slate-500 text-xs uppercase border-b border-slate-100">
          <tr>
            <th class="px-5 py-3.5">Thời gian</th>
            <th class="px-5 py-3.5">Người gọi</th>
            <th class="px-5 py-3.5">Người nhận</th>
            <th class="px-5 py-3.5">Trạng thái</th>
            <th class="px-5 py-3.5">Thời lượng</th>
            <th class="px-5 py-3.5 text-right">Chi tiết</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="c in items" :key="c.id" class="hover:bg-green-50/30 transition">
            <td class="px-5 py-3.5 text-xs text-slate-500">{{ formatDate(c.ended_at) }}</td>
            <td class="px-5 py-3.5 font-mono font-semibold text-slate-800">{{ c.caller }}</td>
            <td class="px-5 py-3.5 font-mono text-slate-700">{{ c.callee }}</td>
            <td class="px-5 py-3.5">
              <BaseBadge :tone="badgeTone(c.disposition)">{{ c.disposition }}</BaseBadge>
            </td>
            <td class="px-5 py-3.5 text-slate-600">{{ c.duration }}s</td>
            <td class="px-5 py-3.5 text-right">
              <RouterLink
                :to="'/calls/' + c.id"
                class="inline-flex items-center gap-1.5 text-[#16A34A] hover:text-[#15803D] text-xs font-semibold"
              >
                <i class="fa-solid fa-circle-play"></i>
                <span>Xem & Nghe</span>
                <i class="fa-solid fa-chevron-right text-[10px]"></i>
              </RouterLink>
            </td>
          </tr>
          <tr v-if="!items.length">
            <td colspan="6" class="px-5 py-8 text-center text-slate-400">
              <i class="fa-solid fa-inbox mr-1.5"></i>Không có cuộc gọi phù hợp
            </td>
          </tr>
        </tbody>
      </table>
    </BaseCard>

    <div class="flex items-center justify-between text-sm">
      <BaseButton variant="secondary" size="sm" icon="fa-solid fa-chevron-left" :disabled="page <= 1" @click="goPage(page - 1)">
        Trang trước
      </BaseButton>
      <span class="text-slate-500 text-xs font-medium">Trang {{ page }} / {{ totalPages }}</span>
      <BaseButton variant="secondary" size="sm" icon="fa-solid fa-chevron-right" :disabled="page >= totalPages" @click="goPage(page + 1)">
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

interface CallLog {
  id: string;
  caller: string;
  callee: string;
  disposition: string;
  duration: number;
  ended_at: string;
}

const items = ref<CallLog[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 15;
const caller = ref('');
const callee = ref('');
const disposition = ref('');

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));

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

function goPage(p: number) {
  page.value = p;
  void load();
}

function formatDate(s: string) {
  return s ? new Date(s).toLocaleString('vi-VN') : '-';
}

function badgeTone(d: string): 'success' | 'danger' | 'warning' {
  if (d === 'ANSWERED') return 'success';
  if (d === 'BUSY' || d === 'ABANDONED') return 'danger';
  return 'warning';
}

onMounted(load);
</script>
