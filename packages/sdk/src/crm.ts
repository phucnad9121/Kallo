// Driver softphone cho CRM (engine window.CrmSoftphone của crm-coresys): bọc VoiceSDK theo đúng
// giao diện driver mà engine dùng với mọi nhà mạng. Chỉ import VoiceSDK, không kéo Vue/widget vào bundle.
import { VoiceSDK } from './voice-sdk';
import type { CallInfo, IceServerConfig, VoiceToken } from './types';
// Driver chỉ dựa vào API công khai của SDK (contracts/sdk.d.ts), nên factory có thể trả bản giả khi test.
import type { VoiceSDK as VoiceSDKApi } from '../../../contracts/sdk';

/** Thông tin engine CRM lấy từ route softphone/credentials (SoftphoneController::credentials). */
export interface CrmCredentials {
  enabled: boolean;
  reason?: string;
  sipUser: string;
  sipPassword: string | null;
  sipRealm?: string;
  sipServer?: string;
  expiresAt?: string;
  iceServers?: IceServerConfig[] | null;
  /** Engine gắn vào: gọi lại route credentials để lấy voice-token mới. */
  refresh: () => Promise<CrmCredentials>;
}

/** Handle cuộc gọi đưa cho engine: giữ nguyên đối tượng suốt cuộc gọi vì engine dùng làm khóa Map. */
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
  /** Lỗi cần báo cho nhân viên (micro, mạng...); tùy chọn để CRM cũ vẫn chạy. */
  error?(message: string): void;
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

/** Credentials của engine -> VoiceToken mà SDK cần. */
export function tokenFromCredentials(c: CrmCredentials): VoiceToken {
  if (!c.sipServer || !c.sipPassword) throw new Error('softphone_credentials_incomplete');
  return {
    server: c.sipServer,
    extension: c.sipUser,
    password: c.sipPassword,
    expires_at: c.expiresAt ?? new Date(Date.now() + 60_000).toISOString(),
    ...(c.sipRealm ? { domain: c.sipRealm } : {}),
    ...(Array.isArray(c.iceServers) && c.iceServers.length ? { ice_servers: c.iceServers } : {}),
  };
}

/**
 * Tạo driver. SDK Kallo giữ một cuộc gọi mỗi lúc và chỉ chuyển máy thẳng: yêu cầu chuyển có hỏi ý
 * được thực hiện như chuyển thẳng, completeTransfer/cancelTransfer không làm gì.
 */
export function createCrmDriver(factory: () => VoiceSDKApi = () => new VoiceSDK()): CrmSoftphoneDriver {
  let sdk: VoiceSDKApi | null = null;
  let events: CrmDriverEvents | null = null;
  let current: CrmCallHandle | null = null;

  const handleFor = (info: CallInfo): CrmCallHandle => {
    if (!current || current.id !== info.id) current = { id: info.id, info };
    current.info = { ...current.info, ...info };
    return current;
  };
  const sync = () => {
    const state = sdk?.getState();
    if (current && state) handleFor(state);
  };
  const need = (): VoiceSDKApi => {
    if (!sdk) throw new Error('softphone_not_started');
    return sdk;
  };

  return {
    loaded: () => true,

    async start(credentials, on) {
      events = on;
      // Token đầu đi kèm credentials của engine; các lần sau (trước khi hết hạn, khi bị 401) gọi refresh().
      let first: VoiceToken | null = tokenFromCredentials(credentials);
      const tokenProvider = async (): Promise<VoiceToken> => {
        if (first) {
          const token = first;
          first = null;
          return token;
        }
        const next = await credentials.refresh();
        if (!next.enabled) throw new Error('softphone_' + (next.reason || 'unavailable'));
        return tokenFromCredentials(next);
      };
      sdk = factory();
      sdk.init({ tokenProvider, displayName: credentials.sipUser });
      sdk.on('connectionState', ({ state }) =>
        on.status(state === 'registered' ? 'ready' : state === 'connecting' || state === 'reconnecting' ? 'connecting' : 'offline'));
      sdk.on('incomingCall', (info) => on.ringing(handleFor(info)));
      sdk.on('callStarted', (info) => on.accepted(handleFor(info)));
      sdk.on('error', ({ message }) => on.error?.(message));
      sdk.on('callEnded', (info) => {
        const handle = handleFor(info);
        current = null;
        on.ended(handle);
      });
      try {
        await sdk.register();
        return true;
      } catch {
        return false;
      }
    },

    dial(number) {
      const client = need();
      const pending = client.call(number);
      // call() dựng phiên đồng bộ trước lần await đầu tiên, nên trạng thái đã có ngay.
      const info = client.getState();
      if (info) events?.dialing(handleFor(info));
      pending.catch(() => {
        // Bị từ chối trước khi có phiên (micro bị chặn, chưa đăng ký): không còn gì trên màn hình.
        if (current && !client.getState()) current = null;
      });
    },

    describe: (handle) => ({
      key: handle.id,
      // SIP Call-ID của chân trình duyệt: CRM lưu ghi chú cuối cuộc gọi theo mã này.
      id: handle.info.sipCallId || handle.id,
      direction: handle.info.direction === 'inbound' ? 'inbound' : 'outbound',
      phone: handle.info.remoteNumber || '',
      line: '',
      muted: !!handle.info.muted,
      held: !!handle.info.held,
      connected: handle.info.state === 'active' || handle.info.state === 'held',
    }),

    answer: () => need().answer(),
    decline: () => need().hangup(),
    hangup: () => need().hangup(),
    async toggleMute(handle) {
      handle.info.muted ? need().unmute() : need().mute();
      sync();
    },
    async toggleHold(handle) {
      await (handle.info.held ? need().unhold() : need().hold());
      sync();
    },
    dtmf: (_handle, key) => need().sendDTMF(String(key)),
    transfer: (_handle, target) => need().blindTransfer(String(target)),
    completeTransfer: () => undefined,
    cancelTransfer: () => undefined,
  };
}

type DriverRegistry = Record<string, CrmSoftphoneDriver>;

/** Đăng ký driver vào window.CrmSoftphoneDrivers[name] (mặc định "kallo") cho engine CRM tìm thấy. */
export function registerCrmDriver(name = 'kallo', driver: CrmSoftphoneDriver = createCrmDriver()): CrmSoftphoneDriver {
  const w = window as unknown as { CrmSoftphoneDrivers?: DriverRegistry };
  w.CrmSoftphoneDrivers = w.CrmSoftphoneDrivers || {};
  w.CrmSoftphoneDrivers[name] = driver;
  return driver;
}
