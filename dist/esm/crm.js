import { V as g } from "./voice-sdk-CsZ5QH-7.js";
function p(n) {
  if (!n.sipServer || !n.sipPassword) throw new Error("softphone_credentials_incomplete");
  return {
    server: n.sipServer,
    extension: n.sipUser,
    password: n.sipPassword,
    expires_at: n.expiresAt ?? new Date(Date.now() + 6e4).toISOString(),
    ...n.sipRealm ? { domain: n.sipRealm } : {},
    ...Array.isArray(n.iceServers) && n.iceServers.length ? { ice_servers: n.iceServers } : {}
  };
}
function m(n = () => new g()) {
  let r = null, a = null, o = null;
  const l = (e) => ((!o || o.id !== e.id) && (o = { id: e.id, info: e }), o.info = { ...o.info, ...e }, o), f = () => {
    const e = r == null ? void 0 : r.getState();
    o && e && l(e);
  }, s = () => {
    if (!r) throw new Error("softphone_not_started");
    return r;
  };
  return {
    loaded: () => !0,
    async start(e, t) {
      a = t;
      let d = p(e);
      const c = async () => {
        if (d) {
          const u = d;
          return d = null, u;
        }
        const i = await e.refresh();
        if (!i.enabled) throw new Error("softphone_" + (i.reason || "unavailable"));
        return p(i);
      };
      r = n(), r.init({ tokenProvider: c, displayName: e.sipUser }), r.on("connectionState", ({ state: i }) => t.status(i === "registered" ? "ready" : i === "connecting" || i === "reconnecting" ? "connecting" : "offline")), r.on("incomingCall", (i) => t.ringing(l(i))), r.on("callStarted", (i) => t.accepted(l(i))), r.on("callEnded", (i) => {
        const u = l(i);
        o = null, t.ended(u);
      });
      try {
        return await r.register(), !0;
      } catch {
        return !1;
      }
    },
    dial(e) {
      const t = s(), d = t.call(e), c = t.getState();
      c && (a == null || a.dialing(l(c))), d.catch(() => {
        o && !t.getState() && (o = null);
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
    dtmf: (e, t) => s().sendDTMF(String(t)),
    transfer: (e, t) => s().blindTransfer(String(t)),
    completeTransfer: () => {
    },
    cancelTransfer: () => {
    }
  };
}
function h(n = "kallo", r = m()) {
  const a = window;
  return a.CrmSoftphoneDrivers = a.CrmSoftphoneDrivers || {}, a.CrmSoftphoneDrivers[n] = r, r;
}
export {
  m as createCrmDriver,
  h as registerCrmDriver,
  p as tokenFromCredentials
};
