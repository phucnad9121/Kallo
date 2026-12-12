import {
  Registerer,
  RegistererState,
  UserAgent,
  type Session,
  type Invitation,
} from 'sip.js';
import { TypedEventEmitter } from './events';
import type {
  CallInfo,
  VoiceSDKConfig,
  VoiceSDKEventName,
  VoiceSDKListener,
} from './types';

export class VoiceSDK {
  protected config: VoiceSDKConfig | null = null;
  protected emitter = new TypedEventEmitter();
  protected ua: UserAgent | null = null;
  protected registerer: Registerer | null = null;
  protected session: Session | null = null;
  protected callInfo: CallInfo | null = null;
  protected remoteAudio: HTMLAudioElement | null = null;
  protected destroyed = false;

  constructor(config?: VoiceSDKConfig) {
    if (config) this.init(config);
  }

  init(config: VoiceSDKConfig): void {
    this.config = { autoReconnect: true, ...config };
  }

  async register(): Promise<void> {
    if (!this.config) throw new Error('VoiceSDK chưa được init()');
    const { server, extension, password, displayName } = this.config;
    const domain = new URL(server).hostname;
    const uri = UserAgent.makeURI(`sip:${extension}@${domain}`);
    if (!uri) throw new Error(`SIP URI không hợp lệ: sip:${extension}@${domain}`);

    this.ua = new UserAgent({
      uri,
      displayName: displayName || `Ext ${extension}`,
      authorizationUsername: extension,
      authorizationPassword: password,
      transportOptions: { server },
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

    await new Promise<void>((resolve, reject) => {
      this.registerer!
        .register({
          requestDelegate: {
            onAccept: () => resolve(),
            onReject: (res) => {
              const code = res.message.statusCode || 401;
              const reason = res.message.reasonPhrase || 'Authentication failed';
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

  protected handleIncomingInvite(_invitation: Invitation): void {
    // Sẽ hiện thực ở phần xử lý cuộc gọi
  }

  protected attachTransportLifecycle(): void {
    // Sẽ hiện thực ở phần tự nối lại WebSocket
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
    if (this.remoteAudio) {
      this.remoteAudio.srcObject = null;
      this.remoteAudio.remove();
      this.remoteAudio = null;
    }
    this.emitter.clear();
  }
}
