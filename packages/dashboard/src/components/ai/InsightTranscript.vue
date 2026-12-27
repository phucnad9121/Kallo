<template>
  <BaseCard title="Nội dung hội thoại" :subtitle="`${segments.length} câu thoại`" icon="fa-solid fa-comments">
    <template #actions>
      <label class="flex items-center gap-2 rounded-full border border-stone-200 px-3 py-1.5 focus-within:border-accent">
        <i class="fa-solid fa-magnifying-glass text-xs text-stone-400"></i>
        <input
          v-model="term"
          type="search"
          placeholder="Tìm trong hội thoại"
          aria-label="Tìm trong hội thoại"
          class="w-36 bg-transparent text-[13px] text-stone-900 placeholder:text-stone-400 focus:outline-none"
        />
      </label>
    </template>
    <div ref="box" class="space-y-3 max-h-[620px] lg:max-h-[max(360px,calc(100vh-430px))] overflow-auto pr-1">
      <div
        v-for="seg in shown"
        :key="seg.id"
        :data-seg="seg.id"
        class="group flex flex-col gap-1"
        :class="seg.speaker === 'agent' ? 'items-end' : 'items-start'"
      >
        <div class="flex items-center gap-2 text-[11px] px-1 text-stone-500">
          <i :class="seg.speaker === 'agent' ? 'fa-solid fa-headset' : 'fa-solid fa-user'" class="text-stone-400"></i>
          <span class="font-semibold text-stone-600">{{ speakerLabel(seg.speaker) }}</span>
          <span class="font-mono">{{ clock(seg.start) }}</span>
          <span v-if="seg.low_confidence" class="text-amber-700" title="Âm thanh chưa rõ, nên nghe lại đoạn này">
            <i class="fa-solid fa-ear-listen mr-1"></i>Nghe chưa rõ
          </span>
          <span v-if="seg.original_text" :title="`AI chép: ${seg.original_text}`"><i class="fa-solid fa-pen mr-1"></i>Đã sửa</span>
          <button
            v-if="editing !== seg.id"
            type="button"
            class="p-1.5 -my-1.5 text-stone-400 hover:text-accent-ink [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
            :aria-label="`Sửa câu tại ${clock(seg.start)}`"
            @click="startEdit(seg)"
          >
            <i class="fa-solid fa-pen-to-square"></i>
          </button>
        </div>
        <form v-if="editing === seg.id" class="w-full max-w-[88%] space-y-2" @submit.prevent="saveEdit(seg)">
          <textarea v-model="draft" rows="3" :class="AREA" aria-label="Nội dung câu thoại"></textarea>
          <div class="flex justify-end gap-2">
            <BaseButton v-if="seg.original_text" variant="ghost" size="sm" @click="restore(seg)">Về bản AI chép</BaseButton>
            <BaseButton variant="ghost" size="sm" @click="editing = ''">Hủy</BaseButton>
            <BaseButton type="submit" size="sm" :loading="saving">Lưu</BaseButton>
          </div>
        </form>
        <button
          v-else
          type="button"
          class="max-w-[88%] px-4 py-3 rounded-2xl border border-stone-200 text-left text-sm leading-relaxed text-stone-900 [overflow-wrap:anywhere] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          :class="[
            seg.speaker === 'agent' ? 'bg-stone-100 rounded-tr-sm' : 'bg-white rounded-tl-sm',
            active === seg.id ? 'ring-2 ring-accent border-accent' : 'hover:border-stone-400',
          ]"
          @click="ctx.open(seg.id)"
        >
          {{ seg.text }}
        </button>
      </div>
      <p v-if="!shown.length" class="text-sm text-stone-500 py-6 text-center">
        {{ term ? 'Không có câu nào chứa từ này.' : 'Không nghe thấy lời nói trong ghi âm.' }}
      </p>
    </div>
  </BaseCard>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import type { ReviewPatch, Segment } from '../../api/ai';
import { fold } from '../search';
import BaseButton from '../ui/BaseButton.vue';
import BaseCard from '../ui/BaseCard.vue';
import { useInsight } from './context';
import { AREA, clock, speakerLabel } from './labels';

const props = defineProps<{
  segments: Segment[];
  active: string;
  saving: boolean;
  save: (p: ReviewPatch) => Promise<boolean>;
  beforeEdit: () => Promise<boolean>;
}>();
const ctx = useInsight();
const term = ref('');
const editing = ref('');
const draft = ref('');
const box = ref<HTMLElement | null>(null);

const shown = computed(() => {
  const t = fold(term.value);
  return t ? props.segments.filter((s) => fold(s.text).includes(t)) : props.segments;
});

async function startEdit(seg: Segment) {
  if (!(await props.beforeEdit())) return;
  draft.value = props.segments.find((s) => s.id === seg.id)?.text ?? seg.text;
  editing.value = seg.id;
}
async function saveEdit(seg: Segment) {
  if (await props.save({ segments: [{ id: seg.id, text: draft.value }] })) editing.value = '';
}
async function restore(seg: Segment) {
  if (await props.save({ segments: [{ id: seg.id, text: '' }] })) editing.value = '';
}

// Chỉ cuộn bên trong khung hội thoại, không kéo cả trang.
async function reveal(id: string) {
  if (!shown.value.some((s) => s.id === id)) term.value = '';
  await nextTick();
  const node = box.value?.querySelector<HTMLElement>(`[data-seg="${CSS.escape(id)}"]`);
  if (!box.value || !node) return;
  const top = node.getBoundingClientRect().top - box.value.getBoundingClientRect().top + box.value.scrollTop;
  box.value.scrollTo({ top: top - box.value.clientHeight / 3, behavior: 'smooth' });
}
defineExpose({ reveal });
</script>
