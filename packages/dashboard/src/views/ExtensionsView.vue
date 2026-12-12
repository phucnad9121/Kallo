<template>
  <div class="space-y-6">
    <PageHeader
      title="Quản lý Máy nhánh (Extensions)"
      subtitle="Tạo máy nhánh tự động sinh PJSIP và nạp lại Asterisk"
      icon="fa-solid fa-phone-volume"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="load">Tải lại</BaseButton>
      </template>
    </PageHeader>

    <BaseCard title="Thêm máy nhánh mới" icon="fa-solid fa-plus">
      <form @submit.prevent="onCreate" class="flex flex-wrap gap-3 items-end">
        <BaseInput v-model="number" label="Số máy nhánh" placeholder="104" icon="fa-solid fa-hashtag" required class="w-40" />
        <BaseInput v-model="displayName" label="Tên hiển thị" placeholder="Agent Nguyễn Văn A" icon="fa-solid fa-user" required class="flex-1 min-w-[220px]" />
        <BaseButton type="submit" :loading="saving" icon="fa-solid fa-circle-plus">
          {{ saving ? 'Đang tạo...' : 'Tạo máy nhánh' }}
        </BaseButton>
      </form>
    </BaseCard>

    <div v-if="error" class="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 p-3.5 rounded-2xl">
      <i class="fa-solid fa-circle-exclamation"></i>
      <span>{{ error }}</span>
    </div>

    <BaseCard title="Danh sách máy nhánh" icon="fa-solid fa-list" no-padding>
      <table class="w-full text-sm text-left">
        <thead class="bg-slate-50 text-slate-500 text-xs uppercase border-b border-slate-100">
          <tr>
            <th class="px-5 py-3.5">Số máy</th>
            <th class="px-5 py-3.5">Tên hiển thị</th>
            <th class="px-5 py-3.5">Trạng thái</th>
            <th class="px-5 py-3.5 text-right">Thao tác</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="ext in items" :key="ext.id" class="hover:bg-green-50/30 transition">
            <td class="px-5 py-3.5 font-mono font-bold text-[#16A34A]">{{ ext.number }}</td>
            <td class="px-5 py-3.5 text-slate-800 font-medium">{{ ext.display_name }}</td>
            <td class="px-5 py-3.5">
              <BaseBadge :tone="ext.active ? 'success' : 'neutral'" :icon="ext.active ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-minus'">
                {{ ext.active ? 'Hoạt động' : 'Tắt' }}
              </BaseBadge>
            </td>
            <td class="px-5 py-3.5 text-right">
              <BaseButton variant="danger" size="sm" icon="fa-solid fa-trash" @click="onDelete(ext.id)">
                Xóa
              </BaseButton>
            </td>
          </tr>
          <tr v-if="!items.length">
            <td colspan="4" class="px-5 py-8 text-center text-slate-400">
              <i class="fa-solid fa-inbox mr-1.5"></i>Chưa có máy nhánh nào trong DB
            </td>
          </tr>
        </tbody>
      </table>
    </BaseCard>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api } from '../api/client';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import BaseInput from '../components/ui/BaseInput.vue';

interface Extension {
  id: string;
  number: string;
  display_name: string;
  active: boolean;
}

const items = ref<Extension[]>([]);
const number = ref('');
const displayName = ref('');
const saving = ref(false);
const error = ref('');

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
