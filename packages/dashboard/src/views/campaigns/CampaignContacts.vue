<template>
  <BaseCard :title="`Khách hàng: ${campaign.name}`" icon="fa-solid fa-address-book">
    <template #actions>
      <BaseButton size="sm" variant="secondary" icon="fa-solid fa-xmark" @click="$emit('close')">Đóng</BaseButton>
    </template>
    <div class="space-y-5">
      <form class="space-y-2" @submit.prevent="importRows">
        <label for="campaign-import" class="block text-xs font-semibold text-stone-500">Thêm khách: mỗi dòng gồm số điện thoại, tên, ghi chú</label>
        <textarea id="campaign-import" v-model="text" rows="4" placeholder="0901234567, Nguyễn Văn An, gói năm" class="w-full rounded-2xl bg-white border border-stone-200 px-4 py-2.5 text-sm font-mono text-[#0A0A0A] focus:outline-none focus:border-[#0A0A0A]"></textarea>
        <div class="flex flex-wrap items-center gap-3">
          <label class="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-stone-200 bg-white text-[13px] font-semibold text-stone-700 hover:border-stone-400 cursor-pointer">
            <i class="fa-solid fa-file-csv"></i> Chọn file CSV
            <input type="file" accept=".csv,.txt" class="sr-only" @change="readFile" />
          </label>
          <BaseButton type="submit" size="sm" icon="fa-solid fa-plus" :disabled="!rows.length || importing" :loading="importing">Thêm {{ rows.length || '' }} khách</BaseButton>
          <span class="text-xs text-stone-500">Số trùng trong chiến dịch được tự bỏ qua. File Excel hãy lưu dạng CSV UTF-8.</span>
        </div>
        <p v-if="report" class="text-sm text-stone-700" role="status">{{ report }}</p>
      </form>

      <div class="flex flex-wrap items-end justify-between gap-3">
        <BaseSelect v-model="status" label="Trạng thái">
          <option value="">Tất cả</option>
          <option v-for="(s, k) in CONTACT_STATUS" :key="k" :value="k">{{ s.label }}</option>
        </BaseSelect>
        <div v-if="total > SIZE" class="flex items-center gap-2 text-sm text-stone-600">
          <BaseButton size="sm" variant="secondary" :disabled="page <= 1" @click="page--">Trước</BaseButton>
          {{ page }} / {{ Math.ceil(total / SIZE) }}
          <BaseButton size="sm" variant="secondary" :disabled="page * SIZE >= total" @click="page++">Sau</BaseButton>
        </div>
      </div>

      <div v-if="items.length" class="overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="text-xs text-stone-500 border-b border-stone-200">
            <tr><th class="py-2 pr-4">Khách</th><th class="py-2 pr-4">Trạng thái</th><th class="py-2 pr-4">Lần gọi gần nhất</th><th class="py-2 pr-4">Nhân viên</th><th class="py-2">Kết quả</th></tr>
          </thead>
          <tbody class="divide-y divide-stone-100">
            <tr v-for="k in items" :key="k.id" class="align-top">
              <td class="py-3 pr-4"><span class="font-mono font-semibold text-[#0A0A0A]">{{ k.phone }}</span><br /><span class="text-stone-500">{{ k.name }}</span></td>
              <td class="py-3 pr-4 whitespace-nowrap">
                <BaseBadge :tone="CONTACT_STATUS[k.status]?.tone">{{ CONTACT_STATUS[k.status]?.label || k.status }}</BaseBadge>
                <p v-if="k.status === 'callback' || (k.status === 'pending' && k.dials)" class="text-xs text-stone-500 mt-1">Gọi từ {{ formatTime(k.next_at) }}</p>
              </td>
              <td class="py-3 pr-4 text-stone-600">
                {{ RESULT[k.last_result || ''] || 'Chưa gọi' }}
                <p v-if="k.dials" class="text-xs text-stone-500">{{ k.dials }} lượt, {{ formatTime(k.last_dial_at) }}</p>
                <RouterLink v-if="k.connected_at && k.linked_id" :to="`/app/calls/call-${k.linked_id}`" class="text-xs underline text-[#0A0A0A]">Xem cuộc gọi</RouterLink>
              </td>
              <td class="py-3 pr-4 font-mono">{{ k.dials ? k.agent : '' }}</td>
              <td class="py-3 text-stone-600">{{ OUTCOME[k.outcome || ''] }}<p class="text-xs text-stone-500">{{ k.outcome_note }}</p></td>
            </tr>
          </tbody>
        </table>
      </div>
      <EmptyState v-else icon="fa-solid fa-address-book" :title="status ? 'Không có khách ở trạng thái này' : 'Chưa có khách nào'" :description="status ? undefined : 'Dán danh sách hoặc chọn file CSV ở trên.'" />
    </div>
  </BaseCard>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { apiFetch } from '../../api/client';
import { useToast } from '../../composables/useToast';
import BaseCard from '../../components/ui/BaseCard.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseBadge from '../../components/ui/BaseBadge.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';
import EmptyState from '../../components/ui/EmptyState.vue';
import { CONTACT_STATUS, OUTCOME, RESULT, errMsg, formatTime, parseContacts, type Campaign, type CampaignContact } from './campaigns';

const SIZE = 50, CHUNK = 1000; // chia nhỏ để không vượt giới hạn 1 MiB mỗi request
const props = defineProps<{ campaign: Campaign }>();
const emit = defineEmits<{ close: []; changed: [] }>();
const { show } = useToast();
const text = ref(''), report = ref(''), status = ref('');
const importing = ref(false);
const items = ref<CampaignContact[]>([]);
const total = ref(0), page = ref(1);
const rows = computed(() => parseContacts(text.value));

async function load() {
  try {
    const r = await apiFetch<{ items: CampaignContact[]; total: number }>(`/campaigns/${props.campaign.id}/contacts?status=${status.value}&page=${page.value}&page_size=${SIZE}`);
    items.value = r.items;
    total.value = r.total;
  } catch (e) { show(errMsg(e), 'fa-solid fa-triangle-exclamation'); }
}
async function readFile(ev: Event) {
  const input = ev.target as HTMLInputElement;
  if (input.files?.[0]) text.value = await input.files[0].text();
  input.value = '';
}
async function importRows() {
  importing.value = true;
  let added = 0, duplicates = 0;
  const invalid: string[] = [];
  try {
    const all = rows.value;
    for (let i = 0; i < all.length; i += CHUNK) {
      const r = await apiFetch<{ added: number; duplicates: number; invalid: string[] }>(`/campaigns/${props.campaign.id}/contacts`, { method: 'POST', body: JSON.stringify({ contacts: all.slice(i, i + CHUNK) }) });
      added += r.added; duplicates += r.duplicates; invalid.push(...r.invalid);
    }
    text.value = '';
  } catch (e) { show(errMsg(e), 'fa-solid fa-triangle-exclamation'); } finally {
    importing.value = false;
    report.value = `Đã thêm ${added} khách` + (duplicates ? `, bỏ qua ${duplicates} số trùng` : '')
      + (invalid.length ? `, ${invalid.length} số không hợp lệ: ${invalid.slice(0, 5).join(', ')}${invalid.length > 5 ? '…' : ''}` : '') + '.';
    emit('changed');
    await load();
  }
}
watch(status, () => { if (page.value === 1) void load(); else page.value = 1; });
watch(page, load);
// Danh sách chiến dịch được làm mới định kỳ: số liệu đổi thì tải lại bảng.
watch(() => JSON.stringify(props.campaign.stats), load, { immediate: true });
</script>
