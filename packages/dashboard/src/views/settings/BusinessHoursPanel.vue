<template>
  <div class="space-y-6">
    <PageHeader
      title="Giờ làm việc & Hộp thư thoại"
      subtitle="Thiết lập khung giờ hành chính, tự động chuyển hướng ngoài giờ sang Voicemail"
      icon="fa-solid fa-business-time"
    />

    <ReadOnlyNote />

    <div class="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      <BaseCard class="lg:col-span-7" title="Khung giờ làm việc" icon="fa-solid fa-clock">
        <!-- Chưa tải được thì không hiện form: lưu lúc này sẽ ghi đè cấu hình thật bằng giá trị mẫu. -->
        <LoadState v-if="!loaded" :error="error" :loading="loading" @retry="load" />
        <form v-else @submit.prevent="onSave">
          <fieldset :disabled="!auth.isAdmin" class="space-y-4 disabled:opacity-70">
          <div class="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-[#FAFAF9] border border-stone-200/80">
            <div>
              <div class="text-xs font-semibold text-stone-800">Kích hoạt kiểm tra giờ làm việc</div>
              <div class="text-[11px] text-stone-500">Ngoài khung giờ sẽ tự động chuyển vào hộp thư thoại</div>
            </div>
            <input v-model="form.enabled" type="checkbox" class="w-5 h-5 shrink-0 accent-accent" aria-label="Kích hoạt kiểm tra giờ làm việc" />
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <BaseSelect v-model="form.days" label="Ngày làm việc">
              <option value="mon-fri">Thứ 2 – Thứ 6</option>
              <option value="mon-sat">Thứ 2 – Thứ 7</option>
              <option value="mon-sun">Cả tuần</option>
            </BaseSelect>
            <BaseInput v-model="form.start_time" label="Giờ bắt đầu" placeholder="08:00" icon="fa-regular fa-clock" required />
            <BaseInput v-model="form.end_time" label="Giờ kết thúc" placeholder="18:00" icon="fa-regular fa-clock" required />
          </div>

          <BaseInput v-model="form.voicemail_box" label="Hộp thư thoại nhận tin nhắn" placeholder="1900@default" icon="fa-solid fa-voicemail" />
          <BaseInput v-model="form.after_hours_msg" label="Lời nhắn thông báo ngoài giờ" icon="fa-solid fa-comment-dots" />

          <div v-if="auth.isAdmin" class="flex flex-wrap items-center gap-3 pt-1">
            <BaseButton type="submit" :loading="saving" icon="fa-solid fa-floppy-disk">
              {{ saving ? 'Đang lưu...' : 'Lưu giờ làm việc' }}
            </BaseButton>
            <span v-if="savedMsg" class="text-xs font-semibold text-green-700">
              <i class="fa-solid fa-circle-check mr-1"></i>{{ savedMsg }}
            </span>
            <span v-if="saveError" role="alert" class="text-xs font-semibold text-red-700">
              <i class="fa-solid fa-circle-exclamation mr-1"></i>{{ saveError }}
            </span>
          </div>
          </fieldset>
        </form>
      </BaseCard>

      <BaseCard class="lg:col-span-5" title="Hộp thư thoại & Chuyển tiếp" icon="fa-solid fa-voicemail">
        <LoadState v-if="!loaded" :error="error" :loading="loading" @retry="load" />
        <div v-else class="space-y-3 text-xs text-stone-600">
          <div class="p-3.5 rounded-2xl bg-[#FAFAF9] border border-stone-200/80 space-y-1">
            <div class="font-semibold text-stone-800">Đầu số Voicemail nội bộ</div>
            <div class="font-mono text-stone-500">Bấm 1901 để nghe hộp thư {{ form.voicemail_box }}</div>
          </div>
          <div class="p-3.5 rounded-2xl bg-[#FAFAF9] border border-stone-200/80 space-y-1">
            <div class="font-semibold text-stone-800">Điều kiện tổng đài đang dùng</div>
            <div class="font-mono text-stone-700 break-all">GotoIfTime({{ form.start_time }}-{{ form.end_time }},{{ form.days }},*,*?open)</div>
          </div>
        </div>
      </BaseCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { apiFetch, errorText } from '../../api/client';
import { useLoad } from '../../composables/useLoad';
import { useAuthStore } from '../../stores/auth';
import ReadOnlyNote from '../../components/ui/ReadOnlyNote.vue';
import PageHeader from '../../components/ui/PageHeader.vue';
import BaseCard from '../../components/ui/BaseCard.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';
import LoadState from '../../components/ui/LoadState.vue';

const auth = useAuthStore();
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
const saveError = ref('');

const { loading, loaded, error, load } = useLoad(async () => {
  Object.assign(form, await apiFetch<typeof form>('/pbx/business-hours'));
});

async function onSave() {
  saving.value = true;
  savedMsg.value = '';
  saveError.value = '';
  try {
    await apiFetch('/pbx/business-hours', { method: 'PUT', body: JSON.stringify(form) });
    savedMsg.value = 'Đã lưu cấu hình giờ làm việc lên máy chủ.';
  } catch (e) {
    saveError.value = `Chưa lưu được. ${errorText(e)}`;
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>
