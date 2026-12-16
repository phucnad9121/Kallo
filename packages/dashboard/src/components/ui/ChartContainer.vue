<template>
  <BaseCard :title="title" :subtitle="subtitle" :icon="icon">
    <template v-if="$slots.actions" #actions>
      <slot name="actions" />
    </template>

    <div v-if="$slots.legend" class="flex flex-wrap items-center gap-4 pb-4 mb-2 border-b border-slate-100 text-[13px] text-slate-600">
      <slot name="legend" />
    </div>

    <div class="flex-1 flex flex-col justify-center min-h-[260px]">
      <slot v-if="!empty" />
      <EmptyState
        v-else
        :icon="emptyIcon"
        :title="emptyTitle || 'Chưa có dữ liệu'"
        :description="emptyDescription"
      />
    </div>
  </BaseCard>
</template>

<script setup lang="ts">
import BaseCard from './BaseCard.vue';
import EmptyState from './EmptyState.vue';

defineProps<{
  title: string;
  subtitle?: string;
  icon?: string;
  empty?: boolean;
  emptyIcon?: string;
  emptyTitle?: string;
  emptyDescription?: string;
}>();
</script>
