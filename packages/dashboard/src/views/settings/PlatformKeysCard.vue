<template>
  <BaseCard title="Khóa nền tảng cho CRM" icon="fa-solid fa-key">
    <div class="space-y-4 text-sm text-stone-600">
      <p>Đặt khóa vào <span class="font-mono">KALLO_PLATFORM_KEY</span> trong .env của CRM. Có khóa này, workspace CRM tự đăng ký doanh nghiệp ở đây, khách không phải nhập API key.</p>

      <div v-if="created" class="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2" role="status">
        <p class="font-semibold text-amber-800">Chép khóa ngay: Kallo không hiện lại khóa này.</p>
        <div class="flex items-center gap-2">
          <code class="flex-1 min-w-0 rounded bg-white px-2 py-1 font-mono text-xs text-stone-800 [overflow-wrap:anywhere]">{{ created }}</code>
          <BaseButton size="sm" variant="secondary" :icon="copied ? 'fa-solid fa-check' : 'fa-solid fa-copy'" @click="copy">{{ copied ? 'Đã chép' : 'Chép' }}</BaseButton>
        </div>
        <button type="button" class="text-xs text-amber-800 underline" @click="created = ''">Tôi đã lưu khóa, ẩn đi</button>
      </div>

      <form class="flex items-end gap-2" @submit.prevent="create">
        <div class="flex-1"><BaseInput v-model="name" label="Tên khóa" placeholder="CRM production" required /></div>
        <BaseButton type="submit" size="sm" icon="fa-solid fa-plus" :loading="saving">Tạo khóa</BaseButton>
      </form>
      <p v-if="error" class="text-sm text-red-600" role="alert">{{ error }}</p>

      <ul v-if="keys.length" class="divide-y divide-stone-100 border-t border-stone-100">
        <li v-for="k in keys" :key="k.id" class="flex items-center gap-3 py-3">
          <div class="flex-1 min-w-0">
            <div class="font-semibold text-stone-800 truncate">{{ k.name }}</div>
            <div class="font-mono text-xs text-stone-500">{{ k.prefix }}… · tạo {{ day(k.created_at) }} · {{ k.last_used_at ? `dùng lần cuối ${day(k.last_used_at)}` : 'chưa dùng' }}</div>
          </div>
          <BaseButton size="sm" variant="danger" icon="fa-solid fa-ban" @click="revoke(k)">Thu hồi</BaseButton>
        </li>
      </ul>
      <p v-else-if="loaded" class="text-stone-500">Chưa có khóa nào.</p>
    </div>
  </BaseCard>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { apiFetch, errorText } from '../../api/client';
import { useConfirm } from '../../composables/useConfirm';
import BaseCard from '../../components/ui/BaseCard.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';

interface ApiKey { id: string; name: string; prefix: string; created_at: string; last_used_at?: string }

const keys = ref<ApiKey[]>([]);
const loaded = ref(false);
const name = ref('');
const saving = ref(false);
const error = ref('');
// Khóa gốc chỉ có trong bộ nhớ trang lúc vừa tạo; tải lại trang là mất.
const created = ref('');
const copied = ref(false);
const { confirm } = useConfirm();

const day = (iso: string) => new Date(iso).toLocaleDateString('vi-VN');

async function load() {
  try {
    keys.value = (await apiFetch<{ items: ApiKey[] }>('/integration/api-keys')).items || [];
    loaded.value = true;
  } catch (e) {
    error.value = errorText(e);
  }
}

async function create() {
  saving.value = true;
  error.value = '';
  try {
    const res = await apiFetch<{ key: string }>('/integration/api-keys', { method: 'POST', body: JSON.stringify({ name: name.value.trim() }) });
    created.value = res.key;
    copied.value = false;
    name.value = '';
    await load();
  } catch (e) {
    error.value = errorText(e);
  } finally {
    saving.value = false;
  }
}

async function copy() {
  await navigator.clipboard?.writeText(created.value).catch(() => undefined);
  copied.value = true;
}

async function revoke(k: ApiKey) {
  const ok = await confirm({
    title: `Thu hồi khóa ${k.name}?`,
    message: 'CRM đang dùng khóa này sẽ không kết nối được workspace mới và không đồng bộ được nữa cho tới khi đổi sang khóa khác.',
    action: 'Thu hồi khóa',
    danger: true,
  });
  if (!ok) return;
  try {
    await apiFetch(`/integration/api-keys/${encodeURIComponent(k.id)}`, { method: 'DELETE' });
    await load();
  } catch (e) {
    error.value = errorText(e);
  }
}

onMounted(load);
</script>
