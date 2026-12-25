<template>
  <div class="space-y-6">
    <PageHeader
      title="Danh sách chặn số (Blacklist)"
      subtitle="Các số trong danh sách sẽ bị Asterisk từ chối ngay trước khi đổ chuông"
      icon="fa-solid fa-ban"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="load">
          Làm mới
        </BaseButton>
      </template>
    </PageHeader>

    <div class="grid gap-6 lg:grid-cols-12 items-start">
      <div class="lg:col-span-4">
        <BaseCard title="Thêm số cần chặn" icon="fa-solid fa-shield-halved">
          <form @submit.prevent="onAdd" class="space-y-4">
            <BaseInput v-model="number" label="Số điện thoại / Máy nhánh" placeholder="0909123456" icon="fa-solid fa-phone-slash" required />
            <BaseInput v-model="reason" label="Lý do chặn" placeholder="Số spam / quấy rối" icon="fa-solid fa-note-sticky" />
            <BaseButton type="submit" :loading="saving" icon="fa-solid fa-ban" class="w-full">
              {{ saving ? 'Đang lưu...' : 'Chặn số này' }}
            </BaseButton>
          </form>
        </BaseCard>
      </div>

      <div class="lg:col-span-8">
        <BaseCard
          title="Các số đang bị chặn"
          :subtitle="`${items.length} số trong danh sách chặn`"
          icon="fa-solid fa-list"
          no-padding
        >
          <div v-if="items.length" class="overflow-x-auto">
            <table class="w-full text-sm text-left">
              <thead class="bg-stone-50/80 text-stone-500 text-xs uppercase border-b border-stone-100">
                <tr>
                  <th class="px-6 py-3.5">Số bị chặn</th>
                  <th class="px-6 py-3.5">Lý do</th>
                  <th class="px-6 py-3.5">Thời gian</th>
                  <th class="px-6 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-stone-100">
                <tr v-for="item in items" :key="item.number" class="hover:bg-red-50/30 transition">
                  <td class="px-6 py-3.5 font-mono font-bold text-red-700">{{ item.number }}</td>
                  <td class="px-6 py-3.5 text-stone-700">{{ item.reason }}</td>
                  <td class="px-6 py-3.5 text-xs text-stone-500">{{ formatDate(item.created_at) }}</td>
                  <td class="px-6 py-3.5 text-right">
                    <BaseButton variant="secondary" size="sm" icon="fa-solid fa-unlock" @click="onRemove(item.number)">
                      Gỡ chặn
                    </BaseButton>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <EmptyState
            v-else
            icon="fa-solid fa-shield-halved"
            title="Chưa có số nào bị chặn"
            description="Nhập số điện thoại ở khung bên trái để chặn cuộc gọi spam ngay tại tổng đài."
          />
        </BaseCard>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { apiFetch } from '../api/client';
import { useToast } from '../composables/useToast';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import EmptyState from '../components/ui/EmptyState.vue';

interface BlacklistEntry {
  number: string;
  reason: string;
  created_at: string;
}

const items = ref<BlacklistEntry[]>([]);
const number = ref('');
const reason = ref('');
const saving = ref(false);
const { show } = useToast();

function fail(e: unknown, action: string) {
  const invalid = String(e).includes('must have 2-15 digits');
  show(invalid ? 'Số điện thoại không hợp lệ (2-15 chữ số)' : `Chưa ${action} được, hãy thử lại`, 'fa-solid fa-triangle-exclamation');
}

async function load() {
  items.value = (await apiFetch<BlacklistEntry[]>('/blacklist').catch(() => [])) || [];
}

async function onAdd() {
  saving.value = true;
  try {
    await apiFetch('/blacklist', {
      method: 'POST',
      body: JSON.stringify({ number: number.value.trim(), reason: reason.value.trim() }),
    });
    number.value = '';
    reason.value = '';
    await load();
  } catch (e) {
    fail(e, 'chặn');
  } finally {
    saving.value = false;
  }
}

async function onRemove(num: string) {
  try {
    await apiFetch(`/blacklist/${encodeURIComponent(num)}`, { method: 'DELETE' });
  } catch (e) {
    fail(e, 'gỡ chặn');
  }
  await load();
}

function formatDate(s: string) {
  return s ? new Date(s).toLocaleString('vi-VN') : '-';
}

onMounted(load);
</script>
