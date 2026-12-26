import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { VoiceSDK } from '../../../sdk/src/voice-sdk';
import type { CallInfo, VoiceToken, VoiceConnectionState, VoiceMediaStats } from '../../../sdk/src/types';
import { apiFetch, errorText } from '../api/client';
import { useToast } from '../composables/useToast';
import { useAuthStore } from './auth';

const AUTO_KEY = 'kallo_sip_auto';
const BREAK_KEY = 'kallo_sip_break';

export const useSoftphoneStore = defineStore('softphone', () => {
  const sdk = new VoiceSDK();
  const auth = useAuthStore();

  // Địa chỉ WebSocket SIP do backend trả kèm voice-token (biến VOICE_WS_URL).
  const server = ref('');
  const extension = ref(localStorage.getItem('kallo_sip_ext') || '');
  const regStatus = ref<VoiceConnectionState>('idle');
  const agentStatus = ref<'available' | 'break'>('available');
  const incomingCall = ref<CallInfo | null>(null);
  const activeCall = ref<CallInfo | null>(null);
  const errorMsg = ref('');
  const elapsedSec = ref(0);
  // Bấm Gọi khi chưa kết nối: số đang chờ kết nối xong để gọi, và lý do nếu không gọi được.
  const pendingTarget = ref('');
  const dialIssue = ref<{ target: string; message: string } | null>(null);
  const openInOtherTab = ref(false);
  const mediaStatus = ref(sdk.getMediaStatus());
  const mediaStats = ref<VoiceMediaStats | null>(null);
  const mediaSamples = ref<VoiceMediaStats[]>([]);
  const mediaIssue = ref('');
  const microphoneMessage = ref('');
  const mediaBusy = ref(false);
  const diagnostics = ref<Array<{ timestamp: string; event: string; sessionId?: string; sipCallId?: string; state?: string; statusCode?: number }>>([]);
  sdk.on('diagnostic', (event) => { diagnostics.value = [...diagnostics.value.slice(-199), event]; });
  function downloadDiagnostics() {
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), connection: regStatus.value,
      events: diagnostics.value, media: mediaStats.value, mediaSamples: mediaSamples.value }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = `kallo-diagnostics-${Date.now()}.json`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const transferStatus = ref<{ message: string; state: string } | null>(null);
  sdk.on('transferState', (status) => { transferStatus.value = status; });
  const forceRelay = ref(false);
  const turnTransport = ref<'auto' | 'udp' | 'tcp' | 'tls'>('auto');

  sdk.on('mediaState', (status) => {
    if (status.callId !== mediaStatus.value.callId) {
      mediaStats.value = null;
      microphoneMessage.value = '';
    }
    if (status.microphone === 'requesting') microphoneMessage.value = '';
    mediaStatus.value = status;
    if (['ready', 'idle'].includes(status.microphone) && !['blocked', 'error'].includes(status.playback)) mediaIssue.value = '';
  });
  sdk.on('mediaStats', (stats) => { mediaStats.value = stats; mediaSamples.value = [...mediaSamples.value.slice(-59), stats]; });
  sdk.on('mediaDevicesChanged', () => {
    microphoneMessage.value = 'Danh sách thiết bị âm thanh vừa thay đổi. Kiểm tra loa/tai nghe; thử lại micro nếu thiết bị bị ngắt.';
  });

  let timerId: ReturnType<typeof setInterval> | null = null;
  let connectPromise: Promise<void> | null = null;
  let connectVersion = 0;

  // Lỗi từ API có dạng "HTTP 403: {...}"; lỗi của SDK đã là câu tiếng Việt.
  const readable = (e: unknown) => {
    const message = e instanceof Error ? e.message : String(e);
    return /^HTTP |failed to fetch|networkerror|load failed/i.test(message) ? errorText(new Error(message)) : message;
  };

  // Nhiều tab cùng tự kết nối thì cuộc gọi đến đổ chuông ở mọi tab: chỉ tab giữ khóa này được tự kết nối.
  let releaseTab: (() => void) | null = null;
  function claimTab(): Promise<boolean> {
    if (releaseTab || !navigator.locks) return Promise.resolve(true);
    return new Promise((resolve) => {
      void navigator.locks.request('kallo-softphone', { ifAvailable: true }, (lock) => {
        resolve(!!lock);
        return lock ? new Promise<void>((free) => { releaseTab = free; }) : undefined;
      });
    });
  }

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
  const connectionLabel = computed(() => ({
    idle: 'Offline', connecting: 'Đang kết nối', registered: 'Online',
    disconnected: 'Mất kết nối', reconnecting: 'Đang kết nối lại', error: 'Lỗi kết nối',
  })[regStatus.value]);

  sdk.on('connectionState', ({ state }) => {
    regStatus.value = state;
    if (state === 'registered' || state === 'idle') errorMsg.value = '';
  });

  sdk.on('registered', (p) => {
    regStatus.value = 'registered';
    extension.value = p.extension;
    errorMsg.value = '';
    localStorage.setItem('kallo_sip_ext', p.extension);
    // Lần sau mở trang thì tự kết nối lại cho đúng người này, tới khi họ chủ động ngắt hoặc đăng xuất.
    localStorage.setItem(AUTO_KEY, auth.email);
    openInOtherTab.value = false;
    void claimTab();
    // Tổng đài vẫn giữ trạng thái nghỉ sau khi tải lại trang nhưng không gửi lại, nên nhớ theo máy nhánh.
    agentStatus.value = localStorage.getItem(BREAK_KEY) === p.extension ? 'break' : 'available';
  });

  sdk.on('connectionLost', ({ attempt }) => {
    errorMsg.value = `Mất kết nối tổng đài. Đang thử lại lần ${attempt}…`;
  });

  sdk.on('reconnected', () => { errorMsg.value = ''; });

  sdk.on('incomingCall', (info) => {
    transferStatus.value = null;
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
    if (/^(MIC_|AUDIO_|MEDIA_)/.test(err.code)) {
      mediaIssue.value = err.message;
      return;
    }
    regStatus.value = sdk.getConnectionState();
    errorMsg.value = readable(err.message);
  });

  async function audioAction(action: () => Promise<void>, success = '') {
    if (mediaBusy.value) return;
    mediaBusy.value = true;
    mediaIssue.value = '';
    microphoneMessage.value = '';
    try {
      await action();
      microphoneMessage.value = success;
    } catch (error) {
      mediaIssue.value = error instanceof Error ? error.message : String(error);
    } finally { mediaBusy.value = false; }
  }

  const checkMicrophone = () => audioAction(() => sdk.checkMicrophone(), 'Micro dùng được. Đã tắt thu âm sau khi kiểm tra.');
  const retryMicrophone = () => audioAction(() => sdk.retryMicrophone(), 'Đã kết nối lại micro.');
  const resumeAudio = () => audioAction(() => sdk.resumeAudio());

  function callError(error: unknown) {
    if ((error as { code?: string })?.code === 'MEDIA_CANCELLED') return;
    const message = error instanceof Error ? error.message : String(error);
    if (/^(MIC_|AUDIO_|MEDIA_)/.test(String((error as { code?: string })?.code || ''))) {
      mediaIssue.value = message;
      return;
    }
    errorMsg.value = message;
  }

  // Mật khẩu SIP không bao giờ đi qua trình duyệt: backend cấp voice-token ngắn hạn,
  // SDK tự xin lại khi sắp hết hạn. Agent luôn nhận máy nhánh được gán cho mình.
  async function fetchVoiceToken(ext: string, version: number): Promise<VoiceToken> {
    const tok = await apiFetch<VoiceToken>('/voice-token', {
      method: 'POST',
      body: JSON.stringify(ext ? { extension: ext } : {}),
    });
    if (version !== connectVersion) throw new Error('Thao tác kết nối đã được hủy');
    server.value = tok.server;
    return tok;
  }

  function connect(ext = extension.value): Promise<void> {
    if (connectPromise) return connectPromise;
    // Nhân viên chỉ dùng máy nhánh được gán: gửi trống để máy chủ tự chọn, khỏi phải nhớ số.
    const clean = auth.role === 'agent' ? '' : ext.trim();
    if (isOnline.value && (!clean || extension.value === clean)) return Promise.resolve();
    if (activeCall.value || incomingCall.value) return Promise.reject(new Error('Hãy kết thúc cuộc gọi trước khi đổi máy nhánh'));
    const version = ++connectVersion;
    errorMsg.value = '';
    const task = (async () => {
      // Dọn UA/Registerer và timer cũ trước khi đổi máy nhánh.
      const stopped = sdk.unregister();
      regStatus.value = 'connecting';
      await stopped;
      if (version !== connectVersion) return;
      if (clean) {
        extension.value = clean;
        localStorage.setItem('kallo_sip_ext', clean);
      }
      sdk.init({ tokenProvider: () => fetchVoiceToken(clean, version), iceTransportPolicy: forceRelay.value ? 'relay' : 'all', turnTransport: forceRelay.value ? turnTransport.value : 'auto' });
      await sdk.register();
    })();
    const pending = task.catch((e) => {
      if (version === connectVersion) {
        regStatus.value = sdk.getConnectionState();
        errorMsg.value = readable(e);
      }
      throw e;
    }).finally(() => {
      if (connectPromise === pending) connectPromise = null;
    });
    connectPromise = pending;
    return pending;
  }

  async function disconnect() {
    connectVersion++;
    connectPromise = null;
    pendingTarget.value = '';
    dialIssue.value = null;
    localStorage.removeItem(AUTO_KEY);
    releaseTab?.();
    releaseTab = null;
    errorMsg.value = '';
    const stopped = sdk.unregister();
    regStatus.value = 'idle';
    activeCall.value = null;
    incomingCall.value = null;
    stopTimer();
    await stopped;
    diagnostics.value = [];
    mediaSamples.value = [];
  }

  // Mở lại trang: kết nối lại máy nhánh của lần trước nếu người này chưa chủ động ngắt.
  async function autoConnect() {
    if (regStatus.value !== 'idle' || !auth.email || localStorage.getItem(AUTO_KEY) !== auth.email) return;
    if (auth.role !== 'agent' && !extension.value) return;
    if (!(await claimTab())) {
      openInOtherTab.value = true;
      return;
    }
    if (regStatus.value === 'idle') await connect().catch(() => undefined);
  }

  // Gọi bằng một lần bấm: chưa kết nối thì kết nối trước rồi gọi. Kết nối hỏng hoặc quá lâu thì báo
  // tại chỗ và bỏ hẳn, không tự gọi về sau khi người dùng đã chuyển sang việc khác.
  async function dial(target: string) {
    const clean = target.trim();
    if (!clean || pendingTarget.value || activeCall.value || incomingCall.value) return;
    dialIssue.value = null;
    const fail = (message: string) => { dialIssue.value = { target: clean, message }; };
    if (!isOnline.value) {
      if (auth.role !== 'agent' && !extension.value) return fail('Hãy nhập số máy nhánh ở khung Điện thoại rồi bấm Kết nối máy nhánh.');
      pendingTarget.value = clean;
      const started = Date.now();
      let reason = '';
      try { await connect(); } catch (e) { reason = readable(e); }
      if (!pendingTarget.value) return; // người dùng đã bấm Hủy
      pendingTarget.value = '';
      if (reason) return fail(`Chưa kết nối được máy nhánh. ${reason}`);
      if (activeCall.value || incomingCall.value) return;
      if (Date.now() - started > 20_000) return fail('Kết nối lâu hơn bình thường nên chưa gọi. Bấm Gọi lần nữa.');
    }
    try {
      await call(clean);
    } catch {
      if (!activeCall.value) fail(mediaIssue.value || errorMsg.value || 'Chưa gọi được, hãy thử lại.');
    }
  }

  async function call(target: string) {
    transferStatus.value = null;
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
      callError(e);
      throw e;
    }
  }

  async function answer() {
    errorMsg.value = '';
    try {
      await sdk.answer();
    } catch (e) {
      callError(e);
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
    errorMsg.value = '';
    try {
    if (activeCall.value.held) await sdk.unhold();
    else await sdk.hold();
    activeCall.value = sdk.getState();
    } catch (error) { errorMsg.value = error instanceof Error ? error.message : String(error); }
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

  function rememberStatus(status: 'available' | 'break') {
    agentStatus.value = status;
    if (status === 'break') localStorage.setItem(BREAK_KEY, extension.value);
    else localStorage.removeItem(BREAK_KEY);
  }

  async function setAgentStatus(status: 'available' | 'break') {
    const before = agentStatus.value;
    agentStatus.value = status;
    const ext = extension.value.trim();
    if (!ext) return;
    try {
      await apiFetch('/agents/status', {
        method: 'POST',
        body: JSON.stringify({ extension: ext, status }),
      });
      rememberStatus(status);
    } catch (e) {
      // Máy chủ chưa nhận: trả nút về trạng thái cũ để không hiện sai so với tổng đài.
      agentStatus.value = before;
      useToast().show(`Chưa đổi được trạng thái. ${errorText(e)}`, 'fa-solid fa-triangle-exclamation');
    }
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
    mediaStatus,
    mediaStats,
    mediaIssue,
    mediaBusy,
    downloadDiagnostics,
    transferStatus,
    forceRelay,
    turnTransport,
    microphoneMessage,
    checkMicrophone,
    retryMicrophone,
    resumeAudio,
    formattedTimer,
    isOnline,
    connectionLabel,
    connect,
    autoConnect,
    dial,
    pendingTarget,
    dialIssue,
    openInOtherTab,
    disconnect,
    call,
    answer,
    hangup,
    toggleMute,
    toggleHold,
    transfer,
    sendDTMF,
    setAgentStatus,
    rememberStatus,
  };
});
