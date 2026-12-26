<template>
  <div class="space-y-6">
    <PageHeader
      title="Nhân viên & Máy nhánh"
      subtitle="Tạo tài khoản đăng nhập cho nhân viên và gán máy nhánh họ được dùng"
      icon="fa-solid fa-id-badge"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="load">Làm mới</BaseButton>
        <BaseButton v-if="auth.isAdmin" size="sm" icon="fa-solid fa-user-plus" @click="adding = true">Thêm nhân viên</BaseButton>
      </template>
    </PageHeader>

    <div v-if="items.length" class="tile-grid sm:grid-cols-3">
      <MetricTile hero label="Tổng nhân viên" :value="items.length" icon="fa-solid fa-users" />
      <MetricTile label="Nghe gọi" :value="countRole('agent')" icon="fa-solid fa-headset" />
      <MetricTile label="Giám sát" :value="countRole('supervisor')" icon="fa-solid fa-user-shield" />
    </div>

    <ReadOnlyNote />

    <SidePanel v-model:open="adding" title="Thêm nhân viên" v-model:error="formError">
      <form @submit.prevent="onCreate" class="space-y-4">
        <BaseInput v-model="form.name" label="Họ tên" placeholder="Ví dụ: Nguyễn Minh Quân" icon="fa-solid fa-user" required />
        <!-- Không cho trình duyệt tự điền email/mật khẩu admin đang đăng nhập vào tài khoản mới. -->
        <BaseInput
          v-model="form.email"
          label="Email đăng nhập"
          type="email"
          placeholder="quan@congty.vn"
          icon="fa-solid fa-envelope"
          autocomplete="off"
          required
        />
        <BaseInput
          v-model="form.password"
          label="Mật khẩu ban đầu"
          type="password"
          placeholder="Tối thiểu 8 ký tự"
          icon="fa-solid fa-lock"
          autocomplete="new-password"
          required
        />
        <BaseSelect v-model="form.role" label="Vai trò" icon="fa-solid fa-user-tag">
          <option value="agent">Nghe gọi (Agent)</option>
          <option value="supervisor">Giám sát (Supervisor)</option>
        </BaseSelect>
        <BaseSelect v-model="form.extension" label="Máy nhánh" icon="fa-solid fa-phone">
          <option value="" disabled>Chọn máy nhánh còn trống</option>
          <option v-for="n in freeExtensions" :key="n" :value="n">{{ n }}</option>
        </BaseSelect>
        <p v-if="!freeExtensions.length" class="text-xs text-stone-500">
          <i class="fa-solid fa-circle-info mr-1"></i>
          Mọi máy nhánh đã có người dùng. <RouterLink to="/app/settings?tab=extensions" class="font-semibold text-accent-ink hover:underline">Tạo thêm máy nhánh</RouterLink>
        </p>
        <BaseButton type="submit" :loading="saving" icon="fa-solid fa-circle-plus" class="w-full" :disabled="!form.extension">
          {{ saving ? 'Đang tạo...' : 'Tạo tài khoản & gán máy nhánh' }}
        </BaseButton>
      </form>
    </SidePanel>

    <BaseCard
      title="Danh sách nhân viên"
      :subtitle="loaded ? `${items.length} nhân viên` : ''"
      icon="fa-solid fa-list"
      no-padding
    >
      <ul v-if="items.length" class="divide-y divide-stone-100">
        <li v-for="a in items" :key="a.id" class="px-4 sm:px-6 py-3.5 hover:bg-stone-50/70 transition">
          <form v-if="editingId === a.id" class="flex flex-wrap items-end gap-3" @submit.prevent="onSave(a)">
            <BaseInput v-model="edit.name" label="Họ tên" class="flex-1 min-w-[180px]" required />
            <BaseSelect v-model="edit.extension" label="Máy nhánh" icon="fa-solid fa-phone" class="w-36">
              <option v-for="n in extensionChoices(a)" :key="n" :value="n">{{ n }}</option>
            </BaseSelect>
            <div class="flex gap-2">
              <BaseButton type="submit" size="sm" icon="fa-solid fa-check" :loading="saving">Lưu</BaseButton>
              <BaseButton size="sm" variant="secondary" @click="editingId = ''">Hủy</BaseButton>
            </div>
          </form>
          <div v-else class="flex flex-wrap items-center gap-x-4 gap-y-2.5">
            <div class="flex flex-1 basis-56 items-center gap-3 min-w-0">
              <span class="w-9 h-9 rounded-full bg-stone-100 text-stone-600 text-xs font-bold flex items-center justify-center shrink-0">
                {{ initials(a.name) }}
              </span>
              <div class="min-w-0">
                <div class="text-sm text-stone-800 font-semibold break-words">{{ a.name }}</div>
                <div class="text-xs text-stone-500 [overflow-wrap:anywhere]">{{ a.email }}</div>
              </div>
            </div>
            <BaseBadge :tone="a.role === 'supervisor' ? 'info' : 'neutral'" :icon="a.role === 'supervisor' ? 'fa-solid fa-user-shield' : 'fa-solid fa-headset'">
              {{ a.role === 'supervisor' ? 'Giám sát' : 'Nghe gọi' }}
            </BaseBadge>
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-100 text-stone-800 font-mono font-bold text-xs">
              <i class="fa-solid fa-phone text-[10px]"></i>{{ a.extension }}
            </span>
            <div v-if="auth.isAdmin" class="flex gap-1.5 ml-auto">
              <IconButton icon="fa-solid fa-pen" :label="`Sửa ${a.name}`" @click="startEdit(a)" />
              <IconButton danger icon="fa-solid fa-trash" :label="`Xóa ${a.name}`" @click="onDelete(a)" />
            </div>
          </div>
        </li>
      </ul>
      <LoadState v-else-if="!loaded" :error="error" :loading="loading" @retry="load" />
      <EmptyState
        v-else
        icon="fa-solid fa-user-slash"
        title="Chưa có nhân viên nào"
        :description="auth.isAdmin ? 'Tạo tài khoản đăng nhập và gán máy nhánh. Người chưa có máy nhánh sẽ không nghe gọi được.' : 'Quản trị viên chưa tạo tài khoản nhân viên nào.'"
      >
        <template v-if="auth.isAdmin" #action><BaseButton size="sm" icon="fa-solid fa-user-plus" @click="adding = true">Thêm nhân viên</BaseButton></template>
      </EmptyState>
    </BaseCard>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useConfirm } from '../composables/useConfirm';
import { api } from '../api/client';
import { useLoad } from '../composables/useLoad';
import { useToast } from '../composables/useToast';
import { useAuthStore } from '../stores/auth';
import ReadOnlyNote from '../components/ui/ReadOnlyNote.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import BaseSelect from '../components/ui/BaseSelect.vue';
import IconButton from '../components/ui/IconButton.vue';
import SidePanel from '../components/ui/SidePanel.vue';
import LoadState from '../components/ui/LoadState.vue';
import MetricTile from '../components/ui/MetricTile.vue';
import EmptyState from '../components/ui/EmptyState.vue';

interface Agent {
  id: string;
  name: string;
  email: string;
  role: 'agent' | 'supervisor';
  extension: string;
}

interface Extension {
  number: string;
  active: boolean;
}

// Máy nhánh dev sinh từ file (make ext-gen) không có trong database nhưng vẫn gán được.
const DEV_EXTENSIONS = ['101', '102'];

const auth = useAuthStore();
const items = ref<Agent[]>([]);
const allExtensions = ref<string[]>([]);
const saving = ref(false);
const adding = ref(false);
const formError = ref('');
const toast = useToast();
const form = reactive({ name: '', email: '', password: '', role: 'agent', extension: '' });
const editingId = ref('');
const edit = reactive({ name: '', extension: '' });

const assigned = computed(() => new Set(items.value.map((a) => a.extension)));
const freeExtensions = computed(() => allExtensions.value.filter((n) => !assigned.value.has(n)));

function countRole(role: Agent['role']) {
  return items.value.filter((a) => a.role === role).length;
}

// Khi sửa: máy nhánh hiện tại của người này + các máy nhánh còn trống.
function extensionChoices(a: Agent) {
  return [a.extension, ...freeExtensions.value].sort();
}

function initials(name: string) {
  return (name || 'A')
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

// Đổi lỗi HTTP của API sang câu dễ hiểu.
function explain(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.startsWith('HTTP 409')) return 'Email đã được dùng hoặc máy nhánh đã gán cho người khác.';
  if (msg.startsWith('HTTP 400')) {
    if (msg.includes('password')) return 'Mật khẩu cần tối thiểu 8 ký tự.';
    if (msg.includes('email')) return 'Email không hợp lệ.';
    return 'Thông tin chưa hợp lệ, kiểm tra lại các ô.';
  }
  if (msg.startsWith('HTTP 403')) return 'Chỉ quản trị viên mới được thay đổi nhân viên.';
  if (msg.startsWith('HTTP 404')) return 'Nhân viên không còn tồn tại, hãy làm mới danh sách.';
  return msg;
}

const { loading, loaded, error, load } = useLoad(async () => {
    const [agents, exts] = await Promise.all([
      api.listAgents<Agent[]>(),
      api.listExtensions<Extension[]>().catch(() => [] as Extension[]),
    ]);
    items.value = agents || [];
    const numbers = new Set([...DEV_EXTENSIONS, ...(exts || []).filter((e) => e.active).map((e) => e.number)]);
    allExtensions.value = [...numbers].sort();
    if (form.extension && !freeExtensions.value.includes(form.extension)) form.extension = '';
});

async function onCreate() {
  saving.value = true;
  formError.value = '';
  try {
    await api.createAgent({ ...form, name: form.name.trim(), email: form.email.trim() });
    Object.assign(form, { name: '', email: '', password: '', role: 'agent', extension: '' });
    adding.value = false;
    toast.success('Đã tạo tài khoản nhân viên');
    await load();
  } catch (e) {
    formError.value = explain(e);
  } finally {
    saving.value = false;
  }
}

function startEdit(a: Agent) {
  editingId.value = a.id;
  edit.name = a.name;
  edit.extension = a.extension;
}

async function onSave(a: Agent) {
  saving.value = true;
  try {
    await api.updateAgent(a.id, { name: edit.name.trim(), extension: edit.extension });
    editingId.value = '';
    await load();
  } catch (e) {
    toast.error(explain(e));
  } finally {
    saving.value = false;
  }
}

const { confirm } = useConfirm();
async function onDelete(a: Agent) {
  if (!(await confirm({ title: `Xóa nhân viên ${a.name}?`, message: `Tài khoản đăng nhập bị xóa và máy nhánh ${a.extension} được giải phóng.`, action: 'Xóa nhân viên', danger: true }))) return;
  try {
    await api.deleteAgent(a.id);
    await load();
  } catch (e) {
    toast.error(explain(e));
  }
}

onMounted(load);
</script>
