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

  let ws: WebSocket | null = null;
  let pingTimer: ReturnType<typeof setInterval> | null = null;

  function connect() {
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
    const token = getStoredToken();
    if (!token) return;

    ws = new WebSocket(`${WS_BASE}?token=${encodeURIComponent(token)}`);
    ws.onopen = () => {
      connected.value = true;
      pingTimer = setInterval(() => {
        if (ws?.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 20000);
    };
    ws.onclose = () => {
      connected.value = false;
      if (pingTimer) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
      ws = null;
    };
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as EventEnvelope<any>;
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
        agents.value[p.extension || p.agent_id] = p;
        break;
      }
      case 'call.ai_done': {
        lastAIDone.value = msg.payload as CallAIDone;
        break;
      }
    }
  }

  function disconnect() {
    if (pingTimer) clearInterval(pingTimer);
    ws?.close();
    ws = null;
    connected.value = false;
  }

  return { connected, activeCalls, agents, lastAIDone, connect, disconnect };
});
