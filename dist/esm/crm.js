import { V as g } from "./voice-sdk-CjZgRbp0.js";
function p(t) {
  if (!t.sipServer || !t.sipPassword) throw new Error("softphone_credentials_incomplete");
  return {
    server: t.sipServer,
    extension: t.sipUser,
    password: t.sipPassword,
    expires_at: t.expiresAt ?? new Date(Date.now() + 6e4).toISOString(),
    ...t.sipRealm ? { domain: t.sipRealm } : {},
    ...Array.isArray(t.iceServers) && t.iceServers.length ? { ice_servers: t.iceServers } : {}
  };
}
function m(t = () => new g()) {
  let r = null, a = null, o = null;
  const d = (e) => ((!o || o.id !== e.id) && (o = { id: e.id, info: e }), o.info = { ...o.info, ...e }, o), f = () => {
    const e = r == null ? void 0 : r.getState();
    o && e && d(e);
  }, s = () => {
    if (!r) throw new Error("softphone_not_started");
    return r;
  };
  return {
    loaded: () => !0,
    async start(e, n) {
      a = n;
      let c = p(e);
      const u = async () => {
        if (c) {
          const l = c;
          return c = null, l;
        }
        const i = await e.refresh();
        if (!i.enabled) throw new Error("softphone_" + (i.reason || "unavailable"));
        return p(i);
      };
      r = t(), r.init({ tokenProvider: u, displayName: e.sipUser }), r.on("connectionState", ({ state: i }) => n.status(i === "registered" ? "ready" : i === "connecting" || i === "reconnecting" ? "connecting" : "offline")), r.on("incomingCall", (i) => n.ringing(d(i))), r.on("callStarted", (i) => n.accepted(d(i))), r.on("error", ({ message: i }) => {
        var l;
        return (l = n.error) == null ? void 0 : l.call(n, i);
      }), r.on("callEnded", (i) => {
        const l = d(i);
        o = null, n.ended(l);
      });
      try {
        return await r.register(), !0;
      } catch {
        return !1;
      }
    },
    dial(e) {
      const n = s(), c = n.call(e), u = n.getState();
      u && (a == null || a.dialing(d(u))), c.catch(() => {
        o && !n.getState() && (o = null);
      });
    },
    describe: (e) => ({
      key: e.id,
      // SIP Call-ID của chân trình duyệt: CRM lưu ghi chú cuối cuộc gọi theo mã này.
      id: e.info.sipCallId || e.id,
      direction: e.info.direction === "inbound" ? "inbound" : "outbound",
      phone: e.info.remoteNumber || "",
      line: "",
      muted: !!e.info.muted,
      held: !!e.info.held,
      connected: e.info.state === "active" || e.info.state === "held"
    }),
    answer: () => s().answer(),
    decline: () => s().hangup(),
    hangup: () => s().hangup(),
    async toggleMute(e) {
      e.info.muted ? s().unmute() : s().mute(), f();
    },
    async toggleHold(e) {
      await (e.info.held ? s().unhold() : s().hold()), f();
    },
    dtmf: (e, n) => s().sendDTMF(String(n)),
    transfer: (e, n) => s().blindTransfer(String(n)),
    completeTransfer: () => {
    },
    cancelTransfer: () => {
    }
  };
}
function h(t = "kallo", r = m()) {
  const a = window;
  return a.CrmSoftphoneDrivers = a.CrmSoftphoneDrivers || {}, a.CrmSoftphoneDrivers[t] = r, r;
}
export {
  m as createCrmDriver,
  h as registerCrmDriver,
  p as tokenFromCredentials
};
