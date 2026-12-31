<template>
  <BaseButton size="sm" icon="fa-solid fa-key" @click="open">API key</BaseButton>

  <dialog
    ref="box"
    aria-labelledby="apikeys-title"
    class="m-auto w-[calc(100vw-2rem)] max-w-lg rounded-3xl border border-stone-200 bg-white p-6 text-stone-900 shadow-xl backdrop:bg-stone-900/30"
    @click.self="close"
  >
    <div class="flex items-center justify-between">
      <h2 id="apikeys-title" class="text-lg font-semibold">API key</h2>
      <button type="button" class="h-8 w-8 rounded-full text-stone-400 hover:bg-stone-100 hover:text-stone-700" aria-label="Đóng" @click="close">
        <i class="fa-solid fa-xmark"></i>
      </button>
    </div>

    <form class="mt-5 flex gap-2" @submit.prevent="create">
      <div class="flex-1"><BaseInput v-model="name" placeholder="Tên khóa, ví dụ CRM ommicom.com" /></div>
      <BaseButton type="submit" icon="fa-solid fa-plus" :loading="creating" :disabled="!name.trim()">Tạo</BaseButton>
    </form>

    <div v-if="fresh" class="mt-4 flex items-center gap-2 rounded-2xl border border-accent-line bg-accent-soft p-3">
      <code class="flex-1 font-mono text-xs text-stone-800 [overflow-wrap:anywhere]">{{ fresh }}</code>
      <BaseButton variant="secondary" size="sm" :icon="copied ? 'fa-solid fa-check' : 'fa-regular fa-copy'" @click="copy">
        {{ copied ? 'Đã chép' : 'Chép' }}
      </BaseButton>
    </div>

    <ul class="mt-5 max-h-72 space-y-2 overflow-auto">
      <li v-for="k in items" :key="k.id" class="flex items-center gap-3 rounded-2xl bg-[#F5F5F4] px-4 py-3 text-sm">
        <div class="min-w-0 flex-1">
          <div class="truncate font-medium text-stone-800">{{ k.name }}</div>
          <div class="font-mono text-xs text-stone-500">{{ k.prefix }}…</div>
        </div>
        <span class="text-xs text-stone-500">{{ fmt(k.created_at) }}</span>
        <button type="button" class="h-8 w-8 rounded-full text-stone-400 hover:bg-white hover:text-red-600" :aria-label="`Thu hồi ${k.name}`" @click="remove(k)">
          <i class="fa-solid fa-trash"></i>
        </button>
      </li>
      <li v-if="loaded && !items.length" class="py-6 text-center text-sm text-stone-400">Chưa có khóa nào</li>
    </ul>
  </dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import { apiFetch, errorText } from '../../api/client';
import { useConfirm } from '../../composables/useConfirm';
import { useToast } from '../../composables/useToast';

type ApiKey = { id: string; name: string; prefix: string; created_at: string };

const toast = useToast();
const { confirm } = useConfirm();
const box = ref<HTMLDialogElement>();
const items = ref<ApiKey[]>([]);
const loaded = ref(false);
const name = ref('');
const creating = ref(false);
// Khóa gốc chỉ có ngay sau khi tạo; đóng hộp là xóa khỏi bộ nhớ.
const fresh = ref('');
const copied = ref(false);

const fmt = (iso: string) => new Date(iso).toLocaleDateString('vi-VN');

async function open() {
  box.value?.showModal();
  try {
    items.value = (await apiFetch<{ items: ApiKey[] }>('/integration/api-keys')).items || [];
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    loaded.value = true;
  }
}

function close() {
  box.value?.close();
  fresh.value = '';
}

async function create() {
  const n = name.value.trim();
  if (!n) return;
  creating.value = true;
  try {
    const res = await apiFetch<{ api_key: ApiKey; key: string }>('/integration/api-keys', { method: 'POST', body: JSON.stringify({ name: n }) });
    fresh.value = res.key;
    copied.value = false;
    name.value = '';
    items.value = [res.api_key, ...items.value];
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    creating.value = false;
  }
}

async function copy() {
  try {
    await navigator.clipboard.writeText(fresh.value);
    copied.value = true;
  } catch {
    toast.warning('Trình duyệt chặn sao chép, hãy chép tay.');
  }
}

async function remove(k: ApiKey) {
  // Hộp xác nhận cũng là <dialog>: tạm đóng hộp này để nó hiện lên trên.
  box.value?.close();
  const ok = await confirm({ title: `Thu hồi "${k.name}"?`, message: 'CRM dùng khóa này sẽ mất kết nối ngay.', action: 'Thu hồi', danger: true });
  box.value?.showModal();
  if (!ok) return;
  try {
    await apiFetch(`/integration/api-keys/${encodeURIComponent(k.id)}`, { method: 'DELETE' });
    items.value = items.value.filter((x) => x.id !== k.id);
  } catch (e) {
    toast.error(errorText(e));
  }
}
</script>
