<template>
  <div class="space-y-6">
    <PageHeader :title="pageTitle" :subtitle="pageSubtitle" :icon="pageIcon" />

    <!-- 1. CRM / Webhook / Webphone SDK: mô tả đúng API tích hợp đang chạy -->
    <template v-if="section === 'integrations'">
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <BaseCard title="API & Webhook cho CRM" subtitle="CRM tự đăng ký webhook qua API tích hợp" icon="fa-solid fa-plug">
          <template #actions><ApiKeysButton /></template>
          <dl class="space-y-4 text-xs">
            <div>
              <dt class="font-semibold text-stone-500 uppercase text-xs">Xác thực</dt>
              <dd class="mt-1 font-mono text-stone-800 [overflow-wrap:anywhere]">Authorization: Bearer &lt;API key vai trò integration&gt;</dd>
            </div>
            <div>
              <dt class="font-semibold text-stone-500 uppercase text-xs">Đăng ký webhook</dt>
              <dd class="mt-1 font-mono text-stone-800 [overflow-wrap:anywhere]">POST {{ apiBase }}/integration/webhooks</dd>
            </div>
            <div>
              <dt class="font-semibold text-stone-500 uppercase text-xs">Sự kiện được gửi</dt>
              <dd class="mt-1 space-y-1">
                <div class="flex items-center gap-2"><BaseBadge>call.ended</BaseBadge><span>Kết thúc cuộc gọi, kèm link ghi âm có hạn</span></div>
                <div class="flex items-center gap-2"><BaseBadge>call.ai_done</BaseBadge><span>Có kết quả phân tích AI</span></div>
              </dd>
            </div>
            <div>
              <dt class="font-semibold text-stone-500 uppercase text-xs">Chữ ký</dt>
              <dd class="mt-1 font-mono text-stone-800 [overflow-wrap:anywhere]">X-Kallo-Signature: t=&lt;unix&gt;,v1=HMAC-SHA256(secret, "t.body")</dd>
            </div>
          </dl>
        </BaseCard>

        <BaseCard title="Nhúng Webphone SDK vào website ngoài" subtitle="Widget tự lấy voice-token qua token-url" icon="fa-solid fa-code">
          <template #actions>
            <BaseButton variant="secondary" size="sm" :icon="copied ? 'fa-solid fa-check' : 'fa-regular fa-copy'" @click="copySnippet">
              {{ copied ? 'Đã chép' : 'Sao chép' }}
            </BaseButton>
          </template>
          <pre class="text-xs font-mono bg-stone-100 border border-stone-200 text-stone-700 p-4 rounded-2xl overflow-auto leading-relaxed">{{ sdkSnippet }}</pre>
          <p class="mt-3 text-xs text-stone-500 [overflow-wrap:anywhere]">
            token-url là endpoint phía bạn trả voice-token (gọi tới <span class="font-mono">/integration/extensions/{số}/voice-token</span>);
            token là Bearer phiên đăng nhập của trang nhúng. Dùng trong CRM: cài npm <span class="font-mono">@kallo/voice-sdk</span>.
          </p>
        </BaseCard>

        <BaseCard title="Nhúng kết quả phân tích AI" subtitle="Hiện tóm tắt, dữ liệu cần xác nhận và nút nghe lại trong web của bạn" icon="fa-solid fa-wand-magic-sparkles">
          <template #actions>
            <BaseButton variant="secondary" size="sm" :icon="insightCopied ? 'fa-solid fa-check' : 'fa-regular fa-copy'" @click="copyInsight">
              {{ insightCopied ? 'Đã chép' : 'Sao chép' }}
            </BaseButton>
          </template>
          <pre class="text-xs font-mono bg-stone-100 border border-stone-200 text-stone-700 p-4 rounded-2xl overflow-auto leading-relaxed">{{ insightSnippet }}</pre>
          <p class="mt-3 text-xs text-stone-500 [overflow-wrap:anywhere]">
            token-url là endpoint phía bạn: kiểm tra quyền của người đang đăng nhập, dùng API key gọi
            <span class="font-mono">/ai/analyses/{id}/widget-token</span> rồi trả nguyên kết quả. API key không được đưa xuống trình duyệt.
          </p>
        </BaseCard>
      </div>
    </template>

    <!-- 2. Ghi âm: chỉ đọc, cấu hình nằm trong .env -->
    <template v-else-if="section === 'recording'">
      <BaseCard title="Ghi âm & Lưu trữ" subtitle="Cấu hình hiện hành, thay đổi qua .env rồi khởi động lại dịch vụ" icon="fa-solid fa-hard-drive">
        <InfoList :items="recordingItems" />
      </BaseCard>
    </template>

    <!-- 3. Bảo mật: chỉ đọc, liệt kê biện pháp đang thực sự áp dụng -->
    <template v-else>
      <BaseCard title="Bảo mật tổng đài" subtitle="Các biện pháp đang áp dụng" icon="fa-solid fa-shield-halved">
        <InfoList :items="securityItems" />
      </BaseCard>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, ref } from 'vue';
import PageHeader from '../../components/ui/PageHeader.vue';
import BaseCard from '../../components/ui/BaseCard.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseBadge from '../../components/ui/BaseBadge.vue';
import ApiKeysButton from './ApiKeysButton.vue';

const props = defineProps<{ section: 'integrations' | 'recording' | 'security' }>();

type Item = { icon: string; title: string; detail: string };

// Danh sách thông tin chỉ đọc: icon, tiêu đề, mô tả.
const InfoList = defineComponent({
  props: { items: { type: Array as () => Item[], required: true } },
  setup: (p) => () =>
    h('ul', { class: 'grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs' }, p.items.map((it) =>
      h('li', { class: 'p-4 rounded-2xl bg-[#FAFAF9] border border-stone-200/80 flex gap-3' }, [
        h('i', { class: `${it.icon} mt-0.5 text-stone-500` }),
        h('div', [
          h('div', { class: 'font-semibold text-stone-800' }, it.title),
          h('div', { class: 'text-xs text-stone-500 mt-0.5' }, it.detail),
        ]),
      ]))),
});

const pageTitle = computed(() => {
  if (props.section === 'integrations') return 'CRM / Webhook / SDK';
  if (props.section === 'recording') return 'Ghi âm & Lưu trữ';
  return 'Bảo mật';
});

const pageSubtitle = computed(() => {
  if (props.section === 'integrations') return 'Đẩy sự kiện cuộc gọi sang hệ thống ngoài và nhúng Webphone SDK';
  if (props.section === 'recording') return 'Cách hệ thống đang ghi âm và lưu giữ file';
  return 'Các lớp bảo vệ máy chủ SIP và API';
});

const pageIcon = computed(() => {
  if (props.section === 'integrations') return 'fa-solid fa-plug';
  if (props.section === 'recording') return 'fa-solid fa-hard-drive';
  return 'fa-solid fa-shield-halved';
});

const apiBase = `${location.origin}/api/v1`;

const recordingItems: Item[] = [
  { icon: 'fa-solid fa-microphone', title: 'Ghi âm mọi cuộc gọi', detail: 'MixMonitor ghi tự động, tách hai chiều.' },
  { icon: 'fa-solid fa-hard-drive', title: 'Lưu trên volume Docker', detail: 'Thư mục ghi âm của Asterisk trên máy chủ.' },
  { icon: 'fa-solid fa-clock-rotate-left', title: 'Thời hạn lưu giữ', detail: 'RECORDING_RETENTION_DAYS (0 = giữ mãi).' },
  { icon: 'fa-solid fa-link', title: 'Link nghe có ký và hết hạn', detail: 'RECORDING_URL_TTL, mặc định 1 giờ.' },
];

const securityItems: Item[] = [
  { icon: 'fa-solid fa-key', title: 'Voice-token ngắn hạn', detail: 'Máy nhánh WebRTC đăng nhập bằng token, hết hạn theo VOICE_TOKEN_TTL (mặc định 1 giờ).' },
  { icon: 'fa-solid fa-lock', title: 'SIP qua WSS + DTLS-SRTP', detail: 'Tín hiệu và âm thanh trình duyệt đều mã hóa.' },
  { icon: 'fa-solid fa-user-shield', title: 'Phân quyền theo vai trò', detail: 'JWT cho người dùng, API key vai trò integration cho CRM.' },
  { icon: 'fa-solid fa-signature', title: 'Webhook có chữ ký HMAC', detail: 'Bên nhận kiểm tra X-Kallo-Signature trước khi xử lý.' },
];

const copied = ref(false);
const sdkSnippet = `<meta charset="utf-8">
<voice-widget
  token-url="https://crm.cua-ban.vn/kallo/voice-token"
  token="JWT_PHIEN_DANG_NHAP">
</voice-widget>
<script src="${location.origin}/sdk/voice-sdk.iife.js"><\/script>`;

const insightCopied = ref(false);
const insightSnippet = `<kallo-insight
  analysis-id="MA_PHAN_TICH"
  token-url="/api/kallo-token">
</kallo-insight>
<script src="${location.origin}/sdk/kallo-insight.iife.js"><\/script>
<script>
  document.querySelector('kallo-insight')
    .addEventListener('insightConfirmed', (e) => console.log(e.detail));
<\/script>`;

async function copyInsight() {
  await navigator.clipboard?.writeText(insightSnippet).catch(() => undefined);
  insightCopied.value = true;
  setTimeout(() => (insightCopied.value = false), 1800);
}

async function copySnippet() {
  await navigator.clipboard?.writeText(sdkSnippet).catch(() => undefined);
  copied.value = true;
  setTimeout(() => (copied.value = false), 1800);
}
</script>
