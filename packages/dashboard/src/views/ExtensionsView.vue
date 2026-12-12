<template>
  <div class="space-y-6">
    <PageHeader
      title="Quản lý Máy nhánh (Extensions)"
      subtitle="Cấp phát tài khoản PJSIP nóng và tự động nạp lại Asterisk"
      icon="fa-solid fa-phone-volume"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="load">
          Làm mới
        </BaseButton>
      </template>
    </PageHeader>

    <!-- Bento KPI Strip -->
    <div class="grid gap-4 sm:grid-cols-3">
      <MetricTile
        hero
        label="Tổng số máy nhánh"
        :value="items.length"
        hint="Đã cấp phát trong cơ sở dữ liệu"
        icon="fa-solid fa-phone-volume"
      />
      <MetricTile
        label="Đang hoạt động"
        :value="activeCount"
        hint="Sẵn sàng đăng ký WebRTC / SIP"
        icon="fa-solid fa-circle-check"
      />
      <MetricTile
        label="Đang tạm tắt"
        :value="items.length - activeCount"
        hint="Không cho phép đăng ký mới"
        icon="fa-solid fa-circle-minus"
      />
    </div>

    <div
      v-if="error"
      class="flex items-center gap-2.5 text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-2xl"
    >
      <i class="fa-solid fa-circle-exclamation"></i>
      <span>{{ error }}</span>
    </div>

    <!-- Bento 12-Col Layout -->
    <div class="grid gap-6 lg:grid-cols-12 items-start">
      <div class="lg:col-span-4">
        <BaseCard
          title="Cấp phát máy nhánh mới"
          subtitle="Tự sinh cấu hình PJSIP & reload ngay"
          icon="fa-solid fa-plus"
        >
          <form @submit.prevent="onCreate" class="space-y-4">
            <BaseInput
              v-model="number"
              label="Số máy nhánh"
              placeholder="Ví dụ: 104"
              icon="fa-solid fa-hashtag"
              required
            />
            <BaseInput
              v-model="displayName"
              label="Tên hiển thị Agent"
              placeholder="Ví dụ: Nguyễn Minh Quân"
              icon="fa-solid fa-user"
              required
            />
            <BaseButton type="submit" :loading="saving" icon="fa-solid fa-circle-plus" class="w-full">
              {{ saving ? 'Đang cấp phát...' : 'Tạo & nạp máy nhánh' }}
            </BaseButton>
          </form>
        </BaseCard>
      </div>

      <div class="lg:col-span-8">
        <BaseCard
          title="Danh sách máy nhánh"
          :subtitle="`Hiển thị ${filtered.length} / ${items.length} máy nhánh`"
          icon="fa-solid fa-list"
          no-padding
        >
          <template #actions>
            <div class="relative w-52">
              <i class="fa-solid fa-magnifying-glass text-xs text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"></i>
              <input
                v-model="search"
                type="text"
                placeholder="Tìm số hoặc tên..."
                class="w-full bg-slate-50 border border-slate-200 rounded-full pl-9 pr-3.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:bg-white focus:border-[#0A0A0A] transition"
              />
            </div>
          </template>

          <div v-if="filtered.length" class="overflow-x-auto">
            <table class="w-full text-sm text-left">
              <thead class="bg-slate-50/80 text-slate-500 text-xs uppercase border-b border-slate-100">
                <tr>
                  <th class="px-6 py-3.5">Máy nhánh</th>
                  <th class="px-6 py-3.5">Tên hiển thị</th>
                  <th class="px-6 py-3.5">Trạng thái</th>
                  <th class="px-6 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                <tr v-for="ext in filtered" :key="ext.id" class="hover:bg-stone-50/70 transition">
                  <td class="px-6 py-3.5">
                    <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5F5F4] text-[#0A0A0A] font-mono font-bold text-xs">
                      <i class="fa-solid fa-phone text-[10px]"></i>
                      {{ ext.number }}
                    </span>
                  </td>
                  <td class="px-6 py-3.5">
                    <div class="flex items-center gap-2.5">
                      <span class="w-8 h-8 rounded-full bg-slate-100 text-slate-600 text-xs font-bold flex items-center justify-center shrink-0">
                        {{ initials(ext.display_name) }}
                      </span>
                      <span class="text-slate-800 font-semibold">{{ ext.display_name }}</span>
                    </div>
                  </td>
                  <td class="px-6 py-3.5">
                    <BaseBadge
                      :tone="ext.active ? 'success' : 'neutral'"
                      :icon="ext.active ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-minus'"
                    >
                      {{ ext.active ? 'Hoạt động' : 'Tắt' }}
                    </BaseBadge>
                  </td>
                  <td class="px-6 py-3.5 text-right">
                    <BaseButton variant="danger" size="sm" icon="fa-solid fa-trash" @click="onDelete(ext.id)">
                      Xóa
                    </BaseButton>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <EmptyState
            v-else
            icon="fa-solid fa-phone-slash"
            :title="items.length ? 'Không tìm thấy máy nhánh phù hợp' : 'Chưa có máy nhánh nào'"
            :description="items.length ? 'Thử thay đổi từ khóa tìm kiếm.' : 'Điền số máy nhánh ở khung bên trái để cấp phát tài khoản đầu tiên.'"
          />
        </BaseCard>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { api } from '../api/client';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import MetricTile from '../components/ui/MetricTile.vue';
import EmptyState from '../components/ui/EmptyState.vue';

interface Extension {
  id: string;
  number: string;
  display_name: string;
  active: boolean;
}

const items = ref<Extension[]>([]);
const number = ref('');
const displayName = ref('');
const search = ref('');
const saving = ref(false);
const error = ref('');

const activeCount = computed(() => items.value.filter((e) => e.active).length);
const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  if (!q) return items.value;
  return items.value.filter(
    (e) => e.number.toLowerCase().includes(q) || e.display_name.toLowerCase().includes(q)
  );
});

function initials(name: string) {
  const parts = (name || 'A').trim().split(/\s+/);
  return parts
    .slice(-2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

async function load() {
  error.value = '';
  try {
    items.value = (await api.listExtensions<Extension[]>()) || [];
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
}

async function onCreate() {
  saving.value = true;
  error.value = '';
  try {
    await api.createExtension({ number: number.value.trim(), display_name: displayName.value.trim() });
    number.value = '';
    displayName.value = '';
    await load();
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    saving.value = false;
  }
}

async function onDelete(id: string) {
  error.value = '';
  try {
    await api.deleteExtension(id);
    await load();
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
}

onMounted(load);
</script>
