<template>
  <BaseCard title="Tóm tắt" icon="fa-solid fa-file-lines">
    <template #actions>
      <BaseButton v-if="!editing" variant="ghost" size="sm" icon="fa-solid fa-pen-to-square" @click="start">Sửa</BaseButton>
    </template>

    <form v-if="editing" class="space-y-4" @submit.prevent="submit">
      <label class="block space-y-1.5">
        <span class="text-xs font-medium text-stone-700">Nội dung tóm tắt, mỗi dòng một ý</span>
        <textarea v-model="summary" rows="6" :class="AREA"></textarea>
      </label>
      <div class="space-y-2">
        <span class="text-xs font-medium text-stone-700">Việc cần làm</span>
        <div v-for="(it, i) in actions" :key="i" class="flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 p-2.5">
          <input v-model="it.text" :class="FIELD" class="flex-1 min-w-[180px]" placeholder="Việc cần làm" aria-label="Việc cần làm" />
          <select v-model="it.owner" :class="FIELD" aria-label="Người làm">
            <option value="">Chưa rõ ai làm</option>
            <option value="agent">Nhân viên</option>
            <option value="customer">Khách</option>
          </select>
          <input v-model="it.due" type="date" :class="FIELD" aria-label="Hạn làm" />
          <button type="button" class="w-8 h-8 text-stone-400 hover:text-red-600" aria-label="Bỏ việc này" @click="actions.splice(i, 1)">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
        <BaseButton variant="ghost" size="sm" icon="fa-solid fa-plus" @click="actions.push({ text: '', owner: '', due: '', evidence: [] })">
          Thêm việc
        </BaseButton>
      </div>
      <div class="flex justify-end gap-2">
        <BaseButton variant="ghost" size="sm" @click="editing = false">Hủy</BaseButton>
        <BaseButton type="submit" size="sm" :loading="saving">Lưu</BaseButton>
      </div>
    </form>

    <div v-else class="space-y-5">
      <div class="flex flex-wrap items-center gap-2">
        <BaseBadge :tone="mood.tone" :icon="mood.icon">{{ mood.label }}</BaseBadge>
        <BaseBadge v-for="t in analysis.topics" :key="t" tone="neutral" icon="fa-solid fa-tag">{{ t }}</BaseBadge>
      </div>
      <p v-if="analysis.customer_intent" class="text-sm text-stone-800">
        <span class="font-semibold">Khách cần:</span> {{ analysis.customer_intent }}
      </p>
      <ul v-if="analysis.summary.length" class="space-y-2.5">
        <li v-for="(s, i) in analysis.summary" :key="i" class="text-sm text-stone-800 leading-relaxed">
          {{ s.text }}
          <EvidenceLinks :ids="s.evidence" />
          <span v-if="s.needs_review" class="ml-1 text-xs text-amber-700">
            <i class="fa-solid fa-triangle-exclamation mr-1"></i>Có con số không khớp hội thoại
          </span>
        </li>
      </ul>
      <p v-else class="text-sm text-stone-500">Cuộc gọi quá ngắn hoặc không đủ nội dung để tóm tắt.</p>

      <div v-if="analysis.action_items.length" class="space-y-2">
        <h3 class="text-[13px] font-semibold text-stone-900">Việc cần làm</h3>
        <ul class="space-y-2">
          <li v-for="(it, i) in analysis.action_items" :key="i" class="rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-800">
            <div>{{ it.text }}</div>
            <div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-500">
              <span v-if="it.owner">{{ speakerLabel(it.owner) }} làm</span>
              <span v-if="it.due">Hạn {{ dateText(it.due) }}</span>
              <EvidenceLinks :ids="it.evidence" />
            </div>
          </li>
        </ul>
      </div>

      <details v-if="analysis.review?.original_summary || analysis.review?.original_action_items" class="text-sm text-stone-600">
        <summary class="cursor-pointer text-[13px] font-medium">Xem bản gốc của AI</summary>
        <ul class="mt-2 list-disc pl-5 space-y-1">
          <li v-for="(s, i) in analysis.review?.original_summary" :key="`s${i}`">{{ s.text }}</li>
          <li v-for="(s, i) in analysis.review?.original_action_items" :key="`a${i}`">Việc cần làm: {{ s.text }}</li>
        </ul>
      </details>
    </div>
  </BaseCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { ActionItem, Analysis, ReviewPatch } from '../../api/ai';
import BaseBadge from '../ui/BaseBadge.vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseCard from '../ui/BaseCard.vue';
import EvidenceLinks from './EvidenceLinks.vue';
import { AREA, dateText, FIELD, sentimentLook, speakerLabel } from './labels';

const props = defineProps<{
  analysis: Analysis;
  saving: boolean;
  save: (p: ReviewPatch) => Promise<boolean>;
  beforeEdit: () => Promise<boolean>;
}>();
const editing = ref(false);
const summary = ref('');
const actions = ref<ActionItem[]>([]);
const mood = computed(() => sentimentLook(props.analysis.sentiment));
const lines = () => summary.value.split('\n').map((s) => s.trim()).filter(Boolean);
const usedActions = () => actions.value.filter((a) => a.text.trim());

async function start() {
  if (!(await props.beforeEdit())) return;
  summary.value = props.analysis.summary.map((s) => s.text).join('\n');
  actions.value = props.analysis.action_items.map((a) => ({ ...a, owner: a.owner ?? '', due: a.due ?? '' }));
  editing.value = true;
}

// Chỉ gửi phần thật sự đổi, để bản của AI không bị đánh dấu là đã sửa.
async function submit() {
  const patch: ReviewPatch = {};
  if (lines().join('\n') !== props.analysis.summary.map((s) => s.text).join('\n')) patch.summary = lines();
  const key = (l: ActionItem[]) => JSON.stringify(l.map((a) => [a.text, a.owner || '', a.due || '']));
  if (key(usedActions()) !== key(props.analysis.action_items)) patch.action_items = usedActions();
  if (!Object.keys(patch).length || (await props.save(patch))) editing.value = false;
}
</script>
