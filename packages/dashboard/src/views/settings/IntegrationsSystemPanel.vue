<template>
  <div class="space-y-6">
    <PageHeader :title="pageTitle" :subtitle="pageSubtitle" :icon="pageIcon" />

    <!-- 1. CRM / Webhook / Webphone SDK -->
    <template v-if="section === 'integrations'">
      <div class="grid gap-6 lg:grid-cols-2">
        <BaseCard title="Webhook & API bên thứ ba" subtitle="Đẩy sự kiện cuộc gọi theo thời gian thực sang CRM / ERP" icon="fa-solid fa-plug">
          <form @submit.prevent="saveAll" class="space-y-4">
            <BaseInput v-model="cfg.webhookUrl" label="Webhook URL" placeholder="https://crm.doanhnghiep.vn/webhooks/kallo" icon="fa-solid fa-link" />
            <BaseInput v-model="cfg.apiKey" label="API Key (Header X-API-Key)" icon="fa-solid fa-key" />
            <div class="space-y-2 text-xs">
              <div class="font-semibold text-stone-500 uppercase text-[11px]">Sự kiện kích hoạt</div>
              <label class="flex items-center gap-2"><input v-model="cfg.evRinging" type="checkbox" class="accent-[#0A0A0A]" /> <span>call.ringing (Cuộc gọi đang đổ chuông)</span></label>
              <label class="flex items-center gap-2"><input v-model="cfg.evAnswered" type="checkbox" class="accent-[#0A0A0A]" /> <span>call.answered (Đã nhấc máy)</span></label>
              <label class="flex items-center gap-2"><input v-model="cfg.evEnded" type="checkbox" class="accent-[#0A0A0A]" /> <span>call.ended (Kết thúc + Link ghi âm &amp; AI)</span></label>
            </div>
            <BaseButton type="submit" icon="fa-solid fa-floppy-disk">Lưu cấu hình tích hợp</BaseButton>
          </form>
        </BaseCard>

        <BaseCard title="Nhúng Webphone SDK vào website ngoài" subtitle="Chạy độc lập trong Shadow DOM chỉ bằng 1 thẻ script" icon="fa-solid fa-code">
          <template #actions>
            <BaseButton variant="secondary" size="sm" :icon="copied ? 'fa-solid fa-check' : 'fa-regular fa-copy'" @click="copySnippet">
              {{ copied ? 'Đã chép' : 'Sao chép' }}
            </BaseButton>
          </template>
          <pre class="text-xs font-mono bg-[#0A0A0A] text-stone-200 p-4 rounded-2xl overflow-auto leading-relaxed">{{ sdkSnippet }}</pre>
        </BaseCard>
      </div>
    </template>

    <!-- 2. Recording & Storage -->
    <template v-else-if="section === 'recording'">
      <BaseCard title="Chính sách ghi âm & Lưu trữ" subtitle="Kiểm soát phạm vi ghi âm, thời hạn lưu giữ và đích lưu trữ Cloud" icon="fa-solid fa-hard-drive">
        <form @submit.prevent="saveAll" class="grid gap-4 sm:grid-cols-2">
          <BaseSelect v-model="cfg.recordPolicy" label="Chế độ ghi âm">
            <option value="all">Tự động ghi âm 100% cuộc gọi (2 chiều)</option>
            <option value="queue">Chỉ ghi âm cuộc gọi qua Hàng đợi</option>
            <option value="manual">Ghi âm thủ công theo yêu cầu</option>
          </BaseSelect>
          <BaseSelect v-model="cfg.retentionDays" label="Thời gian lưu giữ (Retention)">
            <option value="30">30 ngày (tự động xóa quá hạn)</option>
            <option value="90">90 ngày (khuyên dùng)</option>
            <option value="365">365 ngày (lưu trữ dài hạn)</option>
          </BaseSelect>
          <BaseSelect v-model="cfg.storageTarget" label="Nơi lưu trữ file ghi âm">
            <option value="local">Docker Volume nội bộ (/var/spool/asterisk/recordings)</option>
            <option value="s3">AWS S3 / MinIO Object Storage</option>
            <option value="gcs">Google Cloud Storage</option>
          </BaseSelect>
          <BaseInput v-model="cfg.bucketName" label="Bucket / Đường dẫn lưu trữ" placeholder="kallo-recordings-prod" icon="fa-solid fa-bucket" />
          <div class="sm:col-span-2">
            <BaseButton type="submit" icon="fa-solid fa-floppy-disk">Lưu chính sách lưu trữ</BaseButton>
          </div>
        </form>
      </BaseCard>
    </template>

    <!-- 3. Security -->
    <template v-else>
      <BaseCard title="Bảo mật tổng đài & Chống hack cước" subtitle="Giới hạn IP truy cập SIP/Admin, xác thực 2 lớp và chặn gọi quốc tế" icon="fa-solid fa-shield-halved">
        <form @submit.prevent="saveAll" class="space-y-4">
          <BaseInput
            v-model="cfg.ipWhitelist"
            label="Dải IP được phép kết nối quản trị / SIP (phân tách bằng dấu phẩy)"
            placeholder="127.0.0.1, 172.16.0.0/12, 113.160.0.0/16"
            icon="fa-solid fa-network-wired"
          />
          <div class="grid gap-3 sm:grid-cols-2 text-xs">
            <label class="p-4 rounded-2xl bg-[#FAFAF9] border border-stone-200/80 flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div class="font-semibold text-[#0A0A0A]">Chặn gọi quốc tế (Anti-Toll Fraud)</div>
                <div class="text-[11px] text-stone-500 mt-0.5">Tự động chặn tiền tố 00 / + quốc tế tránh hack cước</div>
              </div>
              <input v-model="cfg.blockIntl" type="checkbox" class="w-4 h-4 accent-[#0A0A0A]" />
            </label>

            <label class="p-4 rounded-2xl bg-[#FAFAF9] border border-stone-200/80 flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div class="font-semibold text-[#0A0A0A]">Bắt buộc xác thực 2 lớp (2FA)</div>
                <div class="text-[11px] text-stone-500 mt-0.5">Áp dụng cho tài khoản Admin và Supervisor</div>
              </div>
              <input v-model="cfg.require2FA" type="checkbox" class="w-4 h-4 accent-[#0A0A0A]" />
            </label>
          </div>
          <BaseButton type="submit" icon="fa-solid fa-floppy-disk">Lưu cấu hình bảo mật</BaseButton>
        </form>
      </BaseCard>
    </template>

    <div v-if="savedMsg" class="text-xs font-semibold text-emerald-700">
      <i class="fa-solid fa-circle-check mr-1"></i>{{ savedMsg }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import PageHeader from '../../components/ui/PageHeader.vue';
import BaseCard from '../../components/ui/BaseCard.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';

const props = defineProps<{ section: 'integrations' | 'recording' | 'security' }>();

const pageTitle = computed(() => {
  if (props.section === 'integrations') return 'Tích hợp CRM / Webhook / SDK';
  if (props.section === 'recording') return 'Ghi âm & Lưu trữ';
  return 'Bảo mật hệ thống';
});

const pageSubtitle = computed(() => {
  if (props.section === 'integrations') return 'Kết nối sự kiện cuộc gọi sang hệ thống ngoài và nhúng Webphone SDK';
  if (props.section === 'recording') return 'Quản lý chính sách ghi âm 2 chiều, vòng đời lưu trữ và kết nối S3/MinIO';
  return 'Bảo vệ máy chủ SIP, giới hạn dải IP, bật 2FA và chống gian lận cước quốc tế';
});

const pageIcon = computed(() => {
  if (props.section === 'integrations') return 'fa-solid fa-plug';
  if (props.section === 'recording') return 'fa-solid fa-hard-drive';
  return 'fa-solid fa-shield-halved';
});

const stored = JSON.parse(localStorage.getItem('kallo_sys_settings') || 'null');
const cfg = reactive({
  webhookUrl: stored?.webhookUrl || '',
  apiKey: stored?.apiKey || 'kallo_live_sk_demo_key_rotate_me',
  evRinging: stored?.evRinging ?? true,
  evAnswered: stored?.evAnswered ?? true,
  evEnded: stored?.evEnded ?? true,
  recordPolicy: stored?.recordPolicy || 'all',
  retentionDays: stored?.retentionDays || '90',
  storageTarget: stored?.storageTarget || 'local',
  bucketName: stored?.bucketName || 'kallo-recordings',
  ipWhitelist: stored?.ipWhitelist || '127.0.0.1, 172.16.0.0/12',
  blockIntl: stored?.blockIntl ?? true,
  require2FA: stored?.require2FA ?? false,
});

const savedMsg = ref('');
const copied = ref(false);
const sdkSnippet = `<script src="${location.origin}/sdk/voice-sdk.iife.js"><\/script>

<voice-widget
  token="YOUR_SHORT_LIVED_VOICE_TOKEN"
  theme="light">
</voice-widget>`;

function saveAll() {
  localStorage.setItem('kallo_sys_settings', JSON.stringify(cfg));
  savedMsg.value = 'Đã lưu cấu hình hệ thống.';
  setTimeout(() => (savedMsg.value = ''), 2500);
}

async function copySnippet() {
  await navigator.clipboard?.writeText(sdkSnippet).catch(() => undefined);
  copied.value = true;
  setTimeout(() => (copied.value = false), 1800);
}
</script>
