import {
  Invitation,
  Inviter,
  Registerer,
  RegistererState,
  SessionState,
  UserAgent,
  type Session,
  type SessionDescriptionHandlerOptions,
} from 'sip.js';
import type { SessionDescriptionHandler } from 'sip.js/lib/platform/web';
import { TypedEventEmitter } from './events';
import type {
  CallInfo,
  IceServerConfig,
  VoiceSDKConfig,
  VoiceSDKEventName,
  VoiceSDKListener,
  VoiceToken,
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
// Không làm mới dày hơn mức này, kể cả khi đồng hồ máy khách lệch.
const TOKEN_REFRESH_MIN_MS = 30_000;

export class VoiceSDK {
  protected config: VoiceSDKConfig | null = null;
  protected sip: SipCredentials | null = null;
  protected tokenIceServers: IceServerConfig[] | undefined;
  protected tokenTimer: ReturnType<typeof setTimeout> | null = null;
  protected emitter = new TypedEventEmitter();
  protected ua: UserAgent | null = null;
  protected registerer: Registerer | null = null;
  protected session: Session | null = null;
  protected callInfo: CallInfo | null = null;
  protected remoteAudio: HTMLAudioElement | null = null;
  protected destroyed = false;
  protected reconnectAttempt = 0;
  protected reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  protected onlineHandler: (() => void) | null = null;
  protected retryingAuth = false;

  constructor(config?: VoiceSDKConfig) {
    if (config) this.init(config);
  }

  init(config: VoiceSDKConfig): void {
    this.config = { autoReconnect: true, ...config };
    this.tokenIceServers = undefined;
    this.sip = config.tokenProvider
      ? null
      : { server: config.server, extension: config.extension, password: config.password, ...(config.domain ? { domain: config.domain } : {}) };
  }

  /** Lấy voice-token mới, cập nhật mật khẩu cho các lần đăng ký sau và hẹn lần làm mới kế tiếp. */
  protected async refreshToken(): Promise<SipCredentials> {
    const provider = this.config?.tokenProvider;
    if (!provider) throw new Error('VoiceSDK không dùng voice-token');
    let tok: VoiceToken;
    try {
      tok = await provider();
    } catch (err) {
      this.emitter.emit('error', {
        code: 'TOKEN_ERROR',
        message: `Không lấy được voice-token: ${err instanceof Error ? err.message : String(err)}`,
        cause: err,
      });
      throw err;
    }
    this.sip = { server: tok.server, extension: tok.extension, password: tok.password, ...(tok.domain ? { domain: tok.domain } : {}) };
    this.tokenIceServers = tok.ice_servers;
    // SIP.js đọc mật khẩu từ configuration mỗi khi bị thách thức (401), nên đổi tại chỗ là đủ.
    if (this.ua) this.ua.configuration.authorizationPassword = tok.password;
    this.scheduleTokenRefresh(new Date(tok.expires_at).getTime() - Date.now());
    return this.sip;
  }

  protected scheduleTokenRefresh(remainingMs: number): void {
    if (this.tokenTimer) clearTimeout(this.tokenTimer);
    const delay = Math.max(TOKEN_REFRESH_MIN_MS, remainingMs * TOKEN_REFRESH_RATIO);
    this.tokenTimer = setTimeout(async () => {
      if (this.destroyed) return;
      try {
        await this.refreshToken();
        // Đăng ký lại ngay bằng mật khẩu mới để Asterisk không giữ phiên của token cũ.
        await this.registerer?.register();
      } catch {
        this.scheduleTokenRefresh(0);
      }
    }, delay);
  }

  protected getPeerConfig(): RTCConfiguration {
    const cfg: RTCConfiguration = {};
    // Mảng rỗng là cấu hình có chủ đích: không rơi về TURN của token hoặc STUN mặc định.
    const ice = this.config?.iceServers ?? this.tokenIceServers;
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

  async register(): Promise<void> {
    if (!this.config) throw new Error('VoiceSDK chưa được init()');
    const { server, extension, password, domain: sipDomain } = this.sip ?? (await this.refreshToken());
    const { displayName } = this.config;
    // Tenant nằm ở domain SIP (101@acme.kallo.local); không có thì dùng hostname (tenant mặc định).
    const domain = sipDomain || new URL(server).hostname;
    const uri = UserAgent.makeURI(`sip:${extension}@${domain}`);
    if (!uri) throw new Error(`SIP URI không hợp lệ: sip:${extension}@${domain}`);

    this.ua = new UserAgent({
      uri,
      displayName: displayName || `Ext ${extension}`,
      authorizationUsername: extension,
      authorizationPassword: password,
      transportOptions: { server },
      sessionDescriptionHandlerFactoryOptions: {
        peerConnectionConfiguration: this.getPeerConfig(),
      },
      delegate: {
        onInvite: (invitation: Invitation) => this.handleIncomingInvite(invitation),
      },
      logLevel: 'warn',
    });

    this.attachTransportLifecycle();
    await this.ua.start();

    this.registerer = new Registerer(this.ua, { expires: 120 });
    this.registerer.stateChange.addListener((state) => {
      if (state === RegistererState.Registered) {
        this.emitter.emit('registered', { extension });
      } else if (state === RegistererState.Unregistered) {
        this.emitter.emit('unregistered', { extension });
      }
    });

    try {
      await this.sendRegister();
    } catch (err) {
      // Voice-token có thể vừa bị tab khác thay: xin token mới và thử lại đúng một lần.
      if (!this.config.tokenProvider || !(err instanceof AuthRejected)) throw err;
      await this.refreshToken();
      await this.sendRegister();
    }
  }

  protected sendRegister(): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      this.registerer!
        .register({
          requestDelegate: {
            onAccept: () => {
              this.retryingAuth = false;
              resolve();
            },
            onReject: (res) => {
              const code = res.message.statusCode || 401;
              const reason = res.message.reasonPhrase || 'Authentication failed';
              if ((code === 401 || code === 403) && this.config?.tokenProvider && !this.retryingAuth) {
                // Để register() tự xin token mới; chỉ báo lỗi nếu lần thử lại cũng thất bại.
                this.retryingAuth = true;
                reject(new AuthRejected(code));
                return;
              }
              this.retryingAuth = false;
              this.emitter.emit('error', {
                code: code === 401 || code === 403 ? 'AUTH_FAILED' : `SIP_${code}`,
                message: `Đăng ký thất bại (${code}): ${reason}`,
              });
              reject(new Error(`Register rejected: ${code} ${reason}`));
            },
          },
        })
        .catch((err) => {
          this.emitter.emit('error', {
            code: 'REGISTER_ERROR',
            message: err instanceof Error ? err.message : String(err),
            cause: err,
          });
          reject(err);
        });
    });
  }

  async unregister(): Promise<void> {
    if (this.tokenTimer) {
      clearTimeout(this.tokenTimer);
      this.tokenTimer = null;
    }
    if (this.session) {
      await this.hangup().catch(() => undefined);
    }
    if (this.registerer) {
      try {
        await this.registerer.unregister();
      } catch {
        // bỏ qua lỗi khi socket đã đóng
      }
    }
    if (this.ua) {
      await this.ua.stop();
    }
  }

  async call(targetNumber: string): Promise<void> {
    if (!this.ua || !this.sip) throw new Error('Chưa đăng ký VoiceSDK');
    if (this.session) throw new Error('Đang có cuộc gọi hoạt động');
    const domain = this.sip.domain || new URL(this.sip.server).hostname;
    const target = UserAgent.makeURI(`sip:${targetNumber}@${domain}`);
    if (!target) throw new Error(`Số đích không hợp lệ: ${targetNumber}`);

    const inviter = new Inviter(this.ua, target, {
      sessionDescriptionHandlerOptions: this.getSDHOptions(targetNumber),
    });
    this.session = inviter;
    this.callInfo = {
      id: inviter.id,
      remoteNumber: targetNumber,
      direction: 'outbound',
      state: 'connecting',
      muted: false,
      held: false,
    };
    this.bindSession(inviter);
    try {
      await inviter.invite();
    } catch (err) {
      // Ví dụ người dùng từ chối micro: trả UI về rảnh để gọi lại được.
      if (this.session === inviter) {
        const ended: CallInfo = { ...this.callInfo!, state: 'ended' };
        this.cleanupSession();
        this.emitter.emit('callEnded', ended);
      }
      throw err;
    }
  }

  async answer(): Promise<void> {
    if (!(this.session instanceof Invitation)) {
      throw new Error('Không có cuộc gọi đến để trả lời');
    }
    await this.session.accept({
      sessionDescriptionHandlerOptions: this.getSDHOptions(),
    });
  }

  async hangup(): Promise<void> {
    const s = this.session;
    if (!s) return;
    switch (s.state) {
      case SessionState.Initial:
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
    await this.session.invite({
      sessionDescriptionHandlerOptions: {
        ...this.getSDHOptions(),
        hold,
      } as SessionDescriptionHandlerOptions,
    });
    this.setLocalTracksEnabled(!hold && !this.callInfo.muted);
    this.callInfo.held = hold;
    this.callInfo.state = hold ? 'held' : 'active';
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
    if (!this.session || this.session.state !== SessionState.Established) return;
    const sdh = this.session.sessionDescriptionHandler as SessionDescriptionHandler | undefined;
    if (sdh && typeof sdh.sendDtmf === 'function') {
      sdh.sendDtmf(tone);
      return;
    }
    void this.session.info({
      requestOptions: {
        body: {
          contentDisposition: 'render',
          contentType: 'application/dtmf-relay',
          content: `Signal=${tone}\r\nDuration=160`,
        },
      },
    });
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
    const domain = this.sip.domain || new URL(this.sip.server).hostname;
    const target = UserAgent.makeURI(`sip:${targetNumber}@${domain}`);
    if (!target) throw new Error(`Số đích chuyển máy không hợp lệ: ${targetNumber}`);
    await this.session.refer(target);
  }

  protected handleIncomingInvite(invitation: Invitation): void {
    if (this.session) {
      void invitation.reject({ statusCode: 486, reasonPhrase: 'Busy Here' });
      return;
    }
    const remote = invitation.remoteIdentity;
    this.session = invitation;
    this.callInfo = {
      id: invitation.id,
      remoteNumber: remote.uri.user || 'unknown',
      remoteName: remote.displayName || undefined,
      direction: 'inbound',
      state: 'ringing',
      muted: false,
      held: false,
    };
    this.bindSession(invitation);
    // Gửi 180 Ringing về Asterisk để bên gọi biết máy đang đổ chuông ngay lập tức
    void invitation.progress().catch(() => undefined);
    this.emitter.emit('incomingCall', { ...this.callInfo });
  }

  protected bindSession(session: Session): void {
    session.stateChange.addListener((state) => {
      if (!this.callInfo) return;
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
    if (!pc || typeof document === 'undefined') return;

    const remoteStream = new MediaStream();
    for (const receiver of pc.getReceivers()) {
      if (receiver.track?.kind !== 'audio') continue;
      // Giữ jitter buffer tự thích nghi; ép đệm thấp có thể làm audio thiếu gói và giật.
      remoteStream.addTrack(receiver.track);
    }
    if (!this.remoteAudio) {
      this.remoteAudio = document.createElement('audio');
      this.remoteAudio.autoplay = true;
      this.remoteAudio.style.display = 'none';
      document.body.appendChild(this.remoteAudio);
    }
    // Hạn chế vòng loa -> micro -> Echo -> loa của số chẩn đoán.
    // Gán mỗi cuộc gọi để cuộc gọi bình thường sau đó có lại âm lượng đầy đủ.
    this.remoteAudio.volume = this.callInfo?.direction === 'outbound' &&
      this.callInfo.remoteNumber === '600' ? 0.35 : 1;
    this.remoteAudio.srcObject = remoteStream;
    void this.remoteAudio.play().catch(() => undefined);
  }

  protected cleanupSession(): void {
    this.session = null;
    this.callInfo = null;
    if (this.remoteAudio) {
      this.remoteAudio.srcObject = null;
    }
  }

  protected attachTransportLifecycle(): void {
    if (!this.ua) return;
    this.ua.transport.onDisconnect = (err?: Error) => {
      if (this.destroyed || !this.config?.autoReconnect) return;
      if (err) {
        this.scheduleReconnect();
      }
    };
    if (typeof window !== 'undefined' && !this.onlineHandler) {
      this.onlineHandler = () => {
        if (!this.destroyed && this.config?.autoReconnect && this.reconnectAttempt > 0) {
          this.scheduleReconnect(100);
        }
      };
      window.addEventListener('online', this.onlineHandler);
    }
  }

  protected scheduleReconnect(overrideDelayMs?: number): void {
    if (this.destroyed || !this.ua || !this.config) return;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.reconnectAttempt += 1;
    const attempt = this.reconnectAttempt;
    this.emitter.emit('connectionLost', { attempt });

    const delayMs = overrideDelayMs ?? Math.min(1000 * Math.pow(2, attempt - 1), 30000);
    this.reconnectTimer = setTimeout(async () => {
      if (this.destroyed || !this.ua || !this.config) return;
      try {
        await this.ua.reconnect();
        if (this.registerer) {
          await this.registerer.register();
        }
        this.reconnectAttempt = 0;
        this.emitter.emit('reconnected', { extension: this.sip?.extension ?? '' });
      } catch {
        this.scheduleReconnect();
      }
    }, delayMs);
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
    if (this.tokenTimer) {
      clearTimeout(this.tokenTimer);
      this.tokenTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (typeof window !== 'undefined' && this.onlineHandler) {
      window.removeEventListener('online', this.onlineHandler);
      this.onlineHandler = null;
    }
    await this.unregister();
    if (this.remoteAudio) {
      this.remoteAudio.srcObject = null;
      this.remoteAudio.remove();
      this.remoteAudio = null;
    }
    this.emitter.clear();
  }
}

/** Asterisk từ chối xác thực (401/403); register() dùng để biết khi nào nên xin token mới. */
class AuthRejected extends Error {
  constructor(readonly code: number) {
    super(`Register rejected: ${code}`);
  }
}
