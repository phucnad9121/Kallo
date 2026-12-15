<template>
  <div class="space-y-6">
    <PageHeader
      title="Giờ làm việc & Hộp thư thoại"
      subtitle="Thiết lập khung giờ hành chính, tự động chuyển hướng ngoài giờ sang Voicemail"
      icon="fa-solid fa-business-time"
    />

    <div class="grid gap-6 lg:grid-cols-12 items-start">
      <BaseCard class="lg:col-span-7" title="Cấu hình khung giờ (Business Hours)" icon="fa-solid fa-clock">
        <form @submit.prevent="onSave" class="space-y-4">
          <div class="flex items-center justify-between p-3.5 rounded-2xl bg-[#FAFAF9] border border-stone-200/80">
            <div>
              <div class="text-xs font-semibold text-[#0A0A0A]">Kích hoạt kiểm tra giờ làm việc</div>
              <div class="text-[11px] text-stone-500">Ngoài khung giờ sẽ tự động chuyển vào hộp thư thoại</div>
            </div>
            <input v-model="form.enabled" type="checkbox" class="w-4 h-4 accent-[#0A0A0A]" />
          </div>

          <div class="grid gap-4 sm:grid-cols-3">
            <BaseSelect v-model="form.days" label="Ngày làm việc">
              <option value="mon-fri">Thứ 2 – Thứ 6 (mon-fri)</option>
              <option value="mon-sat">Thứ 2 – Thứ 7 (mon-sat)</option>
              <option value="mon-sun">Cả tuần (mon-sun)</option>
            </BaseSelect>
            <BaseInput v-model="form.start_time" label="Giờ bắt đầu" placeholder="08:00" icon="fa-regular fa-clock" required />
            <BaseInput v-model="form.end_time" label="Giờ kết thúc" placeholder="18:00" icon="fa-regular fa-clock" required />
          </div>

          <BaseInput v-model="form.voicemail_box" label="Hộp thư thoại đích (Voicemail Box)" placeholder="1900@default" icon="fa-solid fa-voicemail" />
          <BaseInput v-model="form.after_hours_msg" label="Lời nhắn thông báo ngoài giờ" icon="fa-solid fa-comment-dots" />

          <div class="flex flex-wrap items-center gap-3 pt-1">
            <BaseButton type="submit" :loading="saving" icon="fa-solid fa-floppy-disk">
              {{ saving ? 'Đang lưu...' : 'Lưu giờ làm việc' }}
            </BaseButton>
            <span v-if="savedMsg" class="text-xs font-semibold text-emerald-700">
              <i class="fa-solid fa-circle-check mr-1"></i>{{ savedMsg }}
            </span>
          </div>
        </form>
      </BaseCard>

      <BaseCard class="lg:col-span-5" title="Hộp thư thoại & Chuyển tiếp" icon="fa-solid fa-voicemail">
        <div class="space-y-3 text-xs text-stone-600">
          <div class="p-3.5 rounded-2xl bg-[#FAFAF9] border border-stone-200/80 space-y-1">
            <div class="font-semibold text-[#0A0A0A]">Đầu số Voicemail nội bộ</div>
            <div class="font-mono text-stone-500">1901 → [voicemail-after-hours] → {{ form.voicemail_box }}</div>
          </div>
          <div class="p-3.5 rounded-2xl bg-[#FAFAF9] border border-stone-200/80 space-y-1">
            <div class="font-semibold text-[#0A0A0A]">Biểu thức Asterisk GotoIfTime</div>
            <div class="font-mono text-stone-700">GotoIfTime({{ form.start_time }}-{{ form.end_time }},{{ form.days }},*,*?open)</div>
          </div>
          <p class="text-[11px] text-stone-400 leading-relaxed">
            Cấu hình này đồng bộ trực tiếp với API <span class="font-mono">/api/v1/pbx/business-hours</span> trên Backend Go.
          </p>
        </div>
      </BaseCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { apiFetch } from '../../api/client';
import PageHeader from '../../components/ui/PageHeader.vue';
import BaseCard from '../../components/ui/BaseCard.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';

const form = reactive({
  enabled: true,
  days: 'mon-fri',
  start_time: '08:00',
  end_time: '18:00',
  timezone: 'Asia/Ho_Chi_Minh',
  voicemail_box: '1900@default',
  after_hours_msg: 'Hiện ngoài giờ làm việc, vui lòng để lại lời nhắn sau tiếng bíp.',
});
const saving = ref(false);
const savedMsg = ref('');

async function load() {
  const data = await apiFetch<typeof form>('/pbx/business-hours').catch(() => null);
  if (data) Object.assign(form, data);
}

async function onSave() {
  saving.value = true;
  savedMsg.value = '';
  try {
    await apiFetch('/pbx/business-hours', { method: 'PUT', body: JSON.stringify(form) });
    savedMsg.value = 'Đã lưu cấu hình giờ làm việc lên máy chủ.';
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>
