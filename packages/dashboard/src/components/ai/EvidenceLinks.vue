<template>
  <span v-if="items.length" class="inline-flex flex-wrap gap-1 align-middle">
    <button
      v-for="s in items"
      :key="s.id"
      type="button"
      :title="`${speakerLabel(s.speaker)}: ${s.text}`"
      :aria-label="`Nghe bằng chứng tại ${clock(s.start)}`"
      class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-stone-100 border border-stone-200 text-[11px] font-mono text-stone-600 hover:border-accent hover:text-accent-ink transition focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      @click="ctx.open(s.id)"
    >
      <i class="fa-solid fa-play text-[8px]"></i>{{ clock(s.start) }}
    </button>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { Segment } from '../../api/ai';
import { useInsight } from './context';
import { clock, speakerLabel } from './labels';

const props = defineProps<{ ids: string[] }>();
const ctx = useInsight();
const items = computed(() => props.ids.map(ctx.segment).filter((s): s is Segment => !!s));
</script>
