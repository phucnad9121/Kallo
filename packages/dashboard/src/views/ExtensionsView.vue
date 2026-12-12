<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">Quản lý Máy nhánh (Extensions)</h1>
      <button @click="load" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm">
        Tải lại
      </button>
    </div>

    <form @submit.prevent="onCreate" class="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap gap-3 items-end">
      <div>
        <label class="block text-xs text-slate-400 mb-1">Số máy nhánh</label>
        <input v-model="number" required placeholder="104" class="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm w-36" />
      </div>
      <div class="flex-1 min-w-[200px]">
        <label class="block text-xs text-slate-400 mb-1">Tên hiển thị</label>
        <input v-model="displayName" required placeholder="Agent Nguyễn Văn A" class="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm" />
      </div>
      <button type="submit" :disabled="saving" class="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold">
        {{ saving ? 'Đang tạo...' : '+ Tạo máy nhánh' }}
      </button>
    </form>

    <p v-if="error" class="text-sm text-red-400 bg-red-950/50 p-3 rounded-lg">{{ error }}</p>

    <div class="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
      <table class="w-full text-sm text-left">
        <thead class="bg-slate-800/70 text-slate-300 text-xs uppercase">
          <tr>
            <th class="px-4 py-3">Số máy</th>
            <th class="px-4 py-3">Tên hiển thị</th>
            <th class="px-4 py-3">Trạng thái</th>
            <th class="px-4 py-3 text-right">Thao tác</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-800">
          <tr v-for="ext in items" :key="ext.id" class="hover:bg-slate-800/40">
            <td class="px-4 py-3 font-mono font-semibold text-blue-300">{{ ext.number }}</td>
            <td class="px-4 py-3">{{ ext.display_name }}</td>
            <td class="px-4 py-3">
              <span class="px-2 py-0.5 rounded-full text-xs" :class="ext.active ? 'bg-emerald-900/60 text-emerald-300' : 'bg-slate-800 text-slate-400'">
                {{ ext.active ? 'Hoạt động' : 'Tắt' }}
              </span>
            </td>
            <td class="px-4 py-3 text-right">
              <button @click="onDelete(ext.id)" class="px-2.5 py-1 rounded bg-red-900/50 hover:bg-red-800 text-red-200 text-xs">
                Xóa
              </button>
            </td>
          </tr>
          <tr v-if="!items.length">
            <td colspan="4" class="px-4 py-6 text-center text-slate-500">Chưa có máy nhánh nào trong DB</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api } from '../api/client';

interface Extension {
  id: string;
  number: string;
  display_name: string;
  active: boolean;
}

const items = ref<Extension[]>([]);
const number = ref('');
const displayName = ref('');
const saving = ref(false);
const error = ref('');

async function load() {
  error.value = '';
  try {
    items.value = (await api.listExtensions<Extension[]>()) || [];
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
}

async function onCreate() {
  saving.value = true;
  error.value = '';
  try {
    await api.createExtension({ number: number.value.trim(), display_name: displayName.value.trim() });
    number.value = '';
    displayName.value = '';
    await load();
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    saving.value = false;
  }
}

async function onDelete(id: string) {
  error.value = '';
  try {
    await api.deleteExtension(id);
    await load();
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
}

onMounted(load);
</script>
