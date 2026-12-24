// Kiểu cho "@kallo/voice-sdk/crm". Giữ khớp với src/crm.ts (kiểm tra bằng npm run typecheck).
import type { CallInfo, IceServerConfig, VoiceSDK, VoiceToken } from './index.js';

export interface CrmCredentials {
  enabled: boolean;
  reason?: string;
  sipUser: string;
  sipPassword: string | null;
  sipRealm?: string;
  sipServer?: string;
  expiresAt?: string;
  iceServers?: IceServerConfig[] | null;
  refresh: () => Promise<CrmCredentials>;
}

export interface CrmCallHandle {
  id: string;
  info: CallInfo;
}

export interface CrmDriverEvents {
  status(status: 'ready' | 'connecting' | 'offline'): void;
  dialing(handle: CrmCallHandle): void;
  ringing(handle: CrmCallHandle): void;
  accepted(handle: CrmCallHandle): void;
  ended(handle: CrmCallHandle): void;
  consult(handle: CrmCallHandle | null): void;
}

export interface CrmCallDescription {
  key: string;
  id: string;
  direction: 'inbound' | 'outbound';
  phone: string;
  line: string;
  muted: boolean;
  held: boolean;
  connected: boolean;
}

export interface CrmSoftphoneDriver {
  loaded(): boolean;
  start(credentials: CrmCredentials, on: CrmDriverEvents): Promise<boolean>;
  dial(number: string, options?: { name?: string | null; line?: string | null }): void;
  describe(handle: CrmCallHandle): CrmCallDescription;
  answer(handle: CrmCallHandle): Promise<void>;
  decline(handle: CrmCallHandle): Promise<void>;
  hangup(handle: CrmCallHandle): Promise<void>;
  toggleMute(handle: CrmCallHandle): Promise<void>;
  toggleHold(handle: CrmCallHandle): Promise<void>;
  dtmf(handle: CrmCallHandle, key: string): void;
  transfer(handle: CrmCallHandle, target: string, ask: boolean): Promise<void>;
  completeTransfer(consult: CrmCallHandle | null): void;
  cancelTransfer(consult: CrmCallHandle | null): void;
}

export declare function tokenFromCredentials(c: CrmCredentials): VoiceToken;
export declare function createCrmDriver(factory?: () => VoiceSDK): CrmSoftphoneDriver;
export declare function registerCrmDriver(name?: string, driver?: CrmSoftphoneDriver): CrmSoftphoneDriver;
