<template>
  <BaseCard title="Khách bạn vừa gọi" icon="fa-solid fa-clipboard-check" subtitle="Ghi kết quả ngay sau cuộc gọi. Khách hẹn gọi lại sẽ được hệ thống tự gọi đúng giờ.">
    <ul v-if="items.length" class="divide-y divide-stone-100">
      <li v-for="k in items" :key="k.id" class="py-3">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span class="font-mono font-semibold text-stone-800">{{ k.phone }}</span> <span class="text-stone-700">{{ k.name }}</span>
            <p class="text-xs text-stone-500">{{ RESULT[k.last_result || ''] || CONTACT_STATUS[k.status]?.label }}, {{ formatTime(k.last_dial_at) }}<template v-if="k.note">. {{ k.note }}</template></p>
          </div>
          <div class="flex items-center gap-2">
            <BaseBadge v-if="k.outcome" tone="neutral">{{ OUTCOME[k.outcome] }}<template v-if="k.status === 'callback'"> {{ formatTime(k.next_at) }}</template></BaseBadge>
            <BaseBadge v-if="live(k)" tone="warning">{{ CONTACT_STATUS[k.status].label }}</BaseBadge>
            <BaseButton v-else size="sm" variant="secondary" icon="fa-solid fa-pen" @click="open(k)">{{ k.outcome ? 'Sửa' : 'Ghi kết quả' }}</BaseButton>
          </div>
        </div>
        <form v-if="editing === k.id" class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end" @submit.prevent="save(k)">
          <BaseSelect v-model="form.outcome" label="Kết quả">
            <option v-for="(label, v) in OUTCOME" :key="v" :value="v">{{ label }}</option>
          </BaseSelect>
          <BaseInput v-if="form.outcome === 'callback'" v-model="form.at" type="datetime-local" label="Gọi lại lúc" required />
          <BaseInput v-model="form.note" label="Ghi chú" />
          <div class="flex gap-2">
            <BaseButton type="submit" size="sm" icon="fa-solid fa-check">Lưu</BaseButton>
            <BaseButton type="button" size="sm" variant="secondary" @click="editing = ''">Hủy</BaseButton>
          </div>
        </form>
      </li>
    </ul>
    <EmptyState v-else icon="fa-solid fa-phone" title="Chưa có cuộc gọi chiến dịch nào" description="Giữ softphone Online và ở trạng thái Sẵn sàng. Khi chiến dịch chạy, máy bạn sẽ đổ chuông kèm số khách; nhấc máy để hệ thống gọi khách." />
  </BaseCard>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { apiFetch } from '../../api/client';
import { useToast } from '../../composables/useToast';
import BaseCard from '../../components/ui/BaseCard.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseBadge from '../../components/ui/BaseBadge.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';
import EmptyState from '../../components/ui/EmptyState.vue';
import { CONTACT_STATUS, OUTCOME, RESULT, errMsg, formatTime, type CampaignContact } from './campaigns';

defineProps<{ items: CampaignContact[] }>();
const emit = defineEmits<{ changed: [] }>();
const { show } = useToast();
const editing = ref('');
const form = reactive({ outcome: 'success', note: '', at: '' });
const live = (k: CampaignContact) => k.status === 'ringing' || k.status === 'dialing';
function open(k: CampaignContact) {
  editing.value = k.id;
  Object.assign(form, { outcome: k.outcome || 'success', note: k.outcome_note || '', at: '' });
}
async function save(k: CampaignContact) {
  try {
    await apiFetch(`/campaign-contacts/${k.id}/outcome`, {
      method: 'POST',
      body: JSON.stringify({ outcome: form.outcome, note: form.note, ...(form.outcome === 'callback' ? { callback_at: new Date(form.at).toISOString() } : {}) }),
    });
    editing.value = '';
    show('Đã lưu kết quả', 'fa-solid fa-circle-check');
    emit('changed');
  } catch (e) { show(errMsg(e), 'fa-solid fa-triangle-exclamation'); }
}
</script>
