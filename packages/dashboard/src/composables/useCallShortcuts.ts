import { onMounted, onUnmounted } from 'vue';
import { useSoftphoneStore } from '../stores/softphone';

// Alt+M tắt/bật mic, Alt+H giữ máy/tiếp tục. Chỉ chạy khi đang có cuộc gọi và không đang gõ chữ.
export function useCallShortcuts() {
  const sp = useSoftphoneStore();
  function onKey(e: KeyboardEvent) {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat || e.isComposing || !sp.activeCall) return;
    const el = e.target as HTMLElement | null;
    if (el?.isContentEditable || el?.closest?.('input, textarea, select, dialog[open]')) return;
    // Dùng e.code vì trên máy Mac Option+M gõ ra ký tự khác.
    if (e.code === 'KeyM') sp.toggleMute();
    else if (e.code === 'KeyH' && ['active', 'held'].includes(sp.activeCall.state)) void sp.toggleHold();
    else return;
    e.preventDefault();
  }
  onMounted(() => window.addEventListener('keydown', onKey));
  onUnmounted(() => window.removeEventListener('keydown', onKey));
}
