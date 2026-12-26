<template>
  <div class="space-y-6">
    <PageHeader
      title="Danh sách chặn"
      subtitle="Các số trong danh sách bị từ chối ngay, không đổ chuông máy nào"
      icon="fa-solid fa-ban"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="load">
          Làm mới
        </BaseButton>
      </template>
    </PageHeader>

    <div class="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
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
          :subtitle="loaded ? `${items.length} số trong danh sách chặn` : ''"
          icon="fa-solid fa-list"
          no-padding
        >
          <ul v-if="items.length" class="divide-y divide-stone-100">
            <li v-for="item in items" :key="item.number" class="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 sm:px-6 py-3.5 hover:bg-stone-50/70 transition">
              <div class="flex-1 basis-56 min-w-0">
                <div class="font-mono font-bold text-stone-800">{{ item.number }}</div>
                <div class="text-sm text-stone-600 break-words">{{ item.reason }}</div>
              </div>
              <span class="text-xs text-stone-500">{{ dateTime(item.created_at) }}</span>
              <BaseButton class="ml-auto" variant="secondary" size="sm" icon="fa-solid fa-unlock" @click="onRemove(item.number)">Gỡ chặn</BaseButton>
            </li>
          </ul>
          <LoadState v-else-if="!loaded" :error="error" :loading="loading" @retry="load" />
          <EmptyState
            v-else
            icon="fa-solid fa-shield-halved"
            title="Chưa có số nào bị chặn"
            description="Nhập số điện thoại ở khung Thêm số cần chặn để chặn cuộc gọi làm phiền."
          />
        </BaseCard>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useConfirm } from '../composables/useConfirm';
import { apiFetch } from '../api/client';
import { useToast } from '../composables/useToast';
import { dateTime } from '../components/ai/labels';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import LoadState from '../components/ui/LoadState.vue';
import { useLoad } from '../composables/useLoad';

interface BlacklistEntry {
  number: string;
  reason: string;
  created_at: string;
}

const items = ref<BlacklistEntry[]>([]);
const number = ref('');
const reason = ref('');
const saving = ref(false);
const toast = useToast();

function fail(e: unknown, action: string) {
  const invalid = String(e).includes('must have 2-15 digits');
  toast.error(invalid ? 'Số điện thoại không hợp lệ (2-15 chữ số)' : `Chưa ${action} được, hãy thử lại`);
}

const { loading, loaded, error, load } = useLoad(async () => {
  items.value = (await apiFetch<BlacklistEntry[]>('/blacklist')) || [];
});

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

const { confirm } = useConfirm();
async function onRemove(num: string) {
  if (!(await confirm({ title: `Gỡ chặn số ${num}?`, message: 'Số này sẽ gọi vào tổng đài được trở lại.', action: 'Gỡ chặn' }))) return;
  try {
    await apiFetch(`/blacklist/${encodeURIComponent(num)}`, { method: 'DELETE' });
  } catch (e) {
    fail(e, 'gỡ chặn');
  }
  await load();
}

onMounted(load);
</script>
