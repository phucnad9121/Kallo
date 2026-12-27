import { defineStore } from 'pinia';
import { ref } from 'vue';
import { WS_BASE, getStoredToken } from '../api/client';
import type {
  AgentPresence,
  CallAIDone,
  CallAnswered,
  CallEnded,
  CallRinging,
  EventEnvelope,
  VideoUpdated,
} from '../../../shared/contracts/events.gen';

export interface ActiveCall {
  linked_id: string;
  caller: string;
  callee: string;
  queue?: string;
  agent_ext?: string;
  state: 'ringing' | 'answered';
}

export const useRealtimeStore = defineStore('realtime', () => {
  const connected = ref(false);
  const activeCalls = ref<Record<string, ActiveCall>>({});
  const agents = ref<Record<string, AgentPresence>>({});
  const lastAIDone = ref<CallAIDone | null>(null);
  const videoCalls = ref<Record<string, VideoUpdated>>({}); // cuộc gọi video chưa kết thúc
  const videoRevision = ref(0); // tăng mỗi khi có thay đổi để trang danh sách tải lại

  let ws: WebSocket | null = null;
  let pingTimer: ReturnType<typeof setInterval> | null = null;
  let pongTimer: ReturnType<typeof setTimeout> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let wanted = false;
  let attempts = 0;

  function clearTransport() {
    if (pingTimer) clearInterval(pingTimer);
    if (pongTimer) clearTimeout(pongTimer);
    pingTimer = null; pongTimer = null;
    connected.value = false;
    // Dữ liệu cũ không còn là bằng chứng cuộc gọi/thiết bị đang hoạt động.
    activeCalls.value = {}; agents.value = {}; videoCalls.value = {};
  }
  function retry() {
    if (!wanted || retryTimer || !getStoredToken()) return;
    retryTimer = setTimeout(() => { retryTimer = null; connect(); }, Math.min(1000 * 2 ** attempts++, 30000));
  }
  const online = () => { if (wanted) connect(); };
  const offline = () => { clearTransport(); ws?.close(); };

  function connect() {
    if (!wanted && typeof window !== 'undefined') {
      window.addEventListener('online', online); window.addEventListener('offline', offline);
    }
    wanted = true;
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
    const token = getStoredToken();
    if (!token) { disconnect(); return; }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { retry(); return; }

    const socket = new WebSocket(`${WS_BASE}?token=${encodeURIComponent(token)}`);
    ws = socket;
    socket.onopen = () => {
      if (ws !== socket || !wanted) { socket.close(); return; }
      attempts = 0;
      connected.value = true;
      pingTimer = setInterval(() => {
        if (ws === socket && socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'ping' }));
          pongTimer = setTimeout(() => { if (ws === socket) { clearTransport(); socket.close(); } }, 10000);
        }
      }, 20000);
    };
    socket.onclose = () => {
      if (ws !== socket) return;
      clearTransport();
      ws = null;
      retry();
    };
    socket.onerror = () => socket.close();
    socket.onmessage = (ev) => {
      if (ws !== socket || !wanted) return;
      try {
        const parsed = JSON.parse(String(ev.data));
        if (parsed.type === 'pong') { if (pongTimer) clearTimeout(pongTimer); pongTimer = null; return; }
        const msg = parsed as EventEnvelope<any>;
        handleEvent(msg);
      } catch {
        // bỏ qua gói không phải JSON
      }
    };
  }

  function handleEvent(msg: EventEnvelope<any>) {
    switch (msg.type) {
      case 'call.ringing': {
        const p = msg.payload as CallRinging;
        activeCalls.value[p.linked_id] = {
          linked_id: p.linked_id,
          caller: p.caller,
          callee: p.callee,
          queue: p.queue,
          state: 'ringing',
        };
        break;
      }
      case 'call.answered': {
        const p = msg.payload as CallAnswered;
        const cur = activeCalls.value[p.linked_id];
        if (cur) {
          cur.state = 'answered';
          cur.agent_ext = p.agent_ext;
        }
        break;
      }
      case 'call.ended': {
        const p = msg.payload as CallEnded;
        delete activeCalls.value[p.linked_id];
        break;
      }
      case 'agent.status': {
        const p = msg.payload as AgentPresence;
        const key = p.extension || p.agent_id;
        // Sự kiện thiết bị của Asterisk (agent_id là số máy) chỉ biết máy rảnh hay bận, không biết người đó
        // đang nghỉ: giữ trạng thái nghỉ cho tới khi có người bấm nhận cuộc lại.
        const resting = p.agent_id === p.extension && agents.value[key]?.paused;
        agents.value[key] = resting ? { ...p, paused: true, status: p.status === 'available' ? 'break' : p.status } : p;
        break;
      }
      case 'call.ai_done': {
        lastAIDone.value = msg.payload as CallAIDone;
        break;
      }
      case 'video.updated': {
        setVideoCall(msg.payload as VideoUpdated);
        break;
      }
    }
  }

  function setVideoCall(p: VideoUpdated) {
    if (p.status === 'waiting' || p.status === 'active') videoCalls.value[p.call_id] = p;
    else delete videoCalls.value[p.call_id];
    videoRevision.value += 1;
  }

  function disconnect() {
    wanted = false;
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null; attempts = 0;
    if (typeof window !== 'undefined') { window.removeEventListener('online', online); window.removeEventListener('offline', offline); }
    const old = ws;
    ws = null;
    clearTransport(); old?.close();
  }

  return { connected, activeCalls, agents, lastAIDone, videoCalls, videoRevision, setVideoCall, connect, disconnect };
});
