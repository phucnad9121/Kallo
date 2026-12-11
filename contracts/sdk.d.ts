/**
 * Hợp đồng API công khai của Kallo VoiceSDK (TypeScript).
 */

export interface IceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface VoiceSDKConfig {
  server: string;
  extension: string;
  password: string;
  displayName?: string;
  iceServers?: IceServerConfig[];
  iceTransportPolicy?: "all" | "relay";
  autoReconnect?: boolean;
}

export type CallDirection = "inbound" | "outbound";
export type CallState = "idle" | "ringing" | "connecting" | "active" | "held" | "ended";

export interface CallInfo {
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

  on<K extends VoiceSDKEventName>(event: K, listener: VoiceSDKListener<K>): () => void;
  off<K extends VoiceSDKEventName>(event: K, listener: VoiceSDKListener<K>): void;
  destroy(): Promise<void>;
}

export interface VoiceWidgetElement extends HTMLElement {
  server: string;
  extension: string;
  token?: string;
  readonly sdk: VoiceSDK;
}

declare global {
  interface HTMLElementTagNameMap {
    "voice-widget": VoiceWidgetElement;
  }
}
