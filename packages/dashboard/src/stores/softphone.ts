import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { VoiceSDK } from '../../../sdk/src/voice-sdk';
import type { CallInfo, VoiceToken } from '../../../sdk/src/types';
import { apiFetch } from '../api/client';

export const useSoftphoneStore = defineStore('softphone', () => {
  const sdk = new VoiceSDK();

  // Địa chỉ WebSocket SIP do backend trả kèm voice-token (biến VOICE_WS_URL).
  const server = ref('');
  const extension = ref(localStorage.getItem('kallo_sip_ext') || '');
  const regStatus = ref<'idle' | 'connecting' | 'registered' | 'error'>('idle');
  const agentStatus = ref<'available' | 'break'>('available');
  const incomingCall = ref<CallInfo | null>(null);
  const activeCall = ref<CallInfo | null>(null);
  const errorMsg = ref('');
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

  const isOnline = computed(() => regStatus.value === 'registered');

  sdk.on('registered', (p) => {
    regStatus.value = 'registered';
    extension.value = p.extension;
    errorMsg.value = '';
    localStorage.setItem('kallo_sip_ext', p.extension);
  });

  sdk.on('unregistered', () => {
    regStatus.value = 'idle';
  });

  sdk.on('incomingCall', (info) => {
    incomingCall.value = info;
  });

  sdk.on('callStarted', (info) => {
    incomingCall.value = null;
    activeCall.value = info;
    startTimer();
  });

  sdk.on('callEnded', () => {
    incomingCall.value = null;
    activeCall.value = null;
    stopTimer();
  });

  sdk.on('error', (err) => {
    regStatus.value = 'error';
    errorMsg.value = err.message;
  });

  // Mật khẩu SIP không bao giờ đi qua trình duyệt: backend cấp voice-token ngắn hạn,
  // SDK tự xin lại khi sắp hết hạn. Agent luôn nhận máy nhánh được gán cho mình.
  async function fetchVoiceToken(): Promise<VoiceToken> {
    const tok = await apiFetch<VoiceToken>('/voice-token', {
      method: 'POST',
      body: JSON.stringify(extension.value ? { extension: extension.value } : {}),
    });
    server.value = tok.server;
    return tok;
  }

  async function connect(ext: string) {
    errorMsg.value = '';
    regStatus.value = 'connecting';
    extension.value = ext.trim();
    localStorage.setItem('kallo_sip_ext', extension.value);

    try {
      sdk.init({ tokenProvider: fetchVoiceToken });
      await sdk.register();
    } catch (e) {
      regStatus.value = 'error';
      errorMsg.value = e instanceof Error ? e.message : String(e);
      throw e;
    }
  }

  async function disconnect() {
    errorMsg.value = '';
    await sdk.unregister().catch(() => undefined);
    regStatus.value = 'idle';
    activeCall.value = null;
    incomingCall.value = null;
    stopTimer();
  }

  async function call(target: string) {
    const clean = target.trim();
    if (!clean) return;
    errorMsg.value = '';
    try {
      const pendingCall = sdk.call(clean);
      // SDK tạo session đồng bộ trước khi đợi micro/ICE: phản hồi UI ngay.
      activeCall.value = sdk.getState();
      await pendingCall;
    } catch (e) {
      activeCall.value = sdk.getState();
      errorMsg.value = e instanceof Error ? e.message : String(e);
      throw e;
    }
  }

  async function answer() {
    errorMsg.value = '';
    try {
      await sdk.answer();
    } catch (e) {
      errorMsg.value = e instanceof Error ? e.message : String(e);
      throw e;
    }
  }

  async function hangup() {
    await sdk.hangup().catch(() => undefined);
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

  async function transfer(target: string) {
    const clean = target.trim();
    if (!clean) return;
    errorMsg.value = '';
    try {
      await sdk.blindTransfer(clean);
    } catch (e) {
      errorMsg.value = e instanceof Error ? e.message : String(e);
      throw e;
    }
  }

  function sendDTMF(digit: string) {
    if (activeCall.value && activeCall.value.state === 'active') {
      sdk.sendDTMF(digit);
    }
  }

  async function setAgentStatus(status: 'available' | 'break') {
    agentStatus.value = status;
    const ext = extension.value.trim();
    if (!ext) return;
    await apiFetch('/agents/status', {
      method: 'POST',
      body: JSON.stringify({ extension: ext, status }),
    }).catch(() => undefined);
  }

  return {
    server,
    extension,
    regStatus,
    agentStatus,
    incomingCall,
    activeCall,
    errorMsg,
    elapsedSec,
    formattedTimer,
    isOnline,
    connect,
    disconnect,
    call,
    answer,
    hangup,
    toggleMute,
    toggleHold,
    transfer,
    sendDTMF,
    setAgentStatus,
  };
});
