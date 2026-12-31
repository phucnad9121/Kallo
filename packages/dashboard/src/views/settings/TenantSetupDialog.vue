<template>
  <dialog
    ref="box"
    aria-labelledby="tenant-setup-title"
    class="m-auto w-[calc(100vw-2rem)] max-w-2xl rounded-3xl border border-stone-200 bg-white p-6 text-stone-900 shadow-xl backdrop:bg-stone-900/30"
    @click.self="close"
    @close="emit('closed')"
  >
    <div class="flex items-center justify-between">
      <div class="min-w-0">
        <h2 id="tenant-setup-title" class="truncate text-lg font-semibold">{{ tenant?.name }}</h2>
        <div class="font-mono text-xs text-stone-500">{{ tenant?.id }}</div>
      </div>
      <button type="button" class="h-8 w-8 rounded-full text-stone-400 hover:bg-stone-100 hover:text-stone-700" aria-label="Đóng" @click="close">
        <i class="fa-solid fa-xmark"></i>
      </button>
    </div>

    <div class="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
      <!-- Số điện thoại: số loại hotline đầu tiên là số hiện khi khách gọi ra. -->
      <section>
        <h3 class="text-sm font-semibold text-stone-800"><i class="fa-solid fa-phone mr-2 text-stone-400"></i>Số điện thoại</h3>
        <form class="mt-3 flex gap-2" @submit.prevent="addDid">
          <div class="flex-1"><BaseInput v-model="didNumber" placeholder="02471001000" inputmode="numeric" /></div>
          <BaseButton type="submit" icon="fa-solid fa-plus" :disabled="!didNumber.trim() || !trunk">Thêm</BaseButton>
        </form>
        <BaseSelect v-if="trunks.length > 1" v-model="trunk" class="mt-2"><option v-for="t in trunks" :key="t" :value="t">{{ t }}</option></BaseSelect>
        <p v-if="loaded && !trunks.length" class="mt-2 text-xs text-stone-500">Chưa có trunk nào ở tenant mặc định.</p>
        <ul class="mt-3 space-y-2">
          <li v-for="(d, i) in dids" :key="d.number" class="flex items-center gap-2 rounded-2xl bg-[#F5F5F4] px-4 py-2.5 text-sm">
            <span class="flex-1 font-mono text-stone-800">{{ d.number }}</span>
            <BaseBadge v-if="i === 0" tone="success">Gọi ra</BaseBadge>
            <button type="button" class="h-7 w-7 rounded-full text-stone-400 hover:bg-white hover:text-red-600" :aria-label="`Gỡ ${d.number}`" @click="removeDid(d.number)">
              <i class="fa-solid fa-trash text-xs"></i>
            </button>
          </li>
          <li v-if="loaded && !dids.length" class="py-3 text-center text-sm text-stone-400">Chưa có số</li>
        </ul>
      </section>

      <section>
        <h3 class="text-sm font-semibold text-stone-800"><i class="fa-solid fa-headset mr-2 text-stone-400"></i>Máy nhánh</h3>
        <form class="mt-3 flex gap-2" @submit.prevent="addExt">
          <div class="w-24"><BaseInput v-model="extNumber" placeholder="101" inputmode="numeric" /></div>
          <div class="flex-1"><BaseInput v-model="extName" placeholder="Tên hiển thị" /></div>
          <BaseButton type="submit" icon="fa-solid fa-plus" :disabled="!extNumber.trim()" aria-label="Thêm máy nhánh" />
        </form>
        <ul class="mt-3 max-h-64 space-y-2 overflow-auto">
          <li v-for="e in exts" :key="e.id" class="flex items-center gap-2 rounded-2xl bg-[#F5F5F4] px-4 py-2.5 text-sm">
            <span class="w-12 font-mono font-semibold text-stone-800">{{ e.number }}</span>
            <span class="flex-1 truncate text-stone-600">{{ e.display_name }}</span>
            <button type="button" class="h-7 w-7 rounded-full text-stone-400 hover:bg-white hover:text-red-600" :aria-label="`Xóa ${e.number}`" @click="removeExt(e)">
              <i class="fa-solid fa-trash text-xs"></i>
            </button>
          </li>
          <li v-if="loaded && !exts.length" class="py-3 text-center text-sm text-stone-400">Chưa có máy nhánh</li>
        </ul>
      </section>
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';
import BaseBadge from '../../components/ui/BaseBadge.vue';
import { apiFetch, errorText } from '../../api/client';
import { useToast } from '../../composables/useToast';

type Did = { number: string; kind: string; created_at: string };
type Ext = { id: string; number: string; display_name: string };

const props = defineProps<{ tenant: { id: string; name: string } | null }>();
const emit = defineEmits<{ closed: [] }>();
const toast = useToast();
const box = ref<HTMLDialogElement>();
const dids = ref<Did[]>([]);
const exts = ref<Ext[]>([]);
const trunks = ref<string[]>([]);
const trunk = ref('');
const loaded = ref(false);
const didNumber = ref('');
const extNumber = ref('');
const extName = ref('');

// Nhà vận hành thao tác thay tenant khách hàng qua header X-Kallo-Tenant.
const asTenant = <T,>(path: string, init: RequestInit = {}) =>
  apiFetch<T>(path, { ...init, headers: { 'X-Kallo-Tenant': props.tenant!.id } });

async function load() {
  loaded.value = false;
  try {
    const [d, e, t] = await Promise.all([
      asTenant<Did[]>('/pbx/dids'),
      asTenant<Ext[]>('/extensions'),
      apiFetch<{ name: string }[]>('/pbx/trunks'),
    ]);
    // Số hotline tạo sớm nhất đứng đầu: đó là số backend dùng khi khách gọi ra.
    dids.value = (d || []).sort((a, b) => a.created_at.localeCompare(b.created_at));
    exts.value = (e || []).sort((a, b) => a.number.localeCompare(b.number));
    trunks.value = (t || []).map((x) => x.name);
    if (!trunks.value.includes(trunk.value)) trunk.value = trunks.value[0] || '';
  } catch (err) {
    toast.error(errorText(err));
  } finally {
    loaded.value = true;
  }
}

watch(() => props.tenant, async (t) => {
  if (!t) return;
  await nextTick();
  box.value?.showModal();
  dids.value = [];
  exts.value = [];
  await load();
});

function close() {
  box.value?.close();
}

async function run(fn: () => Promise<unknown>) {
  try {
    await fn();
    await load();
  } catch (err) {
    toast.error(errorText(err));
  }
}

const addDid = () => run(async () => {
  await asTenant('/pbx/dids', { method: 'POST', body: JSON.stringify({ number: didNumber.value.trim(), kind: 'hotline', trunk: trunk.value }) });
  didNumber.value = '';
});
const removeDid = (n: string) => run(() => asTenant(`/pbx/dids/${encodeURIComponent(n)}`, { method: 'DELETE' }));
const addExt = () => run(async () => {
  await asTenant('/extensions', { method: 'POST', body: JSON.stringify({ number: extNumber.value.trim(), display_name: extName.value.trim() }) });
  extNumber.value = '';
  extName.value = '';
});
const removeExt = (e: Ext) => run(() => asTenant(`/extensions/${encodeURIComponent(e.id)}`, { method: 'DELETE' }));
</script>
