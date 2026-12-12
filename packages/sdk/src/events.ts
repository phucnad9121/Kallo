import type { VoiceSDKEventMap, VoiceSDKEventName, VoiceSDKListener } from './types';

export class TypedEventEmitter {
  private listeners = new Map<VoiceSDKEventName, Set<VoiceSDKListener<any>>>();

  on<K extends VoiceSDKEventName>(event: K, listener: VoiceSDKListener<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener);
    return () => this.off(event, listener);
  }

  off<K extends VoiceSDKEventName>(event: K, listener: VoiceSDKListener<K>): void {
    this.listeners.get(event)?.delete(listener);
  }

  emit<K extends VoiceSDKEventName>(event: K, payload: VoiceSDKEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      try {
        fn(payload);
      } catch {
        // Không để lỗi từ listener trang chủ làm sập SDK
      }
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
