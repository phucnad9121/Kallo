<template>
  <div class="space-y-6">
    <PageHeader :title="pageTitle" icon="fa-solid fa-network-wired">
      <template v-if="auth.isAdmin && section !== 'routing'" #actions>
        <BaseButton size="sm" icon="fa-solid fa-plus" @click="adding = true">{{ section === 'trunks' ? 'Thêm trunk' : 'Thêm đầu số' }}</BaseButton>
      </template>
    </PageHeader>
    <ReadOnlyNote />

    <SidePanel v-model:open="adding" :title="section === 'trunks' ? 'Thêm SIP Trunk' : 'Thêm đầu số'" v-model:error="formError">
      <form v-if="section === 'trunks'" class="space-y-3.5" @submit.prevent="addTrunk">
        <BaseInput v-model="trunkForm.name" label="Tên Trunk" placeholder="viettel-sip" required />
        <BaseSelect v-model="trunkForm.provider" label="Nhà cung cấp">
          <option v-for="p in PROVIDERS" :key="p" :value="p">{{ p }}</option>
        </BaseSelect>
        <div class="grid grid-cols-3 gap-2">
          <BaseInput v-model="trunkForm.host" label="IP / Host" placeholder="sip.nhamang.vn" class="col-span-2" required />
          <BaseInput v-model="trunkForm.port" label="Cổng" type="number" />
        </div>
        <div class="grid grid-cols-2 gap-2">
          <BaseSelect v-model="trunkForm.auth_mode" label="Xác thực">
            <option value="ip">IP Whitelist</option>
            <option value="register">Tài khoản Register</option>
          </BaseSelect>
          <BaseInput v-model="trunkForm.codecs" label="Codec" />
        </div>
        <div v-if="trunkForm.auth_mode === 'register'" class="grid grid-cols-2 gap-2">
          <BaseInput v-model="trunkForm.username" label="Tài khoản" autocomplete="off" required />
          <BaseInput v-model="trunkForm.password" label="Mật khẩu" type="password" autocomplete="new-password" required />
        </div>
        <BaseButton type="submit" icon="fa-solid fa-plus" class="w-full">Lưu Trunk</BaseButton>
      </form>
      <form v-else class="space-y-3.5" @submit.prevent="addDid">
        <BaseInput v-model="didForm.number" label="Đầu số" placeholder="19001234" required />
        <BaseSelect v-model="didForm.kind" label="Loại">
          <option value="hotline">1900 / 1800</option>
          <option value="fixed">Số cố định</option>
          <option value="mobile">Di động SIP</option>
        </BaseSelect>
        <BaseSelect v-model="didForm.trunk" label="SIP Trunk">
          <option value="" disabled>{{ trunks.length || !loaded ? 'Chọn trunk' : 'Chưa có trunk' }}</option>
          <option v-for="t in trunks" :key="t.name" :value="t.name">{{ t.name }}</option>
        </BaseSelect>
        <p v-if="loaded && !trunks.length" class="text-[13px] text-stone-600">Đầu số phải gắn với một trunk. <RouterLink to="/app/settings?tab=trunks" class="font-semibold text-accent-ink hover:underline">Thêm trunk trước</RouterLink></p>
        <BaseButton type="submit" icon="fa-solid fa-plus" class="w-full" :disabled="!trunks.length">Thêm đầu số</BaseButton>
      </form>
    </SidePanel>

    <!-- SIP Trunks -->
    <div v-if="section === 'trunks'" class="space-y-5">
      <BaseCard title="Danh sách SIP Trunk" icon="fa-solid fa-list" no-padding>
        <table v-if="trunks.length" class="w-full text-sm text-left">
          <thead class="bg-[#FAFAF9] text-xs text-stone-500 uppercase border-b border-stone-100">
            <tr>
              <th class="px-5 py-3">Tên</th>
              <th class="px-5 py-3">Host</th>
              <th class="px-5 py-3">Xác thực</th>
              <th class="px-5 py-3"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-stone-100">
            <tr v-for="t in trunks" :key="t.name">
              <td class="px-5 py-3 font-semibold text-stone-800">{{ t.name }} <span class="font-normal text-stone-400">{{ t.provider }}</span></td>
              <td class="px-5 py-3 font-mono text-stone-700">{{ t.host }}:{{ t.port }}</td>
              <td class="px-5 py-3"><BaseBadge tone="neutral">{{ t.auth_mode === 'ip' ? 'IP' : 'Register' }}</BaseBadge></td>
              <td class="px-5 py-3 text-right">
                <BaseButton v-if="auth.isAdmin" variant="danger" size="sm" icon="fa-solid fa-trash" aria-label="Xóa" title="Xóa" @click="remove(`/pbx/trunks/${t.name}`, `Xóa trunk ${t.name}?`, 'Trunk còn gắn với đầu số hoặc định tuyến ra thì phải gỡ ở đó trước.', 'Xóa trunk')" />
              </td>
            </tr>
          </tbody>
        </table>
        <LoadState v-else-if="!loaded" :error="error" :loading="loading" @retry="load" />
        <EmptyState v-else icon="fa-solid fa-tower-cell" title="Chưa có SIP Trunk" description="Trunk nối tổng đài với nhà mạng để gọi ra và nhận cuộc gọi từ số ngoài.">
          <template v-if="auth.isAdmin" #action><BaseButton size="sm" icon="fa-solid fa-plus" @click="adding = true">Thêm trunk</BaseButton></template>
        </EmptyState>
      </BaseCard>
      <BaseCard v-if="trunks.length" title="pjsip.conf sinh ra" icon="fa-solid fa-code">
        <pre class="text-xs font-mono bg-stone-100 border border-stone-200 text-stone-700 p-4 rounded-2xl overflow-auto max-h-80">{{ preview.pjsip }}</pre>
      </BaseCard>
    </div>

    <!-- Đầu số DID -->
    <BaseCard v-else-if="section === 'dids'" title="Danh sách đầu số" icon="fa-solid fa-list" no-padding>
      <table v-if="dids.length" class="w-full text-sm text-left">
        <thead class="bg-[#FAFAF9] text-xs text-stone-500 uppercase border-b border-stone-100">
          <tr>
            <th class="px-5 py-3">Đầu số</th>
            <th class="px-5 py-3">Loại</th>
            <th class="px-5 py-3">Trunk</th>
            <th class="px-5 py-3">Định tuyến vào</th>
            <th class="px-5 py-3"></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-stone-100">
          <tr v-for="d in dids" :key="d.number">
            <td class="px-5 py-3 font-mono font-bold text-stone-800">{{ d.number }}</td>
            <td class="px-5 py-3"><BaseBadge tone="neutral">{{ KIND_LABEL[d.kind] }}</BaseBadge></td>
            <td class="px-5 py-3 font-mono text-stone-600">{{ d.trunk }}</td>
            <td class="px-5 py-3 text-stone-600">{{ inboundLabel(d.number) }}</td>
            <td class="px-5 py-3 text-right">
              <BaseButton v-if="auth.isAdmin" variant="danger" size="sm" icon="fa-solid fa-trash" aria-label="Xóa" title="Xóa" @click="remove(`/pbx/dids/${d.number}`, `Xóa đầu số ${d.number}?`, 'Định tuyến vào của đầu số này cũng bị xóa. Khách gọi vào số này sẽ không gặp ai.', 'Xóa đầu số')" />
            </td>
          </tr>
        </tbody>
      </table>
      <LoadState v-else-if="!loaded" :error="error" :loading="loading" @retry="load" />
      <EmptyState v-else icon="fa-solid fa-hashtag" :title="trunks.length ? 'Chưa có đầu số' : 'Cần thêm SIP Trunk trước'">
        <template v-if="auth.isAdmin" #action>
          <BaseButton v-if="trunks.length" size="sm" icon="fa-solid fa-plus" @click="adding = true">Thêm đầu số</BaseButton>
          <RouterLink v-else to="/app/settings?tab=trunks" class="text-sm font-semibold text-accent-ink hover:underline">Thêm trunk</RouterLink>
        </template>
      </EmptyState>
    </BaseCard>

    <!-- Định tuyến vào / ra -->
    <BaseCard v-else-if="!loaded" title="Định tuyến" icon="fa-solid fa-route">
      <LoadState :error="error" :loading="loading" @retry="load" />
    </BaseCard>
    <template v-else>
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
        <BaseCard title="Định tuyến vào" icon="fa-solid fa-arrow-right-to-bracket">
          <div class="space-y-3">
            <div v-for="r in inbound" :key="r.did" class="p-3.5 rounded-2xl bg-[#FAFAF9] border border-stone-200/80 flex items-center justify-between gap-2 text-sm">
              <span class="font-mono font-bold text-stone-800">{{ r.did }}</span>
              <span class="flex-1 text-stone-600"><i class="fa-solid fa-angle-right text-xs mx-2"></i>{{ TARGET_LABEL[r.target_type] }} {{ r.target }}</span>
              <BaseButton v-if="auth.isAdmin" variant="danger" size="sm" icon="fa-solid fa-xmark" aria-label="Xóa" title="Xóa" @click="remove(`/pbx/routes/inbound/${r.did}`, `Xóa định tuyến của số ${r.did}?`, 'Khách gọi vào số này sẽ không được chuyển tới đâu.', 'Xóa định tuyến')" />
            </div>
            <p v-if="!inbound.length && !auth.isAdmin" class="text-sm text-stone-500">Chưa có định tuyến vào.</p>
            <form v-if="auth.isAdmin" class="grid grid-cols-2 gap-2 pt-2 border-t border-stone-100" @submit.prevent="addInbound">
              <BaseSelect v-model="inForm.did" label="Đầu số">
                <option value="" disabled>{{ dids.length ? 'Chọn đầu số' : 'Chưa có đầu số' }}</option>
                <option v-for="d in dids" :key="d.number" :value="d.number">{{ d.number }}</option>
              </BaseSelect>
              <BaseSelect v-model="inForm.target_type" label="Chuyển tới">
                <option value="queue">Hàng đợi</option>
                <option value="extension">Máy nhánh</option>
                <option value="ringgroup">Nhóm đổ chuông</option>
                <option value="ivr">IVR lời chào</option>
              </BaseSelect>
              <BaseSelect v-if="inForm.target_type === 'queue'" v-model="inForm.target" label="Hàng đợi" class="col-span-2">
                <option value="" disabled>{{ queues.length ? 'Chọn hàng đợi' : 'Chưa có hàng đợi' }}</option>
                <option v-for="q in queues" :key="q.id" :value="q.name">{{ q.name }}</option>
              </BaseSelect>
              <BaseSelect v-else-if="inForm.target_type === 'extension'" v-model="inForm.target" label="Máy nhánh" class="col-span-2">
                <option value="" disabled>{{ extensions.length ? 'Chọn máy nhánh' : 'Chưa có máy nhánh' }}</option>
                <option v-for="e in extensions" :key="e.id" :value="e.number">{{ e.number }} {{ e.display_name }}</option>
              </BaseSelect>
              <BaseSelect v-else-if="inForm.target_type === 'ringgroup'" v-model="inForm.target" label="Nhóm đổ chuông" class="col-span-2">
                <option value="" disabled>{{ ringGroups.length ? 'Chọn nhóm đổ chuông' : 'Chưa có nhóm đổ chuông' }}</option>
                <option v-for="g in ringGroups" :key="g.number" :value="g.number">{{ g.number }} {{ g.name }}</option>
              </BaseSelect>
              <p v-else class="col-span-2 text-xs text-stone-500">Khách nghe lời chào IVR của doanh nghiệp (Cài đặt &gt; Lời chào IVR), bấm 1 vào hàng đợi sales.</p>
              <p v-if="!dids.length" class="col-span-2 text-[13px] text-stone-600">Chưa có đầu số để định tuyến. <RouterLink to="/app/settings?tab=dids" class="font-semibold text-accent-ink hover:underline">Thêm đầu số</RouterLink></p>
              <p v-else-if="missingTarget" class="col-span-2 text-[13px] text-stone-600">{{ missingTarget.text }} <RouterLink :to="`/app/settings?tab=${missingTarget.tab}`" class="font-semibold text-accent-ink hover:underline">{{ missingTarget.action }}</RouterLink></p>
              <BaseButton type="submit" size="sm" icon="fa-solid fa-plus" class="col-span-2" :disabled="!dids.length">Lưu định tuyến</BaseButton>
            </form>
          </div>
        </BaseCard>

        <BaseCard title="Định tuyến ra" icon="fa-solid fa-arrow-right-from-bracket">
          <div class="space-y-3">
            <div v-for="r in outbound" :key="r.id" class="p-3.5 rounded-2xl bg-[#FAFAF9] border border-stone-200/80 flex items-center justify-between gap-2 text-sm">
              <span class="font-mono font-bold text-stone-800">_{{ r.prefix }}</span>
              <span class="flex-1 text-stone-600"><i class="fa-solid fa-angle-right text-xs mx-2"></i>{{ r.trunk }}<span v-if="r.caller_id" class="font-mono"> · {{ r.caller_id }}</span></span>
              <BaseButton v-if="auth.isAdmin" variant="danger" size="sm" icon="fa-solid fa-xmark" aria-label="Xóa" title="Xóa" @click="remove(`/pbx/routes/outbound/${r.id}`, `Xóa định tuyến ra ${r.prefix}?`, 'Các số khớp mẫu này sẽ không gọi ra được.', 'Xóa định tuyến')" />
            </div>
            <p v-if="!outbound.length && !auth.isAdmin" class="text-sm text-stone-500">Chưa có định tuyến ra.</p>
            <form v-if="auth.isAdmin" class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-stone-100" @submit.prevent="addOutbound">
              <BaseInput v-model="outForm.prefix" label="Mẫu số" placeholder="09X." required />
              <BaseSelect v-model="outForm.trunk" label="Trunk">
                <option value="" disabled>{{ trunks.length ? 'Chọn trunk' : 'Chưa có trunk' }}</option>
                <option v-for="t in trunks" :key="t.name" :value="t.name">{{ t.name }}</option>
              </BaseSelect>
              <BaseSelect v-model="outForm.caller_id" label="Caller ID">
                <option value="">Mặc định</option>
                <option v-for="d in dids" :key="d.number" :value="d.number">{{ d.number }}</option>
              </BaseSelect>
              <p v-if="!trunks.length" class="sm:col-span-3 text-[13px] text-stone-600">Gọi ra ngoài cần một trunk. <RouterLink to="/app/settings?tab=trunks" class="font-semibold text-accent-ink hover:underline">Thêm trunk</RouterLink></p>
              <BaseButton type="submit" size="sm" icon="fa-solid fa-plus" class="sm:col-span-3" :disabled="!trunks.length">Lưu định tuyến</BaseButton>
            </form>
          </div>
        </BaseCard>
      </div>
      <BaseCard v-if="inbound.length || outbound.length" title="Dialplan sinh ra" icon="fa-solid fa-code">
        <pre class="text-xs font-mono bg-stone-100 border border-stone-200 text-stone-700 p-4 rounded-2xl overflow-auto max-h-80">{{ preview.extensions }}</pre>
      </BaseCard>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useConfirm } from '../../composables/useConfirm';
import { RouterLink } from 'vue-router';
import { api, apiFetch } from '../../api/client';
import { useToast } from '../../composables/useToast';
import { useAuthStore } from '../../stores/auth';
import ReadOnlyNote from '../../components/ui/ReadOnlyNote.vue';
import PageHeader from '../../components/ui/PageHeader.vue';
import BaseCard from '../../components/ui/BaseCard.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseBadge from '../../components/ui/BaseBadge.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';
import SidePanel from '../../components/ui/SidePanel.vue';
import EmptyState from '../../components/ui/EmptyState.vue';
import LoadState from '../../components/ui/LoadState.vue';
import { useLoad } from '../../composables/useLoad';

interface Trunk { name: string; provider: string; host: string; port: number; auth_mode: 'ip' | 'register'; codecs: string }
interface Did { number: string; kind: 'hotline' | 'fixed' | 'mobile'; trunk: string }
interface Inbound { did: string; target_type: 'queue' | 'extension' | 'ringgroup' | 'ivr'; target: string }
interface Outbound { id: string; prefix: string; trunk: string; caller_id: string }

const props = defineProps<{ section: 'trunks' | 'dids' | 'routing' }>();
const auth = useAuthStore();
const toast = useToast();
const adding = ref(false);
const formError = ref('');
watch(() => props.section, () => { adding.value = false; });

const PROVIDERS = ['Viettel', 'VNPT', 'FPT Telecom', 'CMC Telecom', 'Khác'];
const KIND_LABEL: Record<Did['kind'], string> = { hotline: '1900 / 1800', fixed: 'Cố định', mobile: 'Di động SIP' };
const TARGET_LABEL: Record<Inbound['target_type'], string> = { queue: 'Hàng đợi', extension: 'Máy nhánh', ringgroup: 'Nhóm đổ chuông', ivr: 'IVR' };

// Thông báo lỗi tiếng Việt cho các lỗi kiểm tra từ backend
const ERROR_VI: Record<string, string> = {
  'trunk already exists': 'Tên Trunk đã tồn tại',
  'trunk not found': 'Không tìm thấy Trunk',
  'trunk is used by a DID or outbound route': 'Trunk đang được đầu số hoặc định tuyến ra sử dụng',
  'did already exists': 'Đầu số đã tồn tại',
  'did not found': 'Không tìm thấy đầu số',
  'ring group not found': 'Không tìm thấy nhóm đổ chuông',
  'target is invalid': 'Đích chuyển cuộc gọi không hợp lệ',
  'prefix already routed': 'Mẫu số này đã có định tuyến',
  'number is invalid': 'Đầu số không hợp lệ',
  'prefix is invalid': 'Mẫu số chỉ gồm chữ số và X, Z, N, .',
  'host is invalid': 'Host không hợp lệ',
  'name must be 2-32 chars of a-z, 0-9, - or _': 'Tên Trunk gồm 2-32 ký tự a-z, 0-9, - hoặc _',
};

const pageTitle = computed(() =>
  props.section === 'trunks' ? 'SIP Trunk' : props.section === 'dids' ? 'Đầu số Hotline' : 'Định tuyến Vào / Ra',
);

const trunks = ref<Trunk[]>([]);
const dids = ref<Did[]>([]);
const inbound = ref<Inbound[]>([]);
const outbound = ref<Outbound[]>([]);
const queues = ref<{ id: string; name: string }[]>([]);
const extensions = ref<{ id: string; number: string; display_name: string }[]>([]);
const ringGroups = ref<{ number: string; name: string }[]>([]);
const preview = reactive({ pjsip: '', extensions: '' });

const trunkForm = reactive({ name: '', provider: 'Viettel', host: '', port: '5060', auth_mode: 'ip', codecs: 'ulaw,alaw', username: '', password: '' });
const didForm = reactive({ number: '', kind: 'hotline', trunk: '' });
const inForm = reactive({ did: '', target_type: 'queue' as Inbound['target_type'], target: '' });
const outForm = reactive({ prefix: '', trunk: '', caller_id: '' });

// Đích đang chọn chưa có mục nào thì chỉ luôn chỗ tạo.
const missingTarget = computed(() => {
  if (inForm.target_type === 'queue' && !queues.value.length) return { text: 'Chưa có hàng đợi nào.', action: 'Tạo hàng đợi', tab: 'queues' };
  if (inForm.target_type === 'extension' && !extensions.value.length) return { text: 'Chưa có máy nhánh nào.', action: 'Tạo máy nhánh', tab: 'extensions' };
  if (inForm.target_type === 'ringgroup' && !ringGroups.value.length) return { text: 'Chưa có nhóm đổ chuông nào.', action: 'Tạo nhóm đổ chuông', tab: 'ring-groups' };
  return null;
});

watch(() => inForm.target_type, (t) => (inForm.target = t === 'ivr' ? 'main' : ''));

function inboundLabel(num: string) {
  const r = inbound.value.find((i) => i.did === num);
  return r ? `${TARGET_LABEL[r.target_type]} ${r.target}` : 'Chưa định tuyến';
}

function errMsg(e: unknown) {
  const raw = e instanceof Error ? e.message : String(e);
  const m = raw.match(/"error"\s*:\s*"([^"]+)"/);
  const key = m ? m[1] : raw;
  return ERROR_VI[key] || key;
}

const { loading, loaded, error, load } = useLoad(async () => {
  const [t, d, i, o, p, q, x, g] = await Promise.all([
    apiFetch<Trunk[]>('/pbx/trunks'),
    apiFetch<Did[]>('/pbx/dids'),
    apiFetch<Inbound[]>('/pbx/routes/inbound'),
    apiFetch<Outbound[]>('/pbx/routes/outbound'),
    // Bản xem trước chỉ để tham khảo: lỗi thì hiện rõ trong khung, không chặn cả trang.
    apiFetch<{ pjsip: string; extensions: string }>('/pbx/config-preview').catch(() => ({ pjsip: 'Không tải được bản xem trước.', extensions: 'Không tải được bản xem trước.' })),
    api.listQueues<{ id: string; name: string }[]>(),
    api.listExtensions<{ id: string; number: string; display_name: string }[]>(),
    apiFetch<{ number: string; name: string }[]>('/pbx/ring-groups'),
  ]);
  ringGroups.value = g || [];
  trunks.value = t || [];
  dids.value = d || [];
  inbound.value = i || [];
  outbound.value = o || [];
  Object.assign(preview, p);
  queues.value = q || [];
  extensions.value = x || [];
  // Chọn sẵn giá trị đầu tiên cho các ô chọn
  didForm.trunk ||= trunks.value[0]?.name || '';
  outForm.trunk ||= trunks.value[0]?.name || '';
  inForm.did ||= dids.value[0]?.number || '';
});

async function send(path: string, method: string, body?: object, ok?: string) {
  formError.value = '';
  try {
    await apiFetch(path, { method, body: body ? JSON.stringify(body) : undefined });
    if (ok) toast.success(ok);
    await load();
    return true;
  } catch (e) {
    if (adding.value) formError.value = errMsg(e);
    else toast.error(errMsg(e));
    return false;
  }
}

async function addTrunk() {
  const body = { ...trunkForm, port: Number(trunkForm.port) || 5060 };
  if (await send('/pbx/trunks', 'POST', body, 'Đã lưu SIP Trunk')) {
    Object.assign(trunkForm, { name: '', host: '', username: '', password: '' });
    adding.value = false;
  }
}
async function addDid() {
  if (await send('/pbx/dids', 'POST', didForm, 'Đã thêm đầu số')) {
    didForm.number = '';
    adding.value = false;
  }
}
async function addInbound() {
  if (!inForm.target) return void toast.warning('Chọn đích chuyển cuộc gọi');
  await send('/pbx/routes/inbound', 'PUT', inForm, 'Đã lưu định tuyến vào');
}
async function addOutbound() {
  if (await send('/pbx/routes/outbound', 'POST', outForm, 'Đã lưu định tuyến ra')) outForm.prefix = '';
}
const { confirm } = useConfirm();
async function remove(path: string, title: string, message: string, action: string) {
  if (await confirm({ title, message, action, danger: true })) await send(path, 'DELETE');
}

onMounted(load);
</script>
