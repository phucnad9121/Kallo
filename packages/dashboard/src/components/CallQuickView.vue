<template>
  <aside
    ref="box"
    tabindex="-1"
    role="dialog"
    :aria-label="`Xem nhanh cuộc ${partyLabel(call.caller)} gọi ${partyLabel(call.callee)}`"
    class="!mt-0 fixed inset-y-0 right-0 z-40 w-full sm:w-[420px] bg-white border-l border-stone-200 shadow-xl flex flex-col focus:outline-none"
    @keydown.esc="$emit('close')"
  >
    <header class="shrink-0 px-5 py-4 border-b border-stone-100 flex items-start justify-between gap-3">
      <div class="min-w-0">
        <h2 class="font-mono text-base font-bold text-stone-900 break-words">
          {{ partyLabel(call.caller) }}<i class="fa-solid fa-arrow-right text-xs text-stone-400 mx-2" aria-label="gọi tới"></i>{{ partyLabel(call.callee) }}
        </h2>
        <div class="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-stone-600">
          <BaseBadge :tone="look(call.disposition).tone" :icon="look(call.disposition).icon">{{ look(call.disposition).label }}</BaseBadge>
          <span>{{ dateTime(call.ended_at) }}, {{ clock(call.duration) }}</span>
        </div>
      </div>
      <IconButton icon="fa-solid fa-xmark" label="Đóng xem nhanh" @click="$emit('close')" />
    </header>

    <div class="flex-1 overflow-y-auto p-5 space-y-5">
      <InsightAudio class="!h-auto" subtitle="" :path="callRecordingPath(call.id)" />

      <section class="space-y-2.5">
        <h3 class="text-sm font-semibold text-stone-900">Tóm tắt AI</h3>
        <p v-if="state === 'loading'" role="status" class="text-sm text-stone-500"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Đang tải...</p>
        <div v-else-if="state === 'error'" role="alert" class="space-y-2.5 text-sm text-stone-600">
          <p>{{ error }}</p>
          <BaseButton size="sm" variant="secondary" icon="fa-solid fa-rotate" @click="load">Thử lại</BaseButton>
        </div>
        <template v-else-if="insight && insight.summary.length">
          <ul class="space-y-1.5 text-sm text-stone-700 leading-relaxed list-disc pl-5">
            <li v-for="(s, i) in insight.summary" :key="i">{{ s.text }}</li>
          </ul>
          <div class="flex flex-wrap gap-2">
            <BaseBadge v-if="insight.sentiment" :tone="sentimentLook(insight.sentiment).tone" :icon="sentimentLook(insight.sentiment).icon">Khách {{ sentimentLook(insight.sentiment).label.toLowerCase() }}</BaseBadge>
            <BaseBadge v-if="insight.alerts.length" tone="warning" icon="fa-solid fa-triangle-exclamation">{{ insight.alerts.length }} cảnh báo</BaseBadge>
          </div>
        </template>
        <p v-else-if="insight" class="text-sm text-stone-600">{{ insight.status === 'failed' ? failureText(insight) : statusLook(insight.status).label }}</p>
        <p v-else class="text-sm text-stone-600">Cuộc gọi chưa được phân tích.</p>
      </section>
    </div>

    <footer class="shrink-0 px-5 py-4 border-t border-stone-100 space-y-2.5">
      <p v-if="sp.dialIssue?.target === other" role="alert" class="text-xs text-red-700"><i class="fa-solid fa-circle-exclamation mr-1"></i>{{ sp.dialIssue.message }}</p>
      <div class="flex flex-wrap gap-2">
        <BaseButton
          v-if="hasNumber(other)"
          size="sm"
          icon="fa-solid fa-phone"
          :loading="sp.pendingTarget === other"
          :disabled="!!sp.activeCall || !!sp.incomingCall || !!sp.pendingTarget"
          @click="callBack"
        >
          {{ sp.pendingTarget === other ? 'Đang kết nối...' : `Gọi ${other}` }}
        </BaseButton>
        <BaseButton size="sm" variant="secondary" icon="fa-solid fa-up-right-from-square" @click="router.push(`/app/calls/${call.id}`)">Mở trang chi tiết</BaseButton>
      </div>
    </footer>
  </aside>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { aiApi, aiErrorMessage, callRecordingPath, httpStatus, type Analysis } from '../api/ai';
import { useSoftphoneStore } from '../stores/softphone';
import InsightAudio from './ai/InsightAudio.vue';
import { clock, dateTime, failureText, sentimentLook, statusLook } from './ai/labels';
import { dispositionLook as look, hasNumber, partyLabel } from './ui/disposition';
import BaseBadge from './ui/BaseBadge.vue';
import BaseButton from './ui/BaseButton.vue';
import IconButton from './ui/IconButton.vue';

const props = defineProps<{ call: { id: string; caller: string; callee: string; disposition: string; duration: number; ended_at: string } }>();
defineEmits<{ close: [] }>();

const sp = useSoftphoneStore();
const router = useRouter();
const box = ref<HTMLElement>();
const insight = ref<Analysis | null>(null);
const state = ref<'loading' | 'ready' | 'error'>('loading');
const error = ref('');
// Gọi lại phía bên kia: cuộc do chính mình gọi đi thì là số nhận, còn lại là số gọi.
const other = computed(() => (props.call.caller === sp.extension ? props.call.callee : props.call.caller));

async function load() {
  const id = props.call.id;
  state.value = 'loading';
  insight.value = null;
  try {
    const got = await aiApi.getByCall(id);
    if (id !== props.call.id) return;
    insight.value = got;
    state.value = 'ready';
  } catch (e) {
    if (id !== props.call.id) return;
    error.value = aiErrorMessage(e);
    state.value = httpStatus(e) === 404 ? 'ready' : 'error';
  }
}

async function callBack() {
  const before = sp.activeCall?.id;
  await sp.dial(other.value);
  // Phím trong cuộc gọi nằm ở Bàn làm việc.
  if (sp.activeCall && sp.activeCall.id !== before) void router.push('/app/workspace');
}

watch(() => props.call.id, () => { void load(); void nextTick(() => box.value?.focus({ preventScroll: true })); });
onMounted(() => { void load(); box.value?.focus({ preventScroll: true }); });
</script>
