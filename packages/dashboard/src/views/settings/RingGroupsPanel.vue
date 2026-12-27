<template>
  <div class="space-y-6">
    <PageHeader title="Nhóm đổ chuông" icon="fa-solid fa-people-group" subtitle="Một số nội bộ 700-799 đổ chuông nhiều máy nhánh: cùng lúc hoặc lần lượt.">
      <template v-if="auth.isAdmin" #actions>
        <BaseButton size="sm" icon="fa-solid fa-plus" @click="create">Thêm nhóm đổ chuông</BaseButton>
      </template>
    </PageHeader>
    <ReadOnlyNote />
    <SidePanel v-model:open="adding" :title="editing ? `Sửa nhóm ${form.number}` : 'Thêm nhóm đổ chuông'" v-model:error="formError">
      <form class="space-y-3.5" @submit.prevent="save">
        <div class="grid grid-cols-3 gap-2">
          <BaseInput v-model="form.number" label="Số nhóm" placeholder="701" :disabled="editing" required />
          <BaseInput v-model="form.name" label="Tên nhóm" placeholder="Kinh doanh" class="col-span-2" />
        </div>
        <div class="grid grid-cols-2 gap-2">
          <BaseSelect v-model="form.strategy" label="Kiểu đổ chuông">
            <option value="ringall">Đổ cùng lúc</option>
            <option value="hunt">Lần lượt từng máy</option>
          </BaseSelect>
          <BaseInput v-model="form.ring_timeout" label="Số giây đổ (mỗi máy)" type="number" />
        </div>
        <div>
          <p class="text-xs font-semibold text-stone-500 mb-2">Thành viên <span class="font-normal">(thứ tự chọn là thứ tự đổ khi lần lượt)</span></p>
          <div class="flex flex-wrap gap-2">
            <button v-for="e in extensions" :key="e.id" type="button" class="px-3 py-1.5 rounded-full border text-sm transition"
              :class="form.members.includes(e.number) ? 'bg-accent text-white border-accent' : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'"
              @click="toggle(e.number)">
              <span v-if="form.members.includes(e.number)" class="font-mono text-xs mr-1">{{ form.members.indexOf(e.number) + 1 }}.</span>{{ e.number }}
            </button>
          </div>
          <p v-if="loaded && !extensions.length" class="text-sm text-stone-400">Chưa có máy nhánh nào.</p>
        </div>
        <div class="flex gap-2">
          <BaseButton type="submit" icon="fa-solid fa-floppy-disk" class="flex-1">Lưu nhóm</BaseButton>
          <BaseButton v-if="editing" type="button" variant="secondary" @click="adding = false">Hủy</BaseButton>
        </div>
      </form>
    </SidePanel>

    <BaseCard title="Danh sách nhóm đổ chuông" icon="fa-solid fa-list" no-padding>
      <table v-if="groups.length" class="w-full text-sm text-left">
        <thead class="bg-[#FAFAF9] text-xs text-stone-500 uppercase border-b border-stone-100">
          <tr>
            <th class="px-5 py-3">Số</th>
            <th class="px-5 py-3">Kiểu</th>
            <th class="px-5 py-3">Thành viên</th>
            <th class="px-5 py-3"></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-stone-100">
          <tr v-for="g in groups" :key="g.number">
            <td class="px-5 py-3"><span class="font-mono font-bold text-stone-800">{{ g.number }}</span> <span class="text-stone-500">{{ g.name }}</span></td>
            <td class="px-5 py-3"><BaseBadge tone="neutral">{{ g.strategy === 'hunt' ? 'Lần lượt' : 'Cùng lúc' }} · {{ g.ring_timeout }}s</BaseBadge></td>
            <td class="px-5 py-3 font-mono text-stone-600">{{ g.members.join(', ') }}</td>
            <td class="px-5 py-3 text-right whitespace-nowrap">
              <BaseButton v-if="auth.isAdmin" variant="ghost" size="sm" icon="fa-solid fa-pen" aria-label="Sửa" title="Sửa" @click="edit(g)" />
              <BaseButton v-if="auth.isAdmin" variant="danger" size="sm" icon="fa-solid fa-trash" aria-label="Xóa" title="Xóa" @click="remove(g.number)" />
            </td>
          </tr>
        </tbody>
      </table>
      <LoadState v-else-if="!loaded" :error="error" :loading="loading" @retry="load" />
      <EmptyState v-else icon="fa-solid fa-people-group" title="Chưa có nhóm đổ chuông" description="Một số nội bộ làm nhiều máy cùng đổ chuông.">
        <template v-if="auth.isAdmin" #action><BaseButton size="sm" icon="fa-solid fa-plus" @click="create">Thêm nhóm đổ chuông</BaseButton></template>
      </EmptyState>
    </BaseCard>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useConfirm } from '../../composables/useConfirm';
import { api, apiFetch } from '../../api/client';
import { useToast } from '../../composables/useToast';
import { useAuthStore } from '../../stores/auth';
import ReadOnlyNote from '../../components/ui/ReadOnlyNote.vue';
import PageHeader from '../../components/ui/PageHeader.vue';
import BaseCard from '../../components/ui/BaseCard.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseBadge from '../../components/ui/BaseBadge.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';
import SidePanel from '../../components/ui/SidePanel.vue';
import EmptyState from '../../components/ui/EmptyState.vue';
import LoadState from '../../components/ui/LoadState.vue';
import { useLoad } from '../../composables/useLoad';

interface RingGroup { number: string; name: string; strategy: 'ringall' | 'hunt'; ring_timeout: number; members: string[] }
const toast = useToast();
const auth = useAuthStore();
const ERROR_VI: Record<string, string> = {
  'number must be 700-799': 'Số nhóm phải từ 700 đến 799',
  'members must have 1-32 extensions': 'Chọn từ 1 đến 32 máy nhánh',
  'ring_timeout must be 5-120 seconds': 'Số giây đổ chuông từ 5 đến 120',
  'ring group is used by an inbound route': 'Nhóm đang được đầu số định tuyến tới, gỡ định tuyến trước',
};
const groups = ref<RingGroup[]>([]);
const extensions = ref<{ id: string; number: string }[]>([]);
const editing = ref(false);
const adding = ref(false);
const formError = ref('');
const blank = () => ({ number: '', name: '', strategy: 'ringall' as RingGroup['strategy'], ring_timeout: '25', members: [] as string[] });
const form = reactive(blank());

function errMsg(e: unknown) {
  const raw = e instanceof Error ? e.message : String(e);
  const key = raw.match(/"error"\s*:\s*"([^"]+)"/)?.[1] || raw;
  return ERROR_VI[key] || key.replace('extension ', 'Không có máy nhánh ').replace(' not found', '');
}
function toggle(n: string) {
  const i = form.members.indexOf(n);
  i >= 0 ? form.members.splice(i, 1) : form.members.push(n);
}
function reset() { Object.assign(form, blank()); editing.value = false; }
// Đang sửa dở một nhóm mà bấm Thêm thì bắt đầu form mới; đang thêm dở thì giữ nguyên.
function create() { if (editing.value) reset(); adding.value = true; }
function edit(g: RingGroup) { Object.assign(form, { ...g, ring_timeout: String(g.ring_timeout), members: [...g.members] }); editing.value = true; adding.value = true; }

const { loading, loaded, error, load } = useLoad(async () => {
  const [g, x] = await Promise.all([
    apiFetch<RingGroup[]>('/pbx/ring-groups'),
    api.listExtensions<{ id: string; number: string }[]>(),
  ]);
  groups.value = g || [];
  extensions.value = x || [];
});
async function save() {
  formError.value = '';
  try {
    await apiFetch(`/pbx/ring-groups/${form.number.trim()}`, {
      method: 'PUT',
      body: JSON.stringify({ name: form.name, strategy: form.strategy, ring_timeout: Number(form.ring_timeout) || 25, members: form.members }),
    });
    toast.success('Đã lưu nhóm đổ chuông');
    reset();
    adding.value = false;
    await load();
  } catch (e) {
    formError.value = errMsg(e);
  }
}
const { confirm } = useConfirm();
async function remove(num: string) {
  if (!(await confirm({ title: `Xóa nhóm đổ chuông ${num}?`, message: 'Gọi vào số nhóm này sẽ không còn máy nào đổ chuông. Nhóm còn dùng ở định tuyến vào thì phải gỡ ở đó trước.', action: 'Xóa nhóm đổ chuông', danger: true }))) return;
  try {
    await apiFetch(`/pbx/ring-groups/${num}`, { method: 'DELETE' });
    await load();
  } catch (e) {
    toast.error(errMsg(e));
  }
}
onMounted(load);
</script>
