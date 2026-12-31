<template>
  <div class="space-y-6">
    <PageHeader title="Doanh nghiệp" icon="fa-solid fa-building" subtitle="Mỗi doanh nghiệp có domain SIP, máy nhánh, hàng đợi và dữ liệu cuộc gọi riêng." />
    <BaseCard v-if="!isPlatform" title="Không có quyền" icon="fa-solid fa-lock">
      <p class="text-sm text-stone-600">Chỉ quản trị viên của tenant mặc định (nhà vận hành tổng đài) mới quản lý được danh sách doanh nghiệp.</p>
    </BaseCard>
    <div v-else class="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      <BaseCard class="lg:col-span-5" title="Thêm doanh nghiệp" icon="fa-solid fa-plus">
        <form class="space-y-3.5" @submit.prevent="create">
          <BaseInput v-model="form.id" label="Mã tenant" placeholder="acme" required />
          <BaseInput v-model="form.name" label="Tên doanh nghiệp" placeholder="Công ty ACME" required />
          <BaseInput v-model="form.admin_email" label="Email quản trị" type="email" placeholder="admin@acme.vn" autocomplete="off" required />
          <BaseInput v-model="form.admin_password" label="Mật khẩu quản trị (tối thiểu 10 ký tự)" type="password" autocomplete="new-password" required />
          <p class="text-xs text-stone-500">Mã tenant gồm chữ thường, số và dấu gạch ngang; dùng làm domain SIP <span class="font-mono">&lt;mã&gt;.{{ suffix }}</span>, không đổi được sau khi tạo.</p>
          <BaseButton type="submit" icon="fa-solid fa-building-circle-check" class="w-full" :disabled="busy">Tạo doanh nghiệp</BaseButton>
        </form>
        <div v-if="created" class="mt-4 p-4 rounded-2xl bg-[#FAFAF9] border border-stone-200 text-sm space-y-1">
          <p class="font-semibold text-stone-800"><i class="fa-solid fa-circle-check text-green-500 mr-1"></i>Đã tạo {{ created.tenant.name }}</p>
          <p class="text-stone-600">Domain SIP: <span class="font-mono">{{ created.sip_domain }}</span></p>
          <p class="text-stone-600">Đăng nhập: <span class="font-mono">{{ created.admin_email }}</span></p>
          <p class="text-stone-600">Hàng đợi: <span class="font-mono">{{ created.queues.join(', ') }}</span></p>
        </div>
      </BaseCard>
      <BaseCard class="lg:col-span-7" title="Danh sách doanh nghiệp" icon="fa-solid fa-list" no-padding>
        <table v-if="tenants.length" class="w-full text-sm text-left">
          <thead class="bg-[#FAFAF9] text-xs text-stone-500 uppercase border-b border-stone-100">
            <tr>
              <th class="px-4 py-3">Doanh nghiệp</th>
              <th class="hidden sm:table-cell px-4 py-3">Domain SIP</th>
              <th class="px-4 py-3">Ngày tạo</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-stone-100">
            <tr v-for="t in tenants" :key="t.id" class="cursor-pointer hover:bg-[#FAFAF9]" tabindex="0" @click="setup = t" @keydown.enter="setup = t">
              <td class="px-4 py-3"><div class="text-stone-800 font-semibold">{{ t.name }}</div><div class="font-mono text-xs text-stone-500">{{ t.id }}<span class="sm:hidden block">{{ t.sip_domain }}</span></div></td>
              <td class="hidden sm:table-cell px-4 py-3 font-mono text-[13px] text-stone-600">{{ t.sip_domain }}</td>
              <td class="px-4 py-3 text-stone-500">{{ new Date(t.created_at).toLocaleDateString('vi-VN') }}<i class="fa-solid fa-chevron-right ml-3 text-xs text-stone-300"></i></td>
            </tr>
          </tbody>
        </table>
        <LoadState v-else-if="!loaded" :error="error" :loading="loading" @retry="load" />
        <EmptyState v-else icon="fa-solid fa-building" title="Chưa có doanh nghiệp" />
      </BaseCard>
    </div>
    <TenantSetupDialog :tenant="setup" @closed="setup = null" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { apiFetch, getStoredToken } from '../../api/client';
import { useToast } from '../../composables/useToast';
import PageHeader from '../../components/ui/PageHeader.vue';
import BaseCard from '../../components/ui/BaseCard.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import EmptyState from '../../components/ui/EmptyState.vue';
import LoadState from '../../components/ui/LoadState.vue';
import { useLoad } from '../../composables/useLoad';
import TenantSetupDialog from './TenantSetupDialog.vue';

interface Tenant { id: string; name: string; created_at: string; sip_domain: string }
interface Created { tenant: Tenant; sip_domain: string; admin_email: string; queues: string[] }
const toast = useToast();
const tenants = ref<Tenant[]>([]);
const created = ref<Created | null>(null);
const busy = ref(false);
// Doanh nghiệp đang mở hộp nạp số / máy nhánh.
const setup = ref<Tenant | null>(null);
const form = reactive({ id: '', name: '', admin_email: '', admin_password: '' });
const ERROR_VI: Record<string, string> = {
  'tenant already exists': 'Mã tenant đã tồn tại',
  "id must be lowercase letters, digits or '-' (max 32)": 'Mã tenant chỉ gồm chữ thường, số, dấu gạch ngang (tối đa 32)',
  'admin_email and admin_password (>= 10 chars) are required': 'Cần email và mật khẩu quản trị từ 10 ký tự',
};

// tenant_id nằm trong JWT; chỉ tenant "default" là nhà vận hành.
const claims = computed(() => {
  try {
    return JSON.parse(atob((getStoredToken() || '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    return {};
  }
});
const isPlatform = computed(() => claims.value.tenant_id === 'default' && claims.value.role === 'admin');
// Hậu tố domain SIP lấy từ tenant default do backend trả (SIP_DOMAIN_SUFFIX).
const suffix = computed(() => tenants.value.find((t) => t.id === 'default')?.sip_domain.replace(/^default\./, '') || 'kallo.local');

const { loading, loaded, error, load } = useLoad(async () => {
  if (isPlatform.value) tenants.value = (await apiFetch<Tenant[]>('/tenants')) || [];
});
async function create() {
  busy.value = true;
  try {
    created.value = await apiFetch<Created>('/tenants', { method: 'POST', body: JSON.stringify({ ...form, id: form.id.trim().toLowerCase() }) });
    toast.success('Đã tạo doanh nghiệp');
    Object.assign(form, { id: '', name: '', admin_email: '', admin_password: '' });
    await load();
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e);
    const key = raw.match(/"error"\s*:\s*"([^"]+)"/)?.[1] || raw;
    toast.error(ERROR_VI[key] || key);
  } finally {
    busy.value = false;
  }
}
onMounted(load);
</script>
