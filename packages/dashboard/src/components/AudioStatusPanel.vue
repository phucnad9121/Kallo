<template>
  <section class="space-y-2.5 text-xs" aria-label="Trạng thái âm thanh" aria-live="polite">
    <div v-if="status.callId" class="rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2.5 space-y-1">
      <div class="font-semibold text-stone-800"><i class="fa-solid fa-wave-square mr-1.5"></i>{{ connectionLabel }}</div>
      <p v-if="['disconnected', 'failed', 'closed'].includes(status.connection)" class="text-amber-800">
        Đường âm thanh bị gián đoạn. Trạng thái này được theo dõi riêng với kết nối máy nhánh.
      </p>
      <p v-if="status.microphone === 'requesting'" class="text-stone-600">Đang chờ bạn cho phép sử dụng micro…</p>
      <p v-if="status.connection === 'connected' && status.playback === 'idle'" class="text-stone-600">Chưa có luồng âm thanh phía bên kia để phát.</p>
    </div>
    <p v-if="issue" role="alert" class="rounded-2xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-amber-900">{{ issue }}</p>
    <p v-if="message" class="text-stone-600">{{ message }}</p>
    <BaseButton v-if="['blocked', 'error'].includes(status.playback)" size="sm" icon="fa-solid fa-volume-high" :loading="busy" class="w-full" @click="$emit('resume')">Bật âm thanh</BaseButton>
    <BaseButton v-if="active && ['ended', 'missing', 'unavailable', 'denied'].includes(status.microphone)" size="sm" variant="secondary" icon="fa-solid fa-microphone" :loading="busy" class="w-full" @click="$emit('retry')">Thử lại micro</BaseButton>
    <BaseButton v-if="!inCall" variant="ghost" size="sm" icon="fa-solid fa-microphone-lines" :loading="busy" class="w-full" @click="$emit('check')">Kiểm tra micro</BaseButton>
    <details v-if="stats" aria-live="off" class="rounded-2xl border border-stone-200 px-3 py-2.5 text-stone-600">
      <summary class="cursor-pointer list-none flex items-center justify-between font-medium text-stone-700">Chẩn đoán âm thanh<i class="fa-solid fa-chevron-down text-[10px] text-stone-400"></i></summary>
      <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 mt-3">
        <dt>Gói gửi / nhận</dt><dd class="text-right tabular-nums">{{ number(stats.packetsSent, 0) }} / {{ number(stats.packetsReceived, 0) }}</dd>
        <dt>Mất gói nhận</dt><dd class="text-right">{{ number(stats.packetsLost, 0) }} ({{ number(stats.packetLossPercent) }}%)</dd>
        <dt>Jitter</dt><dd class="text-right">{{ number(stats.jitterMs) }} ms</dd>
        <dt>RTT mạng</dt><dd class="text-right">{{ number(stats.roundTripTimeMs) }} ms</dd>
        <dt>Codec gửi</dt><dd class="text-right break-words">{{ stats.sendCodec || 'Chưa có' }}</dd>
        <dt>Codec nhận</dt><dd class="text-right break-words">{{ stats.receiveCodec || 'Chưa có' }}</dd>
        <dt>Đường kết nối</dt><dd class="text-right">{{ stats.candidateType || 'Chưa có' }}</dd>
        <dt>Candidate phía tổng đài</dt><dd class="text-right">{{ stats.remoteCandidateType || 'Chưa có' }}</dd>
        <dt>Giao thức candidate</dt><dd class="text-right">{{ stats.transportProtocol || 'Chưa có' }}</dd>
        <dt>Trình duyệt tới TURN</dt><dd class="text-right">{{ stats.relayProtocol || 'Chưa có' }}</dd>
      </dl>
      <p class="mt-3 text-[11px] leading-relaxed">Mất gói tính tích lũy; RTT là độ trễ mạng đi/về, không phải toàn bộ độ trễ giọng nói. Dấu — là chưa có số liệu. Khoảng lặng không đồng nghĩa mất tiếng.</p>
      <p class="mt-1 text-[11px]">Mẫu gần nhất: {{ new Date(stats.sampledAt).toLocaleTimeString('vi-VN') }}</p>
    </details>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { VoiceMediaStatus, VoiceMediaStats } from '../../../sdk/src/types';
import BaseButton from './ui/BaseButton.vue';
const props = defineProps<{ status: VoiceMediaStatus; stats: VoiceMediaStats | null; issue: string; message: string; busy: boolean; inCall: boolean; active: boolean }>();
defineEmits<{ resume: []; retry: []; check: [] }>();
const connectionLabel = computed(() => ({ idle: 'Chưa có luồng âm thanh', connecting: 'Đang thiết lập âm thanh',
  connected: 'Đã kết nối đường âm thanh', disconnected: 'Đường âm thanh bị gián đoạn', failed: 'Không kết nối được âm thanh', closed: 'Đường âm thanh đã đóng' })[props.status.connection]);
const number = (value: number | null, digits = 1) => value === null ? '—' : value.toLocaleString('vi-VN', { maximumFractionDigits: digits });
</script>
