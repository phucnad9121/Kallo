<template>
  <div class="space-y-6">
    <PageHeader
      title="Máy nhánh"
      subtitle="Tạo máy nhánh cho nhân viên, dùng được ngay sau khi tạo"
      icon="fa-solid fa-phone-volume"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="load">
          Làm mới
        </BaseButton>
      </template>
    </PageHeader>

    <!-- Bento KPI Strip -->
    <div class="tile-grid sm:grid-cols-3">
      <MetricTile
        hero
        label="Tổng số máy nhánh"
        :value="items.length"
        icon="fa-solid fa-phone-volume"
      />
      <MetricTile
        label="Đang hoạt động"
        :value="activeCount"
        icon="fa-solid fa-circle-check"
      />
      <MetricTile
        label="Đang tạm tắt"
        :value="items.length - activeCount"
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

    <ReadOnlyNote />

    <!-- Bento 12-Col Layout -->
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      <div v-if="auth.isAdmin" class="lg:col-span-4">
        <BaseCard
          title="Cấp phát máy nhánh mới"
          icon="fa-solid fa-plus"
        >
          <form @submit.prevent="onCreate" class="space-y-4">
            <BaseInput
              v-model="number"
              label="Số máy nhánh (100 đến 199)"
              placeholder="Ví dụ: 104"
              icon="fa-solid fa-hashtag"
              required
            />
            <BaseInput
              v-model="displayName"
              label="Tên hiển thị"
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

      <div :class="auth.isAdmin ? 'lg:col-span-8' : 'lg:col-span-12'">
        <BaseCard
          title="Danh sách máy nhánh"
          :subtitle="`Hiển thị ${filtered.length} / ${items.length} máy nhánh`"
          icon="fa-solid fa-list"
          no-padding
        >
          <template #actions>
            <div class="relative w-52 max-w-full">
              <i class="fa-solid fa-magnifying-glass text-xs text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2"></i>
              <input
                v-model="search"
                type="text"
                placeholder="Tìm số hoặc tên..."
                class="w-full bg-stone-50 border border-stone-200 rounded-full pl-9 pr-3.5 py-1.5 text-xs text-stone-700 focus:outline-none focus:bg-white focus:border-accent transition"
              />
            </div>
          </template>

          <ul v-if="filtered.length" class="divide-y divide-stone-100">
            <li v-for="ext in filtered" :key="ext.id" class="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 sm:px-6 py-3.5 hover:bg-stone-50/70 transition">
              <div class="flex flex-1 basis-56 items-center gap-3 min-w-0">
                <span class="w-9 h-9 rounded-full bg-stone-100 text-stone-600 text-xs font-bold flex items-center justify-center shrink-0">
                  {{ initials(ext.display_name) }}
                </span>
                <span class="min-w-0 text-sm text-stone-800 font-semibold break-words">{{ ext.display_name }}</span>
              </div>
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-100 text-stone-800 font-mono font-bold text-xs">
                <i class="fa-solid fa-phone text-[10px]"></i>{{ ext.number }}
              </span>
              <BaseBadge :tone="ext.active ? 'success' : 'neutral'" :icon="ext.active ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-minus'">
                {{ ext.active ? 'Hoạt động' : 'Tắt' }}
              </BaseBadge>
              <IconButton v-if="auth.isAdmin" danger class="ml-auto" icon="fa-solid fa-trash" :label="`Xóa máy nhánh ${ext.number}`" @click="onDelete(ext)" />
            </li>
          </ul>
          <EmptyState
            v-else
            icon="fa-solid fa-phone-slash"
            :title="items.length ? 'Không tìm thấy máy nhánh phù hợp' : 'Chưa có máy nhánh nào'"
            :description="items.length ? 'Thử thay đổi từ khóa tìm kiếm.' : auth.isAdmin ? 'Điền số máy nhánh ở khung Cấp phát máy nhánh mới để tạo máy đầu tiên.' : 'Quản trị viên chưa tạo máy nhánh nào.'"
          />
        </BaseCard>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useConfirm } from '../composables/useConfirm';
import { api, errorText } from '../api/client';
import { useAuthStore } from '../stores/auth';
import ReadOnlyNote from '../components/ui/ReadOnlyNote.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import IconButton from '../components/ui/IconButton.vue';
import MetricTile from '../components/ui/MetricTile.vue';
import EmptyState from '../components/ui/EmptyState.vue';

interface Extension {
  id: string;
  number: string;
  display_name: string;
  active: boolean;
}

const auth = useAuthStore();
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
    error.value = errorText(e);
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
    error.value = errorText(e);
  } finally {
    saving.value = false;
  }
}

const { confirm } = useConfirm();
async function onDelete(ext: Extension) {
  if (!(await confirm({ title: `Xóa máy nhánh ${ext.number} (${ext.display_name})?`, message: 'Điện thoại đang dùng máy này sẽ mất kết nối.', action: 'Xóa máy nhánh', danger: true }))) return;
  error.value = '';
  try {
    await api.deleteExtension(ext.id);
    await load();
  } catch (e) {
    error.value = errorText(e);
  }
}

onMounted(load);
</script>
