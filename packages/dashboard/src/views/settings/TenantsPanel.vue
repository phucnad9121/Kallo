<template>
  <div class="space-y-6">
    <PageHeader title="Doanh nghiệp" icon="fa-solid fa-building" subtitle="Chỉ doanh nghiệp CRM đã đăng ký mới nạp được số và máy nhánh, để số luôn hiện đúng bên CRM." />
    <BaseCard v-if="!isPlatform" title="Không có quyền" icon="fa-solid fa-lock">
      <p class="text-sm text-stone-600">Chỉ quản trị viên của tenant mặc định (nhà vận hành tổng đài) mới quản lý được danh sách doanh nghiệp.</p>
    </BaseCard>
    <div v-else class="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      <div class="lg:col-span-5 space-y-6">
      <BaseCard title="Doanh nghiệp đến từ đâu" icon="fa-solid fa-circle-info">
        <div class="space-y-3 text-sm text-stone-600">
          <p>Khách mở trang tổng đài trong CRM thì CRM tự đăng ký doanh nghiệp ở đây, với mã lấy từ ID workspace. Mã này không đổi khi khách đổi subdomain hay tên.</p>
          <p>Vì vậy không tạo doanh nghiệp bằng tay: số nạp vào một mã tự gõ sẽ không bao giờ hiện bên CRM.</p>
        </div>
      </BaseCard>
      <PlatformKeysCard />
      </div>
      <div class="lg:col-span-7 space-y-6">
      <BaseCard :title="waiting ? `Doanh nghiệp từ CRM · ${waiting} chờ cấp` : 'Doanh nghiệp từ CRM'" icon="fa-solid fa-list" no-padding>
        <table v-if="customers.length" class="w-full text-sm text-left">
          <thead class="bg-[#FAFAF9] text-xs text-stone-500 uppercase border-b border-stone-100">
            <tr>
              <th class="px-4 py-3">Doanh nghiệp</th>
              <th class="px-4 py-3">Trạng thái</th>
              <th class="hidden sm:table-cell px-4 py-3">Ngày tạo</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-stone-100">
            <tr v-for="t in customers" :key="t.id" class="cursor-pointer hover:bg-[#FAFAF9]" tabindex="0" @click="setup = t" @keydown.enter="setup = t">
              <td class="px-4 py-3"><div class="text-stone-800 font-semibold">{{ t.name }}</div><div class="font-mono text-xs text-stone-500">{{ t.id }}</div></td>
              <td class="px-4 py-3"><BaseBadge :tone="status(t).tone">{{ status(t).label }}</BaseBadge></td>
              <td class="hidden sm:table-cell px-4 py-3 text-stone-500">{{ new Date(t.created_at).toLocaleDateString('vi-VN') }}<i class="fa-solid fa-chevron-right ml-3 text-xs text-stone-300"></i></td>
            </tr>
          </tbody>
        </table>
        <LoadState v-else-if="!loaded" :error="error" :loading="loading" @retry="load" />
        <EmptyState v-else icon="fa-solid fa-building" title="Chưa có doanh nghiệp nào từ CRM" />
      </BaseCard>
      <!-- Tenant gõ mã tay (cũ): CRM không trỏ tới nên chỉ cho xem và xoá, không nạp số. -->
      <BaseCard v-if="manual.length" title="Tạo tay, chưa nối CRM" icon="fa-solid fa-triangle-exclamation" no-padding>
        <p class="px-5 pt-4 text-sm text-stone-500">Không workspace CRM nào dùng các mã này. Nếu là dữ liệu thử, mở ra và xoá.</p>
        <ul class="divide-y divide-stone-100 mt-2">
          <li v-for="t in manual" :key="t.id" class="flex items-center gap-3 px-5 py-3 cursor-pointer hover:bg-[#FAFAF9]" tabindex="0" @click="setup = t" @keydown.enter="setup = t">
            <div class="flex-1 min-w-0"><div class="text-stone-800 font-semibold truncate">{{ t.name }}</div><div class="font-mono text-xs text-stone-500">{{ t.id }}</div></div>
            <BaseBadge tone="warning">Tạo tay</BaseBadge>
            <i class="fa-solid fa-chevron-right text-xs text-stone-300"></i>
          </li>
        </ul>
      </BaseCard>
      </div>
    </div>
    <TenantSetupDialog :tenant="setup" @closed="setup = null; load()" @deleted="load" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { apiFetch, getStoredToken } from '../../api/client';
import PageHeader from '../../components/ui/PageHeader.vue';
import BaseCard from '../../components/ui/BaseCard.vue';
import BaseBadge from '../../components/ui/BaseBadge.vue';
import EmptyState from '../../components/ui/EmptyState.vue';
import LoadState from '../../components/ui/LoadState.vue';
import { useLoad } from '../../composables/useLoad';
import TenantSetupDialog from './TenantSetupDialog.vue';
import PlatformKeysCard from './PlatformKeysCard.vue';

interface Tenant { id: string; name: string; source: 'crm' | 'manual'; created_at: string; sip_domain: string; dids: number; extensions: number }
const tenants = ref<Tenant[]>([]);
// Doanh nghiệp đang mở hộp nạp số / máy nhánh.
const setup = ref<Tenant | null>(null);

// tenant_id nằm trong JWT; chỉ tenant "default" là nhà vận hành.
const claims = computed(() => {
  try {
    return JSON.parse(atob((getStoredToken() || '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    return {};
  }
});
const isPlatform = computed(() => claims.value.tenant_id === 'default' && claims.value.role === 'admin');
// Tenant mặc định là chính nhà vận hành, không cần nạp số ở đây.
// Thiếu số hoặc máy nhánh thì khách chưa gọi được: đưa lên đầu để nhà vận hành cấp trước.
const ready = (t: Tenant) => t.dids > 0 && t.extensions > 0;
const customers = computed(() => tenants.value
  .filter((t) => t.id !== 'default' && t.source === 'crm')
  .sort((a, b) => Number(ready(a)) - Number(ready(b)) || b.created_at.localeCompare(a.created_at)));
const waiting = computed(() => customers.value.filter((t) => !ready(t)).length);
function status(t: Tenant): { tone: 'success' | 'warning'; label: string } {
  if (!t.dids) return { tone: 'warning', label: 'Chờ cấp số' };
  if (!t.extensions) return { tone: 'warning', label: 'Chờ máy nhánh' };
  return { tone: 'success', label: 'Sẵn sàng' };
}
const manual = computed(() => tenants.value.filter((t) => t.id !== 'default' && t.source !== 'crm'));
const { loading, loaded, error, load } = useLoad(async () => {
  if (isPlatform.value) tenants.value = (await apiFetch<Tenant[]>('/tenants')) || [];
});
onMounted(load);
</script>
