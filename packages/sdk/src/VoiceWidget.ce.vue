<template>
  <div class="kallo-wrap">
    <div class="kallo-header">
      <span class="kallo-title">Kallo Webphone</span>
      <span class="kallo-badge" :class="'st-' + regStatus">{{ statusLabel }}</span>
    </div>

    <div v-if="incomingCall" class="kallo-popup">
      <div class="kallo-popup-title">Cuộc gọi đến: {{ incomingCall.remoteName || incomingCall.remoteNumber }}</div>
      <div class="kallo-row">
        <button class="kallo-btn success" @click="doAnswer">Nghe máy</button>
        <button class="kallo-btn danger" @click="doHangup">Từ chối</button>
      </div>
    </div>

    <div v-if="regStatus !== 'registered'" class="kallo-section">
      <input v-model="formServer" class="kallo-input" placeholder="ws://localhost:8088/ws" />
      <div class="kallo-row">
        <input v-model="formExt" class="kallo-input" placeholder="Máy nhánh (101)" />
        <input v-model="formPass" type="password" class="kallo-input" placeholder="Mật khẩu" />
      </div>
      <button class="kallo-btn primary" @click="doRegister">Kết nối</button>
    </div>

    <div v-else class="kallo-section">
      <input v-model="dialNumber" class="kallo-input dial-display" placeholder="Nhập số cần gọi..." />
      <div class="kallo-keypad">
        <button v-for="k in keys" :key="k" class="kallo-key" @click="pressKey(k)">{{ k }}</button>
      </div>

      <div v-if="activeCall" class="kallo-call-bar">
        <div class="kallo-call-info">
          {{ activeCall.remoteNumber }} — {{ activeCall.state }}
        </div>
        <div class="kallo-row">
          <button class="kallo-btn" @click="toggleMute">{{ activeCall.muted ? 'Bật mic' : 'Tắt mic' }}</button>
          <button class="kallo-btn" @click="toggleHold">{{ activeCall.held ? 'Tiếp tục' : 'Giữ máy' }}</button>
          <button class="kallo-btn danger" @click="doHangup">Cúp</button>
        </div>
      </div>
      <div v-else class="kallo-row">
        <button class="kallo-btn primary" @click="doCall">Gọi</button>
        <button class="kallo-btn" @click="doUnregister">Ngắt</button>
      </div>
    </div>

    <div v-if="errorMsg" class="kallo-error">{{ errorMsg }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { VoiceSDK } from './voice-sdk';
import type { CallInfo } from './types';

const props = defineProps<{
  server?: string;
  extension?: string;
  password?: string;
  token?: string;
}>();

const emit = defineEmits<{
  registered: [{ extension: string }];
  unregistered: [{ extension: string }];
  incomingCall: [CallInfo];
  callStarted: [CallInfo];
  callEnded: [CallInfo];
  error: [{ code: string; message: string }];
}>();

const sdk = new VoiceSDK();
const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

const formServer = ref(props.server || 'ws://localhost:8088/ws');
const formExt = ref(props.extension || '');
const formPass = ref(props.password || '');
const dialNumber = ref('');
const regStatus = ref<'idle' | 'registered' | 'error'>('idle');
const incomingCall = ref<CallInfo | null>(null);
const activeCall = ref<CallInfo | null>(null);
const errorMsg = ref('');

const statusLabel = computed(() => {
  if (regStatus.value === 'registered') return `Online (${formExt.value})`;
  if (regStatus.value === 'error') return 'Lỗi';
  return 'Offline';
});

sdk.on('registered', (p) => {
  regStatus.value = 'registered';
  errorMsg.value = '';
  emit('registered', p);
});
sdk.on('unregistered', (p) => {
  regStatus.value = 'idle';
  emit('unregistered', p);
});
sdk.on('incomingCall', (info) => {
  incomingCall.value = info;
  emit('incomingCall', info);
});
sdk.on('callStarted', (info) => {
  incomingCall.value = null;
  activeCall.value = info;
  emit('callStarted', info);
});
sdk.on('callEnded', (info) => {
  incomingCall.value = null;
  activeCall.value = null;
  emit('callEnded', info);
});
sdk.on('error', (err) => {
  regStatus.value = 'error';
  errorMsg.value = err.message;
  emit('error', err);
});

async function doRegister() {
  errorMsg.value = '';
  try {
    sdk.init({ server: formServer.value, extension: formExt.value, password: formPass.value });
    await sdk.register();
  } catch (e) {
    errorMsg.value = e instanceof Error ? e.message : String(e);
  }
}

async function doUnregister() {
  await sdk.unregister();
}

async function doCall() {
  if (!dialNumber.value.trim()) return;
  try {
    await sdk.call(dialNumber.value.trim());
    activeCall.value = sdk.getState();
  } catch (e) {
    errorMsg.value = e instanceof Error ? e.message : String(e);
  }
}

async function doAnswer() {
  try {
    await sdk.answer();
  } catch (e) {
    errorMsg.value = e instanceof Error ? e.message : String(e);
  }
}

async function doHangup() {
  await sdk.hangup();
}

function toggleMute() {
  if (!activeCall.value) return;
  if (activeCall.value.muted) sdk.unmute();
  else sdk.mute();
  activeCall.value = sdk.getState();
}

async function toggleHold() {
  if (!activeCall.value) return;
  if (activeCall.value.held) await sdk.unhold();
  else await sdk.hold();
  activeCall.value = sdk.getState();
}

function pressKey(k: string) {
  if (activeCall.value && activeCall.value.state === 'active') {
    sdk.sendDTMF(k);
  } else {
    dialNumber.value += k;
  }
}

onMounted(() => {
  if (props.server && props.extension && props.password) {
    void doRegister();
  }
});

onUnmounted(() => {
  void sdk.destroy();
});

defineExpose({ sdk });
</script>

<style>
:host {
  all: initial;
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 9999;
  font-family: system-ui, -apple-system, sans-serif;
}
.kallo-wrap {
  width: 288px;
  background: #ffffff;
  color: #0f172a;
  border-radius: 18px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.14);
  overflow: hidden;
  border: 1px solid #e2e8f0;
}
.kallo-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 14px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  font-size: 13px;
  font-weight: 700;
  color: #0f172a;
}
.kallo-badge {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  background: #e2e8f0;
  color: #475569;
}
.st-registered { background: #dcfce7; color: #16a34a; }
.st-error { background: #fee2e2; color: #dc2626; }
.kallo-section {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.kallo-row {
  display: flex;
  gap: 6px;
}
.kallo-input {
  width: 100%;
  box-sizing: border-box;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-size: 13px;
}
.kallo-input:focus {
  outline: none;
  border-color: #16a34a;
}
.dial-display {
  text-align: center;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 1px;
}
.kallo-keypad {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.kallo-key {
  padding: 10px 0;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #f8fafc;
  color: #0f172a;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}
.kallo-key:hover { background: #f0fdf4; border-color: #86efac; color: #16a34a; }
.kallo-btn {
  flex: 1;
  padding: 9px 10px;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #f8fafc;
  color: #334155;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.kallo-btn.primary { background: #16a34a; border-color: #16a34a; color: #ffffff; }
.kallo-btn.primary:hover { background: #15803d; }
.kallo-btn.success { background: #16a34a; border-color: #16a34a; color: #ffffff; }
.kallo-btn.danger { background: #dc2626; border-color: #dc2626; color: #ffffff; }
.kallo-popup {
  padding: 12px;
  background: #f0fdf4;
  border-bottom: 1px solid #bbf7d0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.kallo-popup-title {
  font-size: 13px;
  font-weight: 700;
  color: #15803d;
  text-align: center;
}
.kallo-call-bar {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 4px;
}
.kallo-call-info {
  font-size: 12px;
  font-weight: 600;
  color: #16a34a;
  text-align: center;
}
.kallo-error {
  padding: 8px 12px;
  background: #fef2f2;
  color: #b91c1c;
  border-top: 1px solid #fecaca;
  font-size: 12px;
}
</style>
