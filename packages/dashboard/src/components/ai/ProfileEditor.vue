<template>
  <form class="space-y-6" @submit.prevent="submit">
    <BaseInput v-model="name" label="Tên hồ sơ" placeholder="VD: Chăm sóc sau bán" :maxlength="80" required />

    <section v-for="g in GROUPS" :key="g.key" class="space-y-2.5">
      <div>
        <h3 class="text-sm font-semibold text-stone-900">{{ g.title }}</h3>
        <p class="text-[13px] text-stone-500">{{ g.help }}</p>
      </div>
      <div v-for="(it, i) in groups[g.key]" :key="i" class="flex flex-wrap items-start gap-2 rounded-xl border border-stone-200 p-2.5">
        <input v-model="it.label" :class="FIELD" class="w-full sm:w-52" placeholder="Tên" :aria-label="`${g.title}: tên`" maxlength="80" />
        <input v-model="it.description" :class="FIELD" class="flex-1 min-w-[200px]" :placeholder="g.example" :aria-label="`${g.title}: mô tả`" maxlength="300" />
        <select v-if="g.key === 'alerts'" v-model="it.speaker" :class="FIELD" aria-label="Chỉ tính khi ai nói">
          <option value="">Bất kỳ ai nói</option>
          <option value="customer">Khách nói</option>
          <option value="agent">Nhân viên nói</option>
        </select>
        <button type="button" class="w-9 h-9 text-stone-400 hover:text-red-600" :aria-label="`Bỏ ${it.label || 'dòng này'}`" @click="groups[g.key].splice(i, 1)"><i class="fa-solid fa-trash-can"></i></button>
      </div>
      <BaseButton v-if="groups[g.key].length < 15" variant="ghost" size="sm" icon="fa-solid fa-plus" @click="groups[g.key].push({ key: '', label: '', description: '', speaker: '' })">Thêm</BaseButton>
    </section>

    <label class="block space-y-1.5">
      <span class="text-sm font-semibold text-stone-900">Từ riêng của doanh nghiệp</span>
      <span class="block text-[13px] text-stone-500">Tên sản phẩm, dịch vụ, địa danh để AI chép đúng. Mỗi dòng một từ.</span>
      <textarea v-model="vocabulary" rows="4" :class="AREA"></textarea>
    </label>

    <label class="block space-y-1.5">
      <span class="text-sm font-semibold text-stone-900">Bảng giá để đối chiếu</span>
      <span class="block text-[13px] text-stone-500">Mỗi dòng: tên, dấu hai chấm, số tiền. VD: Gói cơ bản: 300000</span>
      <textarea v-model="prices" rows="4" :class="AREA"></textarea>
    </label>

    <p v-if="problem" class="text-sm text-red-700" role="alert"><i class="fa-solid fa-circle-exclamation mr-1.5"></i>{{ problem }}</p>
    <div class="flex justify-end gap-2">
      <BaseButton variant="ghost" size="sm" @click="$emit('cancel')">Hủy</BaseButton>
      <BaseButton type="submit" size="sm" :loading="saving">Lưu hồ sơ</BaseButton>
    </div>
  </form>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import type { Profile, ProfileItem } from '../../api/ai';
import BaseButton from '../ui/BaseButton.vue';
import BaseInput from '../ui/BaseInput.vue';
import { AREA, FIELD } from './labels';

const props = defineProps<{ profile: Profile; takenIds: string[]; saving: boolean }>();
const emit = defineEmits<{ save: [p: Profile]; cancel: [] }>();

type GroupKey = 'criteria' | 'alerts' | 'fields';
const GROUPS: { key: GroupKey; title: string; help: string; example: string }[] = [
  { key: 'criteria', title: 'Tiêu chí chấm', help: 'AI chỉ chấm khi tìm được câu làm bằng chứng.', example: 'Khi nào thì đạt? VD: Nhân viên xác nhận lại địa chỉ giao hàng.' },
  { key: 'alerts', title: 'Cảnh báo', help: 'Những tình huống cần người quản lý chú ý.', example: 'Dấu hiệu nhận biết. VD: Khách đòi hoàn tiền.' },
  { key: 'fields', title: 'Thông tin cần lấy', help: 'Mỗi cuộc gọi AI sẽ điền các ô này nếu có nhắc tới.', example: 'Mô tả. VD: Mã đơn hàng khách đọc.' },
];

const copy = (l: ProfileItem[]) => l.map((i) => ({ ...i, description: i.description ?? '', speaker: i.speaker ?? '' }));
const name = ref(props.profile.name);
const groups = reactive<Record<GroupKey, ProfileItem[]>>({ criteria: copy(props.profile.criteria), alerts: copy(props.profile.alerts), fields: copy(props.profile.fields) });
const vocabulary = ref(props.profile.vocabulary.join('\n'));
const prices = ref(props.profile.prices.map((p) => `${p.name}: ${p.amount}`).join('\n'));
const problem = ref('');

// Mã ổn định để báo cáo cũ và mới cộng chung được; mục đã có thì giữ mã dù đổi tên.
function slug(text: string, taken: string[], fallback: string): string {
  const ascii = text.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '');
  let base = ascii.replace(/[^a-z0-9]+/g, '_').replace(/^[^a-z]+|_+$/g, '').slice(0, 34) || fallback;
  for (let i = 2, first = base; taken.includes(base); i++) base = `${first}_${i}`;
  return base;
}

function submit() {
  problem.value = '';
  const out: Record<GroupKey, ProfileItem[]> = { criteria: [], alerts: [], fields: [] };
  for (const g of GROUPS) {
    const rows = groups[g.key].filter((i) => i.label.trim() || i.description?.trim());
    if (rows.some((i) => !i.label.trim())) {
      problem.value = `${g.title}: có dòng chưa đặt tên.`;
      return;
    }
    const taken = rows.map((i) => i.key).filter(Boolean);
    out[g.key] = rows.map((i) => {
      if (i.key) return i;
      const key = slug(i.label, taken, 'item');
      taken.push(key);
      return { ...i, key };
    });
  }
  const list: Profile['prices'] = [];
  for (const line of prices.value.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const m = /^(.+?):\s*([\d.,\s]+)(?:đ|vnd)?$/i.exec(line);
    const amount = m ? Number(m[2].replace(/\D/g, '')) : 0;
    if (!m || !amount) {
      problem.value = `Bảng giá: dòng "${line}" chưa đúng dạng "Tên: số tiền".`;
      return;
    }
    list.push({ name: m[1].trim(), amount });
  }
  emit('save', {
    ...props.profile,
    ...out,
    id: props.profile.id || slug(name.value, props.takenIds, 'profile'),
    name: name.value.trim(),
    vocabulary: vocabulary.value.split('\n').map((s) => s.trim()).filter(Boolean),
    prices: list,
  });
}
</script>
