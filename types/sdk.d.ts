/**
 * Hợp đồng API công khai của Kallo VoiceSDK (TypeScript).
 */

export interface IceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

/** Thông tin đăng ký SIP tạm thời do backend cấp (POST /api/v1/voice-token). */
export interface VoiceToken {
  server: string;
  extension: string;
  password: string;
  /** Thời điểm hết hạn, ISO 8601. SDK tự xin token mới trước thời điểm này. */
  expires_at: string;
  /** Domain SIP của tenant (sip:<extension>@<domain>); thiếu thì dùng hostname của server. */
  domain?: string;
  /** STUN/TURN do máy chủ cấp; SDK dùng khi config không khai báo iceServers. */
  ice_servers?: IceServerConfig[];
}

/** Hàm lấy voice-token; SDK gọi khi đăng ký, khi sắp hết hạn và khi bị từ chối 401. */
export type VoiceTokenProvider = () => Promise<VoiceToken>;

interface VoiceSDKBaseConfig {
  displayName?: string;
  iceServers?: IceServerConfig[];
  iceTransportPolicy?: "all" | "relay";
  /** Chọn URL TURN để chẩn đoán mạng; dùng cùng iceTransportPolicy='relay' để ép đường đi. */
  turnTransport?: "auto" | "udp" | "tcp" | "tls";
  autoReconnect?: boolean;
}

/** Đăng ký bằng mật khẩu SIP cố định (softphone nội bộ, kiểm thử). */
export interface VoiceSDKPasswordConfig extends VoiceSDKBaseConfig {
  server: string;
  extension: string;
  password: string;
  /** Domain SIP của tenant; thiếu thì dùng hostname của server (tenant mặc định). */
  domain?: string;
  tokenProvider?: undefined;
}

/** Đăng ký bằng voice-token: trình duyệt không bao giờ nhận mật khẩu cố định. */
export interface VoiceSDKTokenConfig extends VoiceSDKBaseConfig {
  tokenProvider: VoiceTokenProvider;
}

export type VoiceSDKConfig = VoiceSDKPasswordConfig | VoiceSDKTokenConfig;

export type CallDirection = "inbound" | "outbound";
export type VoiceConnectionState = "idle" | "connecting" | "registered" | "disconnected" | "reconnecting" | "error";
export type CallState = "idle" | "ringing" | "connecting" | "active" | "held" | "ended";

export interface VoiceMediaStatus {
  callId: string | null;
  connection: "idle" | "connecting" | "connected" | "disconnected" | "failed" | "closed";
  microphone: "idle" | "requesting" | "ready" | "denied" | "missing" | "unavailable" | "ended" | "unsupported";
  playback: "idle" | "playing" | "blocked" | "error";
}

/** Số liệu phía trình duyệt; null nghĩa là trình duyệt chưa cung cấp, không phải 0. */
export interface VoiceMediaStats {
  callId: string;
  sampledAt: string;
  packetsSent: number | null;
  packetsReceived: number | null;
  packetsLost: number | null;
  /** Tỷ lệ mất gói nhận tích lũy trên các luồng RTP hiện có, không suy luận từ mức âm lượng. */
  packetLossPercent: number | null;
  jitterMs: number | null;
  roundTripTimeMs: number | null;
  sendCodec: string | null;
  receiveCodec: string | null;
  candidateType: string | null;
  remoteCandidateType: string | null;
  transportProtocol: string | null;
  /** Kết nối trình duyệt tới TURN (udp/tcp/tls), không phải giao thức toàn bộ đường RTP. */
  relayProtocol: string | null;
}

export interface CallInfo {
  /** SIP Call-ID để đối chiếu log AMI/CDR; khác id nội bộ của SIP.js. */
  sipCallId?: string;
  id: string;
  remoteNumber: string;
  remoteName?: string;
  direction: CallDirection;
  state: CallState;
  muted: boolean;
  held: boolean;
  startedAt?: string;
}

export interface VoiceSDKError {
  code: string;
  message: string;
  cause?: unknown;
}

export interface VoiceSDKEventMap {
  diagnostic: { timestamp: string; event: string; sessionId?: string; sipCallId?: string; state?: string; statusCode?: number };
  transferState: { callId: string; target: string; state: 'requesting' | 'accepted' | 'ringing' | 'succeeded' | 'failed' | 'unknown'; statusCode?: number; message: string };
  mediaDevicesChanged: { callId: string };
  mediaState: VoiceMediaStatus;
  mediaStats: VoiceMediaStats;
  connectionState: { state: VoiceConnectionState; extension: string };
  registered: { extension: string };
  unregistered: { extension: string };
  incomingCall: CallInfo;
  callStarted: CallInfo;
  callEnded: CallInfo & { reason?: string };
  connectionLost: { attempt: number };
  reconnected: { extension: string };
  error: VoiceSDKError;
}

export type VoiceSDKEventName = keyof VoiceSDKEventMap;
export type VoiceSDKListener<K extends VoiceSDKEventName> = (
  payload: VoiceSDKEventMap[K]
) => void;

export declare class VoiceSDK {
  constructor(config?: VoiceSDKConfig);

  init(config: VoiceSDKConfig): void;
  register(): Promise<void>;
  unregister(): Promise<void>;

  call(targetNumber: string): Promise<void>;
  answer(): Promise<void>;
  hangup(): Promise<void>;

  hold(): Promise<void>;
  unhold(): Promise<void>;
  mute(): void;
  unmute(): void;
  sendDTMF(tone: string): void;
  blindTransfer(targetNumber: string): Promise<void>;

  getState(): CallInfo | null;
  getConnectionState(): VoiceConnectionState;
  checkMicrophone(): Promise<void>;
  retryMicrophone(): Promise<void>;
  resumeAudio(): Promise<void>;
  getMediaStatus(): VoiceMediaStatus;
  getMediaStats(): Promise<VoiceMediaStats | null>;

  on<K extends VoiceSDKEventName>(event: K, listener: VoiceSDKListener<K>): () => void;
  off<K extends VoiceSDKEventName>(event: K, listener: VoiceSDKListener<K>): void;
  destroy(): Promise<void>;
}

export interface VoiceWidgetElement extends HTMLElement {
  server: string;
  extension: string;
  /** URL trả về VoiceToken (POST); dùng thay cho mật khẩu SIP. */
  tokenUrl?: string;
  /** Bearer token gửi kèm khi gọi tokenUrl (ví dụ JWT phiên đăng nhập). */
  token?: string;
  readonly sdk: VoiceSDK;
}

declare global {
  interface HTMLElementTagNameMap {
    "voice-widget": VoiceWidgetElement;
  }
}
