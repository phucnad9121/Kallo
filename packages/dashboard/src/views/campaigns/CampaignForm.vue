<template>
  <BaseCard :title="campaign ? `Sửa chiến dịch ${campaign.name}` : 'Tạo chiến dịch mới'" icon="fa-solid fa-sliders">
    <form class="space-y-4" @submit.prevent="save">
      <BaseInput v-model="form.name" label="Tên chiến dịch" placeholder="Chăm sóc khách gia hạn" :maxlength="100" required />
      <div>
        <p class="text-xs font-semibold text-stone-500 mb-2">Nhân viên nhận cuộc gọi</p>
        <div class="flex flex-wrap gap-2">
          <button v-for="e in extensions" :key="e.number" type="button" :class="chip(form.agents.includes(e.number))" :aria-pressed="form.agents.includes(e.number)" @click="toggle(form.agents, e.number)">
            {{ e.number }}<span v-if="e.display_name && e.display_name !== e.number" class="opacity-70 ml-1.5 text-left">{{ e.display_name }}</span>
          </button>
        </div>
        <p v-if="!extensions.length" class="text-sm text-stone-400">Chưa có máy nhánh nào.</p>
      </div>
      <div>
        <p class="text-xs font-semibold text-stone-500 mb-2">Ngày gọi</p>
        <div class="flex flex-wrap gap-2">
          <button v-for="[d, label] in WEEKDAYS" :key="d" type="button" :class="chip(form.weekdays.includes(d))" :aria-pressed="form.weekdays.includes(d)" @click="toggle(form.weekdays, d)">{{ label }}</button>
        </div>
      </div>
      <div class="grid gap-3 grid-cols-2 sm:grid-cols-3 2xl:grid-cols-5">
        <BaseInput v-model="form.start_time" type="time" label="Gọi từ" required />
        <BaseInput v-model="form.end_time" type="time" label="Đến" required />
        <BaseInput v-model="form.max_attempts" type="number" label="Số lần thử" required />
        <BaseInput v-model="form.retry_minutes" type="number" label="Thử lại sau (phút)" required />
        <BaseInput v-model="form.wrap_up_seconds" type="number" label="Nghỉ giữa cuộc (giây)" required />
      </div>
      <div class="flex justify-end gap-2">
        <BaseButton type="button" variant="secondary" @click="$emit('close')">Hủy</BaseButton>
        <BaseButton type="submit" icon="fa-solid fa-floppy-disk" :loading="saving" :disabled="saving">Lưu chiến dịch</BaseButton>
      </div>
    </form>
  </BaseCard>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { apiFetch } from '../../api/client';
import { useToast } from '../../composables/useToast';
import BaseCard from '../../components/ui/BaseCard.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import { WEEKDAYS, errMsg, type Campaign } from './campaigns';

const props = defineProps<{ campaign: Campaign | null; extensions: { number: string; display_name?: string }[] }>();
const emit = defineEmits<{ close: []; saved: [campaign: Campaign] }>();
const { show } = useToast();
const saving = ref(false);
const c = props.campaign;
const form = reactive({
  name: c?.name ?? '',
  agents: [...(c?.agents ?? [])],
  weekdays: [...(c?.weekdays ?? [1, 2, 3, 4, 5])],
  start_time: c?.start_time ?? '08:00',
  end_time: c?.end_time ?? '17:00',
  max_attempts: String(c?.max_attempts ?? 3),
  retry_minutes: String(c?.retry_minutes ?? 60),
  wrap_up_seconds: String(c?.wrap_up_seconds ?? 15),
});
function chip(on: boolean) {
  return ['px-3 py-1.5 rounded-full border text-sm transition', on ? 'bg-accent text-white border-accent' : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'];
}
function toggle<T>(list: T[], v: T) {
  const i = list.indexOf(v);
  if (i >= 0) list.splice(i, 1); else list.push(v);
}
async function save() {
  saving.value = true;
  try {
    const saved = await apiFetch<Campaign>(c ? `/campaigns/${c.id}` : '/campaigns', {
      method: c ? 'PUT' : 'POST',
      body: JSON.stringify({ ...form, max_attempts: Number(form.max_attempts), retry_minutes: Number(form.retry_minutes), wrap_up_seconds: Number(form.wrap_up_seconds) }),
    });
    show('Đã lưu chiến dịch', 'fa-solid fa-circle-check');
    emit('saved', saved);
  } catch (e) {
    show(errMsg(e), 'fa-solid fa-triangle-exclamation');
  } finally { saving.value = false; }
}
</script>
