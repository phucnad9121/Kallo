import { TypedEventEmitter } from './events';
import { audioStats } from './media-stats';
import type { VoiceMediaStats, VoiceMediaStatus } from './types';

const idle = (): VoiceMediaStatus => ({ callId: null, connection: 'idle', microphone: 'idle', playback: 'idle' });
/** Trình duyệt có thể giữ getUserMedia mãi (hộp xin quyền bị ẩn, tab nền): quá hạn thì báo lỗi thay vì treo "Đang gọi". */
export const MIC_REQUEST_TIMEOUT_MS = 20_000;
export class MediaCancelled extends Error {
  readonly code = 'MEDIA_CANCELLED';
  constructor() { super('Thao tác âm thanh đã được hủy'); }
}

/** Sở hữu tài nguyên media của một cuộc gọi; không thay đổi trạng thái đăng ký SIP. */
export class VoiceMedia {
  private status = idle();
  private epoch = 0;
  private local: MediaStream | null = null;
  private remote: MediaStream | null = null;
  private pc: RTCPeerConnection | null = null;
  private audio: HTMLAudioElement | null = null;
  private capture: Promise<MediaStream> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private removers: Array<() => void> = [];
  private statsRequest: Promise<VoiceMediaStats | null> | null = null;
  private replacement: Promise<void> | null = null;
  private playbackVersion = 0;

  constructor(private readonly events: TypedEventEmitter) {}

  getStatus(): VoiceMediaStatus { return { ...this.status }; }

  begin(callId: string): void {
    this.stop();
    this.update({ callId, connection: 'connecting' });
  }

  private update(patch: Partial<VoiceMediaStatus>): void {
    this.status = { ...this.status, ...patch };
    this.events.emit('mediaState', this.getStatus());
  }

  private current(epoch: number): boolean { return this.epoch === epoch; }
  private release(stream: MediaStream | null): void { stream?.getTracks().forEach((track) => track.stop()); }

  private microphoneError(error: unknown): Error {
    const name = (error as { name?: string })?.name;
    let microphone: VoiceMediaStatus['microphone'] = 'unavailable';
    let code = 'MIC_CAPTURE_FAILED', message = 'Không thể mở micro. Kiểm tra thiết bị rồi thử lại.';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
      microphone = 'denied'; code = 'MIC_PERMISSION_DENIED';
      message = 'Chưa được cấp quyền micro. Cho phép micro trong cài đặt trang rồi thử lại.';
    } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      microphone = 'missing'; code = 'MIC_NOT_FOUND'; message = 'Không tìm thấy micro. Kết nối micro hoặc tai nghe rồi thử lại.';
    } else if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
      code = 'MIC_DEVICE_UNAVAILABLE'; message = 'Micro không dùng được hoặc đang bị ứng dụng khác giữ. Kiểm tra thiết bị rồi thử lại.';
    } else if (name === 'MicTimeoutError') {
      code = 'MIC_TIMEOUT';
      message = 'Trình duyệt chưa cấp micro. Bấm biểu tượng micro trên thanh địa chỉ, chọn Cho phép rồi gọi lại.';
    } else if (name === 'NotSupportedError') {
      microphone = 'unsupported'; code = 'MIC_UNSUPPORTED';
      message = 'Trình duyệt không hỗ trợ micro tại đây. Dùng HTTPS hoặc localhost trên trình duyệt hỗ trợ WebRTC.';
    }
    this.update({ microphone });
    this.events.emit('error', { code, message });
    return Object.assign(new Error(message), { code });
  }

  private async open(constraints: MediaStreamConstraints, epoch: number): Promise<MediaStream> {
    this.update({ microphone: 'requesting' });
    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        throw Object.assign(new Error(), { name: 'NotSupportedError' });
      }
      // Permissions API không có trên mọi trình duyệt; getUserMedia vẫn là bước quyết định.
      let denied = false;
      try {
        const permission = await navigator.permissions?.query({ name: 'microphone' as PermissionName });
        denied = permission?.state === 'denied';
      } catch { /* Không chặn trình duyệt chưa hỗ trợ query quyền micro. */ }
      if (!this.current(epoch)) throw new MediaCancelled();
      if (denied) throw Object.assign(new Error(), { name: 'NotAllowedError' });
      const stream = await this.requestWithTimeout(navigator.mediaDevices.getUserMedia(constraints));
      if (!this.current(epoch)) { this.release(stream); throw new MediaCancelled(); }
      if (!stream.getAudioTracks().some((track) => track.readyState === 'live')) {
        this.release(stream);
        throw Object.assign(new Error(), { name: 'NotFoundError' });
      }
      this.update({ microphone: 'ready' });
      return stream;
    } catch (error) {
      if (!this.current(epoch) || error instanceof MediaCancelled) throw new MediaCancelled();
      throw this.microphoneError(error);
    }
  }

  /** Không thể hủy getUserMedia: stream tới sau khi quá hạn được dừng ngay để không giữ đèn micro. */
  private requestWithTimeout(request: Promise<MediaStream>): Promise<MediaStream> {
    return new Promise((resolve, reject) => {
      let expired = false;
      const timer = setTimeout(() => {
        expired = true;
        reject(Object.assign(new Error(), { name: 'MicTimeoutError' }));
      }, MIC_REQUEST_TIMEOUT_MS);
      request.then((stream) => {
        clearTimeout(timer);
        if (expired) this.release(stream); else resolve(stream);
      }, (error) => {
        clearTimeout(timer);
        if (!expired) reject(error);
      });
    });
  }

  async checkMicrophone(constraints: MediaStreamConstraints): Promise<void> {
    if (this.status.callId || this.capture) throw new Error('Hãy kết thúc cuộc gọi hoặc đợi kiểm tra micro hiện tại');
    const epoch = ++this.epoch;
    const pending = this.open(constraints, epoch);
    this.capture = pending;
    try { this.release(await pending); }
    finally { if (this.capture === pending) this.capture = null; }
  }

  acquire(constraints: MediaStreamConstraints, callId: string): Promise<MediaStream> {
    if (this.status.callId !== callId) return Promise.reject(new MediaCancelled());
    if (this.local?.getAudioTracks().some((track) => track.readyState === 'live')) return Promise.resolve(this.local);
    if (this.capture) return this.capture;
    const epoch = this.epoch;
    const pending = this.open(constraints, epoch).then((stream) => {
      if (!this.current(epoch)) { this.release(stream); throw new MediaCancelled(); }
      this.local = stream;
      this.watchMicrophone(stream, epoch);
      return stream;
    }).finally(() => { if (this.capture === pending) this.capture = null; });
    this.capture = pending;
    return pending;
  }

  private watchMicrophone(stream: MediaStream, epoch: number): void {
    for (const track of stream.getAudioTracks()) {
      const ended = () => {
        if (!this.current(epoch) || !this.local?.getTracks().includes(track)) return;
        this.update({ microphone: 'ended' });
        this.events.emit('error', { code: 'MIC_DISCONNECTED', message: 'Micro đã ngắt. Kết nối lại thiết bị rồi bấm Thử lại micro.' });
      };
      this.listen(track, 'ended', ended);
    }
  }

  bind(pc: RTCPeerConnection, callId: string, echoTest: boolean): void {
    if (this.status.callId !== callId) return;
    if (this.pc === pc) { this.attachRemote(pc, echoTest); return; }
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.statsRequest = null;
    this.pc = pc;
    const epoch = this.epoch;
    const state = () => {
      if (!this.current(epoch) || this.pc !== pc) return;
      const connection = pc.connectionState;
      const ice = pc.iceConnectionState;
      this.update({ connection: connection === 'failed' || ice === 'failed' ? 'failed'
        : connection === 'closed' || ice === 'closed' ? 'closed'
        : connection === 'disconnected' || ice === 'disconnected' ? 'disconnected'
        : connection === 'connected' || ice === 'connected' || ice === 'completed' ? 'connected' : 'connecting' });
    };
    this.listen(pc, 'connectionstatechange', state);
    this.listen(pc, 'iceconnectionstatechange', state);
    this.listen(pc, 'track', () => { if (this.current(epoch) && this.pc === pc) this.attachRemote(pc, echoTest); });
    if (typeof navigator !== 'undefined' && navigator.mediaDevices) {
      this.listen(navigator.mediaDevices, 'devicechange', () => {
        if (this.current(epoch) && this.pc === pc) this.events.emit('mediaDevicesChanged', { callId });
      });
    }
    state();
    this.attachRemote(pc, echoTest);
    const poll = async () => {
      await this.getStats();
      if (this.current(epoch) && this.pc === pc) this.timer = setTimeout(poll, 2000);
    };
    void poll();
  }

  attachRemote(pc: RTCPeerConnection, echoTest: boolean): void {
    if (typeof document === 'undefined') return;
    const tracks = pc.getReceivers().map((receiver) => receiver.track).filter((track) => track?.kind === 'audio' && track.readyState !== 'ended');
    if (!this.remote) this.remote = new MediaStream();
    for (const track of this.remote.getTracks()) {
      if (!tracks.includes(track)) this.remote.removeTrack(track);
    }
    for (const track of tracks) {
      if (!this.remote.getTracks().includes(track)) {
        this.remote.addTrack(track);
        const epoch = this.epoch;
        this.listen(track, 'ended', () => { if (this.current(epoch) && this.pc === pc) this.attachRemote(pc, echoTest); });
      }
    }
    if (!tracks.length) {
      this.playbackVersion++;
      this.audio?.pause();
      this.update({ playback: 'idle' });
      return;
    }
    if (!this.audio) {
      this.audio = document.createElement('audio');
      this.audio.autoplay = true;
      this.audio.style.display = 'none';
      document.body.appendChild(this.audio);
    }
    this.audio.volume = echoTest ? 0.35 : 1;
    if (this.audio.srcObject !== this.remote) this.audio.srcObject = this.remote;
    if (this.status.playback !== 'blocked') void this.resumeAudio().catch(() => undefined);
  }

  async resumeAudio(): Promise<void> {
    const audio = this.audio;
    if (!audio?.srcObject) throw new Error('Chưa có âm thanh từ phía bên kia để phát');
    const epoch = this.epoch;
    const version = ++this.playbackVersion;
    try {
      await audio.play();
      if (this.current(epoch) && version === this.playbackVersion) this.update({ playback: 'playing' });
    } catch (error) {
      if (!this.current(epoch) || version !== this.playbackVersion) return;
      const blocked = (error as { name?: string })?.name === 'NotAllowedError';
      this.update({ playback: blocked ? 'blocked' : 'error' });
      const message = blocked ? 'Trình duyệt đang chặn âm thanh. Bấm Bật âm thanh để nghe.' : 'Không phát được âm thanh. Kiểm tra loa hoặc tai nghe rồi thử lại.';
      this.events.emit('error', { code: blocked ? 'AUDIO_PLAYBACK_BLOCKED' : 'AUDIO_PLAYBACK_FAILED', message });
      throw Object.assign(new Error(message), { code: blocked ? 'AUDIO_PLAYBACK_BLOCKED' : 'AUDIO_PLAYBACK_FAILED' });
    }
  }

  replaceMicrophone(constraints: MediaStreamConstraints, enabled: boolean, sipStream?: MediaStream): Promise<void> {
    if (this.replacement) return this.replacement;
    const pending = this.replaceSource(constraints, enabled, sipStream).finally(() => {
      if (this.replacement === pending) this.replacement = null;
    });
    this.replacement = pending;
    return pending;
  }

  private async replaceSource(constraints: MediaStreamConstraints, enabled: boolean, sipStream?: MediaStream): Promise<void> {
    const pc = this.pc;
    const epoch = this.epoch;
    if (!pc || !this.status.callId) throw new Error('Chưa có cuộc gọi để khôi phục micro');
    const stream = await this.open(constraints, epoch);
    const track = stream.getAudioTracks()[0];
    const sender = pc.getSenders().find((item) => item.track?.kind === 'audio');
    try {
      if (!this.current(epoch) || this.pc !== pc) throw new MediaCancelled();
      if (!sender) throw new Error('Không tìm thấy luồng gửi micro');
      track.enabled = enabled;
      await sender.replaceTrack(track);
      if (!this.current(epoch) || this.pc !== pc) throw new MediaCancelled();
      const old = this.local;
      this.local = stream;
      // SIP.js giữ một MediaStream riêng; đồng bộ để hold/unhold không dùng track đã ngắt.
      if (sipStream) {
        for (const previous of sipStream.getAudioTracks()) sipStream.removeTrack(previous);
        sipStream.addTrack(track);
      }
      this.release(old);
      this.watchMicrophone(stream, epoch);
      this.update({ microphone: 'ready' });
    } catch (error) {
      this.release(stream);
      if (!this.current(epoch) || error instanceof MediaCancelled) throw new MediaCancelled();
      throw this.microphoneError(error);
    }
  }

  getStats(): Promise<VoiceMediaStats | null> {
    if (this.statsRequest) return this.statsRequest;
    const pc = this.pc, callId = this.status.callId, epoch = this.epoch;
    if (!pc || !callId || typeof pc.getStats !== 'function') return Promise.resolve(null);
    const pending = Promise.resolve().then(() => pc.getStats()).then((report) => {
      if (!this.current(epoch) || this.pc !== pc) return null;
      const stats = audioStats(report, callId);
      this.events.emit('mediaStats', stats);
      return stats;
    }).catch(() => null).finally(() => { if (this.statsRequest === pending) this.statsRequest = null; });
    this.statsRequest = pending;
    return pending;
  }

  private listen(target: EventTarget, name: string, listener: () => void): void {
    if (typeof target.addEventListener !== 'function') return;
    target.addEventListener(name, listener);
    this.removers.push(() => target.removeEventListener(name, listener));
  }

  releaseMicrophone(): void {
    if (!this.local) return;
    this.release(this.local);
    this.local = null;
    this.update({ microphone: 'idle' });
  }

  stop(): void {
    this.epoch++;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.removers.splice(0).forEach((remove) => remove());
    this.release(this.local);
    this.local = null;
    this.capture = null;
    this.statsRequest = null;
    this.replacement = null;
    this.pc = null;
    this.remote = null;
    if (this.audio) {
      this.audio.pause();
      this.audio.srcObject = null;
      this.audio.remove();
      this.audio = null;
    }
    this.status = idle();
    this.events.emit('mediaState', this.getStatus());
  }
}
