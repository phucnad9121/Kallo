<template>
  <dialog
    ref="box"
    aria-labelledby="tenant-setup-title"
    class="m-auto w-[calc(100vw-2rem)] max-w-xl rounded-3xl border border-stone-200 bg-white p-0 text-stone-900 shadow-xl backdrop:bg-stone-900/30"
    @click.self="close"
    @close="onClosed"
  >
    <header class="flex items-start justify-between gap-4 border-b border-stone-100 px-6 py-5">
      <div class="min-w-0">
        <h2 id="tenant-setup-title" class="truncate text-lg font-semibold">{{ tenant?.name }}</h2>
        <p class="mt-0.5 text-sm text-stone-500">
          <template v-if="!fromCRM"><span class="font-mono">{{ tenant?.id }}</span> · tạo tay, chưa nối CRM</template>
          <template v-else-if="doneCount === 3"><i class="fa-solid fa-circle-check mr-1 text-green-500"></i>Đã sẵn sàng gọi điện</template>
          <template v-else>Hoàn thành {{ doneCount }}/3 bước để khách gọi được</template>
        </p>
      </div>
      <button type="button" class="h-8 w-8 shrink-0 rounded-full text-stone-400 hover:bg-stone-100 hover:text-stone-700" aria-label="Đóng" @click="close">
        <i class="fa-solid fa-xmark"></i>
      </button>
    </header>

    <!-- Tenant gõ mã tay: số nạp vào đây CRM không thấy, nên không cho nạp. -->
    <div v-if="!fromCRM" class="px-6 py-5">
      <p class="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
        <i class="fa-solid fa-triangle-exclamation mr-1"></i>Không workspace CRM nào dùng mã này, nên không nạp số hay máy nhánh vào đây.
        Khách mở trang tổng đài trong CRM thì doanh nghiệp đúng sẽ tự hiện trong danh sách.
      </p>
    </div>
    <ol v-else class="max-h-[70vh] space-y-1 overflow-auto px-6 py-4">
      <!-- Bước 1: số đầu tiên thêm vào là số hiện khi khách gọi ra. -->
      <li class="flex gap-4 py-3">
        <StepMark :n="1" :done="dids.length > 0" />
        <div class="min-w-0 flex-1">
          <h3 class="font-semibold text-stone-800">Thêm số điện thoại</h3>
          <p class="text-sm text-stone-500">Số khách hàng đã đăng ký. Số đầu tiên dùng để gọi ra.</p>
          <ul v-if="dids.length" class="mt-3 space-y-2">
            <li v-for="(d, i) in dids" :key="d.number" class="flex items-center gap-3 rounded-2xl bg-[#F5F5F4] px-4 py-2.5 text-sm">
              <i class="fa-solid fa-phone text-xs text-stone-400"></i>
              <span class="flex-1 font-mono text-stone-800">{{ d.number }}</span>
              <BaseBadge v-if="i === 0" tone="success">Gọi ra</BaseBadge>
              <span v-else class="text-xs text-stone-500">Nhận cuộc gọi</span>
              <button type="button" class="h-7 w-7 rounded-full text-stone-400 hover:bg-white hover:text-red-600" :aria-label="`Gỡ số ${d.number}`" @click="removeDid(d.number)">
                <i class="fa-solid fa-trash text-xs"></i>
              </button>
            </li>
          </ul>
          <p v-if="loaded && !trunks.length" class="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <i class="fa-solid fa-triangle-exclamation mr-1"></i>Chưa có đường trunk nào. Tạo trunk ở tab Trunk trước khi thêm số.
          </p>
          <form v-else class="mt-3 flex gap-2" @submit.prevent="addDid">
            <div class="flex-1"><BaseInput v-model="didNumber" placeholder="Ví dụ 02471001000" inputmode="numeric" aria-label="Số điện thoại" /></div>
            <BaseSelect v-if="trunks.length > 1" v-model="trunk" aria-label="Đường trunk"><option v-for="t in trunks" :key="t" :value="t">{{ t }}</option></BaseSelect>
            <BaseButton type="submit" icon="fa-solid fa-plus" :disabled="!didNumber.trim() || !trunk">Thêm số</BaseButton>
          </form>
        </div>
      </li>

      <!-- Bước 2: khách tự gán máy nhánh cho nhân viên bên CRM. -->
      <li class="flex gap-4 py-3">
        <StepMark :n="2" :done="exts.length > 0" />
        <div class="min-w-0 flex-1">
          <h3 class="font-semibold text-stone-800">Tạo máy nhánh</h3>
          <p class="text-sm text-stone-500">Mỗi nhân viên gọi điện cần một máy nhánh. Khách tự chọn nhân viên cho từng máy trong CRM.</p>
          <ul v-if="exts.length" class="mt-3 space-y-2">
            <li v-for="e in exts" :key="e.id" class="flex items-center gap-3 rounded-2xl bg-[#F5F5F4] px-4 py-2.5 text-sm">
              <i class="fa-solid fa-headset text-xs text-stone-400"></i>
              <span class="font-mono font-semibold text-stone-800">{{ e.number }}</span>
              <span class="flex-1 truncate text-stone-600">{{ e.display_name }}</span>
              <button type="button" class="h-7 w-7 rounded-full text-stone-400 hover:bg-white hover:text-red-600" :aria-label="`Xoá máy nhánh ${e.number}`" @click="removeExt(e)">
                <i class="fa-solid fa-trash text-xs"></i>
              </button>
            </li>
          </ul>
          <form class="mt-3 flex gap-2" @submit.prevent="addExt">
            <div class="w-28"><BaseInput v-model="extNumber" :placeholder="nextExt" inputmode="numeric" aria-label="Số máy nhánh" /></div>
            <div class="flex-1"><BaseInput v-model="extName" placeholder="Tên nhân viên (không bắt buộc)" aria-label="Tên hiển thị" /></div>
            <BaseButton type="submit" icon="fa-solid fa-plus">Thêm</BaseButton>
          </form>
        </div>
      </li>

      <!-- Bước 3: CRM tự đăng ký webhook khi khách mở trang tổng đài, nên có webhook là đã kết nối. -->
      <li class="flex gap-4 py-3">
        <StepMark :n="3" :done="crmConnected" />
        <div class="min-w-0 flex-1">
          <h3 class="font-semibold text-stone-800">Khách mở CRM để kết nối</h3>
          <p v-if="crmConnected" class="text-sm text-stone-500">CRM đã kết nối. Cuộc gọi và ghi âm tự chuyển về CRM.</p>
          <p v-else class="text-sm text-stone-500">Báo khách vào CRM, mục <b class="font-medium text-stone-700">Cài đặt → Tổng đài</b>, bấm <b class="font-medium text-stone-700">Kiểm tra lại</b>, rồi gán máy nhánh cho nhân viên.</p>
          <BaseButton v-if="!crmConnected" variant="secondary" size="sm" icon="fa-solid fa-rotate" class="mt-3" @click="load">Kiểm tra lại</BaseButton>
        </div>
      </li>
    </ol>

    <!-- Xoá hẳn doanh nghiệp: phải gõ lại mã để không xoá nhầm bằng một cú bấm. -->
    <footer class="border-t border-stone-100 px-6 py-4">
      <button v-if="!deleting" type="button" class="text-sm font-medium text-stone-500 hover:text-red-600" @click="deleting = true">
        <i class="fa-solid fa-trash mr-1.5 text-xs"></i>Xoá doanh nghiệp
      </button>
      <form v-else class="space-y-3" @submit.prevent="removeTenant">
        <p class="text-sm text-stone-600">
          Xoá hẳn số, máy nhánh, lịch sử cuộc gọi và tài khoản của <b class="font-semibold text-stone-800">{{ tenant?.name }}</b>. Không khôi phục được.
          Gõ <span class="rounded bg-[#F5F5F4] px-1.5 py-0.5 font-mono text-stone-800">{{ tenant?.id }}</span> để xác nhận.
        </p>
        <div class="flex gap-2">
          <div class="flex-1"><BaseInput v-model="confirmId" :placeholder="tenant?.id" autocomplete="off" aria-label="Mã doanh nghiệp để xác nhận" /></div>
          <BaseButton type="button" variant="secondary" @click="deleting = false; confirmId = ''">Huỷ</BaseButton>
          <BaseButton type="submit" variant="danger" icon="fa-solid fa-trash" :disabled="confirmId.trim() !== tenant?.id">Xoá</BaseButton>
        </div>
      </form>
    </footer>
  </dialog>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, nextTick, ref, watch } from 'vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';
import BaseBadge from '../../components/ui/BaseBadge.vue';
import { apiFetch, errorText } from '../../api/client';
import { useToast } from '../../composables/useToast';
import { useConfirm } from '../../composables/useConfirm';

type Did = { number: string; kind: string; created_at: string };
type Ext = { id: string; number: string; display_name: string };

// Vòng số thứ tự bước, thành dấu tích xanh khi bước đã xong.
const StepMark = defineComponent({
  props: { n: { type: Number, required: true }, done: Boolean },
  setup: (p) => () => h('span', {
    class: ['mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
      p.done ? 'bg-accent text-white' : 'border border-stone-300 text-stone-500'],
  }, p.done ? [h('i', { class: 'fa-solid fa-check text-xs' })] : String(p.n)),
});

const props = defineProps<{ tenant: { id: string; name: string; source?: string } | null }>();
const emit = defineEmits<{ closed: []; deleted: [] }>();
const toast = useToast();
const { confirm } = useConfirm();
const box = ref<HTMLDialogElement>();
const dids = ref<Did[]>([]);
const exts = ref<Ext[]>([]);
const trunks = ref<string[]>([]);
const trunk = ref('');
const crmConnected = ref(false);
const loaded = ref(false);
const didNumber = ref('');
const extNumber = ref('');
const extName = ref('');
const deleting = ref(false);
const confirmId = ref('');
// Đang tạm đóng hộp để hiện hộp xác nhận (hộp xác nhận nằm dưới lớp <dialog>).
let asking = false;

// Chỉ tenant CRM đã đăng ký mới nạp số: mã của nó khớp chắc chắn với workspace bên CRM.
const fromCRM = computed(() => props.tenant?.source === 'crm');
const doneCount = computed(() => [dids.value.length > 0, exts.value.length > 0, crmConnected.value].filter(Boolean).length);
// Gợi ý số máy nhánh kế tiếp, bắt đầu từ 101.
const nextExt = computed(() => String(Math.max(100, ...exts.value.map((e) => Number(e.number) || 0)) + 1));

// Nhà vận hành thao tác thay tenant khách hàng qua header X-Kallo-Tenant.
const asTenant = <T,>(path: string, init: RequestInit = {}) =>
  apiFetch<T>(path, { ...init, headers: { 'X-Kallo-Tenant': props.tenant!.id } });

async function load() {
  try {
    const [d, e, t, w] = await Promise.all([
      asTenant<Did[]>('/pbx/dids'),
      asTenant<Ext[]>('/extensions'),
      apiFetch<{ name: string }[]>('/pbx/trunks'),
      asTenant<{ items: unknown[] }>('/integration/webhooks').catch(() => null),
    ]);
    // Số hotline tạo sớm nhất đứng đầu: đó là số backend dùng khi khách gọi ra.
    dids.value = (d || []).sort((a, b) => a.created_at.localeCompare(b.created_at));
    exts.value = (e || []).sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));
    trunks.value = (t || []).map((x) => x.name);
    crmConnected.value = !!w?.items?.length;
    if (!trunks.value.includes(trunk.value)) trunk.value = trunks.value[0] || '';
  } catch (err) {
    toast.error(errorText(err));
  } finally {
    loaded.value = true;
  }
}

watch(() => props.tenant, async (t) => {
  if (!t) return;
  dids.value = [];
  exts.value = [];
  crmConnected.value = false;
  loaded.value = false;
  deleting.value = false;
  confirmId.value = '';
  await nextTick();
  box.value?.showModal();
  if (fromCRM.value) await load();
});

function close() {
  box.value?.close();
}
function onClosed() {
  if (!asking) emit('closed');
}

async function ask(title: string, message: string, action: string) {
  asking = true;
  close();
  const ok = await confirm({ title, message, action, danger: true });
  box.value?.showModal();
  asking = false;
  return ok;
}

async function run(fn: () => Promise<unknown>, done?: string) {
  try {
    await fn();
    if (done) toast.success(done);
    await load();
  } catch (err) {
    toast.error(errorText(err));
  }
}

const addDid = () => run(async () => {
  await asTenant('/pbx/dids', { method: 'POST', body: JSON.stringify({ number: didNumber.value.trim(), kind: 'hotline', trunk: trunk.value }) });
  didNumber.value = '';
}, 'Đã thêm số');
async function removeDid(n: string) {
  if (await ask(`Gỡ số ${n}?`, 'Khách sẽ không gọi đi hay nhận cuộc gọi bằng số này nữa.', 'Gỡ số')) {
    await run(() => asTenant(`/pbx/dids/${encodeURIComponent(n)}`, { method: 'DELETE' }), 'Đã gỡ số');
  }
}
const addExt = () => run(async () => {
  const number = extNumber.value.trim() || nextExt.value;
  await asTenant('/extensions', { method: 'POST', body: JSON.stringify({ number, display_name: extName.value.trim() || `Máy ${number}` }) });
  extNumber.value = '';
  extName.value = '';
}, 'Đã thêm máy nhánh');
async function removeExt(e: Ext) {
  if (await ask(`Xoá máy nhánh ${e.number}?`, 'Nhân viên đang dùng máy này sẽ không gọi được nữa.', 'Xoá máy nhánh')) {
    await run(() => asTenant(`/extensions/${encodeURIComponent(e.id)}`, { method: 'DELETE' }), 'Đã xoá máy nhánh');
  }
}

async function removeTenant() {
  const t = props.tenant!;
  try {
    await apiFetch(`/tenants/${encodeURIComponent(t.id)}`, { method: 'DELETE', body: JSON.stringify({ confirm: confirmId.value.trim() }) });
    toast.success(`Đã xoá ${t.name}`);
    emit('deleted');
    close();
  } catch (err) {
    toast.error(errorText(err));
  }
}
</script>
