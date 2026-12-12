<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">Lịch sử cuộc gọi (CDR)</h1>
      <span class="text-xs text-slate-400">Tổng: {{ total }} cuộc gọi</span>
    </div>

    <form @submit.prevent="applyFilter" class="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap gap-3 items-end">
      <div>
        <label class="block text-xs text-slate-400 mb-1">Số gọi (Caller)</label>
        <input v-model="caller" placeholder="101" class="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-sm w-32" />
      </div>
      <div>
        <label class="block text-xs text-slate-400 mb-1">Số nhận (Callee)</label>
        <input v-model="callee" placeholder="102" class="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-sm w-32" />
      </div>
      <div>
        <label class="block text-xs text-slate-400 mb-1">Trạng thái</label>
        <select v-model="disposition" class="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-sm">
          <option value="">Tất cả</option>
          <option value="ANSWERED">ANSWERED</option>
          <option value="NO_ANSWER">NO_ANSWER</option>
          <option value="BUSY">BUSY</option>
          <option value="ABANDONED">ABANDONED</option>
        </select>
      </div>
      <button type="submit" class="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold">
        Lọc
      </button>
    </form>

    <div class="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
      <table class="w-full text-sm text-left">
        <thead class="bg-slate-800/70 text-slate-300 text-xs uppercase">
          <tr>
            <th class="px-4 py-3">Thời gian</th>
            <th class="px-4 py-3">Người gọi</th>
            <th class="px-4 py-3">Người nhận</th>
            <th class="px-4 py-3">Trạng thái</th>
            <th class="px-4 py-3">Thời lượng</th>
            <th class="px-4 py-3 text-right">Chi tiết</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-800">
          <tr v-for="c in items" :key="c.id" class="hover:bg-slate-800/40">
            <td class="px-4 py-3 text-xs text-slate-400">{{ formatDate(c.ended_at) }}</td>
            <td class="px-4 py-3 font-mono">{{ c.caller }}</td>
            <td class="px-4 py-3 font-mono">{{ c.callee }}</td>
            <td class="px-4 py-3">
              <span class="px-2 py-0.5 rounded-full text-xs" :class="badgeClass(c.disposition)">
                {{ c.disposition }}
              </span>
            </td>
            <td class="px-4 py-3">{{ c.duration }}s</td>
            <td class="px-4 py-3 text-right">
              <RouterLink :to="'/calls/' + c.id" class="text-blue-400 hover:underline text-xs font-semibold">
                Xem & Nghe →
              </RouterLink>
            </td>
          </tr>
          <tr v-if="!items.length">
            <td colspan="6" class="px-4 py-6 text-center text-slate-500">Không có cuộc gọi phù hợp</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="flex items-center justify-between text-sm">
      <button :disabled="page <= 1" @click="goPage(page - 1)" class="px-3 py-1.5 rounded bg-slate-800 disabled:opacity-40">
        ← Trang trước
      </button>
      <span class="text-slate-400">Trang {{ page }} / {{ totalPages }}</span>
      <button :disabled="page >= totalPages" @click="goPage(page + 1)" class="px-3 py-1.5 rounded bg-slate-800 disabled:opacity-40">
        Trang sau →
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { apiFetch } from '../api/client';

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

function badgeClass(d: string) {
  if (d === 'ANSWERED') return 'bg-emerald-900/60 text-emerald-300';
  if (d === 'BUSY' || d === 'ABANDONED') return 'bg-red-900/60 text-red-300';
  return 'bg-amber-900/60 text-amber-300';
}

onMounted(load);
</script>
