import {
  Invitation,
  Inviter,
  Registerer,
  RegistererState,
  SessionState,
  UserAgent,
  UserAgentState,
  type UserAgentOptions,
  type Session,
} from 'sip.js';
import { defaultSessionDescriptionHandlerFactory } from 'sip.js/lib/platform/web';
import type { SessionDescriptionHandler, SessionDescriptionHandlerOptions } from 'sip.js/lib/platform/web';
import { TypedEventEmitter } from './events';
import { VoiceMedia, MediaCancelled } from './media';
import { selectIceServers, validateNetwork } from './network';
import type {
  CallInfo,
  IceServerConfig,
  VoiceSDKConfig,
  VoiceSDKEventName,
  VoiceSDKListener,
  VoiceToken,
  VoiceConnectionState,
  VoiceMediaStatus,
  VoiceMediaStats,
} from './types';

/** Thông tin đăng ký SIP đã xác định (từ mật khẩu cố định hoặc từ voice-token). */
interface SipCredentials {
  server: string;
  extension: string;
  password: string;
  /** Domain SIP của tenant; trống thì dùng hostname của server. */
  domain?: string;
}

// Làm mới token khi đã dùng 80% thời hạn còn lại (backend cấp mật khẩu mới khi còn < 25%).
const TOKEN_REFRESH_RATIO = 0.8;
// Token không có thời hạn hợp lệ/đồng hồ lệch: tránh vòng lặp xin token liên tục.
const TOKEN_REFRESH_MIN_MS = 30_000;
// Trước mỗi cuộc gọi: token vừa lấy trong khoảng này thì dùng lại, không hỏi provider.
const TOKEN_REUSE_MS = 60_000;
// Token còn ít hơn chừng này thì bắt buộc phải lấy được token mới mới gọi.
const TOKEN_MIN_VALID_MS = 60_000;

export class VoiceSDK {
  protected config: VoiceSDKConfig | null = null;
  protected sip: SipCredentials | null = null;
  protected tokenIceServers: IceServerConfig[] | undefined;
  protected tokenTimer: ReturnType<typeof setTimeout> | null = null;
  // Thời điểm lấy và hết hạn của voice-token hiện tại (ms); 0 = chưa có.
  protected tokenIssuedAt = 0;
  protected tokenExpiresAt = 0;
  protected emitter = new TypedEventEmitter();
  protected media = new VoiceMedia(this.emitter);
  protected ua: UserAgent | null = null;
  protected registerer: Registerer | null = null;
  protected session: Session | null = null;
  protected callInfo: CallInfo | null = null;
  protected answerPromise: Promise<void> | null = null;
  protected destroyed = false;
  protected reconnectAttempt = 0;
  protected reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  protected onlineHandler: (() => void) | null = null;
  protected offlineHandler: (() => void) | null = null;
  protected connectionState: VoiceConnectionState = 'idle';
  protected connectionWanted = false;
  protected lifecycle = 0;
  protected connectPromise: Promise<void> | null = null;
  protected reconnectPromise: Promise<void> | null = null;
  protected stopPromise: Promise<void> = Promise.resolve();
  protected registerPromise: Promise<void> | null = null;
  protected cancelRegister: (() => void) | null = null;
  protected cancelConnect: (() => void) | null = null;
  protected callRecoveryTimer: ReturnType<typeof setTimeout> | null = null;
  protected callRecoveryReasons = new Set<string>();
  protected controlCancellations = new Set<() => void>();
  protected holdPending = false;
  protected transferPending = false;
  protected callSequence = 0;
  protected locallyEndedCall = -1;

  protected diagnostic(event: string, info: CallInfo | null = this.callInfo, state?: string, statusCode?: number): void {
    this.emitter.emit('diagnostic', { timestamp: new Date().toISOString(), event,
      ...(info ? { sessionId: info.id, ...(info.sipCallId ? { sipCallId: info.sipCallId } : {}) } : {}),
      ...(state ? { state } : {}), ...(statusCode ? { statusCode } : {}) });
  }

  protected control(timeout: number, send: (finish: (error?: Error) => void) => void): Promise<void> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const cancel = () => finish(Object.assign(new Error('Cuộc gọi đã kết thúc, thao tác chưa được xác nhận.'), { code: 'CONTROL_CANCELLED' }));
      const timer = setTimeout(() => finish(Object.assign(new Error('Hết thời gian chờ xác nhận từ tổng đài.'), { code: 'CONTROL_TIMEOUT' })), timeout);
      const finish = (error?: Error) => {
        if (settled) return;
        settled = true; clearTimeout(timer); this.controlCancellations.delete(cancel);
        error ? reject(error) : resolve();
      };
      this.controlCancellations.add(cancel);
      try { send(finish); } catch (error) { finish(error instanceof Error ? error : new Error(String(error))); }
    });
  }

  constructor(config?: VoiceSDKConfig) {
    if (config) this.init(config);
    this.emitter.on('incomingCall', (info) => this.diagnostic('call.incoming', info));
    this.emitter.on('callStarted', (info) => this.diagnostic('call.started', info));
    this.emitter.on('callEnded', (info) => this.diagnostic('call.ended', info, info.reason));
    this.emitter.on('mediaState', (status) => {
      if (!this.session || status.callId !== this.session.id) return;
      this.diagnostic('media.state', this.callInfo, status.connection);
      if (['disconnected', 'failed', 'closed'].includes(status.connection)) this.waitForCallRecovery('media');
      else if (status.connection === 'connected') this.clearCallRecovery('media');
    });
  }

  init(config: VoiceSDKConfig): void {
    if (this.destroyed) throw new Error('VoiceSDK đã bị hủy');
    if (this.ua || this.connectPromise || this.connectionWanted) {
      throw new Error('Hãy ngắt kết nối trước khi đổi cấu hình máy nhánh');
    }
    this.config = { autoReconnect: true, ...config };
    this.tokenIceServers = undefined;
    this.tokenIssuedAt = 0;
    this.tokenExpiresAt = 0;
    this.sip = config.tokenProvider
      ? null
      : { server: config.server, extension: config.extension, password: config.password, ...(config.domain ? { domain: config.domain } : {}) };
  }

  /**
   * Lấy voice-token mới, cập nhật mật khẩu cho các lần đăng ký sau và hẹn lần làm mới kế tiếp.
   * quiet: không phát sự kiện error khi lỗi (người gọi tự quyết định lỗi có nghiêm trọng không).
   */
  protected async refreshToken(quiet = false): Promise<SipCredentials> {
    const lifecycle = this.lifecycle;
    const provider = this.config?.tokenProvider;
    if (!provider) throw new Error('VoiceSDK không dùng voice-token');
    let tok: VoiceToken;
    try {
      tok = await provider();
    } catch (err) {
      if (lifecycle !== this.lifecycle || this.destroyed) throw new ConnectionCancelled();
      if (!quiet) this.emitter.emit('error', {
        code: 'TOKEN_ERROR',
        message: `Không lấy được voice-token: ${err instanceof Error ? err.message : String(err)}`,
        cause: err,
      });
      throw err;
    }
    if (lifecycle !== this.lifecycle || this.destroyed) throw new ConnectionCancelled();
    validateNetwork(tok.server, selectIceServers(this.config?.iceServers ?? tok.ice_servers, this.config?.turnTransport), this.config?.iceTransportPolicy === 'relay');
    this.sip = { server: tok.server, extension: tok.extension, password: tok.password, ...(tok.domain ? { domain: tok.domain } : {}) };
    this.tokenIceServers = tok.ice_servers;
    // SIP.js đọc mật khẩu từ configuration mỗi khi bị thách thức (401), nên đổi tại chỗ là đủ.
    if (this.ua) this.ua.configuration.authorizationPassword = tok.password;
    const expiresAt = new Date(tok.expires_at).getTime();
    this.tokenIssuedAt = Date.now();
    this.tokenExpiresAt = Number.isFinite(expiresAt) ? expiresAt : 0;
    this.scheduleTokenRefresh(this.tokenExpiresAt - Date.now());
    return this.sip;
  }

  /**
   * Chuẩn bị token cho một cuộc gọi đi. Mật khẩu có thể đã đổi dù socket SIP còn sống (tab khác làm mới,
   * backend khởi động lại, máy nhánh bị thu hồi), nên vẫn hỏi lại provider; backend trả lại token cũ nếu
   * còn hạn. Token vừa lấy thì dùng lại luôn; lỗi provider chỉ làm hỏng cuộc gọi khi token đang có sắp hết hạn.
   */
  protected async prepareCallToken(): Promise<void> {
    if (!this.config?.tokenProvider) return;
    const now = Date.now();
    const remaining = this.tokenExpiresAt - now;
    if (now - this.tokenIssuedAt < TOKEN_REUSE_MS && remaining > TOKEN_MIN_VALID_MS) return;
    try {
      await this.refreshToken(remaining > TOKEN_MIN_VALID_MS);
    } catch (err) {
      if (err instanceof ConnectionCancelled || remaining <= TOKEN_MIN_VALID_MS) throw err;
      // Token hiện tại còn hạn: vẫn gọi, chỉ ghi chẩn đoán để soi khi INVITE bị từ chối 401/403.
      this.diagnostic('token.refresh_failed_reused');
    }
  }

  protected scheduleTokenRefresh(remainingMs: number): void {
    if (this.tokenTimer) clearTimeout(this.tokenTimer);
    // Token dùng chung nhiều tab có thể chỉ còn 20 giây: không ép chờ 30 giây tới sau hạn.
    const delay = remainingMs > 0
      ? Math.max(1000, remainingMs * TOKEN_REFRESH_RATIO)
      : TOKEN_REFRESH_MIN_MS;
    this.tokenTimer = setTimeout(async () => {
      this.tokenTimer = null;
      if (this.destroyed || !this.connectionWanted) return;
      const lifecycle = this.lifecycle;
      try {
        await this.refreshToken();
        this.assertCurrent(lifecycle);
        // Đợi phản hồi REGISTER thật, không coi việc gửi request là đã đăng ký.
        await this.registerWithRecovery(lifecycle);
      } catch (err) {
        if (!this.isCurrent(lifecycle)) return;
        this.setConnectionState('disconnected');
        this.handleConnectionFailure(err);
      }
    }, delay);
  }

  protected getPeerConfig(): RTCConfiguration {
    const cfg: RTCConfiguration = {};
    // Mảng rỗng là cấu hình có chủ đích: không rơi về TURN của token hoặc STUN mặc định.
    const ice = selectIceServers(this.config?.iceServers ?? this.tokenIceServers, this.config?.turnTransport);
    if (this.sip) validateNetwork(this.sip.server, ice, this.config?.iceTransportPolicy === 'relay');
    if (ice !== undefined) {
      cfg.iceServers = ice as RTCIceServer[];
    } else if (this.sip && ['localhost', '127.0.0.1', '[::1]'].includes(new URL(this.sip.server).hostname)) {
      // SIP.js mặc định gọi STUN Google và có thể chờ 5 giây trước INVITE.
      // Local không cần STUN ngoài; mảng rỗng ghi đè mặc định của SIP.js.
      cfg.iceServers = [];
    }
    if (this.config?.iceTransportPolicy) {
      cfg.iceTransportPolicy = this.config.iceTransportPolicy;
    }
    return cfg;
  }

  protected getSDHOptions(targetNumber?: string): SessionDescriptionHandlerOptions {
    const echoTest = targetNumber === '600' ||
      (this.callInfo?.direction === 'outbound' && this.callInfo.remoteNumber === '600');
    // Để trình duyệt tự chọn độ trễ/bộ đệm theo thiết bị và mạng, ưu tiên thoại mono.
    // Echo không tự tăng gain micro: tránh khuếch đại tiếng loa thu ngược vào mic.
    const audio: MediaTrackConstraints = {
      channelCount: { ideal: 1 },
      echoCancellation: { ideal: true },
      noiseSuppression: { ideal: true },
      autoGainControl: { ideal: !echoTest },
    };
    return {
      constraints: { audio, video: false },
    };
  }

  register(): Promise<void> {
    if (this.destroyed) return Promise.reject(new Error('VoiceSDK đã bị hủy'));
    if (!this.config) return Promise.reject(new Error('VoiceSDK chưa được init()'));
    if (this.connectPromise) return this.connectPromise;
    if (this.reconnectPromise) return this.reconnectPromise;
    if (this.connectionState === 'registered') return Promise.resolve();

    this.clearConnectionTimers();
    const stopped = this.releaseAgent();
    const lifecycle = ++this.lifecycle;
    this.connectionWanted = true;
    this.setConnectionState('connecting');
    const cancelled = new Promise<void>((_, reject) => {
      this.cancelConnect = () => reject(new ConnectionCancelled());
    });
    const task = this.startRegistration(lifecycle, stopped);
    const pending = Promise.race([task, cancelled]).catch((err) => {
      if (this.isCurrent(lifecycle)) this.handleConnectionFailure(err);
      throw err;
    }).finally(() => {
      if (this.connectPromise === pending) {
        this.connectPromise = null;
        this.cancelConnect = null;
      }
    });
    this.connectPromise = pending;
    return pending;
  }

  protected async startRegistration(lifecycle: number, stopped: Promise<void>): Promise<void> {
    await stopped;
    this.assertCurrent(lifecycle);
    const { server, extension, password, domain: sipDomain } = this.sip ?? (await this.refreshToken());
    this.assertCurrent(lifecycle);
    const { displayName } = this.config!;
    // Tenant nằm ở domain SIP (101@acme.kallo.local); không có thì dùng hostname (tenant mặc định).
    const domain = sipDomain || new URL(server).hostname;
    const uri = UserAgent.makeURI(`sip:${extension}@${domain}`);
    if (!uri) throw new Error(`SIP URI không hợp lệ: sip:${extension}@${domain}`);

    const ua = this.createUserAgent({
      uri,
      displayName: displayName || `Ext ${extension}`,
      authorizationUsername: extension,
      authorizationPassword: password,
      transportOptions: { server },
      sessionDescriptionHandlerFactoryOptions: {
        peerConnectionConfiguration: this.getPeerConfig(),
      },
      sessionDescriptionHandlerFactory: (session, options) => {
        // Dùng lại micro đã kiểm tra trước INVITE/answer, không mở thêm một stream thứ hai.
        const factory = defaultSessionDescriptionHandlerFactory((constraints) => this.media.acquire(constraints, session.id));
        const handler = factory(session, options);
        const pc = (handler as SessionDescriptionHandler).peerConnection;
        if (pc) this.media.bind(pc, session.id, this.callInfo?.direction === 'outbound' && this.callInfo.remoteNumber === '600');
        return handler;
      },
      delegate: {
        onInvite: (invitation: Invitation) => {
          if (!this.isCurrent(lifecycle) || this.ua !== ua) {
            void invitation.reject({ statusCode: 480 }).catch(() => undefined);
            return;
          }
          this.handleIncomingInvite(invitation);
        },
      },
      logLevel: 'warn',
    });
    this.ua = ua;
    this.attachTransportLifecycle();
    await ua.start();
    if (!this.isCurrent(lifecycle)) {
      await ua.stop();
      throw new ConnectionCancelled();
    }
    this.ensureRegisterer(ua, lifecycle);
    await this.registerWithRecovery(lifecycle);
  }

  protected createUserAgent(options: UserAgentOptions): UserAgent {
    return new UserAgent(options);
  }

  protected createRegisterer(ua: UserAgent): Registerer {
    return new Registerer(ua, { expires: 120, refreshFrequency: 75 });
  }

  protected ensureRegisterer(ua: UserAgent, lifecycle: number): void {
    if (this.registerer && this.registerer.state !== RegistererState.Terminated) return;
    const registerer = this.createRegisterer(ua);
    this.registerer = registerer;
    registerer.stateChange.addListener((state) => {
      if (!this.isCurrent(lifecycle) || this.registerer !== registerer) return;
      if (state === RegistererState.Registered && ua.isConnected()) {
        this.markRegistered();
      } else if (state === RegistererState.Unregistered || state === RegistererState.Terminated) {
        this.setConnectionState('disconnected');
        this.emitter.emit('unregistered', { extension: this.sip?.extension ?? '' });
        // REGISTER chủ động tự xử lý lỗi; trường hợp này còn bắt hết hạn/refresh tự động của SIP.js.
        if (!this.registerPromise) this.scheduleReconnect();
      }
    });
  }

  protected async registerWithRecovery(lifecycle: number): Promise<void> {
    try {
      await this.sendRegister();
    } catch (err) {
      this.assertCurrent(lifecycle);
      if (!this.config?.tokenProvider || !(err instanceof AuthRejected)) throw err;
      await this.refreshToken();
      this.assertCurrent(lifecycle);
      // Nhường SIP.js hoàn tất callback 401/403 và bỏ cờ request đang chờ.
      await Promise.resolve();
      await this.sendRegister();
    }
    this.assertCurrent(lifecycle);
    if (this.connectionState !== 'registered') throw new Error('Máy nhánh chưa được tổng đài xác nhận');
  }

  protected sendRegister(): Promise<void> {
    if (this.registerPromise) return this.registerPromise;
    const ua = this.ua;
    const registerer = this.registerer;
    const lifecycle = this.lifecycle;
    if (!ua || !registerer || !ua.isConnected()) {
      return Promise.reject(new Error('Chưa kết nối tới tổng đài'));
    }
    const task = new Promise<void>((resolve, reject) => {
      let settled = false;
      const timeout = setTimeout(() => finish(new Error('Tổng đài không phản hồi đăng ký trong 30 giây')), 30_000);
      const finish = (err?: unknown) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        this.cancelRegister = null;
        if (err) reject(err);
        else resolve();
      };
      this.cancelRegister = () => finish(new ConnectionCancelled());
      try {
        registerer.register({
          requestDelegate: {
            onAccept: () => {
              if (!this.isCurrent(lifecycle) || this.ua !== ua || !ua.isConnected() ||
                  (typeof navigator !== 'undefined' && navigator.onLine === false)) {
                finish(new ConnectionCancelled());
                return;
              }
              this.markRegistered();
              finish();
            },
            onReject: (res) => {
              const code = res.message.statusCode || 401;
              const reason = res.message.reasonPhrase || 'Authentication failed';
              finish(code === 401 || code === 403 ? new AuthRejected(code) : new Error(`Đăng ký thất bại (${code}): ${reason}`));
            },
          },
        }).catch(finish);
      } catch (err) {
        finish(err);
      }
    });
    const pending = task.finally(() => {
      if (this.registerPromise === pending) this.registerPromise = null;
    });
    this.registerPromise = pending;
    return pending;
  }

  unregister(): Promise<void> {
    this.connectionWanted = false;
    this.lifecycle++;
    this.cancelConnect?.();
    this.cancelConnect = null;
    this.connectPromise = null;
    this.reconnectPromise = null;
    this.cancelRegister?.();
    this.registerPromise = null;
    this.clearConnectionTimers();
    this.removeNetworkListeners();
    this.reconnectAttempt = 0;
    this.endLocalSession();
    this.sip = this.config && !this.config.tokenProvider ? this.sip : null;
    this.tokenIceServers = undefined;
    this.tokenIssuedAt = 0;
    this.tokenExpiresAt = 0;
    this.setConnectionState('idle');
    this.emitter.emit('unregistered', { extension: this.config && !this.config.tokenProvider ? this.config.extension : '' });
    return this.releaseAgent();
  }

  async call(targetNumber: string): Promise<void> {
    if (this.connectionState !== 'registered' || !this.ua?.isConnected() || !this.sip) {
      throw new Error('Máy nhánh chưa sẵn sàng, hãy chờ đăng ký thành công');
    }
    if (this.session) throw new Error('Đang có cuộc gọi hoạt động');
    const inviter = this.createInviter(targetNumber);
    const sequence = ++this.callSequence, lifecycle = this.lifecycle;
    this.session = inviter;
    this.callInfo = {
      id: inviter.id,
      ...(inviter.request?.callId ? { sipCallId: inviter.request.callId } : {}),
      remoteNumber: targetNumber,
      direction: 'outbound',
      state: 'connecting',
      muted: false,
      held: false,
    };
    this.media.begin(inviter.id);
    this.bindSession(inviter);
    this.diagnostic('call.created');
    try {
      // Lấy token song song với xin micro để không thêm một vòng mạng trước INVITE.
      const tokenReady = this.prepareCallToken();
      tokenReady.catch(() => undefined);
      await this.media.acquire(this.getSDHOptions(targetNumber).constraints ?? { audio: true }, inviter.id);
      if (this.session !== inviter) throw new MediaCancelled();
      await tokenReady;
      if (this.session !== inviter) throw new MediaCancelled();
      await inviter.invite({ requestDelegate: { onReject: (response) => {
        if (this.callSequence !== sequence || this.lifecycle !== lifecycle || this.locallyEndedCall === sequence) return;
        const code = response.message.statusCode || 0;
        this.diagnostic('call.rejected', { id: inviter.id, sipCallId: inviter.request?.callId } as CallInfo, undefined, code);
        const message = code === 486 || code === 600 ? 'Máy đích đang bận.' : code === 408 || code === 480 ? 'Máy đích không nghe hoặc chưa sẵn sàng.' : code === 403 ? 'Cuộc gọi bị từ chối quyền truy cập.' : code === 404 ? 'Không tìm thấy số đích.' : `Không kết nối được cuộc gọi (SIP ${code}).`;
        this.emitter.emit('error', { code: 'CALL_REJECTED', message });
      } } });
    } catch (err) {
      // Ví dụ người dùng từ chối micro: trả UI về rảnh để gọi lại được.
      if (this.session === inviter) {
        const ended: CallInfo = { ...this.callInfo!, state: 'ended' };
        this.cleanupSession();
        this.emitter.emit('callEnded', ended);
      }
      await inviter.dispose().catch(() => undefined);
      throw err;
    }
  }

  protected createInviter(targetNumber: string): Inviter {
    const domain = this.sip!.domain || new URL(this.sip!.server).hostname;
    const target = UserAgent.makeURI(`sip:${targetNumber}@${domain}`);
    if (!target) throw new Error(`Số đích không hợp lệ: ${targetNumber}`);
    return new Inviter(this.ua!, target, { sessionDescriptionHandlerOptions: this.getSDHOptions(targetNumber) });
  }

  answer(): Promise<void> {
    if (this.answerPromise) return this.answerPromise;
    if (!(this.session instanceof Invitation)) {
      return Promise.reject(new Error('Không có cuộc gọi đến để trả lời'));
    }
    const invitation = this.session;
    const pending = (async () => {
      await this.media.acquire(this.getSDHOptions().constraints ?? { audio: true }, invitation.id);
      if (this.session !== invitation) throw new MediaCancelled();
      try {
        await invitation.accept({ sessionDescriptionHandlerOptions: this.getSDHOptions() });
      } catch (error) {
        this.media.releaseMicrophone();
        throw error;
      }
    })().finally(() => {
      if (this.answerPromise === pending) this.answerPromise = null;
    });
    this.answerPromise = pending;
    return pending;
  }

  async hangup(): Promise<void> {
    const s = this.session;
    if (!s) return;
    // Dọn UI/micro ngay cả khi CANCEL/BYE không tới được tổng đài.
    this.endLocalSession('local_hangup');
    switch (s.state) {
      case SessionState.Initial:
        if (s instanceof Inviter) {
          // Hủy cả khi người dùng còn đang nhìn hộp xin quyền micro, chưa gửi INVITE.
          await s.dispose();
          break;
        }
        if (s instanceof Invitation) await s.reject();
        break;
      case SessionState.Establishing:
        if (s instanceof Inviter) {
          await s.cancel();
        } else if (s instanceof Invitation) {
          await s.reject();
        }
        break;
      case SessionState.Established:
        await s.bye();
        break;
    }
  }

  async hold(): Promise<void> {
    await this.setHold(true);
  }

  async unhold(): Promise<void> {
    await this.setHold(false);
  }

  protected async setHold(hold: boolean): Promise<void> {
    if (!this.session || this.session.state !== SessionState.Established || !this.callInfo) {
      throw new Error('Không có cuộc gọi đang kết nối');
    }
    if (this.holdPending || this.transferPending) throw new Error('Đang chờ tổng đài xác nhận thao tác trước.');
    const session = this.session;
    this.holdPending = true;
    try {
      // Vẫn cho gửi unhold dù trạng thái xác nhận cuối là active: thao tác trước có thể timeout.
      await this.control(15000, (finish) => { void session.invite({
        requestDelegate: {
          onAccept: () => finish(),
          onReject: (response) => finish(new Error(`Tổng đài từ chối ${hold ? 'giữ máy' : 'tiếp tục cuộc gọi'} (SIP ${response.message.statusCode}).`)),
        },
        sessionDescriptionHandlerOptions: {
          ...this.getSDHOptions(),
          hold,
        } as SessionDescriptionHandlerOptions,
      }).catch(finish); });
      if (this.session !== session || !this.callInfo) throw new Error('Cuộc gọi đã kết thúc.');
      this.setLocalTracksEnabled(!hold && !this.callInfo.muted);
      this.callInfo.held = hold;
      this.callInfo.state = hold ? 'held' : 'active';
    } finally { this.holdPending = false; }
  }

  mute(): void {
    this.setLocalTracksEnabled(false);
    if (this.callInfo) this.callInfo.muted = true;
  }

  unmute(): void {
    this.setLocalTracksEnabled(!(this.callInfo?.held ?? false));
    if (this.callInfo) this.callInfo.muted = false;
  }

  sendDTMF(tone: string): void {
    if (!/^[0-9A-D*#]$/i.test(tone)) throw new Error('DTMF chỉ nhận một phím 0–9, *, # hoặc A–D.');
    tone = tone.toUpperCase();
    if (!this.session || this.session.state !== SessionState.Established) return;
    const sdh = this.session.sessionDescriptionHandler as SessionDescriptionHandler | undefined;
    if (sdh && typeof sdh.sendDtmf === 'function') {
      try { if (sdh.sendDtmf(tone)) return; } catch { /* Thử SIP INFO khi RTP DTMF không dùng được. */ }
    }
    void this.session.info({
      requestDelegate: { onReject: (response) => this.emitter.emit('error', { code: 'DTMF_FAILED', message: `Tổng đài từ chối phím DTMF (SIP ${response.message.statusCode}).` }) },
      requestOptions: {
        body: {
          contentDisposition: 'render',
          contentType: 'application/dtmf-relay',
          content: `Signal=${tone}\r\nDuration=160`,
        },
      },
    }).catch(() => this.emitter.emit('error', { code: 'DTMF_FAILED', message: 'Không gửi được phím DTMF. Kiểm tra kết nối cuộc gọi.' }));
  }

  protected setLocalTracksEnabled(enabled: boolean): void {
    const sdh = this.session?.sessionDescriptionHandler as SessionDescriptionHandler | undefined;
    const pc = sdh?.peerConnection;
    if (!pc) return;
    for (const sender of pc.getSenders()) {
      if (sender.track && sender.track.kind === 'audio') {
        sender.track.enabled = enabled;
      }
    }
  }

  async blindTransfer(targetNumber: string): Promise<void> {
    if (!this.session || this.session.state !== SessionState.Established || !this.sip) {
      throw new Error('Không có cuộc gọi đang kết nối để chuyển máy');
    }
    if (this.transferPending || this.holdPending) throw new Error('Đang chờ tổng đài xác nhận thao tác trước.');
    if (!/^\+?\d{2,15}$/.test(targetNumber)) throw new Error('Số đích chuyển máy không hợp lệ.');
    if (targetNumber === this.sip.extension) throw new Error('Không thể chuyển về chính máy nhánh đang sử dụng.');
    const session = this.session, callId = session.id;
    const domain = this.sip.domain || new URL(this.sip.server).hostname;
    const target = UserAgent.makeURI(`sip:${targetNumber}@${domain}`);
    if (!target) throw new Error(`Số đích chuyển máy không hợp lệ: ${targetNumber}`);
    this.transferPending = true;
    let terminal = false;
    const report = (state: 'requesting' | 'accepted' | 'ringing' | 'succeeded' | 'failed' | 'unknown', message: string, statusCode?: number) => {
      this.emitter.emit('transferState', { callId, target: targetNumber, state, message, ...(statusCode ? { statusCode } : {}) });
    };
    report('requesting', `Đang yêu cầu chuyển tới ${targetNumber}…`);
    try {
      await this.control(45000, (finish) => { void session.refer(target, {
        requestDelegate: {
          onAccept: () => { if (!terminal && this.session === session) report('accepted', 'Tổng đài đã nhận yêu cầu; đang chờ máy đích.'); },
          onReject: (response) => { if (!terminal) { terminal = true; report('failed', `Chuyển máy bị từ chối (SIP ${response.message.statusCode}).`, response.message.statusCode); finish(new Error('Tổng đài từ chối chuyển máy.')); } },
        },
        onNotify: (notification) => {
          void notification.accept().catch(() => undefined);
          if (terminal || this.session !== session) return;
          const body = notification.request.body || '';
          const contentType = notification.request.getHeader('content-type') || '';
          if (!/^message\/sipfrag(?:\s*;|$)/i.test(contentType)) return;
          const code = Number(/^SIP\/2\.0\s+(\d{3})\b/i.exec(body.trim())?.[1]);
          if (code >= 200 && code < 300) { terminal = true; report('succeeded', `Đã chuyển cuộc gọi tới ${targetNumber}.`, code); finish(); }
          else if (code >= 300 && code <= 699) {
            terminal = true;
            const message = code === 486 || code === 600 ? 'Máy đích đang bận.' : code === 408 || code === 480 ? 'Máy đích không nghe hoặc chưa sẵn sàng.' : `Không chuyển được cuộc gọi (SIP ${code}).`;
            report('failed', message, code); finish(new Error(message));
          } else if (code >= 100 && code < 200) report('ringing', `Đang kết nối máy nhánh ${targetNumber}…`, code);
        },
      }).catch(finish); });
    } catch (error) {
      if (!terminal) { terminal = true; report('unknown', 'Chưa xác nhận được kết quả chuyển máy. Kiểm tra cuộc gọi hiện tại trước khi thử lại.'); }
      throw error;
    } finally { this.transferPending = false; }
  }

  protected handleIncomingInvite(invitation: Invitation): void {
    if (this.session) {
      void invitation.reject({ statusCode: 486, reasonPhrase: 'Busy Here' });
      return;
    }
    const remote = invitation.remoteIdentity;
    this.session = invitation;
    this.callSequence++;
    this.callInfo = {
      id: invitation.id,
      ...(invitation.request?.callId ? { sipCallId: invitation.request.callId } : {}),
      remoteNumber: remote.uri.user || 'unknown',
      remoteName: remote.displayName || undefined,
      direction: 'inbound',
      state: 'ringing',
      muted: false,
      held: false,
    };
    this.media.begin(invitation.id);
    this.bindSession(invitation);
    // Gửi 180 Ringing về Asterisk để bên gọi biết máy đang đổ chuông ngay lập tức
    void invitation.progress().catch(() => undefined);
    this.emitter.emit('incomingCall', { ...this.callInfo });
  }

  protected bindSession(session: Session): void {
    session.stateChange.addListener((state) => {
      if (this.session !== session || !this.callInfo) return;
      if (state === SessionState.Established) {
        this.callInfo.state = 'active';
        this.callInfo.startedAt = new Date().toISOString();
        this.attachRemoteAudio(session);
        this.emitter.emit('callStarted', { ...this.callInfo });
      } else if (state === SessionState.Terminated) {
        const ended: CallInfo = { ...this.callInfo, state: 'ended' };
        this.cleanupSession();
        this.emitter.emit('callEnded', ended);
      }
    });
  }

  protected attachRemoteAudio(session: Session): void {
    const sdh = session.sessionDescriptionHandler as SessionDescriptionHandler | undefined;
    const pc = sdh?.peerConnection;
    if (!pc) return;
    this.media.bind(pc, session.id, this.callInfo?.direction === 'outbound' && this.callInfo.remoteNumber === '600');
  }

  protected cleanupSession(): void {
    this.controlCancellations.forEach((cancel) => cancel());
    this.clearCallRecovery();
    this.media.stop();
    this.answerPromise = null;
    this.session = null;
    this.callInfo = null;
  }

  checkMicrophone(): Promise<void> {
    if (this.session) return Promise.reject(new Error('Hãy dùng Thử lại micro trong cuộc gọi đang diễn ra'));
    return this.media.checkMicrophone(this.getSDHOptions().constraints ?? { audio: true });
  }

  async retryMicrophone(): Promise<void> {
    const session = this.session;
    if (!session || session.state !== SessionState.Established) throw new Error('Chưa có cuộc gọi đang kết nối');
    const sdh = session.sessionDescriptionHandler as SessionDescriptionHandler;
    await this.media.replaceMicrophone(this.getSDHOptions().constraints ?? { audio: true },
      !(this.callInfo?.muted || this.callInfo?.held), sdh.localMediaStream);
    if (this.session === session) this.setLocalTracksEnabled(!(this.callInfo?.muted || this.callInfo?.held));
  }

  resumeAudio(): Promise<void> { return this.media.resumeAudio(); }
  getMediaStatus(): VoiceMediaStatus { return this.media.getStatus(); }
  getMediaStats(): Promise<VoiceMediaStats | null> { return this.media.getStats(); }

  protected attachTransportLifecycle(): void {
    const ua = this.ua;
    if (!ua) return;
    // Không ghi đè callback của SIP.js: nó cần được gọi để dọn transaction khi socket đóng.
    const onDisconnect = ua.transport.onDisconnect;
    ua.transport.onDisconnect = (err?: Error) => {
      try { onDisconnect?.(err); }
      finally {
        if (this.ua === ua && this.connectionWanted && !this.destroyed) this.handleTransportLost();
      }
    };
    if (typeof window !== 'undefined' && !this.onlineHandler) {
      this.onlineHandler = () => {
        if (this.connectionWanted && this.connectionState !== 'registered') {
          this.scheduleReconnect(100);
        }
      };
      this.offlineHandler = () => {
        if (this.connectionWanted) this.handleTransportLost();
      };
      window.addEventListener('online', this.onlineHandler);
      window.addEventListener('offline', this.offlineHandler);
    }
  }

  protected handleTransportLost(): void {
    this.waitForCallRecovery('signaling');
    this.cancelRegister?.();
    this.clearConnectionTimers();
    this.setConnectionState('disconnected');
    this.emitter.emit('unregistered', { extension: this.sip?.extension ?? '' });
    this.scheduleReconnect();
  }

  protected scheduleReconnect(overrideDelayMs?: number): void {
    if (!this.connectionWanted || this.destroyed || !this.ua || !this.config?.autoReconnect) return;
    if (this.reconnectPromise) return;
    if (this.reconnectTimer && overrideDelayMs === undefined) return;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.reconnectAttempt += 1;
    const attempt = this.reconnectAttempt;
    this.setConnectionState('reconnecting');
    this.emitter.emit('connectionLost', { attempt });

    const delayMs = overrideDelayMs ?? Math.min(1000 * Math.pow(2, attempt - 1), 30000);
    const lifecycle = this.lifecycle;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.isCurrent(lifecycle) || this.reconnectPromise) return;
      if (this.connectPromise) {
        this.scheduleReconnect();
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        this.scheduleReconnect();
        return;
      }
      const pending = this.reconnect(lifecycle).catch((err) => {
        if (!this.isCurrent(lifecycle)) return;
        this.handleConnectionFailure(err, false);
      }).finally(() => {
        if (this.reconnectPromise === pending) {
          this.reconnectPromise = null;
          if (this.isCurrent(lifecycle) && this.connectionState !== 'registered' && this.connectionState !== 'error') {
            this.scheduleReconnect();
          }
        }
      });
      this.reconnectPromise = pending;
    }, delayMs);
  }

  protected async reconnect(lifecycle: number): Promise<void> {
    const ua = this.ua!;
    if (ua.state === UserAgentState.Started) await ua.reconnect();
    else await ua.start();
    if (!this.isCurrent(lifecycle)) {
      await ua.stop();
      throw new ConnectionCancelled();
    }
    this.assertCurrent(lifecycle);
    this.ensureRegisterer(ua, lifecycle);
    // Backend/Asterisk có thể đã restart và thu hồi token cũ trong lúc mất mạng.
    if (this.config?.tokenProvider) await this.refreshToken();
    this.assertCurrent(lifecycle);
    await this.registerWithRecovery(lifecycle);
    this.assertCurrent(lifecycle);
    this.reconnectAttempt = 0;
    this.emitter.emit('reconnected', { extension: this.sip?.extension ?? '' });
  }

  protected handleConnectionFailure(err: unknown, retry = true): void {
    if (err instanceof ConnectionCancelled && !this.connectionWanted) return;
    const network = (err as { code?: string })?.code === 'NETWORK_CONFIG_ERROR';
    const fatal = err instanceof AuthRejected || network;
    if (fatal) {
      this.connectionWanted = false;
      this.clearConnectionTimers();
    }
    this.setConnectionState(fatal || !this.config?.autoReconnect || !this.ua ? 'error' : 'disconnected');
    this.emitter.emit('error', {
      code: network ? 'NETWORK_CONFIG_ERROR' : fatal ? 'AUTH_FAILED' : 'REGISTER_ERROR',
      message: err instanceof Error ? err.message : String(err),
    });
    if (!fatal && retry) this.scheduleReconnect();
  }

  protected markRegistered(): void {
    if (!this.connectionWanted || !this.ua?.isConnected()) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    this.clearCallRecovery('signaling');
    if (this.reconnectTimer !== null) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    const changed = this.connectionState !== 'registered';
    this.setConnectionState('registered');
    if (changed) this.emitter.emit('registered', { extension: this.sip?.extension ?? '' });
  }

  protected setConnectionState(state: VoiceConnectionState): void {
    if (this.connectionState === state) return;
    this.connectionState = state;
    this.diagnostic('connection.state', this.callInfo, state);
    this.emitter.emit('connectionState', { state, extension: this.sip?.extension ?? '' });
  }

  protected isCurrent(lifecycle: number): boolean {
    return lifecycle === this.lifecycle && this.connectionWanted && !this.destroyed;
  }

  protected assertCurrent(lifecycle: number): void {
    if (!this.isCurrent(lifecycle)) throw new ConnectionCancelled();
  }

  protected clearConnectionTimers(): void {
    if (this.tokenTimer !== null) clearTimeout(this.tokenTimer);
    if (this.reconnectTimer !== null) clearTimeout(this.reconnectTimer);
    this.tokenTimer = null;
    this.reconnectTimer = null;
  }

  protected removeNetworkListeners(): void {
    if (typeof window !== 'undefined') {
      if (this.onlineHandler) window.removeEventListener('online', this.onlineHandler);
      if (this.offlineHandler) window.removeEventListener('offline', this.offlineHandler);
    }
    this.onlineHandler = null;
    this.offlineHandler = null;
  }

  protected endLocalSession(reason?: string): void {
    if (!this.callInfo) { this.media.stop(); return; }
    this.locallyEndedCall = this.callSequence;
    const ended: CallInfo = { ...this.callInfo, state: 'ended' };
    this.cleanupSession();
    this.emitter.emit('callEnded', { ...ended, ...(reason ? { reason } : {}) });
  }

  protected clearCallRecovery(reason?: string): void {
    if (reason) this.callRecoveryReasons.delete(reason);
    else this.callRecoveryReasons.clear();
    if (!this.callRecoveryReasons.size && this.callRecoveryTimer !== null) {
      clearTimeout(this.callRecoveryTimer);
      this.callRecoveryTimer = null;
    }
  }

  protected waitForCallRecovery(reason: string): void {
    const session = this.session;
    if (!session || !this.callInfo) return;
    this.callRecoveryReasons.add(reason);
    if (this.callRecoveryTimer !== null) return; // Sự kiện lặp không kéo dài thời hạn.
    const timeout = session.state === SessionState.Established ? 30000 : 10000;
    this.callRecoveryTimer = setTimeout(() => {
      this.callRecoveryTimer = null;
      if (this.session !== session || !this.callRecoveryReasons.size) return;
      this.endLocalSession();
      // Dọn giao diện/micro trước, không chờ BYE hoặc transaction trên mạng đã mất.
      try {
        session.sessionDescriptionHandler?.close?.();
      } catch { /* Tài nguyên có thể đã được SIP.js đóng. */ }
      try { void session.dispose().catch(() => undefined); } catch { /* Vẫn báo kết thúc cục bộ. */ }
      this.emitter.emit('error', { code: 'CALL_CONNECTION_LOST',
        message: 'Cuộc gọi đã kết thúc vì không khôi phục được kết nối. Chờ máy nhánh Online để gọi lại.' });
    }, timeout);
  }

  protected releaseAgent(): Promise<void> {
    const ua = this.ua;
    this.ua = null;
    this.registerer = null;
    this.cancelRegister?.();
    this.registerPromise = null;
    const previous = this.stopPromise;
    this.stopPromise = previous.catch(() => undefined).then(async () => {
      // stop() của SIP.js dọn cả session và Registerer, bao gồm timer refresh.
      if (ua) await ua.stop();
    });
    return this.stopPromise;
  }

  getConnectionState(): VoiceConnectionState {
    return this.connectionState;
  }

  getState(): CallInfo | null {
    return this.callInfo ? { ...this.callInfo } : null;
  }

  on<K extends VoiceSDKEventName>(event: K, listener: VoiceSDKListener<K>): () => void {
    return this.emitter.on(event, listener);
  }

  off<K extends VoiceSDKEventName>(event: K, listener: VoiceSDKListener<K>): void {
    this.emitter.off(event, listener);
  }

  async destroy(): Promise<void> {
    this.destroyed = true;
    await this.unregister();
    this.emitter.clear();
  }
}

/** Asterisk từ chối xác thực (401/403); register() dùng để biết khi nào nên xin token mới. */
class AuthRejected extends Error {
  constructor(readonly code: number) {
    super(`Register rejected: ${code}`);
  }
}

class ConnectionCancelled extends Error {
  constructor() { super('Thao tác kết nối đã được hủy'); }
}
