<template>
  <div class="space-y-6">
    <PageHeader
      title="Chiến dịch gọi ra (Outbound Campaigns)"
      subtitle="Quản lý chiến dịch Auto Call, Preview Dialer và quay số tự động chia cho nhân viên"
      icon="fa-solid fa-bullhorn"
    >
      <template #actions>
        <BaseButton size="sm" icon="fa-solid fa-plus" @click="showCreate = !showCreate">
          {{ showCreate ? 'Đóng biểu mẫu' : 'Tạo chiến dịch mới' }}
        </BaseButton>
      </template>
    </PageHeader>

    <!-- Bento KPI Strip -->
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <MetricTile hero label="Tổng chiến dịch" :value="campaigns.length" hint="Đang quản lý trong hệ thống" icon="fa-solid fa-bullhorn" />
      <MetricTile label="Đang hoạt động" :value="runningCount" hint="Chiến dịch đang chạy gọi ra" icon="fa-solid fa-play" />
      <MetricTile label="Tổng khách hàng" :value="totalContacts" hint="Số lượng số trong danh sách" icon="fa-solid fa-address-book" />
      <MetricTile label="Đã kết nối" :value="totalDialed" :hint="`${connectRate}% tiến độ hoàn thành`" icon="fa-solid fa-phone-volume" />
    </div>

    <!-- Create Campaign Form -->
    <BaseCard v-if="showCreate" title="Tạo chiến dịch gọi ra mới" icon="fa-solid fa-sliders">
      <form @submit.prevent="createCampaign" class="space-y-4">
        <div class="grid gap-4 sm:grid-cols-3">
          <BaseInput v-model="form.name" label="Tên chiến dịch" placeholder="CSKH gia hạn gói Q2" icon="fa-solid fa-tag" required />
          <BaseSelect v-model="form.mode" label="Chế độ quay số" icon="fa-solid fa-robot">
            <option value="preview">Preview Dialer (Nhân viên duyệt &amp; gọi)</option>
            <option value="autocall">Auto Call (Phát lời chào / thông báo tự động)</option>
            <option value="predictive">Predictive Dialer (Quay số tự động chia Agent)</option>
          </BaseSelect>
          <BaseInput v-model="form.queue" label="Nhóm phụ trách" placeholder="sales" icon="fa-solid fa-users-line" />
        </div>

        <div class="space-y-1.5">
          <label class="block text-[11px] font-semibold uppercase tracking-wider text-stone-500 pl-0.5">
            Danh sách số điện thoại (mỗi dòng 1 số)
          </label>
          <textarea
            v-model="form.numbersRaw"
            rows="3"
            placeholder="101&#10;102&#10;0909123456"
            class="w-full rounded-2xl bg-[#FAFAF9] border border-stone-200/90 px-4 py-2.5 text-sm font-mono text-[#0A0A0A] focus:outline-none focus:bg-white focus:border-[#16A34A]"
          ></textarea>
        </div>

        <div class="flex justify-end gap-2">
          <BaseButton variant="secondary" @click="showCreate = false">Hủy</BaseButton>
          <BaseButton type="submit" icon="fa-solid fa-check">Tạo chiến dịch</BaseButton>
        </div>
      </form>
    </BaseCard>

    <!-- Campaign Cards -->
    <div v-if="campaigns.length" class="grid gap-5 lg:grid-cols-2">
      <BaseCard
        v-for="camp in campaigns"
        :key="camp.id"
        :title="camp.name"
        :subtitle="`${modeLabel(camp.mode)} · Nhóm ${camp.queue || 'sales'}`"
        icon="fa-solid fa-bullhorn"
      >
        <template #actions>
          <BaseBadge :tone="camp.status === 'running' ? 'success' : camp.status === 'done' ? 'info' : 'warning'">
            {{ statusLabel(camp.status) }}
          </BaseBadge>
        </template>

        <div class="space-y-4">
          <!-- Progress Bar -->
          <div class="space-y-1.5">
            <div class="flex items-center justify-between text-xs">
              <span class="text-stone-500">Tiến độ gọi ra</span>
              <span class="font-mono font-bold text-[#0A0A0A]">
                {{ camp.dialed }} / {{ camp.numbers.length }} ({{ progressPct(camp) }}%)
              </span>
            </div>
            <div class="h-2.5 bg-stone-100 rounded-full overflow-hidden">
              <div
                class="h-full bg-[#16A34A] rounded-full transition-all"
                :style="{ width: `${progressPct(camp)}%` }"
              ></div>
            </div>
          </div>

          <!-- Next Numbers Preview -->
          <div class="flex flex-wrap gap-1.5">
            <span
              v-for="(num, idx) in camp.numbers.slice(0, 6)"
              :key="idx"
              class="px-2.5 py-1 rounded-full text-[11px] font-mono border"
              :class="idx < camp.dialed ? 'bg-emerald-50 border-emerald-200 text-emerald-700 line-through' : 'bg-[#FAFAF9] border-stone-200 text-stone-700'"
            >
              {{ num }}
            </span>
            <span v-if="camp.numbers.length > 6" class="text-[11px] text-stone-400 self-center">
              +{{ camp.numbers.length - 6 }} số khác
            </span>
          </div>

          <!-- Actions -->
          <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-100">
            <div class="flex items-center gap-2">
              <BaseButton
                size="sm"
                icon="fa-solid fa-phone"
                :disabled="camp.dialed >= camp.numbers.length"
                @click="dialNext(camp)"
              >
                Gọi số kế tiếp
              </BaseButton>
              <BaseButton
                variant="secondary"
                size="sm"
                :icon="camp.status === 'running' ? 'fa-solid fa-pause' : 'fa-solid fa-play'"
                @click="toggleStatus(camp)"
              >
                {{ camp.status === 'running' ? 'Tạm dừng' : 'Chạy' }}
              </BaseButton>
            </div>
            <BaseButton variant="danger" size="sm" icon="fa-solid fa-trash" @click="removeCampaign(camp.id)">
              Xóa
            </BaseButton>
          </div>
        </div>
      </BaseCard>
    </div>

    <BaseCard v-else>
      <EmptyState
        icon="fa-solid fa-bullhorn"
        title="Chưa có chiến dịch gọi ra nào"
        description="Bấm Tạo chiến dịch mới để nhập danh sách số khách hàng và bắt đầu quay số tự động."
      />
    </BaseCard>

    <div
      v-if="notice"
      class="text-xs text-[#0A0A0A] bg-[#ECFDF5] border border-stone-200 px-4 py-3 rounded-2xl flex items-center gap-2"
    >
      <i class="fa-solid fa-circle-info"></i>
      <span>{{ notice }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useSoftphoneStore } from '../stores/softphone';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import BaseSelect from '../components/ui/BaseSelect.vue';
import MetricTile from '../components/ui/MetricTile.vue';
import EmptyState from '../components/ui/EmptyState.vue';

interface Campaign {
  id: string;
  name: string;
  mode: 'preview' | 'autocall' | 'predictive';
  queue: string;
  status: 'running' | 'paused' | 'done';
  numbers: string[];
  dialed: number;
}

const DEFAULT_CAMPAIGNS: Campaign[] = [
  {
    id: 'cmp-1',
    name: 'Chăm sóc khách hàng VIP tháng 12',
    mode: 'preview',
    queue: 'sales',
    status: 'running',
    numbers: ['101', '102', '104'],
    dialed: 1,
  },
  {
    id: 'cmp-2',
    name: 'Nhắc lịch tái khám tự động',
    mode: 'autocall',
    queue: 'support',
    status: 'paused',
    numbers: ['102', '1900'],
    dialed: 0,
  },
];

const sp = useSoftphoneStore();
const stored = localStorage.getItem('kallo_campaigns');
const campaigns = ref<Campaign[]>(stored ? JSON.parse(stored) : DEFAULT_CAMPAIGNS);
const showCreate = ref(false);
const notice = ref('');
const form = reactive({
  name: '',
  mode: 'preview' as 'preview' | 'autocall' | 'predictive',
  queue: 'sales',
  numbersRaw: '',
});

function persist() {
  localStorage.setItem('kallo_campaigns', JSON.stringify(campaigns.value));
}

const runningCount = computed(() => campaigns.value.filter((c) => c.status === 'running').length);
const totalContacts = computed(() => campaigns.value.reduce((s, c) => s + c.numbers.length, 0));
const totalDialed = computed(() => campaigns.value.reduce((s, c) => s + c.dialed, 0));
const connectRate = computed(() =>
  totalContacts.value ? Math.round((totalDialed.value / totalContacts.value) * 100) : 0
);

function progressPct(c: Campaign) {
  return c.numbers.length ? Math.round((c.dialed / c.numbers.length) * 100) : 0;
}

function modeLabel(m: string) {
  if (m === 'autocall') return 'Auto Call';
  if (m === 'predictive') return 'Predictive Dialer';
  return 'Preview Dialer';
}

function statusLabel(s: string) {
  if (s === 'running') return 'Đang chạy';
  if (s === 'done') return 'Hoàn thành';
  return 'Tạm dừng';
}

function createCampaign() {
  const nums = form.numbersRaw
    .split(/[\r\n,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  campaigns.value.unshift({
    id: 'cmp-' + Date.now(),
    name: form.name.trim(),
    mode: form.mode,
    queue: form.queue.trim() || 'sales',
    status: 'running',
    numbers: nums.length ? nums : ['102'],
    dialed: 0,
  });
  persist();
  form.name = '';
  form.numbersRaw = '';
  showCreate.value = false;
}

async function dialNext(c: Campaign) {
  const target = c.numbers[c.dialed];
  if (!target) return;
  if (!sp.isOnline) {
    notice.value = `Hãy kết nối Softphone ở Bàn làm việc trước khi quay số ${target}.`;
    return;
  }
  notice.value = `Đang quay số ${target} thuộc chiến dịch "${c.name}"...`;
  await sp.call(target).catch(() => undefined);
  c.dialed += 1;
  if (c.dialed >= c.numbers.length) c.status = 'done';
  persist();
}

function toggleStatus(c: Campaign) {
  if (c.status === 'done') return;
  c.status = c.status === 'running' ? 'paused' : 'running';
  persist();
}

function removeCampaign(id: string) {
  campaigns.value = campaigns.value.filter((c) => c.id !== id);
  persist();
}
</script>
