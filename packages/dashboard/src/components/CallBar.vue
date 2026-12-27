<template>
  <section v-if="call" aria-label="Cuộc gọi đang diễn ra" class="bg-white border border-accent-line rounded-2xl shadow-xl p-4 space-y-3">
    <div class="flex items-center gap-3">
      <span class="w-10 h-10 rounded-full bg-accent text-white flex items-center justify-center shrink-0"><i class="fa-solid fa-phone text-sm"></i></span>
      <div class="min-w-0 flex-1">
        <div class="text-sm font-bold text-stone-900 truncate">{{ name || call.remoteName || call.remoteNumber }}</div>
        <div class="text-xs text-stone-600">
          <span v-if="name" class="font-mono">{{ call.remoteNumber }}, </span>{{ stateText }}
          <span v-if="answered" class="font-mono font-semibold text-stone-800">{{ sp.formattedTimer }}</span>
        </div>
      </div>
    </div>
    <p v-if="sp.mediaIssue || sp.errorMsg" role="alert" class="text-xs text-red-700"><i class="fa-solid fa-circle-exclamation mr-1"></i>{{ sp.mediaIssue || sp.errorMsg }}</p>
    <div class="flex items-center gap-2">
      <IconButton
        :icon="call.muted ? 'fa-solid fa-microphone-slash' : 'fa-solid fa-microphone'"
        :label="call.muted ? 'Bật mic (Alt + M)' : 'Tắt mic (Alt + M)'"
        aria-keyshortcuts="Alt+M"
        :aria-pressed="call.muted"
        :class="{ '!bg-accent !border-accent !text-white': call.muted }"
        @click="sp.toggleMute()"
      />
      <IconButton
        :icon="call.held ? 'fa-solid fa-play' : 'fa-solid fa-pause'"
        :label="call.held ? 'Tiếp tục (Alt + H)' : 'Giữ máy (Alt + H)'"
        aria-keyshortcuts="Alt+H"
        :aria-pressed="call.held"
        :disabled="!answered"
        class="disabled:opacity-40"
        :class="{ '!bg-accent !border-accent !text-white': call.held }"
        @click="sp.toggleHold()"
      />
      <BaseButton size="sm" variant="secondary" class="flex-1 !px-3" @click="router.push('/app/workspace')">Mở hồ sơ</BaseButton>
      <button type="button" class="px-3.5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-[13px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-red-600" @click="sp.hangup()">
        <i class="fa-solid fa-phone-slash text-xs"></i>Kết thúc
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useCustomersStore } from '../stores/customers';
import { useSoftphoneStore } from '../stores/softphone';
import BaseButton from './ui/BaseButton.vue';
import IconButton from './ui/IconButton.vue';

// Điều khiển cuộc gọi ở mọi trang trừ Bàn làm việc, nơi đã có khung điện thoại đầy đủ.
const sp = useSoftphoneStore();
const book = useCustomersStore();
const router = useRouter();
const call = computed(() => sp.activeCall);
const name = computed(() => (call.value ? book.nameOf(call.value.remoteNumber) : ''));
const answered = computed(() => call.value?.state === 'active' || call.value?.state === 'held');
const stateText = computed(() => {
  if (call.value?.held) return 'đang giữ máy';
  if (answered.value) return 'đang nói chuyện';
  return call.value?.state === 'connecting' ? 'đang kết nối...' : 'đang đổ chuông...';
});
</script>
