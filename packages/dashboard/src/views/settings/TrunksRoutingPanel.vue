<template>
  <div class="space-y-6">
    <PageHeader
      :title="pageTitle"
      :subtitle="pageSubtitle"
      icon="fa-solid fa-network-wired"
    />

    <!-- 1. SIP Trunks -->
    <template v-if="section === 'trunks'">
      <div class="grid gap-6 lg:grid-cols-12 items-start">
        <div class="lg:col-span-5">
          <BaseCard title="Khai báo đường truyền SIP Trunk" subtitle="Kết nối nhà mạng Viettel, VNPT, FPT, CMC..." icon="fa-solid fa-tower-cell">
            <form @submit.prevent="addTrunk" class="space-y-3.5">
              <BaseInput v-model="trunkForm.name" label="Tên Trunk" placeholder="viettel-sip" icon="fa-solid fa-tag" required />
              <BaseSelect v-model="trunkForm.provider" label="Nhà cung cấp" icon="fa-solid fa-building">
                <option value="Viettel">Viettel</option>
                <option value="VNPT">VNPT</option>
                <option value="FPT">FPT Telecom</option>
                <option value="CMC">CMC Telecom</option>
                <option value="Khác">Nhà mạng khác</option>
              </BaseSelect>
              <div class="grid grid-cols-3 gap-2">
                <BaseInput v-model="trunkForm.host" label="IP / Host" placeholder="sip.viettel.vn" class="col-span-2" required />
                <BaseInput v-model="trunkForm.port" label="Cổng" placeholder="5060" />
              </div>
              <div class="grid grid-cols-2 gap-2">
                <BaseSelect v-model="trunkForm.authMode" label="Xác thực">
                  <option value="ip">IP Whitelist</option>
                  <option value="register">Tài khoản Register</option>
                </BaseSelect>
                <BaseInput v-model="trunkForm.codecs" label="Codec" placeholder="ulaw,alaw,opus" />
              </div>
              <BaseButton type="submit" icon="fa-solid fa-plus" class="w-full">Lưu đường truyền</BaseButton>
            </form>
          </BaseCard>
        </div>

        <div class="lg:col-span-7 space-y-5">
          <BaseCard title="Danh sách SIP Trunks" :subtitle="`${trunks.length} đường truyền đã khai báo`" icon="fa-solid fa-list" no-padding>
            <div class="overflow-x-auto">
              <table class="w-full text-xs text-left">
                <thead class="bg-[#FAFAF9] text-stone-500 uppercase border-b border-stone-100">
                  <tr>
                    <th class="px-5 py-3">Tên / Nhà mạng</th>
                    <th class="px-5 py-3">Host:Port</th>
                    <th class="px-5 py-3">Xác thực</th>
                    <th class="px-5 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-stone-100">
                  <tr v-for="t in trunks" :key="t.id" class="hover:bg-stone-50/70">
                    <td class="px-5 py-3">
                      <div class="font-semibold text-[#0A0A0A]">{{ t.name }}</div>
                      <div class="text-[11px] text-stone-400">{{ t.provider }} · {{ t.codecs }}</div>
                    </td>
                    <td class="px-5 py-3 font-mono text-stone-700">{{ t.host }}:{{ t.port }}</td>
                    <td class="px-5 py-3"><BaseBadge tone="neutral">{{ t.authMode === 'ip' ? 'IP' : 'Register' }}</BaseBadge></td>
                    <td class="px-5 py-3 text-right">
                      <BaseButton variant="danger" size="sm" icon="fa-solid fa-trash" @click="removeTrunk(t.id)" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </BaseCard>

          <BaseCard title="Cấu hình PJSIP gợi ý (pjsip.conf)" icon="fa-solid fa-code">
            <pre class="text-[11px] font-mono bg-[#0A0A0A] text-stone-200 p-4 rounded-2xl overflow-auto leading-relaxed">{{ pjsipPreview }}</pre>
          </BaseCard>
        </div>
      </div>
    </template>

    <!-- 2. DIDs / Phone Numbers -->
    <template v-else-if="section === 'dids'">
      <div class="grid gap-6 lg:grid-cols-12 items-start">
        <div class="lg:col-span-4">
          <BaseCard title="Gắn đầu số Hotline (DID)" icon="fa-solid fa-phone-plus">
            <form @submit.prevent="addDid" class="space-y-3.5">
              <BaseInput v-model="didForm.number" label="Đầu số Hotline" placeholder="19001234 / 0247300xxxx" icon="fa-solid fa-hashtag" required />
              <BaseSelect v-model="didForm.type" label="Loại đầu số">
                <option value="1900">1900 / 1800</option>
                <option value="Cố định">Số cố định (024/028)</option>
                <option value="Di động SIP">Di động SIP / Brandname</option>
              </BaseSelect>
              <BaseInput v-model="didForm.trunk" label="Đường truyền gắn kèm" placeholder="viettel-sip" />
              <BaseButton type="submit" icon="fa-solid fa-plus" class="w-full">Thêm đầu số</BaseButton>
            </form>
          </BaseCard>
        </div>

        <div class="lg:col-span-8">
          <BaseCard title="Danh sách đầu số Hotline (DIDs)" icon="fa-solid fa-list" no-padding>
            <table class="w-full text-xs text-left">
              <thead class="bg-[#FAFAF9] text-stone-500 uppercase border-b border-stone-100">
                <tr>
                  <th class="px-5 py-3">Đầu số</th>
                  <th class="px-5 py-3">Loại</th>
                  <th class="px-5 py-3">Trunk</th>
                  <th class="px-5 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-stone-100">
                <tr v-for="d in dids" :key="d.number" class="hover:bg-stone-50/70">
                  <td class="px-5 py-3 font-mono font-bold text-[#0A0A0A]">{{ d.number }}</td>
                  <td class="px-5 py-3"><BaseBadge tone="neutral">{{ d.type }}</BaseBadge></td>
                  <td class="px-5 py-3 font-mono text-stone-600">{{ d.trunk }}</td>
                  <td class="px-5 py-3 text-right">
                    <BaseButton variant="danger" size="sm" icon="fa-solid fa-trash" @click="removeDid(d.number)" />
                  </td>
                </tr>
              </tbody>
            </table>
          </BaseCard>
        </div>
      </div>
    </template>

    <!-- 3. Inbound & Outbound Routes -->
    <template v-else>
      <div class="grid gap-6 lg:grid-cols-2">
        <BaseCard title="Định tuyến cuộc gọi vào (Inbound Routes)" subtitle="Điều hướng từng đầu số Hotline tới IVR hoặc Hàng đợi" icon="fa-solid fa-arrow-right-to-bracket">
          <div class="space-y-3">
            <div v-for="(r, idx) in inboundRoutes" :key="idx" class="p-3.5 rounded-2xl bg-[#FAFAF9] border border-stone-200/80 flex items-center justify-between gap-2 text-xs">
              <div>
                <div class="font-mono font-bold text-[#0A0A0A]">DID {{ r.did }}</div>
                <div class="text-stone-500 mt-0.5"><i class="fa-solid fa-arrow-right text-[10px] mr-1"></i>{{ r.destination }}</div>
              </div>
              <BaseButton variant="danger" size="sm" icon="fa-solid fa-xmark" @click="inboundRoutes.splice(idx, 1); persistAll()" />
            </div>
            <form @submit.prevent="addInbound" class="flex gap-2 pt-2 border-t border-stone-100">
              <BaseInput v-model="inForm.did" placeholder="1900" class="w-32" required />
              <BaseInput v-model="inForm.destination" placeholder="IVR Chính / Queue Sales" class="flex-1" required />
              <BaseButton type="submit" size="sm" icon="fa-solid fa-plus">Thêm</BaseButton>
            </form>
          </div>
        </BaseCard>

        <BaseCard title="Định tuyến cuộc gọi ra (Outbound Routes)" subtitle="Chọn Trunk & Caller ID tối ưu cước theo đầu số đích" icon="fa-solid fa-arrow-right-from-bracket">
          <div class="space-y-3">
            <div v-for="(r, idx) in outboundRoutes" :key="idx" class="p-3.5 rounded-2xl bg-[#FAFAF9] border border-stone-200/80 flex items-center justify-between gap-2 text-xs">
              <div>
                <div class="font-mono font-bold text-[#0A0A0A]">Tiền tố {{ r.prefix }} → {{ r.trunk }}</div>
                <div class="text-stone-500 mt-0.5">Hiển thị Caller ID: <span class="font-mono">{{ r.callerId }}</span></div>
              </div>
              <BaseButton variant="danger" size="sm" icon="fa-solid fa-xmark" @click="outboundRoutes.splice(idx, 1); persistAll()" />
            </div>
            <form @submit.prevent="addOutbound" class="flex flex-wrap gap-2 pt-2 border-t border-stone-100">
              <BaseInput v-model="outForm.prefix" placeholder="09x / 03x" class="w-28" required />
              <BaseInput v-model="outForm.trunk" placeholder="viettel-sip" class="w-32" required />
              <BaseInput v-model="outForm.callerId" placeholder="Caller ID" class="flex-1 min-w-[110px]" required />
              <BaseButton type="submit" size="sm" icon="fa-solid fa-plus">Thêm</BaseButton>
            </form>
          </div>
        </BaseCard>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import PageHeader from '../../components/ui/PageHeader.vue';
import BaseCard from '../../components/ui/BaseCard.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseBadge from '../../components/ui/BaseBadge.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';

const props = defineProps<{ section: 'trunks' | 'dids' | 'routing' }>();

const pageTitle = computed(() => {
  if (props.section === 'trunks') return 'Đường truyền (SIP Trunks)';
  if (props.section === 'dids') return 'Quản lý đầu số (DIDs / Hotlines)';
  return 'Định tuyến cuộc gọi Vào / Ra';
});

const pageSubtitle = computed(() => {
  if (props.section === 'trunks') return 'Khai báo kết nối nhà mạng Viettel, VNPT, FPT, CMC và bộ giải mã âm thanh';
  if (props.section === 'dids') return 'Quản lý các đầu số 1900, 1800, số cố định và di động SIP gắn vào tổng đài';
  return 'Thiết lập quy tắc phân luồng cuộc gọi vào theo đầu số và chọn Trunk tối ưu cước khi gọi ra';
});

const saved = JSON.parse(localStorage.getItem('kallo_telecom_cfg') || 'null');
const trunks = ref(saved?.trunks || [
  { id: 't1', name: 'viettel-sip', provider: 'Viettel', host: 'sip.viettel.vn', port: '5060', authMode: 'ip', codecs: 'ulaw,alaw,opus' },
]);
const dids = ref(saved?.dids || [
  { number: '19001900', type: '1900', trunk: 'viettel-sip' },
  { number: '02473001900', type: 'Cố định', trunk: 'viettel-sip' },
]);
const inboundRoutes = ref(saved?.inbound || [
  { did: '19001900', destination: 'IVR Chính (ivr-main)' },
  { did: '02473001900', destination: 'Hàng đợi Kinh doanh (sales)' },
]);
const outboundRoutes = ref(saved?.outbound || [
  { prefix: '09x / 03x', trunk: 'viettel-sip', callerId: '02473001900' },
]);

const trunkForm = reactive({ name: '', provider: 'Viettel', host: '', port: '5060', authMode: 'ip', codecs: 'ulaw,alaw,opus' });
const didForm = reactive({ number: '', type: '1900', trunk: 'viettel-sip' });
const inForm = reactive({ did: '', destination: '' });
const outForm = reactive({ prefix: '', trunk: 'viettel-sip', callerId: '' });

function persistAll() {
  localStorage.setItem('kallo_telecom_cfg', JSON.stringify({
    trunks: trunks.value,
    dids: dids.value,
    inbound: inboundRoutes.value,
    outbound: outboundRoutes.value,
  }));
}

function addTrunk() {
  trunks.value.push({ id: 't-' + Date.now(), ...trunkForm });
  trunkForm.name = '';
  trunkForm.host = '';
  persistAll();
}
function removeTrunk(id: string) {
  trunks.value = trunks.value.filter((t: { id: string }) => t.id !== id);
  persistAll();
}
function addDid() {
  dids.value.push({ ...didForm });
  didForm.number = '';
  persistAll();
}
function removeDid(num: string) {
  dids.value = dids.value.filter((d: { number: string }) => d.number !== num);
  persistAll();
}
function addInbound() {
  inboundRoutes.value.push({ ...inForm });
  inForm.did = '';
  inForm.destination = '';
  persistAll();
}
function addOutbound() {
  outboundRoutes.value.push({ ...outForm });
  outForm.prefix = '';
  outForm.callerId = '';
  persistAll();
}

const pjsipPreview = computed(() => {
  const t = trunks.value[0];
  if (!t) return '; Chưa có SIP Trunk nào';
  return `[${t.name}]
type=endpoint
context=from-trunk
disallow=all
allow=${t.codecs}
aors=${t.name}

[${t.name}]
type=aor
contact=sip:${t.host}:${t.port}`;
});
</script>
