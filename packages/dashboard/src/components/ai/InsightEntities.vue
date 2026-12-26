<template>
  <BaseCard title="Dữ liệu quan trọng" :subtitle="subtitle" icon="fa-solid fa-list-check">
    <template v-if="canReveal" #actions>
      <BaseButton variant="ghost" size="sm" :icon="revealed ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye'" @click="$emit('reveal', !revealed)">
        {{ revealed ? 'Che số cá nhân' : 'Hiện đầy đủ' }}
      </BaseButton>
    </template>

    <ul v-if="entities.length" class="divide-y divide-stone-100 -my-3">
      <li v-for="e in entities" :key="e.id" class="py-3">
        <div class="flex items-start gap-3">
          <i :class="entityType(e.type).icon" class="mt-1 w-4 text-center text-sm text-stone-400"></i>
          <div class="min-w-0 flex-1">
            <div class="text-xs text-stone-500">{{ entityType(e.type).label }}</div>
            <form v-if="editing === e.id" class="mt-1 flex flex-wrap items-center gap-2" @submit.prevent="submit(e)">
              <input v-model="draft" :class="FIELD" class="flex-1 min-w-[140px]" :placeholder="hint(e.type)" :aria-label="entityType(e.type).label" />
              <BaseButton type="submit" size="sm" :loading="saving">Lưu</BaseButton>
              <BaseButton variant="ghost" size="sm" @click="editing = ''">Hủy</BaseButton>
            </form>
            <template v-else>
              <div class="text-[15px] font-semibold text-stone-900 break-words">{{ entityValue(e, e.value) }}</div>
              <div v-if="e.original_value" class="text-xs text-stone-500">AI ghi nhận: {{ entityValue(e, e.original_value) }}</div>
              <div v-if="e.status === 'needs_review' && e.reason" class="text-xs text-amber-700 mt-0.5">{{ e.reason }}</div>
              <EvidenceLinks :ids="e.evidence" class="mt-1.5" />
            </template>
          </div>
          <div v-if="editing !== e.id" class="flex flex-col items-end gap-1.5 shrink-0">
            <BaseBadge :tone="entityStatusLook(e.status).tone" :icon="entityStatusLook(e.status).icon">{{ entityStatusLook(e.status).label }}</BaseBadge>
            <div class="flex items-center gap-3 text-xs font-medium">
              <button v-if="e.status === 'needs_review'" type="button" class="py-1 text-accent-ink hover:underline" :disabled="saving" @click="save({ entities: [{ id: e.id }] })">
                Đúng rồi
              </button>
              <button type="button" class="py-1 text-stone-500 hover:text-stone-900 hover:underline" @click="start(e)">Sửa</button>
            </div>
          </div>
        </div>
      </li>
    </ul>
    <p v-else class="text-sm text-stone-500">Không có số điện thoại, số tiền hay ngày hẹn nào trong cuộc gọi.</p>
  </BaseCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Entity, ReviewPatch } from '../../api/ai';
import BaseBadge from '../ui/BaseBadge.vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseCard from '../ui/BaseCard.vue';
import EvidenceLinks from './EvidenceLinks.vue';
import { entityStatusLook, entityType, entityValue, FIELD } from './labels';

const props = defineProps<{
  entities: Entity[];
  canReveal: boolean;
  revealed: boolean;
  saving: boolean;
  save: (p: ReviewPatch) => Promise<boolean>;
}>();
defineEmits<{ reveal: [on: boolean] }>();

const editing = ref('');
const draft = ref('');
const pending = computed(() => props.entities.filter((e) => e.status === 'needs_review').length);
const subtitle = computed(() => (pending.value ? `${pending.value} giá trị cần bạn xác nhận` : 'Đã đối chiếu với hội thoại'));

const hint = (type: string) => (type === 'datetime' ? 'VD: 2026-01-31 hoặc 2026-01-31T14:30' : type === 'money' ? 'VD: 1500000' : 'Nhập giá trị đúng');

function start(e: Entity) {
  draft.value = e.value.includes('*') ? '' : e.value; // giá trị đang che thì nhập lại từ đầu
  editing.value = e.id;
}
async function submit(e: Entity) {
  if (await props.save({ entities: [{ id: e.id, value: draft.value }] })) editing.value = '';
}
</script>
