<template>
  <BaseCard title="Thông tin theo hồ sơ" subtitle="Các trường do doanh nghiệp tự chọn" icon="fa-solid fa-table-list">
    <dl class="divide-y divide-stone-100 -my-3">
      <div v-for="(f, key) in fields" :key="key" class="py-3">
        <dt class="flex items-center justify-between text-xs text-stone-500">
          <span>{{ f.label }}<span v-if="f.edited"> (đã sửa)</span></span>
          <button v-if="editing !== key" type="button" class="font-medium hover:text-stone-900 hover:underline" @click="start(String(key))">Sửa</button>
        </dt>
        <dd class="mt-0.5 text-sm text-stone-900">
          <form v-if="editing === key" class="flex flex-wrap items-center gap-2" @submit.prevent="submit(String(key))">
            <input v-model="draft" :class="FIELD" class="flex-1 min-w-[140px]" :aria-label="f.label" />
            <BaseButton type="submit" size="sm" :loading="saving">Lưu</BaseButton>
            <BaseButton variant="ghost" size="sm" @click="editing = ''">Hủy</BaseButton>
          </form>
          <template v-else>{{ f.value || 'Không nhắc tới' }} <EvidenceLinks :ids="f.evidence" /></template>
        </dd>
      </div>
    </dl>
  </BaseCard>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import type { Analysis, ReviewPatch } from '../../api/ai';
import BaseButton from '../ui/BaseButton.vue';
import BaseCard from '../ui/BaseCard.vue';
import EvidenceLinks from './EvidenceLinks.vue';
import { FIELD } from './labels';

const props = defineProps<{
  fields: Analysis['fields'];
  saving: boolean;
  save: (p: ReviewPatch) => Promise<boolean>;
  beforeEdit: () => Promise<boolean>;
}>();
const editing = ref('');
const draft = ref('');

async function start(key: string) {
  if (!(await props.beforeEdit())) return;
  draft.value = props.fields[key].value;
  editing.value = key;
}
async function submit(key: string) {
  if (await props.save({ fields: { [key]: draft.value } })) editing.value = '';
}
</script>
