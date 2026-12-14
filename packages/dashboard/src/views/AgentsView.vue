<template>
  <div class="space-y-6">
    <PageHeader
      title="Nhân viên & Máy nhánh"
      subtitle="Tạo tài khoản đăng nhập cho nhân viên và gán máy nhánh họ được dùng"
      icon="fa-solid fa-id-badge"
    >
      <template #actions>
        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="load">Làm mới</BaseButton>
      </template>
    </PageHeader>

    <div class="grid gap-4 sm:grid-cols-3">
      <MetricTile hero label="Tổng nhân viên" :value="items.length" hint="Có tài khoản đăng nhập" icon="fa-solid fa-users" />
      <MetricTile label="Agent" :value="countRole('agent')" hint="Nghe gọi tại Bàn làm việc" icon="fa-solid fa-headset" />
      <MetricTile label="Supervisor" :value="countRole('supervisor')" hint="Giám sát, nghe lén, nhắc bài" icon="fa-solid fa-user-shield" />
    </div>

    <div
      v-if="error"
      class="flex items-center gap-2.5 text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-2xl"
    >
      <i class="fa-solid fa-circle-exclamation"></i>
      <span>{{ error }}</span>
    </div>

    <div class="grid gap-6 lg:grid-cols-12 items-start">
      <div class="lg:col-span-4">
        <BaseCard title="Thêm nhân viên" subtitle="Nhân viên đăng nhập bằng email này" icon="fa-solid fa-user-plus">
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
              <option value="agent">Agent (nghe gọi)</option>
              <option value="supervisor">Supervisor (giám sát)</option>
            </BaseSelect>
            <BaseSelect v-model="form.extension" label="Máy nhánh" icon="fa-solid fa-phone">
              <option value="" disabled>Chọn máy nhánh còn trống</option>
              <option v-for="n in freeExtensions" :key="n" :value="n">{{ n }}</option>
            </BaseSelect>
            <p v-if="!freeExtensions.length" class="text-[11px] text-stone-500">
              <i class="fa-solid fa-circle-info mr-1"></i>
              Mọi máy nhánh đã có người dùng. Tạo thêm ở tab Máy nhánh.
            </p>
            <BaseButton type="submit" :loading="saving" icon="fa-solid fa-circle-plus" class="w-full" :disabled="!form.extension">
              {{ saving ? 'Đang tạo...' : 'Tạo tài khoản & gán máy nhánh' }}
            </BaseButton>
          </form>
        </BaseCard>
      </div>

      <div class="lg:col-span-8">
        <BaseCard
          title="Danh sách nhân viên"
          :subtitle="`${items.length} nhân viên · đổi máy nhánh sẽ ngắt ngay phiên đang dùng máy nhánh cũ`"
          icon="fa-solid fa-list"
          no-padding
        >
          <div v-if="items.length" class="overflow-x-auto">
            <table class="w-full text-sm text-left">
              <thead class="bg-slate-50/80 text-slate-500 text-xs uppercase border-b border-slate-100">
                <tr>
                  <th class="px-6 py-3.5">Nhân viên</th>
                  <th class="px-6 py-3.5">Vai trò</th>
                  <th class="px-6 py-3.5">Máy nhánh</th>
                  <th class="px-6 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                <tr v-for="a in items" :key="a.id" class="hover:bg-stone-50/70 transition">
                  <td class="px-6 py-3.5">
                    <div class="flex items-center gap-2.5">
                      <span class="w-8 h-8 rounded-full bg-slate-100 text-slate-600 text-xs font-bold flex items-center justify-center shrink-0">
                        {{ initials(a.name) }}
                      </span>
                      <div class="min-w-0">
                        <BaseInput v-if="editingId === a.id" v-model="edit.name" placeholder="Họ tên" />
                        <div v-else class="text-slate-800 font-semibold truncate">{{ a.name }}</div>
                        <div class="text-[11px] text-stone-400 truncate">{{ a.email }}</div>
                      </div>
                    </div>
                  </td>
                  <td class="px-6 py-3.5">
                    <BaseBadge :tone="a.role === 'supervisor' ? 'info' : 'neutral'" :icon="a.role === 'supervisor' ? 'fa-solid fa-user-shield' : 'fa-solid fa-headset'">
                      {{ a.role === 'supervisor' ? 'Supervisor' : 'Agent' }}
                    </BaseBadge>
                  </td>
                  <td class="px-6 py-3.5">
                    <BaseSelect v-if="editingId === a.id" v-model="edit.extension" icon="fa-solid fa-phone">
                      <option v-for="n in extensionChoices(a)" :key="n" :value="n">{{ n }}</option>
                    </BaseSelect>
                    <span
                      v-else
                      class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5F5F4] text-[#0A0A0A] font-mono font-bold text-xs"
                    >
                      <i class="fa-solid fa-phone text-[10px]"></i>
                      {{ a.extension }}
                    </span>
                  </td>
                  <td class="px-6 py-3.5">
                    <div class="flex justify-end gap-2">
                      <template v-if="editingId === a.id">
                        <BaseButton size="sm" icon="fa-solid fa-check" :loading="saving" @click="onSave(a)">Lưu</BaseButton>
                        <BaseButton size="sm" variant="secondary" icon="fa-solid fa-xmark" @click="editingId = ''">Hủy</BaseButton>
                      </template>
                      <template v-else>
                        <BaseButton size="sm" variant="secondary" icon="fa-solid fa-pen" @click="startEdit(a)">Sửa</BaseButton>
                        <BaseButton size="sm" variant="danger" icon="fa-solid fa-trash" @click="onDelete(a)">Xóa</BaseButton>
                      </template>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <EmptyState
            v-else
            icon="fa-solid fa-user-slash"
            title="Chưa có nhân viên nào"
            description="Tạo tài khoản ở khung bên trái. Agent chưa được gán máy nhánh sẽ không kết nối được Webphone."
          />
        </BaseCard>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { api } from '../api/client';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import BaseSelect from '../components/ui/BaseSelect.vue';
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

const items = ref<Agent[]>([]);
const allExtensions = ref<string[]>([]);
const saving = ref(false);
const error = ref('');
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

async function load() {
  error.value = '';
  try {
    const [agents, exts] = await Promise.all([
      api.listAgents<Agent[]>(),
      api.listExtensions<Extension[]>().catch(() => [] as Extension[]),
    ]);
    items.value = agents || [];
    const numbers = new Set([...DEV_EXTENSIONS, ...(exts || []).filter((e) => e.active).map((e) => e.number)]);
    allExtensions.value = [...numbers].sort();
    if (form.extension && !freeExtensions.value.includes(form.extension)) form.extension = '';
  } catch (e) {
    error.value = explain(e);
  }
}

async function onCreate() {
  saving.value = true;
  error.value = '';
  try {
    await api.createAgent({ ...form, name: form.name.trim(), email: form.email.trim() });
    Object.assign(form, { name: '', email: '', password: '', role: 'agent', extension: '' });
    await load();
  } catch (e) {
    error.value = explain(e);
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
  error.value = '';
  try {
    await api.updateAgent(a.id, { name: edit.name.trim(), extension: edit.extension });
    editingId.value = '';
    await load();
  } catch (e) {
    error.value = explain(e);
  } finally {
    saving.value = false;
  }
}

async function onDelete(a: Agent) {
  if (!confirm(`Xóa ${a.name}? Tài khoản đăng nhập bị xóa và máy nhánh ${a.extension} được giải phóng.`)) return;
  error.value = '';
  try {
    await api.deleteAgent(a.id);
    await load();
  } catch (e) {
    error.value = explain(e);
  }
}

onMounted(load);
</script>
