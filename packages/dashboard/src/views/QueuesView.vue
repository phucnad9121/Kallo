<template>
  <div class="space-y-6">
    <PageHeader
      title="Hàng đợi"
      subtitle="Gom máy nhánh thành nhóm để cuộc gọi vào được chia cho người đang rảnh"
      icon="fa-solid fa-users-line"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="load">
          Làm mới
        </BaseButton>
        <BaseButton size="sm" icon="fa-solid fa-plus" @click="adding = true">Thêm hàng đợi</BaseButton>
      </template>
    </PageHeader>

    <!-- Bento KPI Strip -->
    <div v-if="queues.length" class="tile-grid sm:grid-cols-3">
      <MetricTile
        hero
        label="Tổng số hàng đợi"
        :value="queues.length"
        icon="fa-solid fa-layer-group"
      />
      <MetricTile
        label="Lượt gán máy nhánh"
        :value="totalMembers"
        icon="fa-solid fa-headset"
      />
      <MetricTile
        label="Chưa có người trực"
        :value="emptyQueues"
        icon="fa-solid fa-user-slash"
      />
    </div>

    <SidePanel v-model:open="adding" title="Thêm hàng đợi" v-model:error="formError">
      <form @submit.prevent="onCreateQueue" class="space-y-4">
        <BaseInput
          v-model="name"
          label="Tên hàng đợi"
          placeholder="Ví dụ: sales, support"
          icon="fa-solid fa-tag"
          required
        />
        <BaseSelect v-model="strategy" label="Chiến lược đổ chuông" icon="fa-solid fa-shuffle">
          <option value="leastrecent">Rảnh lâu nhất</option>
          <option value="ringall">Đổ chuông tất cả</option>
          <option value="rrmemory">Xoay vòng đều</option>
        </BaseSelect>
        <BaseButton type="submit" icon="fa-solid fa-circle-plus" class="w-full">
          Tạo hàng đợi
        </BaseButton>
      </form>
    </SidePanel>

    <div v-if="queues.length" class="grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-3">
      <BaseCard
        v-for="q in queues"
        :key="q.id"
        :title="q.name"
        :subtitle="`Đổ chuông: ${STRATEGY[q.strategy] || q.strategy}`"
        icon="fa-solid fa-layer-group"
      >
        <template #actions>
          <BaseBadge tone="neutral" icon="fa-solid fa-users">
            {{ (q.members || []).length }} thành viên
          </BaseBadge>
        </template>

        <div class="space-y-4">
          <div class="min-h-[44px] flex flex-wrap gap-2 items-center">
            <span
              v-for="m in q.members || []"
              :key="m"
              class="inline-flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-full bg-stone-100 border border-stone-200 text-xs font-mono font-semibold text-stone-800"
            >
              <i class="fa-solid fa-headset text-[11px]"></i>
              <span>Máy {{ m }}</span>
              <button
                type="button"
                @click="onRemoveMember(q.id, m)"
                class="w-6 h-6 rounded-full hover:bg-red-100 text-stone-400 hover:text-red-600 flex items-center justify-center transition"
                title="Xóa thành viên"
              >
                <i class="fa-solid fa-xmark text-[10px]"></i>
              </button>
            </span>
            <span v-if="!(q.members && q.members.length)" class="text-xs text-stone-400 italic">
              Chưa có thành viên nào trong hàng đợi này
            </span>
          </div>

          <form @submit.prevent="onAddMember(q.id)" class="flex gap-2 pt-3 border-t border-stone-100">
            <BaseInput
              v-model="memberInputs[q.id]"
              placeholder="Máy nhánh"
              icon="fa-solid fa-phone"
              class="flex-1 min-w-0"
            />
            <BaseButton type="submit" size="sm" icon="fa-solid fa-user-plus">Thêm</BaseButton>
          </form>
        </div>
      </BaseCard>
    </div>

    <BaseCard v-else>
      <LoadState v-if="!loaded" :error="error" :loading="loading" @retry="load" />
      <EmptyState
        v-else
        icon="fa-solid fa-users-slash"
        title="Chưa có hàng đợi nào"
        description="Tạo hàng đợi đầu tiên (ví dụ sales hoặc support) để gom các máy nhánh vào trực chung."
      >
        <template #action><BaseButton size="sm" icon="fa-solid fa-plus" @click="adding = true">Thêm hàng đợi</BaseButton></template>
      </EmptyState>
    </BaseCard>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { api, errorText } from '../api/client';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import BaseSelect from '../components/ui/BaseSelect.vue';
import SidePanel from '../components/ui/SidePanel.vue';
import LoadState from '../components/ui/LoadState.vue';
import { useLoad } from '../composables/useLoad';
import { useToast } from '../composables/useToast';
import MetricTile from '../components/ui/MetricTile.vue';
import EmptyState from '../components/ui/EmptyState.vue';

interface QueueItem {
  id: string;
  name: string;
  strategy: string;
  members?: string[];
}

const queues = ref<QueueItem[]>([]);
const name = ref('');
const strategy = ref('leastrecent');
const memberInputs = reactive<Record<string, string>>({});
const adding = ref(false);
const formError = ref('');
const toast = useToast();

const STRATEGY: Record<string, string> = { leastrecent: 'rảnh lâu nhất', ringall: 'tất cả cùng lúc', rrmemory: 'xoay vòng đều' };
const emptyQueues = computed(() => queues.value.filter((q) => !q.members?.length).length);
const totalMembers = computed(() =>
  queues.value.reduce((sum, q) => sum + (q.members?.length || 0), 0)
);

const { loading, loaded, error, load } = useLoad(async () => {
  queues.value = (await api.listQueues<QueueItem[]>()) || [];
});

async function onCreateQueue() {
  formError.value = '';
  try {
    await api.createQueue({ name: name.value.trim(), strategy: strategy.value });
    name.value = '';
    adding.value = false;
    toast.success('Đã tạo hàng đợi. Thêm người trực để hàng đợi nhận cuộc gọi.');
    await load();
  } catch (e) {
    formError.value = errorText(e);
  }
}

async function onAddMember(queueId: string) {
  const ext = (memberInputs[queueId] || '').trim();
  if (!ext) return;
  try {
    await api.addQueueMember(queueId, { extension: ext });
    memberInputs[queueId] = '';
    await load();
  } catch (e) {
    toast.error(`Chưa thêm được máy ${ext}. ${errorText(e)}`);
  }
}

async function onRemoveMember(queueId: string, ext: string) {
  try {
    await api.removeQueueMember(queueId, { extension: ext });
    await load();
  } catch (e) {
    toast.error(`Chưa gỡ được máy ${ext}. ${errorText(e)}`);
  }
}

onMounted(load);
</script>
