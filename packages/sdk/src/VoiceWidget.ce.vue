<template>
  <link
    rel="stylesheet"
    href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css"
  />

  <!-- Nút thu gọn nổi góc phải dưới -->
  <button
    v-if="collapsed"
    type="button"
    class="kallo-fab"
    :class="{ 'is-ringing': Boolean(incomingCall) }"
    @click="collapsed = false"
    title="Mở Kallo Webphone"
  >
    <span class="kallo-fab-icon">
      <i :class="incomingCall ? 'fa-solid fa-phone-volume' : 'fa-solid fa-headset'"></i>
    </span>
    <span class="kallo-fab-text">
      <span class="kallo-fab-title">{{ incomingCall ? 'Cuộc gọi đến!' : 'Kallo Phone' }}</span>
      <span class="kallo-fab-sub">{{ statusLabel }}</span>
    </span>
    <span class="kallo-dot" :class="'dot-' + regStatus"></span>
  </button>

  <!-- Khung Webphone chính -->
  <div v-else class="kallo-wrap">
    <div class="kallo-header">
      <div class="kallo-brand">
        <span class="kallo-logo"><i class="fa-solid fa-headset"></i></span>
        <div>
          <div class="kallo-title">Kallo Webphone</div>
          <div class="kallo-sub">Điện thoại web</div>
        </div>
      </div>

      <div class="kallo-header-right">
        <span class="kallo-badge" :class="'st-' + regStatus">
          <i class="fa-solid fa-circle kallo-badge-dot"></i>
          {{ statusLabel }}
        </span>
        <button type="button" class="kallo-icon-btn" @click="collapsed = true" title="Thu gọn">
          <i class="fa-solid fa-minus"></i>
        </button>
      </div>
    </div>

    <!-- Popup cuộc gọi đến -->
    <div v-if="incomingCall" class="kallo-popup">
      <div class="kallo-popup-top">
        <span class="kallo-ring-circle">
          <i class="fa-solid fa-phone-volume"></i>
        </span>
        <div class="kallo-meta">
          <div class="kallo-popup-label">Cuộc gọi đến</div>
          <div class="kallo-popup-title">
            {{ incomingCall.remoteName || incomingCall.remoteNumber }}
          </div>
        </div>
      </div>
      <div class="kallo-row">
        <button type="button" class="kallo-btn primary" @click="doAnswer">
          <i class="fa-solid fa-phone"></i> Nghe máy
        </button>
        <button type="button" class="kallo-btn danger" @click="doHangup">
          <i class="fa-solid fa-phone-slash"></i> Từ chối
        </button>
      </div>
    </div>

    <div v-if="regStatus !== 'registered' && !activeCall && !incomingCall" class="kallo-section">
      <div class="kallo-row">
        <label class="kallo-field">
          <span class="kallo-label">Máy nhánh</span>
          <div class="kallo-input-wrap">
            <i class="fa-solid fa-phone kallo-input-ico"></i>
            <input
              v-model="formExt"
              :disabled="connecting"
              class="kallo-input has-ico"
              placeholder="101"
              autocomplete="off"
              name="kallo-ext"
            />
          </div>
        </label>
        <label v-if="!tokenUrl" class="kallo-field">
          <span class="kallo-label">Mật khẩu</span>
          <div class="kallo-input-wrap">
            <i class="fa-solid fa-lock kallo-input-ico"></i>
            <input
              v-model="formPass"
              :disabled="connecting"
              type="password"
              class="kallo-input has-ico"
              placeholder="••••••"
              autocomplete="new-password"
              name="kallo-pass"
              @keyup.enter="doRegister"
            />
          </div>
        </label>
      </div>

      <button type="button" class="kallo-btn primary kallo-btn-lg" :disabled="connecting" @click="doRegister">
        <i :class="connecting ? 'fa-solid fa-spinner fa-spin' : 'fa-solid fa-plug'"></i>
        <span>{{ connecting ? 'Đang kết nối...' : 'Kết nối máy nhánh' }}</span>
      </button>
      <button v-if="connecting" type="button" class="kallo-btn secondary" @click="doUnregister">Hủy kết nối</button>
    </div>

    <!-- Bàn phím & Điều khiển cuộc gọi -->
    <div v-else-if="!incomingCall" class="kallo-section">
      <!-- Thẻ thông tin cuộc gọi đang diễn ra -->
      <div v-if="activeCall" class="kallo-active-card">
        <div class="kallo-active-top">
          <span class="kallo-active-avatar"><i class="fa-solid fa-user"></i></span>
          <div class="kallo-meta">
            <div class="kallo-active-num">{{ activeCall.remoteNumber }}</div>
            <div class="kallo-active-state">
              <span>{{ callStateLabel }}</span>
              <span v-if="activeCall.state === 'active'" class="kallo-timer">{{ formattedTimer }}</span>
            </div>
          </div>
        </div>

        <div class="kallo-controls">
          <button
            type="button"
            class="kallo-ctrl"
            :class="{ active: activeCall.muted }"
            @click="toggleMute"
          >
            <i :class="activeCall.muted ? 'fa-solid fa-microphone-slash' : 'fa-solid fa-microphone'"></i>
            <span>{{ activeCall.muted ? 'Bật mic' : 'Tắt mic' }}</span>
          </button>

          <button
            type="button"
            class="kallo-ctrl"
            :class="{ active: activeCall.held }"
            @click="toggleHold"
          >
            <i :class="activeCall.held ? 'fa-solid fa-play' : 'fa-solid fa-pause'"></i>
            <span>{{ activeCall.held ? 'Tiếp tục' : 'Giữ máy' }}</span>
          </button>

          <button
            type="button"
            class="kallo-ctrl"
            :class="{ active: showTransfer }"
            @click="showTransfer = !showTransfer"
          >
            <i class="fa-solid fa-share"></i>
            <span>Chuyển</span>
          </button>
        </div>

        <div v-if="showTransfer" class="kallo-transfer-box">
          <input
            v-model="transferTarget"
            class="kallo-input"
            placeholder="Chuyển tới số máy"
            @keyup.enter="doTransfer"
          />
          <button type="button" class="kallo-btn primary" title="Chuyển cuộc gọi" aria-label="Chuyển cuộc gọi" @click="doTransfer">
            <i class="fa-solid fa-paper-plane"></i>
          </button>
        </div>

        <button type="button" class="kallo-btn danger kallo-btn-lg" @click="doHangup">
          <i class="fa-solid fa-phone-slash"></i>
          <span>Kết thúc cuộc gọi</span>
        </button>
      </div>

      <!-- Ô nhập số & Bàn phím số -->
      <div v-if="!activeCall" class="kallo-dial-wrap">
        <input
          v-model="dialNumber"
          class="kallo-input dial-display"
          placeholder="Nhập số cần gọi..."
          @keyup.enter="doCall"
        />
        <button
          v-if="dialNumber"
          type="button"
          class="kallo-clear-btn"
          @click="dialNumber = dialNumber.slice(0, -1)"
          title="Xóa 1 ký tự"
        >
          <i class="fa-solid fa-delete-left"></i>
        </button>
      </div>

      <div class="kallo-keypad">
        <button
          v-for="k in keypad"
          :key="k.digit"
          type="button"
          class="kallo-key"
          @click="pressKey(k.digit)"
        >
          <span class="kallo-key-digit">{{ k.digit }}</span>
          <span v-if="k.sub" class="kallo-key-sub">{{ k.sub }}</span>
        </button>
      </div>

      <div v-if="!activeCall" class="kallo-row">
        <button type="button" class="kallo-btn primary kallo-btn-lg" @click="doCall">
          <i class="fa-solid fa-phone"></i>
          <span>Gọi ngay</span>
        </button>
        <button type="button" class="kallo-btn ghost-danger" @click="doUnregister" title="Ngắt kết nối máy nhánh">
          <i class="fa-solid fa-right-from-bracket"></i>
        </button>
      </div>
    </div>

    <div class="kallo-section kallo-audio-status" aria-live="polite">
      <p v-if="mediaStatus.callId">Âm thanh: {{ mediaLabel }}</p>
      <p v-if="mediaStatus.microphone === 'requesting'">Đang chờ cấp quyền micro…</p>
      <button v-if="['blocked', 'error'].includes(mediaStatus.playback)" type="button" class="kallo-btn primary" :disabled="mediaBusy" @click="audioAction(() => sdk.resumeAudio())">Bật âm thanh</button>
      <button v-if="activeCall && ['ended', 'denied', 'missing', 'unavailable'].includes(mediaStatus.microphone)" type="button" class="kallo-btn secondary" :disabled="mediaBusy" @click="audioAction(() => sdk.retryMicrophone())">Thử lại micro</button>
      <button v-if="!activeCall && !incomingCall" type="button" class="kallo-btn secondary" :disabled="mediaBusy" @click="audioAction(() => sdk.checkMicrophone(), 'Micro dùng được, đã dừng thu âm thử.')">Kiểm tra micro</button>
      <p v-if="mediaMessage">{{ mediaMessage }}</p>
      <details v-if="mediaStats" aria-live="off">
        <summary>Chẩn đoán âm thanh</summary>
        <p>Gói gửi / nhận: {{ mediaStats.packetsSent ?? '—' }} / {{ mediaStats.packetsReceived ?? '—' }}</p>
        <p>Mất gói nhận: {{ metric(mediaStats.packetLossPercent) }}% · Jitter: {{ metric(mediaStats.jitterMs) }} ms</p>
        <p>RTT mạng: {{ metric(mediaStats.roundTripTimeMs) }} ms</p>
        <p>Codec gửi: {{ mediaStats.sendCodec || 'Chưa có' }}</p>
        <p>Codec nhận: {{ mediaStats.receiveCodec || 'Chưa có' }}</p>
        <p>Đường kết nối: {{ mediaStats.candidateType || 'Chưa có' }}</p>
        <p>Phía tổng đài: {{ mediaStats.remoteCandidateType || 'Chưa có' }}; giao thức: {{ mediaStats.transportProtocol || 'Chưa có' }}; tới TURN: {{ mediaStats.relayProtocol || 'Chưa có' }}</p>
        <p>Mẫu gần nhất: {{ new Date(mediaStats.sampledAt).toLocaleTimeString('vi-VN') }}</p>
      </details>
    </div>
    <p v-if="transferMessage" class="kallo-note" role="status" aria-live="polite">{{ transferMessage }}</p>
    <div v-if="errorMsg" class="kallo-error" role="alert">
      <i class="fa-solid fa-circle-exclamation"></i>
      <span>{{ errorMsg }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { VoiceSDK } from './voice-sdk';
import type { CallInfo, VoiceToken, VoiceMediaStats } from './types';

const props = defineProps<{
  server?: string;
  extension?: string;
  password?: string;
  // token-url: endpoint trả VoiceToken (POST). Có thuộc tính này thì widget không hỏi mật khẩu.
  tokenUrl?: string;
  // token: Bearer gửi kèm khi gọi token-url (ví dụ JWT đăng nhập của trang nhúng).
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
const mediaStatus = ref(sdk.getMediaStatus());
const mediaStats = ref<VoiceMediaStats | null>(null);
const mediaBusy = ref(false);
const mediaMessage = ref('');
const mediaLabel = computed(() => ({ idle: 'Chưa có luồng', connecting: 'Đang thiết lập', connected: 'Đã kết nối đường truyền',
  disconnected: 'Đường truyền bị gián đoạn', failed: 'Không kết nối được', closed: 'Đã đóng' })[mediaStatus.value.connection]);
const metric = (value: number | null) => value === null ? '—' : value.toFixed(1);
sdk.on('mediaState', (status) => {
  if (status.callId !== mediaStatus.value.callId) { mediaStats.value = null; mediaMessage.value = ''; }
  if (status.microphone === 'requesting') mediaMessage.value = '';
  mediaStatus.value = status;
});
sdk.on('mediaStats', (stats) => { mediaStats.value = stats; });
sdk.on('mediaDevicesChanged', () => { mediaMessage.value = 'Thiết bị âm thanh vừa thay đổi. Kiểm tra loa/tai nghe và micro.'; });
async function audioAction(action: () => Promise<void>, success = '') {
  if (mediaBusy.value) return;
  mediaBusy.value = true;
  mediaMessage.value = '';
  errorMsg.value = '';
  try { await action(); mediaMessage.value = success; }
  catch (error) { errorMsg.value = error instanceof Error ? error.message : String(error); }
  finally { mediaBusy.value = false; }
}
const keypad = [
  { digit: '1', sub: '' },
  { digit: '2', sub: 'ABC' },
  { digit: '3', sub: 'DEF' },
  { digit: '4', sub: 'GHI' },
  { digit: '5', sub: 'JKL' },
  { digit: '6', sub: 'MNO' },
  { digit: '7', sub: 'PQRS' },
  { digit: '8', sub: 'TUV' },
  { digit: '9', sub: 'WXYZ' },
  { digit: '*', sub: '' },
  { digit: '0', sub: '+' },
  { digit: '#', sub: '' },
];

const collapsed = ref(false);
const connecting = ref(false);
const formServer = ref(props.server || 'ws://localhost:8088/ws');
const formExt = ref(props.extension || '');
const formPass = ref(props.password || '');
const dialNumber = ref('');
const regStatus = ref<ReturnType<VoiceSDK['getConnectionState']>>('idle');
let registerTask: Promise<void> | null = null;
let registerVersion = 0;
const incomingCall = ref<CallInfo | null>(null);
const activeCall = ref<CallInfo | null>(null);
const showTransfer = ref(false);
const transferTarget = ref('');
const errorMsg = ref('');
const transferMessage = ref('');
sdk.on('transferState', (status) => { transferMessage.value = status.message; });

const elapsedSec = ref(0);
let timerId: ReturnType<typeof setInterval> | null = null;

function startTimer() {
  stopTimer();
  elapsedSec.value = 0;
  timerId = setInterval(() => {
    elapsedSec.value += 1;
  }, 1000);
}

function stopTimer() {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
  elapsedSec.value = 0;
}

const formattedTimer = computed(() => {
  const m = Math.floor(elapsedSec.value / 60);
  const s = elapsedSec.value % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
});

const statusLabel = computed(() => {
  if (regStatus.value === 'registered') return `Online (${formExt.value})`;
  if (regStatus.value === 'error') return 'Lỗi';
  if (regStatus.value === 'connecting') return 'Đang kết nối';
  if (regStatus.value === 'reconnecting') return 'Đang kết nối lại';
  if (regStatus.value === 'disconnected') return 'Mất kết nối';
  return 'Offline';
});

const callStateLabel = computed(() => {
  if (!activeCall.value) return '';
  if (activeCall.value.held) return 'Đang giữ máy';
  if (activeCall.value.state === 'active') return 'Đang nói chuyện';
  if (activeCall.value.state === 'ringing') return 'Đang đổ chuông';
  return 'Đang kết nối...';
});

sdk.on('connectionState', ({ state }) => {
  regStatus.value = state;
  connecting.value = state === 'connecting' || state === 'reconnecting';
  if (state === 'registered' || state === 'idle') errorMsg.value = '';
});
sdk.on('connectionLost', ({ attempt }) => {
  errorMsg.value = `Mất kết nối tổng đài. Đang thử lại lần ${attempt}…`;
});
sdk.on('reconnected', () => { errorMsg.value = ''; });
sdk.on('registered', (p) => {
  formExt.value = p.extension;
  regStatus.value = 'registered';
  connecting.value = false;
  errorMsg.value = '';
  emit('registered', p);
});
sdk.on('unregistered', (p) => {
  emit('unregistered', p);
});
sdk.on('incomingCall', (info) => {
  transferMessage.value = '';
  incomingCall.value = info;
  collapsed.value = false;
  emit('incomingCall', info);
});
sdk.on('callStarted', (info) => {
  transferMessage.value = '';
  incomingCall.value = null;
  activeCall.value = info;
  startTimer();
  emit('callStarted', info);
});
sdk.on('callEnded', (info) => {
  incomingCall.value = null;
  activeCall.value = null;
  showTransfer.value = false;
  transferTarget.value = '';
  stopTimer();
  emit('callEnded', info);
});
sdk.on('error', (err) => {
  regStatus.value = sdk.getConnectionState();
  errorMsg.value = err.message;
  emit('error', err);
});

function doRegister(): Promise<void> {
  if (registerTask) return registerTask;
  errorMsg.value = '';
  connecting.value = true;
  const version = ++registerVersion;
  const task = (async () => {
    const stopped = sdk.unregister();
    connecting.value = true;
    await stopped;
    if (version !== registerVersion) return;
    if (props.tokenUrl) {
      sdk.init({ tokenProvider: fetchVoiceToken });
    } else {
      sdk.init({ server: formServer.value, extension: formExt.value, password: formPass.value });
    }
    await sdk.register();
  })();
  const pending = task.catch((e) => {
    if (version === registerVersion) errorMsg.value = e instanceof Error ? e.message : String(e);
  }).finally(() => {
    if (registerTask === pending) registerTask = null;
  });
  registerTask = pending;
  return pending;
}

async function fetchVoiceToken(): Promise<VoiceToken> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (props.token) headers.Authorization = `Bearer ${props.token}`;
  const res = await fetch(props.tokenUrl!, {
    method: 'POST',
    headers,
    // Để trống máy nhánh thì backend dùng máy nhánh được gán cho người dùng.
    body: JSON.stringify(formExt.value ? { extension: formExt.value } : {}),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as VoiceToken;
}

async function doUnregister() {
  registerVersion++;
  registerTask = null;
  await sdk.unregister();
}

async function doCall() {
  if (!dialNumber.value.trim()) return;
  errorMsg.value = '';
  try {
    const pending = sdk.call(dialNumber.value.trim());
    activeCall.value = sdk.getState();
    await pending;
  } catch (e) {
    errorMsg.value = e instanceof Error ? e.message : String(e);
  }
}

async function doAnswer() {
  errorMsg.value = '';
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
  try {
  if (activeCall.value.held) await sdk.unhold();
  else await sdk.hold();
  activeCall.value = sdk.getState();
  } catch (error) { errorMsg.value = error instanceof Error ? error.message : String(error); }
}

async function doTransfer() {
  const target = transferTarget.value.trim();
  if (!target) return;
  errorMsg.value = '';
  try {
    await sdk.blindTransfer(target);
    showTransfer.value = false;
    transferTarget.value = '';
  } catch (e) {
    errorMsg.value = e instanceof Error ? e.message : String(e);
  }
}

function pressKey(k: string) {
  if (activeCall.value && activeCall.value.state === 'active') {
    sdk.sendDTMF(k);
  } else {
    dialNumber.value += k;
  }
}

const FA_CSS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css';

function ensureFontAwesomeInDocument() {
  if (typeof document === 'undefined') return;
  if (document.querySelector(`link[data-kallo-fa="1"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = FA_CSS_URL;
  link.setAttribute('data-kallo-fa', '1');
  document.head.appendChild(link);
}

onMounted(() => {
  ensureFontAwesomeInDocument();
  if (props.tokenUrl || (props.server && props.extension && props.password)) {
    void doRegister();
  }
});

onUnmounted(() => {
  stopTimer();
  void sdk.destroy();
});

defineExpose({ sdk });
</script>

<style>
.kallo-audio-status { font-size: 12px; color: #57534e; display: grid; gap: 8px; }
.kallo-audio-status p { margin: 0; line-height: 1.5; }
.kallo-audio-status details { border: 1px solid #e7e5e4; padding: 10px; border-radius: 12px; }
.kallo-audio-status summary { cursor: pointer; }
:host {
  all: initial;
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 9999;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
}
/* Chế độ nhúng trong trang (thuộc tính inline): nằm trong luồng nội dung thay vì nổi góc màn hình */
:host([inline]) {
  position: relative;
  right: auto;
  bottom: auto;
  z-index: auto;
  display: block;
}
:host([inline]) .kallo-wrap {
  max-height: none;
  width: 100%;
  max-width: 340px;
  margin: 0 auto;
}
* { box-sizing: border-box; }
button, input { font-family: inherit; }

/* Nút thu gọn nổi */
.kallo-fab {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px 10px 10px;
  border-radius: 999px;
  border: 1px solid #bbf7d0;
  background: #ffffff;
  color: #1c1917;
  box-shadow: 0 12px 30px rgba(28, 25, 23, 0.14);
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}
.kallo-fab:hover {
  transform: translateY(-2px);
  box-shadow: 0 16px 36px rgba(22, 163, 74, 0.18);
}
.kallo-fab.is-ringing {
  border-color: #16a34a;
  background: #f0fdf4;
  animation: kallo-pulse 1.2s infinite;
}
.kallo-fab-icon {
  width: 38px;
  height: 38px;
  border-radius: 999px;
  background: #16a34a;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
}
.kallo-fab-text {
  display: flex;
  flex-direction: column;
  text-align: left;
  line-height: 1.2;
}
.kallo-fab-title { font-size: 13px; font-weight: 700; color: #1c1917; }
.kallo-fab-sub { font-size: 11px; color: #78716c; }
.kallo-dot {
  width: 9px;
  height: 9px;
  border-radius: 999px;
  background: #d6d3d1;
}
.dot-registered { background: #16a34a; box-shadow: 0 0 0 3px #dcfce7; }
.dot-error { background: #dc2626; }

@keyframes kallo-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.35); }
  50% { box-shadow: 0 0 0 10px rgba(22, 163, 74, 0); }
}

/* Khung chính */
.kallo-wrap {
  width: min(312px, calc(100vw - 24px));
  max-height: calc(100vh - 40px);
  max-height: calc(100dvh - 40px);
  background: #ffffff;
  color: #1c1917;
  border-radius: 24px;
  box-shadow: 0 18px 44px rgba(28, 25, 23, 0.15);
  overflow: hidden auto;
  scrollbar-width: thin;
  border: 1px solid #e7e5e4;
}
.kallo-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 16px;
  background: #ffffff;
  border-bottom: 1px solid #f5f5f4;
}
.kallo-brand { display: flex; align-items: center; gap: 10px; }
.kallo-logo {
  width: 34px;
  height: 34px;
  border-radius: 12px;
  background: #16a34a;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
}
.kallo-title { font-size: 13px; font-weight: 800; color: #1c1917; line-height: 1.2; }
.kallo-sub { font-size: 11px; color: #78716c; }
.kallo-badge, .kallo-btn { white-space: nowrap; }
.kallo-meta { min-width: 0; overflow-wrap: anywhere; }
.kallo-note { margin: 0; padding: 0 16px 14px; font-size: 12px; line-height: 1.5; color: #57534e; }
.kallo-header-right { display: flex; align-items: center; gap: 6px; }
.kallo-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  background: #f5f5f4;
  color: #57534e;
}
.kallo-badge-dot { font-size: 6px; }
.st-registered { background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0; }
.st-error { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }
.kallo-icon-btn {
  width: 28px;
  height: 28px;
  border-radius: 999px;
  border: 1px solid #e7e5e4;
  background: #fafaf9;
  color: #78716c;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  transition: all 0.15s;
}
.kallo-icon-btn:hover { background: #f0fdf4; border-color: #bbf7d0; color: #16a34a; }

.kallo-section {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.kallo-row { display: flex; gap: 8px; }
.kallo-field { flex: 1; display: flex; flex-direction: column; gap: 4px; }
.kallo-label { font-size: 11px; font-weight: 600; color: #57534e; }
.kallo-input-wrap { position: relative; }
.kallo-input-ico {
  position: absolute;
  left: 11px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 12px;
  color: #a8a29e;
}
.kallo-input {
  width: 100%;
  padding: 9px 12px;
  border-radius: 12px;
  border: 1px solid #e7e5e4;
  background: #fafaf9;
  color: #1c1917;
  font-size: 13px;
  transition: border-color 0.15s, background 0.15s;
}
.kallo-input.has-ico { padding-left: 32px; }
.kallo-input:focus {
  outline: none;
  background: #ffffff;
  border-color: #16a34a;
  box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.12);
}

/* Ô nhập số gọi */
.kallo-dial-wrap { position: relative; }
.dial-display {
  text-align: center;
  font-size: 18px;
  font-weight: 700;
  font-family: ui-monospace, SFMono-Regular, monospace;
  letter-spacing: 1.5px;
  padding: 11px 36px 11px 14px;
  border-radius: 14px;
}
.dial-display::placeholder { font-family: system-ui, sans-serif; font-size: 13px; font-weight: 400; letter-spacing: 0; }
.kallo-clear-btn {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  width: 28px;
  height: 28px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: #a8a29e;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.kallo-clear-btn:hover { color: #16a34a; background: #f0fdf4; }

/* Bàn phím số */
.kallo-keypad {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.kallo-key {
  padding: 9px 4px;
  border: 1px solid #f5f5f4;
  border-radius: 14px;
  background: #fafaf9;
  color: #1c1917;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 46px;
  transition: all 0.12s;
}
.kallo-key:hover {
  background: #f0fdf4;
  border-color: #bbf7d0;
  color: #15803d;
}
.kallo-key:active { transform: scale(0.96); }
.kallo-key-digit { font-size: 16px; font-weight: 700; line-height: 1.1; }
.kallo-key-sub { font-size: 9px; font-weight: 600; color: #a8a29e; letter-spacing: 0.6px; margin-top: 1px; }

/* Nút bấm dạng pill */
.kallo-btn {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 10px 14px;
  border-radius: 999px;
  border: 1px solid #e7e5e4;
  background: #fafaf9;
  color: #44403c;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
}
.kallo-btn:active { transform: scale(0.98); }
.kallo-btn:disabled { opacity: 0.6; cursor: not-allowed; }
.kallo-btn-lg { padding: 11px 16px; }
.kallo-btn.primary {
  background: #16a34a;
  border-color: #16a34a;
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(22, 163, 74, 0.25);
}
.kallo-btn.primary:hover { filter: brightness(1.05); }
.kallo-btn.danger {
  background: #dc2626;
  border-color: #dc2626;
  color: #ffffff;
}
.kallo-btn.danger:hover { background: #b91c1c; }
.kallo-btn.ghost-danger {
  flex: 0 0 42px;
  padding: 0;
  background: #ffffff;
  border-color: #e7e5e4;
  color: #78716c;
}
.kallo-btn.ghost-danger:hover {
  background: #fef2f2;
  border-color: #fecaca;
  color: #dc2626;
}

/* Popup cuộc gọi đến */
.kallo-popup {
  padding: 14px 16px;
  background: #f0fdf4;
  border-bottom: 1px solid #bbf7d0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.kallo-popup-top { display: flex; align-items: center; gap: 12px; }
.kallo-ring-circle {
  width: 42px;
  height: 42px;
  border-radius: 999px;
  background: #16a34a;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  animation: kallo-pulse 1.2s infinite;
  flex-shrink: 0;
}
.kallo-popup-label { font-size: 11px; font-weight: 600; color: #16a34a; text-transform: uppercase; }
.kallo-popup-title { font-size: 15px; font-weight: 800; color: #1c1917; }

/* Thẻ cuộc gọi đang diễn ra */
.kallo-active-card {
  padding: 12px;
  border-radius: 18px;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.kallo-active-top { display: flex; align-items: center; gap: 10px; }
.kallo-active-avatar {
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 999px;
  background: #ffffff;
  color: #16a34a;
  border: 1px solid #bbf7d0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
}
.kallo-active-num { font-size: 15px; font-weight: 800; font-family: ui-monospace, monospace; color: #1c1917; }
.kallo-active-state { display: flex; gap: 8px; font-size: 11px; font-weight: 600; color: #15803d; }
.kallo-timer { font-family: ui-monospace, monospace; }

.kallo-controls {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.kallo-ctrl {
  padding: 8px 4px;
  border-radius: 12px;
  border: 1px solid #dcfce7;
  background: #ffffff;
  color: #44403c;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  transition: all 0.15s;
}
.kallo-ctrl:hover { border-color: #86efac; color: #15803d; }
.kallo-ctrl.active {
  background: #16a34a;
  border-color: #16a34a;
  color: #ffffff;
}
.kallo-transfer-box { display: flex; gap: 6px; }
.kallo-transfer-box .kallo-btn { flex: 0 0 42px; padding: 0; }

.kallo-error {
  padding: 10px 14px;
  background: #fef2f2;
  color: #b91c1c;
  border-top: 1px solid #fecaca;
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 7px;
}
</style>
