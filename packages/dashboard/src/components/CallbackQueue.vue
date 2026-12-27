<template>
  <LoadState v-if="!loaded" :error="error" :loading="loading" @retry="$emit('retry')" />
  <ul v-else-if="groups.length" class="divide-y divide-stone-100">
    <li v-for="g in groups" :key="g.key" class="px-3 py-3 flex flex-wrap items-center gap-2">
      <button
        type="button"
        class="flex-1 min-w-0 text-left rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        :disabled="!g.customer"
        @click="g.customer && $emit('select', g.customer.id)"
      >
        <span class="block text-[13px] font-bold text-stone-900 truncate">{{ g.customer?.name || partyLabel(g.caller) }}</span>
        <span v-if="g.customer" class="block font-mono text-xs text-stone-700">{{ g.caller }}</span>
        <span class="block text-xs text-stone-500">{{ g.ids.length > 1 ? `${g.ids.length} lần, gần nhất ` : '' }}{{ dateTime(g.last) }}</span>
        <span class="block text-xs text-amber-700">{{ dispositionLook(g.disposition).label }}</span>
      </button>
      <IconButton
        v-if="hasNumber(g.caller)"
        :icon="sp.pendingTarget === g.caller ? 'fa-solid fa-spinner fa-spin' : 'fa-solid fa-phone'"
        :label="`Gọi lại ${g.customer?.name || g.caller}`"
        class="!bg-accent !border-accent !text-white hover:!bg-accent-hover disabled:opacity-40"
        :disabled="!!sp.activeCall || !!sp.incomingCall || !!sp.pendingTarget"
        @click="$emit('call', g.caller)"
      />
      <IconButton icon="fa-solid fa-check" :label="`Đánh dấu đã gọi lại ${g.customer?.name || partyLabel(g.caller)}`" :disabled="completing === g.key" class="disabled:opacity-40" @click="$emit('complete', g.key, g.ids)" />
      <p v-if="sp.dialIssue?.target === g.caller" role="alert" class="basis-full text-xs text-red-700"><i class="fa-solid fa-circle-exclamation mr-1"></i>{{ sp.dialIssue.message }}</p>
    </li>
  </ul>
  <EmptyState v-else icon="fa-solid fa-phone-volume" title="Không còn cuộc nhỡ nào" description="Cuộc gọi nhỡ chưa xử lý sẽ hiện ở đây cho cả nhóm." />
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useCustomersStore } from '../stores/customers';
import { useSoftphoneStore } from '../stores/softphone';
import { dateTime } from './ai/labels';
import { dispositionLook, hasNumber, partyLabel } from './ui/disposition';
import EmptyState from './ui/EmptyState.vue';
import IconButton from './ui/IconButton.vue';
import LoadState from './ui/LoadState.vue';
import { groupMissed, type CallbackItem } from './callbacks';

const props = defineProps<{ items: CallbackItem[]; loaded: boolean; loading: boolean; error: string; completing: string }>();
defineEmits<{ retry: []; select: [customerId: string]; call: [num: string]; complete: [key: string, ids: string[]] }>();

const sp = useSoftphoneStore();
const book = useCustomersStore();
const groups = computed(() => groupMissed(props.items).map((g) => ({ ...g, customer: hasNumber(g.caller) ? book.findByPhone(g.caller) : undefined })));
</script>
