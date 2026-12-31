var ut = Object.defineProperty;
var gt = (a, e, t) => e in a ? ut(a, e, { enumerable: !0, configurable: !0, writable: !0, value: t }) : a[e] = t;
var b = (a, e, t) => gt(a, typeof e != "symbol" ? e + "" : e, t);
const ft = "0.21.1";
class ue extends Error {
  constructor(e) {
    super(e), Object.setPrototypeOf(this, new.target.prototype);
  }
}
class Le extends ue {
  constructor(e) {
    super(e || "Unsupported content type.");
  }
}
class Be extends ue {
  /** @internal */
  constructor(e) {
    super(e || "Request pending.");
  }
}
class pt extends ue {
  constructor(e) {
    super(e || "Unspecified session description handler error.");
  }
}
class qe extends ue {
  constructor() {
    super("The session has terminated.");
  }
}
class ve extends ue {
  constructor(e) {
    super(e || "An error occurred during state transition.");
  }
}
class mt {
  /** @internal */
  constructor(e) {
    this.incomingAckRequest = e;
  }
  /** Incoming ACK request message. */
  get request() {
    return this.incomingAckRequest.message;
  }
}
class wt {
  /** @internal */
  constructor(e) {
    this.incomingByeRequest = e;
  }
  /** Incoming BYE request message. */
  get request() {
    return this.incomingByeRequest.message;
  }
  /** Accept the request. */
  accept(e) {
    return this.incomingByeRequest.accept(e), Promise.resolve();
  }
  /** Reject the request. */
  reject(e) {
    return this.incomingByeRequest.reject(e), Promise.resolve();
  }
}
class Tt {
  /** @internal */
  constructor(e) {
    this.incomingCancelRequest = e;
  }
  /** Incoming CANCEL request message. */
  get request() {
    return this.incomingCancelRequest;
  }
}
class ye {
  constructor() {
    this.listeners = new Array();
  }
  /**
   * Sets up a function that will be called whenever the target changes.
   * @param listener - Callback function.
   * @param options - An options object that specifies characteristics about the listener.
   *                  If once true, indicates that the listener should be invoked at most once after being added.
   *                  If once true, the listener would be automatically removed when invoked.
   */
  addListener(e, t) {
    const s = (i) => {
      this.removeListener(s), e(i);
    };
    (t == null ? void 0 : t.once) === !0 ? this.listeners.push(s) : this.listeners.push(e);
  }
  /**
   * Emit change.
   * @param data - Data to emit.
   */
  emit(e) {
    this.listeners.slice().forEach((t) => t(e));
  }
  /**
   * Removes all listeners previously registered with addListener.
   */
  removeAllListeners() {
    this.listeners = [];
  }
  /**
   * Removes a listener previously registered with addListener.
   * @param listener - Callback function.
   */
  removeListener(e) {
    this.listeners = this.listeners.filter((t) => t !== e);
  }
  /**
   * Registers a listener.
   * @param listener - Callback function.
   * @deprecated Use addListener.
   */
  on(e) {
    return this.addListener(e);
  }
  /**
   * Unregisters a listener.
   * @param listener - Callback function.
   * @deprecated Use removeListener.
   */
  off(e) {
    return this.removeListener(e);
  }
  /**
   * Registers a listener then unregisters the listener after one event emission.
   * @param listener - Callback function.
   * @deprecated Use addListener.
   */
  once(e) {
    return this.addListener(e, { once: !0 });
  }
}
class vt {
  /** @internal */
  constructor(e) {
    this.incomingInfoRequest = e;
  }
  /** Incoming MESSAGE request message. */
  get request() {
    return this.incomingInfoRequest.message;
  }
  /** Accept the request. */
  accept(e) {
    return this.incomingInfoRequest.accept(e), Promise.resolve();
  }
  /** Reject the request. */
  reject(e) {
    return this.incomingInfoRequest.reject(e), Promise.resolve();
  }
}
class Qe {
  constructor(e) {
    this.parameters = {};
    for (const t in e)
      e.hasOwnProperty(t) && this.setParam(t, e[t]);
  }
  setParam(e, t) {
    e && (this.parameters[e.toLowerCase()] = typeof t > "u" || t === null ? null : t.toString());
  }
  getParam(e) {
    if (e)
      return this.parameters[e.toLowerCase()];
  }
  hasParam(e) {
    return !!(e && this.parameters[e.toLowerCase()] !== void 0);
  }
  deleteParam(e) {
    if (e = e.toLowerCase(), this.hasParam(e)) {
      const t = this.parameters[e];
      return delete this.parameters[e], t;
    }
  }
  clearParams() {
    this.parameters = {};
  }
}
class U extends Qe {
  /**
   * Constructor
   * @param uri -
   * @param displayName -
   * @param parameters -
   */
  constructor(e, t, s) {
    super(s), this.uri = e, this._displayName = t;
  }
  get friendlyName() {
    return this.displayName || this.uri.aor;
  }
  get displayName() {
    return this._displayName;
  }
  set displayName(e) {
    this._displayName = e;
  }
  clone() {
    return new U(this.uri.clone(), this._displayName, JSON.parse(JSON.stringify(this.parameters)));
  }
  toString() {
    let e = this.displayName || this.displayName === "0" ? '"' + this.displayName + '" ' : "";
    e += "<" + this.uri.toString() + ">";
    for (const t in this.parameters)
      this.parameters.hasOwnProperty(t) && (e += ";" + t, this.parameters[t] !== null && (e += "=" + this.parameters[t]));
    return e;
  }
}
class Q extends Qe {
  /**
   * Constructor
   * @param scheme -
   * @param user -
   * @param host -
   * @param port -
   * @param parameters -
   * @param headers -
   */
  constructor(e = "sip", t, s, i, r, n) {
    if (super(r || {}), this.headers = {}, !s)
      throw new TypeError('missing or invalid "host" parameter');
    for (const c in n)
      n.hasOwnProperty(c) && this.setHeader(c, n[c]);
    this.raw = {
      scheme: e,
      user: t,
      host: s,
      port: i
    }, this.normal = {
      scheme: e.toLowerCase(),
      user: t,
      host: s.toLowerCase(),
      port: i
    };
  }
  get scheme() {
    return this.normal.scheme;
  }
  set scheme(e) {
    this.raw.scheme = e, this.normal.scheme = e.toLowerCase();
  }
  get user() {
    return this.normal.user;
  }
  set user(e) {
    this.normal.user = this.raw.user = e;
  }
  get host() {
    return this.normal.host;
  }
  set host(e) {
    this.raw.host = e, this.normal.host = e.toLowerCase();
  }
  get aor() {
    return this.normal.user + "@" + this.normal.host;
  }
  get port() {
    return this.normal.port;
  }
  set port(e) {
    this.normal.port = this.raw.port = e;
  }
  setHeader(e, t) {
    this.headers[this.headerize(e)] = t instanceof Array ? t : [t];
  }
  getHeader(e) {
    if (e)
      return this.headers[this.headerize(e)];
  }
  hasHeader(e) {
    return !!e && !!this.headers.hasOwnProperty(this.headerize(e));
  }
  deleteHeader(e) {
    if (e = this.headerize(e), this.headers.hasOwnProperty(e)) {
      const t = this.headers[e];
      return delete this.headers[e], t;
    }
  }
  clearHeaders() {
    this.headers = {};
  }
  clone() {
    return new Q(this._raw.scheme, this._raw.user || "", this._raw.host, this._raw.port, JSON.parse(JSON.stringify(this.parameters)), JSON.parse(JSON.stringify(this.headers)));
  }
  toRaw() {
    return this._toString(this._raw);
  }
  toString() {
    return this._toString(this._normal);
  }
  get _normal() {
    return this.normal;
  }
  get _raw() {
    return this.raw;
  }
  _toString(e) {
    let t = e.scheme + ":";
    e.scheme.toLowerCase().match("^sips?$") || (t += "//"), e.user && (t += this.escapeUser(e.user) + "@"), t += e.host, (e.port || e.port === 0) && (t += ":" + e.port);
    for (const i in this.parameters)
      this.parameters.hasOwnProperty(i) && (t += ";" + i, this.parameters[i] !== null && (t += "=" + this.parameters[i]));
    const s = [];
    for (const i in this.headers)
      if (this.headers.hasOwnProperty(i))
        for (const r in this.headers[i])
          this.headers[i].hasOwnProperty(r) && s.push(i + "=" + this.headers[i][r]);
    return s.length > 0 && (t += "?" + s.join("&")), t;
  }
  /*
   * Hex-escape a SIP URI user.
   * @private
   * @param {String} user
   */
  escapeUser(e) {
    let t;
    try {
      t = decodeURIComponent(e);
    } catch (s) {
      throw s;
    }
    return encodeURIComponent(t).replace(/%3A/ig, ":").replace(/%2B/ig, "+").replace(/%3F/ig, "?").replace(/%2F/ig, "/");
  }
  headerize(e) {
    const t = {
      "Call-Id": "Call-ID",
      Cseq: "CSeq",
      "Min-Se": "Min-SE",
      Rack: "RAck",
      Rseq: "RSeq",
      "Www-Authenticate": "WWW-Authenticate"
    }, s = e.toLowerCase().replace(/_/g, "-").split("-"), i = s.length;
    let r = "";
    for (let n = 0; n < i; n++)
      n !== 0 && (r += "-"), r += s[n].charAt(0).toUpperCase() + s[n].substring(1);
    return t[r] && (r = t[r]), r;
  }
}
function Ge(a, e) {
  if (a.scheme !== e.scheme || a.user !== e.user || a.host !== e.host || a.port !== e.port)
    return !1;
  function t(r, n) {
    const c = Object.keys(r.parameters), h = Object.keys(n.parameters);
    return !(!c.filter((d) => h.includes(d)).every((d) => r.parameters[d] === n.parameters[d]) || !["user", "ttl", "method", "transport"].every((d) => r.hasParam(d) && n.hasParam(d) || !r.hasParam(d) && !n.hasParam(d)) || !["maddr"].every((d) => r.hasParam(d) && n.hasParam(d) || !r.hasParam(d) && !n.hasParam(d)));
  }
  if (!t(a, e))
    return !1;
  const s = Object.keys(a.headers), i = Object.keys(e.headers);
  if (s.length !== 0 || i.length !== 0) {
    if (s.length !== i.length)
      return !1;
    const r = s.filter((n) => i.includes(n));
    if (r.length !== i.length || !r.every((n) => a.headers[n].length && e.headers[n].length && a.headers[n][0] === e.headers[n][0]))
      return !1;
  }
  return !0;
}
function Fe(a, e, t) {
  return t = t || " ", a.length > e ? a : (e -= a.length, t += t.repeat(e), a + t.slice(0, e));
}
class pe extends Error {
  constructor(e, t, s, i) {
    super(), this.message = e, this.expected = t, this.found = s, this.location = i, this.name = "SyntaxError", typeof Object.setPrototypeOf == "function" ? Object.setPrototypeOf(this, pe.prototype) : this.__proto__ = pe.prototype, typeof Error.captureStackTrace == "function" && Error.captureStackTrace(this, pe);
  }
  static buildMessage(e, t) {
    function s(u) {
      return u.charCodeAt(0).toString(16).toUpperCase();
    }
    function i(u) {
      return u.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\0/g, "\\0").replace(/\t/g, "\\t").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/[\x00-\x0F]/g, (d) => "\\x0" + s(d)).replace(/[\x10-\x1F\x7F-\x9F]/g, (d) => "\\x" + s(d));
    }
    function r(u) {
      return u.replace(/\\/g, "\\\\").replace(/\]/g, "\\]").replace(/\^/g, "\\^").replace(/-/g, "\\-").replace(/\0/g, "\\0").replace(/\t/g, "\\t").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/[\x00-\x0F]/g, (d) => "\\x0" + s(d)).replace(/[\x10-\x1F\x7F-\x9F]/g, (d) => "\\x" + s(d));
    }
    function n(u) {
      switch (u.type) {
        case "literal":
          return '"' + i(u.text) + '"';
        case "class":
          const d = u.parts.map((g) => Array.isArray(g) ? r(g[0]) + "-" + r(g[1]) : r(g));
          return "[" + (u.inverted ? "^" : "") + d + "]";
        case "any":
          return "any character";
        case "end":
          return "end of input";
        case "other":
          return u.description;
      }
    }
    function c(u) {
      const d = u.map(n);
      let g, E;
      if (d.sort(), d.length > 0) {
        for (g = 1, E = 1; g < d.length; g++)
          d[g - 1] !== d[g] && (d[E] = d[g], E++);
        d.length = E;
      }
      switch (d.length) {
        case 1:
          return d[0];
        case 2:
          return d[0] + " or " + d[1];
        default:
          return d.slice(0, -1).join(", ") + ", or " + d[d.length - 1];
      }
    }
    function h(u) {
      return u ? '"' + i(u) + '"' : "end of input";
    }
    return "Expected " + c(e) + " but " + h(t) + " found.";
  }
  format(e) {
    let t = "Error: " + this.message;
    if (this.location) {
      let s = null, i;
      for (i = 0; i < e.length; i++)
        if (e[i].source === this.location.source) {
          s = e[i].text.split(/\r\n|\n|\r/g);
          break;
        }
      let r = this.location.start, n = this.location.source + ":" + r.line + ":" + r.column;
      if (s) {
        let c = this.location.end, h = Fe("", r.line.toString().length, " "), u = s[r.line - 1], d = r.line === c.line ? c.column : u.length + 1;
        t += `
 --> ` + n + `
` + h + ` |
` + r.line + " | " + u + `
` + h + " | " + Fe("", r.column - 1, " ") + Fe("", d - r.column, "^");
      } else
        t += `
 at ` + n;
    }
    return t;
  }
}
function Et(a, e) {
  e = e !== void 0 ? e : {};
  const t = {}, s = e.grammarSource, i = { Contact: 119, Name_Addr_Header: 156, Record_Route: 176, Request_Response: 81, SIP_URI: 45, Subscription_State: 186, Supported: 191, Require: 182, Via: 194, absoluteURI: 84, Call_ID: 118, Content_Disposition: 130, Content_Length: 135, Content_Type: 136, CSeq: 146, displayName: 122, Event: 149, From: 151, host: 52, Max_Forwards: 154, Min_SE: 213, Proxy_Authenticate: 157, quoted_string: 40, Refer_To: 178, Replaces: 179, Session_Expires: 210, stun_URI: 217, To: 192, turn_URI: 223, uuid: 226, WWW_Authenticate: 209, challenge: 158, sipfrag: 230, Referred_By: 231 };
  let r = 119;
  const n = [
    `\r
`,
    m(`\r
`, !1),
    /^[0-9]/,
    H([["0", "9"]], !1, !1),
    /^[a-zA-Z]/,
    H([["a", "z"], ["A", "Z"]], !1, !1),
    /^[0-9a-fA-F]/,
    H([["0", "9"], ["a", "f"], ["A", "F"]], !1, !1),
    /^[\0-\xFF]/,
    H([["\0", "ÿ"]], !1, !1),
    /^["]/,
    H(['"'], !1, !1),
    " ",
    m(" ", !1),
    "	",
    m("	", !1),
    /^[a-zA-Z0-9]/,
    H([["a", "z"], ["A", "Z"], ["0", "9"]], !1, !1),
    ";",
    m(";", !1),
    "/",
    m("/", !1),
    "?",
    m("?", !1),
    ":",
    m(":", !1),
    "@",
    m("@", !1),
    "&",
    m("&", !1),
    "=",
    m("=", !1),
    "+",
    m("+", !1),
    "$",
    m("$", !1),
    ",",
    m(",", !1),
    "-",
    m("-", !1),
    "_",
    m("_", !1),
    ".",
    m(".", !1),
    "!",
    m("!", !1),
    "~",
    m("~", !1),
    "*",
    m("*", !1),
    "'",
    m("'", !1),
    "(",
    m("(", !1),
    ")",
    m(")", !1),
    "%",
    m("%", !1),
    function() {
      return " ";
    },
    function() {
      return ":";
    },
    /^[!-~]/,
    H([["!", "~"]], !1, !1),
    /^[\x80-\uFFFF]/,
    H([["", "￿"]], !1, !1),
    /^[\x80-\xBF]/,
    H([["", "¿"]], !1, !1),
    /^[a-f]/,
    H([["a", "f"]], !1, !1),
    "`",
    m("`", !1),
    "<",
    m("<", !1),
    ">",
    m(">", !1),
    "\\",
    m("\\", !1),
    "[",
    m("[", !1),
    "]",
    m("]", !1),
    "{",
    m("{", !1),
    "}",
    m("}", !1),
    function() {
      return "*";
    },
    function() {
      return "/";
    },
    function() {
      return "=";
    },
    function() {
      return "(";
    },
    function() {
      return ")";
    },
    function() {
      return ">";
    },
    function() {
      return "<";
    },
    function() {
      return ",";
    },
    function() {
      return ";";
    },
    function() {
      return ":";
    },
    function() {
      return '"';
    },
    /^[!-']/,
    H([["!", "'"]], !1, !1),
    /^[*-[]/,
    H([["*", "["]], !1, !1),
    /^[\]-~]/,
    H([["]", "~"]], !1, !1),
    function(l) {
      return l;
    },
    /^[#-[]/,
    H([["#", "["]], !1, !1),
    /^[\0-\t]/,
    H([["\0", "	"]], !1, !1),
    /^[\v-\f]/,
    H([["\v", "\f"]], !1, !1),
    /^[\x0E-\x7F]/,
    H([["", ""]], !1, !1),
    function() {
      e = e || { data: {} }, e.data.uri = new Q(e.data.scheme, e.data.user, e.data.host, e.data.port), delete e.data.scheme, delete e.data.user, delete e.data.host, delete e.data.host_type, delete e.data.port;
    },
    function() {
      e = e || { data: {} }, e.data.uri = new Q(e.data.scheme, e.data.user, e.data.host, e.data.port, e.data.uri_params, e.data.uri_headers), delete e.data.scheme, delete e.data.user, delete e.data.host, delete e.data.host_type, delete e.data.port, delete e.data.uri_params, e.startRule === "SIP_URI" && (e.data = e.data.uri);
    },
    "sips",
    m("sips", !0),
    "sip",
    m("sip", !0),
    function(l) {
      e = e || { data: {} }, e.data.scheme = l;
    },
    function() {
      e = e || { data: {} }, e.data.user = decodeURIComponent(R().slice(0, -1));
    },
    function() {
      e = e || { data: {} }, e.data.password = R();
    },
    function() {
      return e = e || { data: {} }, e.data.host = R(), e.data.host;
    },
    function() {
      return e = e || { data: {} }, e.data.host_type = "domain", R();
    },
    /^[a-zA-Z0-9_\-]/,
    H([["a", "z"], ["A", "Z"], ["0", "9"], "_", "-"], !1, !1),
    /^[a-zA-Z0-9\-]/,
    H([["a", "z"], ["A", "Z"], ["0", "9"], "-"], !1, !1),
    function() {
      return e = e || { data: {} }, e.data.host_type = "IPv6", R();
    },
    "::",
    m("::", !1),
    function() {
      return e = e || { data: {} }, e.data.host_type = "IPv6", R();
    },
    function() {
      return e = e || { data: {} }, e.data.host_type = "IPv4", R();
    },
    "25",
    m("25", !1),
    /^[0-5]/,
    H([["0", "5"]], !1, !1),
    "2",
    m("2", !1),
    /^[0-4]/,
    H([["0", "4"]], !1, !1),
    "1",
    m("1", !1),
    /^[1-9]/,
    H([["1", "9"]], !1, !1),
    function(l) {
      return e = e || { data: {} }, l = parseInt(l.join("")), e.data.port = l, l;
    },
    "transport=",
    m("transport=", !0),
    "udp",
    m("udp", !0),
    "tcp",
    m("tcp", !0),
    "sctp",
    m("sctp", !0),
    "tls",
    m("tls", !0),
    function(l) {
      e = e || { data: {} }, e.data.uri_params || (e.data.uri_params = {}), e.data.uri_params.transport = l.toLowerCase();
    },
    "user=",
    m("user=", !0),
    "phone",
    m("phone", !0),
    "ip",
    m("ip", !0),
    function(l) {
      e = e || { data: {} }, e.data.uri_params || (e.data.uri_params = {}), e.data.uri_params.user = l.toLowerCase();
    },
    "method=",
    m("method=", !0),
    function(l) {
      e = e || { data: {} }, e.data.uri_params || (e.data.uri_params = {}), e.data.uri_params.method = l;
    },
    "ttl=",
    m("ttl=", !0),
    function(l) {
      e = e || { data: {} }, e.data.params || (e.data.params = {}), e.data.params.ttl = l;
    },
    "maddr=",
    m("maddr=", !0),
    function(l) {
      e = e || { data: {} }, e.data.uri_params || (e.data.uri_params = {}), e.data.uri_params.maddr = l;
    },
    "lr",
    m("lr", !0),
    function() {
      e = e || { data: {} }, e.data.uri_params || (e.data.uri_params = {}), e.data.uri_params.lr = void 0;
    },
    function(l, T) {
      e = e || { data: {} }, e.data.uri_params || (e.data.uri_params = {}), T === null ? T = void 0 : T = T[1], e.data.uri_params[l.toLowerCase()] = T;
    },
    function(l, T) {
      l = l.join("").toLowerCase(), T = T.join(""), e = e || { data: {} }, e.data.uri_headers || (e.data.uri_headers = {}), e.data.uri_headers[l] ? e.data.uri_headers[l].push(T) : e.data.uri_headers[l] = [T];
    },
    function() {
      e = e || { data: {} }, e.startRule === "Refer_To" && (e.data.uri = new Q(e.data.scheme, e.data.user, e.data.host, e.data.port, e.data.uri_params, e.data.uri_headers), delete e.data.scheme, delete e.data.user, delete e.data.host, delete e.data.host_type, delete e.data.port, delete e.data.uri_params);
    },
    "//",
    m("//", !1),
    function() {
      e = e || { data: {} }, e.data.scheme = R();
    },
    m("SIP", !0),
    function() {
      e = e || { data: {} }, e.data.sip_version = R();
    },
    "INVITE",
    m("INVITE", !1),
    "ACK",
    m("ACK", !1),
    "VXACH",
    m("VXACH", !1),
    "OPTIONS",
    m("OPTIONS", !1),
    "BYE",
    m("BYE", !1),
    "CANCEL",
    m("CANCEL", !1),
    "REGISTER",
    m("REGISTER", !1),
    "SUBSCRIBE",
    m("SUBSCRIBE", !1),
    "NOTIFY",
    m("NOTIFY", !1),
    "REFER",
    m("REFER", !1),
    "PUBLISH",
    m("PUBLISH", !1),
    function() {
      return e = e || { data: {} }, e.data.method = R(), e.data.method;
    },
    function(l) {
      e = e || { data: {} }, e.data.status_code = parseInt(l.join(""));
    },
    function() {
      e = e || { data: {} }, e.data.reason_phrase = R();
    },
    function() {
      e = e || { data: {} }, e.data = R();
    },
    function() {
      var l, T;
      for (e = e || { data: {} }, T = e.data.multi_header.length, l = 0; l < T; l++)
        if (e.data.multi_header[l].parsed === null) {
          e.data = null;
          break;
        }
      e.data !== null ? e.data = e.data.multi_header : e.data = -1;
    },
    function() {
      var l;
      e = e || { data: {} }, e.data.multi_header || (e.data.multi_header = []);
      try {
        l = new U(e.data.uri, e.data.displayName, e.data.params), delete e.data.uri, delete e.data.displayName, delete e.data.params;
      } catch {
        l = null;
      }
      e.data.multi_header.push({
        position: h,
        offset: O().start.offset,
        parsed: l
      });
    },
    function(l) {
      l = R().trim(), l[0] === '"' && (l = l.substring(1, l.length - 1)), e = e || { data: {} }, e.data.displayName = l;
    },
    "q",
    m("q", !0),
    function(l) {
      e = e || { data: {} }, e.data.params || (e.data.params = {}), e.data.params.q = l;
    },
    "expires",
    m("expires", !0),
    function(l) {
      e = e || { data: {} }, e.data.params || (e.data.params = {}), e.data.params.expires = l;
    },
    function(l) {
      return parseInt(l.join(""));
    },
    "0",
    m("0", !1),
    function() {
      return parseFloat(R());
    },
    function(l, T) {
      e = e || { data: {} }, e.data.params || (e.data.params = {}), T === null ? T = void 0 : T = T[1], e.data.params[l.toLowerCase()] = T;
    },
    "render",
    m("render", !0),
    "session",
    m("session", !0),
    "icon",
    m("icon", !0),
    "alert",
    m("alert", !0),
    function() {
      e = e || { data: {} }, e.startRule === "Content_Disposition" && (e.data.type = R().toLowerCase());
    },
    "handling",
    m("handling", !0),
    "optional",
    m("optional", !0),
    "required",
    m("required", !0),
    function(l) {
      e = e || { data: {} }, e.data = parseInt(l.join(""));
    },
    function() {
      e = e || { data: {} }, e.data = R();
    },
    "text",
    m("text", !0),
    "image",
    m("image", !0),
    "audio",
    m("audio", !0),
    "video",
    m("video", !0),
    "application",
    m("application", !0),
    "message",
    m("message", !0),
    "multipart",
    m("multipart", !0),
    "x-",
    m("x-", !0),
    function(l) {
      e = e || { data: {} }, e.data.value = parseInt(l.join(""));
    },
    function(l) {
      e = e || { data: {} }, e.data = l;
    },
    function(l) {
      e = e || { data: {} }, e.data.event = l.toLowerCase();
    },
    function() {
      e = e || { data: {} };
      var l = e.data.tag;
      e.data = new U(e.data.uri, e.data.displayName, e.data.params), l && e.data.setParam("tag", l);
    },
    "tag",
    m("tag", !0),
    function(l) {
      e = e || { data: {} }, e.data.tag = l;
    },
    function(l) {
      e = e || { data: {} }, e.data = parseInt(l.join(""));
    },
    function(l) {
      e = e || { data: {} }, e.data = l;
    },
    function() {
      e = e || { data: {} }, e.data = new U(e.data.uri, e.data.displayName, e.data.params);
    },
    "digest",
    m("Digest", !0),
    "realm",
    m("realm", !0),
    function(l) {
      e = e || { data: {} }, e.data.realm = l;
    },
    "domain",
    m("domain", !0),
    "nonce",
    m("nonce", !0),
    function(l) {
      e = e || { data: {} }, e.data.nonce = l;
    },
    "opaque",
    m("opaque", !0),
    function(l) {
      e = e || { data: {} }, e.data.opaque = l;
    },
    "stale",
    m("stale", !0),
    "true",
    m("true", !0),
    function() {
      e = e || { data: {} }, e.data.stale = !0;
    },
    "false",
    m("false", !0),
    function() {
      e = e || { data: {} }, e.data.stale = !1;
    },
    "algorithm",
    m("algorithm", !0),
    "md5",
    m("MD5", !0),
    "md5-sess",
    m("MD5-sess", !0),
    function(l) {
      e = e || { data: {} }, e.data.algorithm = l.toUpperCase();
    },
    "qop",
    m("qop", !0),
    "auth-int",
    m("auth-int", !0),
    "auth",
    m("auth", !0),
    function(l) {
      e = e || { data: {} }, e.data.qop || (e.data.qop = []), e.data.qop.push(l.toLowerCase());
    },
    function(l) {
      e = e || { data: {} }, e.data.value = parseInt(l.join(""));
    },
    function() {
      var l, T;
      for (e = e || { data: {} }, T = e.data.multi_header.length, l = 0; l < T; l++)
        if (e.data.multi_header[l].parsed === null) {
          e.data = null;
          break;
        }
      e.data !== null ? e.data = e.data.multi_header : e.data = -1;
    },
    function() {
      var l;
      e = e || { data: {} }, e.data.multi_header || (e.data.multi_header = []);
      try {
        l = new U(e.data.uri, e.data.displayName, e.data.params), delete e.data.uri, delete e.data.displayName, delete e.data.params;
      } catch {
        l = null;
      }
      e.data.multi_header.push({
        position: h,
        offset: O().start.offset,
        parsed: l
      });
    },
    function() {
      e = e || { data: {} }, e.data = new U(e.data.uri, e.data.displayName, e.data.params);
    },
    function() {
      e = e || { data: {} }, e.data.replaces_from_tag && e.data.replaces_to_tag || (e.data = -1);
    },
    function() {
      e = e || { data: {} }, e.data = {
        call_id: e.data
      };
    },
    "from-tag",
    m("from-tag", !0),
    function(l) {
      e = e || { data: {} }, e.data.replaces_from_tag = l;
    },
    "to-tag",
    m("to-tag", !0),
    function(l) {
      e = e || { data: {} }, e.data.replaces_to_tag = l;
    },
    "early-only",
    m("early-only", !0),
    function() {
      e = e || { data: {} }, e.data.early_only = !0;
    },
    function(l, T) {
      return T;
    },
    function(l, T) {
      return _e(l, T);
    },
    function(l) {
      e = e || { data: {} }, e.startRule === "Require" && (e.data = l || []);
    },
    function(l) {
      e = e || { data: {} }, e.data.value = parseInt(l.join(""));
    },
    "active",
    m("active", !0),
    "pending",
    m("pending", !0),
    "terminated",
    m("terminated", !0),
    function() {
      e = e || { data: {} }, e.data.state = R();
    },
    "reason",
    m("reason", !0),
    function(l) {
      e = e || { data: {} }, typeof l < "u" && (e.data.reason = l);
    },
    function(l) {
      e = e || { data: {} }, typeof l < "u" && (e.data.expires = l);
    },
    "retry_after",
    m("retry_after", !0),
    function(l) {
      e = e || { data: {} }, typeof l < "u" && (e.data.retry_after = l);
    },
    "deactivated",
    m("deactivated", !0),
    "probation",
    m("probation", !0),
    "rejected",
    m("rejected", !0),
    "timeout",
    m("timeout", !0),
    "giveup",
    m("giveup", !0),
    "noresource",
    m("noresource", !0),
    "invariant",
    m("invariant", !0),
    function(l) {
      e = e || { data: {} }, e.startRule === "Supported" && (e.data = l || []);
    },
    function() {
      e = e || { data: {} };
      var l = e.data.tag;
      e.data = new U(e.data.uri, e.data.displayName, e.data.params), l && e.data.setParam("tag", l);
    },
    "ttl",
    m("ttl", !0),
    function(l) {
      e = e || { data: {} }, e.data.ttl = l;
    },
    "maddr",
    m("maddr", !0),
    function(l) {
      e = e || { data: {} }, e.data.maddr = l;
    },
    "received",
    m("received", !0),
    function(l) {
      e = e || { data: {} }, e.data.received = l;
    },
    "branch",
    m("branch", !0),
    function(l) {
      e = e || { data: {} }, e.data.branch = l;
    },
    "rport",
    m("rport", !0),
    function(l) {
      e = e || { data: {} }, typeof l < "u" && (e.data.rport = l.join(""));
    },
    function(l) {
      e = e || { data: {} }, e.data.protocol = l;
    },
    m("UDP", !0),
    m("TCP", !0),
    m("TLS", !0),
    m("SCTP", !0),
    function(l) {
      e = e || { data: {} }, e.data.transport = l;
    },
    function() {
      e = e || { data: {} }, e.data.host = R();
    },
    function(l) {
      e = e || { data: {} }, e.data.port = parseInt(l.join(""));
    },
    function(l) {
      return parseInt(l.join(""));
    },
    function(l) {
      e = e || { data: {} }, e.startRule === "Session_Expires" && (e.data.deltaSeconds = l);
    },
    "refresher",
    m("refresher", !1),
    "uas",
    m("uas", !1),
    "uac",
    m("uac", !1),
    function(l) {
      e = e || { data: {} }, e.startRule === "Session_Expires" && (e.data.refresher = l);
    },
    function(l) {
      e = e || { data: {} }, e.startRule === "Min_SE" && (e.data = l);
    },
    "stuns",
    m("stuns", !0),
    "stun",
    m("stun", !0),
    function(l) {
      e = e || { data: {} }, e.data.scheme = l;
    },
    function(l) {
      e = e || { data: {} }, e.data.host = l;
    },
    "?transport=",
    m("?transport=", !1),
    "turns",
    m("turns", !0),
    "turn",
    m("turn", !0),
    function(l) {
      e = e || { data: {} }, e.data.transport = l;
    },
    function() {
      e = e || { data: {} }, e.data = R();
    },
    "Referred-By",
    m("Referred-By", !1),
    "b",
    m("b", !1),
    "cid",
    m("cid", !1)
  ], c = [
    o('2 ""6 7!'),
    o('4"""5!7#'),
    o('4$""5!7%'),
    o(`4&""5!7'`),
    o(";'.# &;("),
    o('4(""5!7)'),
    o('4*""5!7+'),
    o('2,""6,7-'),
    o('2.""6.7/'),
    o('40""5!71'),
    o('22""6273. &24""6475.} &26""6677.q &28""6879.e &2:""6:7;.Y &2<""6<7=.M &2>""6>7?.A &2@""6@7A.5 &2B""6B7C.) &2D""6D7E'),
    o(";).# &;,"),
    o('2F""6F7G.} &2H""6H7I.q &2J""6J7K.e &2L""6L7M.Y &2N""6N7O.M &2P""6P7Q.A &2R""6R7S.5 &2T""6T7U.) &2V""6V7W'),
    o(`%%2X""6X7Y/5#;#/,$;#/#$+#)(#'#("'#&'#/"!&,)`),
    o(`%%$;$0#*;$&/,#; /#$+")("'#&'#." &"/=#$;$/&#0#*;$&&&#/'$8":Z" )("'#&'#`),
    o(';.." &"'),
    o(`%$;'.# &;(0)*;'.# &;(&/?#28""6879/0$;//'$8#:[# )(#'#("'#&'#`),
    o(`%%$;2/&#0#*;2&&&#/g#$%$;.0#*;.&/,#;2/#$+")("'#&'#0=*%$;.0#*;.&/,#;2/#$+")("'#&'#&/#$+")("'#&'#/"!&,)`),
    o('4\\""5!7].# &;3'),
    o('4^""5!7_'),
    o('4`""5!7a'),
    o(';!.) &4b""5!7c'),
    o('%$;). &2F""6F7G. &2J""6J7K.} &2L""6L7M.q &2X""6X7Y.e &2P""6P7Q.Y &2H""6H7I.M &2@""6@7A.A &2d""6d7e.5 &2R""6R7S.) &2N""6N7O/#0*;). &2F""6F7G. &2J""6J7K.} &2L""6L7M.q &2X""6X7Y.e &2P""6P7Q.Y &2H""6H7I.M &2@""6@7A.A &2d""6d7e.5 &2R""6R7S.) &2N""6N7O&&&#/"!&,)'),
    o('%$;). &2F""6F7G.} &2L""6L7M.q &2X""6X7Y.e &2P""6P7Q.Y &2H""6H7I.M &2@""6@7A.A &2d""6d7e.5 &2R""6R7S.) &2N""6N7O/#0*;). &2F""6F7G.} &2L""6L7M.q &2X""6X7Y.e &2P""6P7Q.Y &2H""6H7I.M &2@""6@7A.A &2d""6d7e.5 &2R""6R7S.) &2N""6N7O&&&#/"!&,)'),
    o(`2T""6T7U.ã &2V""6V7W.× &2f""6f7g.Ë &2h""6h7i.¿ &2:""6:7;.³ &2D""6D7E.§ &22""6273. &28""6879. &2j""6j7k. &;&.} &24""6475.q &2l""6l7m.e &2n""6n7o.Y &26""6677.M &2>""6>7?.A &2p""6p7q.5 &2r""6r7s.) &;'.# &;(`),
    o('%$;).ī &2F""6F7G.ğ &2J""6J7K.ē &2L""6L7M.ć &2X""6X7Y.û &2P""6P7Q.ï &2H""6H7I.ã &2@""6@7A.× &2d""6d7e.Ë &2R""6R7S.¿ &2N""6N7O.³ &2T""6T7U.§ &2V""6V7W. &2f""6f7g. &2h""6h7i. &28""6879.w &2j""6j7k.k &;&.e &24""6475.Y &2l""6l7m.M &2n""6n7o.A &26""6677.5 &2p""6p7q.) &2r""6r7s/Ĵ#0ı*;).ī &2F""6F7G.ğ &2J""6J7K.ē &2L""6L7M.ć &2X""6X7Y.û &2P""6P7Q.ï &2H""6H7I.ã &2@""6@7A.× &2d""6d7e.Ë &2R""6R7S.¿ &2N""6N7O.³ &2T""6T7U.§ &2V""6V7W. &2f""6f7g. &2h""6h7i. &28""6879.w &2j""6j7k.k &;&.e &24""6475.Y &2l""6l7m.M &2n""6n7o.A &26""6677.5 &2p""6p7q.) &2r""6r7s&&&#/"!&,)'),
    o(`%;//?#2P""6P7Q/0$;//'$8#:t# )(#'#("'#&'#`),
    o(`%;//?#24""6475/0$;//'$8#:u# )(#'#("'#&'#`),
    o(`%;//?#2>""6>7?/0$;//'$8#:v# )(#'#("'#&'#`),
    o(`%;//?#2T""6T7U/0$;//'$8#:w# )(#'#("'#&'#`),
    o(`%;//?#2V""6V7W/0$;//'$8#:x# )(#'#("'#&'#`),
    o(`%2h""6h7i/0#;//'$8":y" )("'#&'#`),
    o(`%;//6#2f""6f7g/'$8":z" )("'#&'#`),
    o(`%;//?#2D""6D7E/0$;//'$8#:{# )(#'#("'#&'#`),
    o(`%;//?#22""6273/0$;//'$8#:|# )(#'#("'#&'#`),
    o(`%;//?#28""6879/0$;//'$8#:}# )(#'#("'#&'#`),
    o(`%;//0#;&/'$8":~" )("'#&'#`),
    o(`%;&/0#;//'$8":~" )("'#&'#`),
    o(`%;=/T#$;G.) &;K.# &;F0/*;G.) &;K.# &;F&/,$;>/#$+#)(#'#("'#&'#`),
    o('4""5!7.A &4""5!7.5 &4""5!7.) &;3.# &;.'),
    o(`%%;//Q#;&/H$$;J.# &;K0)*;J.# &;K&/,$;&/#$+$)($'#(#'#("'#&'#/"!&,)`),
    o(`%;//]#;&/T$%$;J.# &;K0)*;J.# &;K&/"!&,)/1$;&/($8$:$!!)($'#(#'#("'#&'#`),
    o(';..G &2L""6L7M.; &4""5!7./ &4""5!7.# &;3'),
    o(`%2j""6j7k/J#4""5!7.5 &4""5!7.) &4""5!7/#$+")("'#&'#`),
    o(`%;N/M#28""6879/>$;O." &"/0$;S/'$8$:$ )($'#(#'#("'#&'#`),
    o(`%;N/d#28""6879/U$;O." &"/G$;S/>$;_/5$;l." &"/'$8&:& )(&'#(%'#($'#(#'#("'#&'#`),
    o(`%3""5$7.) &3""5#7/' 8!:!! )`),
    o(`%;P/]#%28""6879/,#;R/#$+")("'#&'#." &"/6$2:""6:7;/'$8#:# )(#'#("'#&'#`),
    o("$;+.) &;-.# &;Q/2#0/*;+.) &;-.# &;Q&&&#"),
    o('2<""6<7=.q &2>""6>7?.e &2@""6@7A.Y &2B""6B7C.M &2D""6D7E.A &22""6273.5 &26""6677.) &24""6475'),
    o('%$;+._ &;-.Y &2<""6<7=.M &2>""6>7?.A &2@""6@7A.5 &2B""6B7C.) &2D""6D7E0e*;+._ &;-.Y &2<""6<7=.M &2>""6>7?.A &2@""6@7A.5 &2B""6B7C.) &2D""6D7E&/& 8!:! )'),
    o(`%;T/J#%28""6879/,#;^/#$+")("'#&'#." &"/#$+")("'#&'#`),
    o("%;U.) &;\\.# &;X/& 8!:! )"),
    o(`%$%;V/2#2J""6J7K/#$+")("'#&'#0<*%;V/2#2J""6J7K/#$+")("'#&'#&/D#;W/;$2J""6J7K." &"/'$8#:# )(#'#("'#&'#`),
    o('$4""5!7/,#0)*4""5!7&&&#'),
    o(`%4$""5!7%/?#$4""5!70)*4""5!7&/#$+")("'#&'#`),
    o(`%2l""6l7m/?#;Y/6$2n""6n7o/'$8#:# )(#'#("'#&'#`),
    o(`%%;Z/³#28""6879/¤$;Z/$28""6879/$;Z/$28""6879/t$;Z/k$28""6879/\\$;Z/S$28""6879/D$;Z/;$28""6879/,$;[/#$+-)(-'#(,'#(+'#(*'#()'#(('#(''#(&'#(%'#($'#(#'#("'#&'#.ސ &%2""67/¤#;Z/$28""6879/$;Z/$28""6879/t$;Z/k$28""6879/\\$;Z/S$28""6879/D$;Z/;$28""6879/,$;[/#$+,)(,'#(+'#(*'#()'#(('#(''#(&'#(%'#($'#(#'#("'#&'#.۹ &%2""67/#;Z/$28""6879/t$;Z/k$28""6879/\\$;Z/S$28""6879/D$;Z/;$28""6879/,$;[/#$+*)(*'#()'#(('#(''#(&'#(%'#($'#(#'#("'#&'#.ٺ &%2""67/t#;Z/k$28""6879/\\$;Z/S$28""6879/D$;Z/;$28""6879/,$;[/#$+()(('#(''#(&'#(%'#($'#(#'#("'#&'#.ؓ &%2""67/\\#;Z/S$28""6879/D$;Z/;$28""6879/,$;[/#$+&)(&'#(%'#($'#(#'#("'#&'#.ׄ &%2""67/D#;Z/;$28""6879/,$;[/#$+$)($'#(#'#("'#&'#.֍ &%2""67/,#;[/#$+")("'#&'#.ծ &%2""67/,#;Z/#$+")("'#&'#.Տ &%;Z/#2""67/$;Z/$28""6879/t$;Z/k$28""6879/\\$;Z/S$28""6879/D$;Z/;$28""6879/,$;[/#$++)(+'#(*'#()'#(('#(''#(&'#(%'#($'#(#'#("'#&'#.Ӈ &%;Z/ª#%28""6879/,#;Z/#$+")("'#&'#." &"/$2""67/t$;Z/k$28""6879/\\$;Z/S$28""6879/D$;Z/;$28""6879/,$;[/#$+*)(*'#()'#(('#(''#(&'#(%'#($'#(#'#("'#&'#.а &%;Z/¹#%28""6879/,#;Z/#$+")("'#&'#." &"/$%28""6879/,#;Z/#$+")("'#&'#." &"/k$2""67/\\$;Z/S$28""6879/D$;Z/;$28""6879/,$;[/#$+))()'#(('#(''#(&'#(%'#($'#(#'#("'#&'#.Ί &%;Z/È#%28""6879/,#;Z/#$+")("'#&'#." &"/¡$%28""6879/,#;Z/#$+")("'#&'#." &"/z$%28""6879/,#;Z/#$+")("'#&'#." &"/S$2""67/D$;Z/;$28""6879/,$;[/#$+()(('#(''#(&'#(%'#($'#(#'#("'#&'#.˕ &%;Z/×#%28""6879/,#;Z/#$+")("'#&'#." &"/°$%28""6879/,#;Z/#$+")("'#&'#." &"/$%28""6879/,#;Z/#$+")("'#&'#." &"/b$%28""6879/,#;Z/#$+")("'#&'#." &"/;$2""67/,$;[/#$+')(''#(&'#(%'#($'#(#'#("'#&'#.ȑ &%;Z/þ#%28""6879/,#;Z/#$+")("'#&'#." &"/×$%28""6879/,#;Z/#$+")("'#&'#." &"/°$%28""6879/,#;Z/#$+")("'#&'#." &"/$%28""6879/,#;Z/#$+")("'#&'#." &"/b$%28""6879/,#;Z/#$+")("'#&'#." &"/;$2""67/,$;Z/#$+()(('#(''#(&'#(%'#($'#(#'#("'#&'#.Ħ &%;Z/Ĝ#%28""6879/,#;Z/#$+")("'#&'#." &"/õ$%28""6879/,#;Z/#$+")("'#&'#." &"/Î$%28""6879/,#;Z/#$+")("'#&'#." &"/§$%28""6879/,#;Z/#$+")("'#&'#." &"/$%28""6879/,#;Z/#$+")("'#&'#." &"/Y$%28""6879/,#;Z/#$+")("'#&'#." &"/2$2""67/#$+()(('#(''#(&'#(%'#($'#(#'#("'#&'#/& 8!: ! )`),
    o(`%;#/M#;#." &"/?$;#." &"/1$;#." &"/#$+$)($'#(#'#("'#&'#`),
    o(`%;Z/;#28""6879/,$;Z/#$+#)(#'#("'#&'#.# &;\\`),
    o(`%;]/o#2J""6J7K/\`$;]/W$2J""6J7K/H$;]/?$2J""6J7K/0$;]/'$8':¡' )(''#(&'#(%'#($'#(#'#("'#&'#`),
    o(`%2¢""6¢7£/2#4¤""5!7¥/#$+")("'#&'#. &%2¦""6¦7§/;#4¨""5!7©/,$;!/#$+#)(#'#("'#&'#.j &%2ª""6ª7«/5#;!/,$;!/#$+#)(#'#("'#&'#.B &%4¬""5!7­/,#;!/#$+")("'#&'#.# &;!`),
    o(`%%;!." &"/[#;!." &"/M$;!." &"/?$;!." &"/1$;!." &"/#$+%)(%'#($'#(#'#("'#&'#/' 8!:®!! )`),
    o(`$%22""6273/,#;\`/#$+")("'#&'#0<*%22""6273/,#;\`/#$+")("'#&'#&`),
    o(";a.A &;b.; &;c.5 &;d./ &;e.) &;f.# &;g"),
    o(`%3¯""5*7°/a#3±""5#7².G &3³""5#7´.; &3µ""5$7¶./ &3·""5#7¸.# &;6/($8":¹"! )("'#&'#`),
    o(`%3º""5%7»/I#3¼""5%7½./ &3¾""5"7¿.# &;6/($8":À"! )("'#&'#`),
    o(`%3Á""5'7Â/1#;/($8":Ã"! )("'#&'#`),
    o(`%3Ä""5$7Å/1#;ð/($8":Æ"! )("'#&'#`),
    o(`%3Ç""5&7È/1#;T/($8":É"! )("'#&'#`),
    o(`%3Ê""5"7Ë/N#%2>""6>7?/,#;6/#$+")("'#&'#." &"/'$8":Ì" )("'#&'#`),
    o(`%;h/P#%2>""6>7?/,#;i/#$+")("'#&'#." &"/)$8":Í""! )("'#&'#`),
    o('%$;j/&#0#*;j&&&#/"!&,)'),
    o('%$;j/&#0#*;j&&&#/"!&,)'),
    o(";k.) &;+.# &;-"),
    o('2l""6l7m.e &2n""6n7o.Y &24""6475.M &28""6879.A &2<""6<7=.5 &2@""6@7A.) &2B""6B7C'),
    o(`%26""6677/n#;m/e$$%2<""6<7=/,#;m/#$+")("'#&'#0<*%2<""6<7=/,#;m/#$+")("'#&'#&/#$+#)(#'#("'#&'#`),
    o(`%;n/A#2>""6>7?/2$;o/)$8#:Î#"" )(#'#("'#&'#`),
    o("$;p.) &;+.# &;-/2#0/*;p.) &;+.# &;-&&&#"),
    o("$;p.) &;+.# &;-0/*;p.) &;+.# &;-&"),
    o('2l""6l7m.e &2n""6n7o.Y &24""6475.M &26""6677.A &28""6879.5 &2@""6@7A.) &2B""6B7C'),
    o(";.# &;r"),
    o(`%;/G#;'/>$;s/5$;'/,$;/#$+%)(%'#($'#(#'#("'#&'#`),
    o(";M.# &;t"),
    o(`%;/E#28""6879/6$;u.# &;x/'$8#:Ï# )(#'#("'#&'#`),
    o(`%;v.# &;w/J#%26""6677/,#;/#$+")("'#&'#." &"/#$+")("'#&'#`),
    o(`%2Ð""6Ð7Ñ/:#;/1$;w." &"/#$+#)(#'#("'#&'#`),
    o(`%24""6475/,#;{/#$+")("'#&'#`),
    o(`%;z/3#$;y0#*;y&/#$+")("'#&'#`),
    o(";*.) &;+.# &;-"),
    o(';+. &;-. &22""6273.} &26""6677.q &28""6879.e &2:""6:7;.Y &2<""6<7=.M &2>""6>7?.A &2@""6@7A.5 &2B""6B7C.) &2D""6D7E'),
    o(`%;|/e#$%24""6475/,#;|/#$+")("'#&'#0<*%24""6475/,#;|/#$+")("'#&'#&/#$+")("'#&'#`),
    o(`%$;~0#*;~&/e#$%22""6273/,#;}/#$+")("'#&'#0<*%22""6273/,#;}/#$+")("'#&'#&/#$+")("'#&'#`),
    o("$;~0#*;~&"),
    o(';+.w &;-.q &28""6879.e &2:""6:7;.Y &2<""6<7=.M &2>""6>7?.A &2@""6@7A.5 &2B""6B7C.) &2D""6D7E'),
    o(`%%;"/#$;".G &;!.A &2@""6@7A.5 &2F""6F7G.) &2J""6J7K0M*;".G &;!.A &2@""6@7A.5 &2F""6F7G.) &2J""6J7K&/#$+")("'#&'#/& 8!:Ò! )`),
    o(";.# &;"),
    o(`%%;O/2#2:""6:7;/#$+")("'#&'#." &"/,#;S/#$+")("'#&'#." &"`),
    o('$;+. &;-.} &2B""6B7C.q &2D""6D7E.e &22""6273.Y &28""6879.M &2:""6:7;.A &2<""6<7=.5 &2>""6>7?.) &2@""6@7A/#0*;+. &;-.} &2B""6B7C.q &2D""6D7E.e &22""6273.Y &28""6879.M &2:""6:7;.A &2<""6<7=.5 &2>""6>7?.) &2@""6@7A&&&#'),
    o("$;y0#*;y&"),
    o(`%3""5#7Ó/q#24""6475/b$$;!/&#0#*;!&&&#/L$2J""6J7K/=$$;!/&#0#*;!&&&#/'$8%:Ô% )(%'#($'#(#'#("'#&'#`),
    o('2Õ""6Õ7Ö'),
    o('2×""6×7Ø'),
    o('2Ù""6Ù7Ú'),
    o('2Û""6Û7Ü'),
    o('2Ý""6Ý7Þ'),
    o('2ß""6ß7à'),
    o('2á""6á7â'),
    o('2ã""6ã7ä'),
    o('2å""6å7æ'),
    o('2ç""6ç7è'),
    o('2é""6é7ê'),
    o("%;.Y &;.S &;.M &;.G &;.A &;.; &;.5 &;./ &;.) &;.# &;6/& 8!:ë! )"),
    o(`%;/G#;'/>$;/5$;'/,$;/#$+%)(%'#($'#(#'#("'#&'#`),
    o("%;/' 8!:ì!! )"),
    o(`%;!/5#;!/,$;!/#$+#)(#'#("'#&'#`),
    o("%$;*.A &;+.; &;-.5 &;3./ &;4.) &;'.# &;(0G*;*.A &;+.; &;-.5 &;3./ &;4.) &;'.# &;(&/& 8!:í! )"),
    o(`%;¶/Y#$%;A/,#;¶/#$+")("'#&'#06*%;A/,#;¶/#$+")("'#&'#&/#$+")("'#&'#`),
    o(`%;9/N#%2:""6:7;/,#;9/#$+")("'#&'#." &"/'$8":î" )("'#&'#`),
    o(`%;:.c &%;/Y#$%;A/,#;/#$+")("'#&'#06*%;A/,#;/#$+")("'#&'#&/#$+")("'#&'#/& 8!:ï! )`),
    o(`%;L.# &;/]#$%;B/,#;/#$+")("'#&'#06*%;B/,#;/#$+")("'#&'#&/'$8":ð" )("'#&'#`),
    o(`%;." &"/>#;@/5$;M/,$;?/#$+$)($'#(#'#("'#&'#`),
    o(`%%;6/Y#$%;./,#;6/#$+")("'#&'#06*%;./,#;6/#$+")("'#&'#&/#$+")("'#&'#.# &;H/' 8!:ñ!! )`),
    o(";.) &;.# &; "),
    o(`%3ò""5!7ó/:#;</1$;/($8#:ô#! )(#'#("'#&'#`),
    o(`%3õ""5'7ö/:#;</1$;/($8#:÷#! )(#'#("'#&'#`),
    o("%$;!/&#0#*;!&&&#/' 8!:ø!! )"),
    o(`%2ù""6ù7ú/o#%2J""6J7K/M#;!." &"/?$;!." &"/1$;!." &"/#$+$)($'#(#'#("'#&'#." &"/'$8":û" )("'#&'#`),
    o(`%;6/J#%;</,#;¡/#$+")("'#&'#." &"/)$8":ü""! )("'#&'#`),
    o(";6.) &;T.# &;H"),
    o(`%;£/Y#$%;B/,#;¤/#$+")("'#&'#06*%;B/,#;¤/#$+")("'#&'#&/#$+")("'#&'#`),
    o(`%3ý""5&7þ.G &3ÿ""5'7Ā.; &3ā""5$7Ă./ &3ă""5%7Ą.# &;6/& 8!:ą! )`),
    o(";¥.# &; "),
    o(`%3Ć""5(7ć/M#;</D$3Ĉ""5(7ĉ./ &3Ċ""5(7ċ.# &;6/#$+#)(#'#("'#&'#`),
    o(`%;6/Y#$%;A/,#;6/#$+")("'#&'#06*%;A/,#;6/#$+")("'#&'#&/#$+")("'#&'#`),
    o("%$;!/&#0#*;!&&&#/' 8!:Č!! )"),
    o("%;©/& 8!:č! )"),
    o(`%;ª/k#;;/b$;¯/Y$$%;B/,#;°/#$+")("'#&'#06*%;B/,#;°/#$+")("'#&'#&/#$+$)($'#(#'#("'#&'#`),
    o(";«.# &;¬"),
    o('3Ď""5$7ď.S &3Đ""5%7đ.G &3Ē""5%7ē.; &3Ĕ""5%7ĕ./ &3Ė""5+7ė.# &;­'),
    o(`3Ę""5'7ę./ &3Ě""5)7ě.# &;­`),
    o(";6.# &;®"),
    o(`%3Ĝ""5"7ĝ/,#;6/#$+")("'#&'#`),
    o(";­.# &;6"),
    o(`%;6/5#;</,$;±/#$+#)(#'#("'#&'#`),
    o(";6.# &;H"),
    o(`%;³/5#;./,$;/#$+#)(#'#("'#&'#`),
    o("%$;!/&#0#*;!&&&#/' 8!:Ğ!! )"),
    o("%;/' 8!:ğ!! )"),
    o(`%;¶/^#$%;B/,#; /#$+")("'#&'#06*%;B/,#; /#$+")("'#&'#&/($8":Ġ"!!)("'#&'#`),
    o(`%%;7/e#$%2J""6J7K/,#;7/#$+")("'#&'#0<*%2J""6J7K/,#;7/#$+")("'#&'#&/#$+")("'#&'#/"!&,)`),
    o(`%;L.# &;/]#$%;B/,#;¸/#$+")("'#&'#06*%;B/,#;¸/#$+")("'#&'#&/'$8":ġ" )("'#&'#`),
    o(";¹.# &; "),
    o(`%3Ģ""5#7ģ/:#;</1$;6/($8#:Ĥ#! )(#'#("'#&'#`),
    o("%$;!/&#0#*;!&&&#/' 8!:ĥ!! )"),
    o("%;/' 8!:Ħ!! )"),
    o(`%$;0#*;&/x#;@/o$;M/f$;?/]$$%;B/,#; /#$+")("'#&'#06*%;B/,#; /#$+")("'#&'#&/'$8%:ħ% )(%'#($'#(#'#("'#&'#`),
    o(";¾"),
    o(`%3Ĩ""5&7ĩ/k#;./b$;Á/Y$$%;A/,#;Á/#$+")("'#&'#06*%;A/,#;Á/#$+")("'#&'#&/#$+$)($'#(#'#("'#&'#.# &;¿`),
    o(`%;6/k#;./b$;À/Y$$%;A/,#;À/#$+")("'#&'#06*%;A/,#;À/#$+")("'#&'#&/#$+$)($'#(#'#("'#&'#`),
    o(`%;6/;#;</2$;6.# &;H/#$+#)(#'#("'#&'#`),
    o(";Â.G &;Ä.A &;Æ.; &;È.5 &;É./ &;Ê.) &;Ë.# &;À"),
    o(`%3Ī""5%7ī/5#;</,$;Ã/#$+#)(#'#("'#&'#`),
    o("%;I/' 8!:Ĭ!! )"),
    o(`%3ĭ""5&7Į/#;</$;D/$;Å/|$$%$;'/&#0#*;'&&&#/,#;Å/#$+")("'#&'#0C*%$;'/&#0#*;'&&&#/,#;Å/#$+")("'#&'#&/,$;E/#$+&)(&'#(%'#($'#(#'#("'#&'#`),
    o(";t.# &;w"),
    o(`%3į""5%7İ/5#;</,$;Ç/#$+#)(#'#("'#&'#`),
    o("%;I/' 8!:ı!! )"),
    o(`%3Ĳ""5&7ĳ/:#;</1$;I/($8#:Ĵ#! )(#'#("'#&'#`),
    o(`%3ĵ""5%7Ķ/]#;</T$%3ķ""5$7ĸ/& 8!:Ĺ! ).4 &%3ĺ""5%7Ļ/& 8!:ļ! )/#$+#)(#'#("'#&'#`),
    o(`%3Ľ""5)7ľ/R#;</I$3Ŀ""5#7ŀ./ &3Ł""5(7ł.# &;6/($8#:Ń#! )(#'#("'#&'#`),
    o(`%3ń""5#7Ņ/#;</$;D/$%;Ì/e#$%2D""6D7E/,#;Ì/#$+")("'#&'#0<*%2D""6D7E/,#;Ì/#$+")("'#&'#&/#$+")("'#&'#/,$;E/#$+%)(%'#($'#(#'#("'#&'#`),
    o(`%3ņ""5(7Ň./ &3ň""5$7ŉ.# &;6/' 8!:Ŋ!! )`),
    o(`%;6/Y#$%;A/,#;6/#$+")("'#&'#06*%;A/,#;6/#$+")("'#&'#&/#$+")("'#&'#`),
    o(`%;Ï/G#;./>$;Ï/5$;./,$;/#$+%)(%'#($'#(#'#("'#&'#`),
    o("%$;!/&#0#*;!&&&#/' 8!:ŋ!! )"),
    o(`%;Ñ/]#$%;A/,#;Ñ/#$+")("'#&'#06*%;A/,#;Ñ/#$+")("'#&'#&/'$8":Ō" )("'#&'#`),
    o(`%;/]#$%;B/,#; /#$+")("'#&'#06*%;B/,#; /#$+")("'#&'#&/'$8":ō" )("'#&'#`),
    o(`%;L.O &;.I &%;@." &"/:#;t/1$;?." &"/#$+#)(#'#("'#&'#/]#$%;B/,#; /#$+")("'#&'#06*%;B/,#; /#$+")("'#&'#&/'$8":Ŏ" )("'#&'#`),
    o(`%;Ô/]#$%;B/,#;Õ/#$+")("'#&'#06*%;B/,#;Õ/#$+")("'#&'#&/'$8":ŏ" )("'#&'#`),
    o("%;/& 8!:Ő! )"),
    o(`%3ő""5(7Œ/:#;</1$;6/($8#:œ#! )(#'#("'#&'#.g &%3Ŕ""5&7ŕ/:#;</1$;6/($8#:Ŗ#! )(#'#("'#&'#.: &%3ŗ""5*7Ř/& 8!:ř! ).# &; `),
    o(`%%;6/k#$%;A/2#;6/)$8":Ś""$ )("'#&'#0<*%;A/2#;6/)$8":Ś""$ )("'#&'#&/)$8":ś""! )("'#&'#." &"/' 8!:Ŝ!! )`),
    o(`%;Ø/Y#$%;A/,#;Ø/#$+")("'#&'#06*%;A/,#;Ø/#$+")("'#&'#&/#$+")("'#&'#`),
    o(`%;/Y#$%;B/,#; /#$+")("'#&'#06*%;B/,#; /#$+")("'#&'#&/#$+")("'#&'#`),
    o("%$;!/&#0#*;!&&&#/' 8!:ŝ!! )"),
    o(`%;Û/Y#$%;B/,#;Ü/#$+")("'#&'#06*%;B/,#;Ü/#$+")("'#&'#&/#$+")("'#&'#`),
    o(`%3Ş""5&7ş.; &3Š""5'7š./ &3Ţ""5*7ţ.# &;6/& 8!:Ť! )`),
    o(`%3ť""5&7Ŧ/:#;</1$;Ý/($8#:ŧ#! )(#'#("'#&'#.} &%3õ""5'7ö/:#;</1$;/($8#:Ũ#! )(#'#("'#&'#.P &%3ũ""5+7Ū/:#;</1$;/($8#:ū#! )(#'#("'#&'#.# &; `),
    o(`3Ŭ""5+7ŭ.k &3Ů""5)7ů._ &3Ű""5(7ű.S &3Ų""5'7ų.G &3Ŵ""5&7ŵ.; &3Ŷ""5*7ŷ./ &3Ÿ""5)7Ź.# &;6`),
    o(';1." &"'),
    o(`%%;6/k#$%;A/2#;6/)$8":Ś""$ )("'#&'#0<*%;A/2#;6/)$8":Ś""$ )("'#&'#&/)$8":ś""! )("'#&'#." &"/' 8!:ź!! )`),
    o(`%;L.# &;/]#$%;B/,#;á/#$+")("'#&'#06*%;B/,#;á/#$+")("'#&'#&/'$8":Ż" )("'#&'#`),
    o(";¹.# &; "),
    o(`%;ã/Y#$%;A/,#;ã/#$+")("'#&'#06*%;A/,#;ã/#$+")("'#&'#&/#$+")("'#&'#`),
    o(`%;ê/k#;./b$;í/Y$$%;B/,#;ä/#$+")("'#&'#06*%;B/,#;ä/#$+")("'#&'#&/#$+$)($'#(#'#("'#&'#`),
    o(";å.; &;æ.5 &;ç./ &;è.) &;é.# &; "),
    o(`%3ż""5#7Ž/:#;</1$;ð/($8#:ž#! )(#'#("'#&'#`),
    o(`%3ſ""5%7ƀ/:#;</1$;T/($8#:Ɓ#! )(#'#("'#&'#`),
    o(`%3Ƃ""5(7ƃ/F#;</=$;\\.) &;Y.# &;X/($8#:Ƅ#! )(#'#("'#&'#`),
    o(`%3ƅ""5&7Ɔ/:#;</1$;6/($8#:Ƈ#! )(#'#("'#&'#`),
    o(`%3ƈ""5%7Ɖ/A#;</8$$;!0#*;!&/($8#:Ɗ#! )(#'#("'#&'#`),
    o(`%;ë/G#;;/>$;6/5$;;/,$;ì/#$+%)(%'#($'#(#'#("'#&'#`),
    o(`%3""5#7Ó.# &;6/' 8!:Ƌ!! )`),
    o(`%3±""5#7ƌ.G &3³""5#7ƍ.; &3·""5#7Ǝ./ &3µ""5$7Ə.# &;6/' 8!:Ɛ!! )`),
    o(`%;î/D#%;C/,#;ï/#$+")("'#&'#." &"/#$+")("'#&'#`),
    o("%;U.) &;\\.# &;X/& 8!:Ƒ! )"),
    o(`%%;!." &"/[#;!." &"/M$;!." &"/?$;!." &"/1$;!." &"/#$+%)(%'#($'#(#'#("'#&'#/' 8!:ƒ!! )`),
    o(`%%;!/?#;!." &"/1$;!." &"/#$+#)(#'#("'#&'#/' 8!:Ɠ!! )`),
    o(";¾"),
    o(`%;/^#$%;B/,#;ó/#$+")("'#&'#06*%;B/,#;ó/#$+")("'#&'#&/($8":Ɣ"!!)("'#&'#`),
    o(";ô.# &; "),
    o(`%2ƕ""6ƕ7Ɩ/L#;</C$2Ɨ""6Ɨ7Ƙ.) &2ƙ""6ƙ7ƚ/($8#:ƛ#! )(#'#("'#&'#`),
    o(`%;/^#$%;B/,#; /#$+")("'#&'#06*%;B/,#; /#$+")("'#&'#&/($8":Ɯ"!!)("'#&'#`),
    o(`%;6/5#;0/,$;÷/#$+#)(#'#("'#&'#`),
    o("$;2.) &;4.# &;.0/*;2.) &;4.# &;.&"),
    o("$;%0#*;%&"),
    o(`%;ú/;#28""6879/,$;û/#$+#)(#'#("'#&'#`),
    o(`%3Ɲ""5%7ƞ.) &3Ɵ""5$7Ơ/' 8!:ơ!! )`),
    o(`%;ü/J#%28""6879/,#;^/#$+")("'#&'#." &"/#$+")("'#&'#`),
    o("%;\\.) &;X.# &;/' 8!:Ƣ!! )"),
    o(';".S &;!.M &2F""6F7G.A &2J""6J7K.5 &2H""6H7I.) &2N""6N7O'),
    o('2L""6L7M. &2B""6B7C. &2<""6<7=.} &2R""6R7S.q &2T""6T7U.e &2V""6V7W.Y &2P""6P7Q.M &2@""6@7A.A &2D""6D7E.5 &22""6273.) &2>""6>7?'),
    o(`%;Ā/b#28""6879/S$;û/J$%2ƣ""6ƣ7Ƥ/,#;ì/#$+")("'#&'#." &"/#$+$)($'#(#'#("'#&'#`),
    o(`%3ƥ""5%7Ʀ.) &3Ƨ""5$7ƨ/' 8!:ơ!! )`),
    o(`%3±""5#7².6 &3³""5#7´.* &$;+0#*;+&/' 8!:Ʃ!! )`),
    o(`%;Ą/#2F""6F7G/x$;ă/o$2F""6F7G/\`$;ă/W$2F""6F7G/H$;ă/?$2F""6F7G/0$;ą/'$8):ƪ) )()'#(('#(''#(&'#(%'#($'#(#'#("'#&'#`),
    o(`%;#/>#;#/5$;#/,$;#/#$+$)($'#(#'#("'#&'#`),
    o(`%;ă/,#;ă/#$+")("'#&'#`),
    o(`%;ă/5#;ă/,$;ă/#$+#)(#'#("'#&'#`),
    o(`%;q/T#$;m0#*;m&/D$%; /,#;ø/#$+")("'#&'#." &"/#$+#)(#'#("'#&'#`),
    o(`%2ƫ""6ƫ7Ƭ.) &2ƭ""6ƭ7Ʈ/w#;0/n$;Ĉ/e$$%;B/2#;ĉ.# &; /#$+")("'#&'#0<*%;B/2#;ĉ.# &; /#$+")("'#&'#&/#$+$)($'#(#'#("'#&'#`),
    o(";.# &;L"),
    o(`%2Ư""6Ư7ư/5#;</,$;Ċ/#$+#)(#'#("'#&'#`),
    o(`%;D/S#;,/J$2:""6:7;/;$;,.# &;T/,$;E/#$+%)(%'#($'#(#'#("'#&'#`)
  ];
  let h = 0, u = 0;
  const d = [{ line: 1, column: 1 }];
  let g = 0, E = [], S = 0, D;
  if (e.startRule !== void 0) {
    if (!(e.startRule in i))
      throw new Error(`Can't start parsing from rule "` + e.startRule + '".');
    r = i[e.startRule];
  }
  function R() {
    return a.substring(u, h);
  }
  function O() {
    return fe(u, h);
  }
  function m(l, T) {
    return { type: "literal", text: l, ignoreCase: T };
  }
  function H(l, T, f) {
    return { type: "class", parts: l, inverted: T, ignoreCase: f };
  }
  function ge() {
    return { type: "end" };
  }
  function Te(l) {
    let T = d[l], f;
    if (T)
      return T;
    for (f = l - 1; !d[f]; )
      f--;
    for (T = d[f], T = {
      line: T.line,
      column: T.column
    }; f < l; )
      a.charCodeAt(f) === 10 ? (T.line++, T.column = 1) : T.column++, f++;
    return d[l] = T, T;
  }
  function fe(l, T) {
    const f = Te(l), G = Te(T);
    return {
      source: s,
      start: {
        offset: l,
        line: f.line,
        column: f.column
      },
      end: {
        offset: T,
        line: G.line,
        column: G.column
      }
    };
  }
  function C(l) {
    h < g || (h > g && (g = h, E = []), E.push(l));
  }
  function W(l, T, f) {
    return new pe(pe.buildMessage(l, T), l, T, f);
  }
  function o(l) {
    return l.split("").map((T) => T.charCodeAt(0) - 32);
  }
  function ie(l) {
    const T = c[l];
    let f = 0;
    const G = [];
    let P = T.length;
    const Z = [], I = [];
    let Ve;
    for (; ; ) {
      for (; f < P; )
        switch (T[f]) {
          case 0:
            I.push(n[T[f + 1]]), f += 2;
            break;
          case 1:
            I.push(void 0), f++;
            break;
          case 2:
            I.push(null), f++;
            break;
          case 3:
            I.push(t), f++;
            break;
          case 4:
            I.push([]), f++;
            break;
          case 5:
            I.push(h), f++;
            break;
          case 6:
            I.pop(), f++;
            break;
          case 7:
            h = I.pop(), f++;
            break;
          case 8:
            I.length -= T[f + 1], f += 2;
            break;
          case 9:
            I.splice(-2, 1), f++;
            break;
          case 10:
            I[I.length - 2].push(I.pop()), f++;
            break;
          case 11:
            I.push(I.splice(I.length - T[f + 1], T[f + 1])), f += 2;
            break;
          case 12:
            I.push(a.substring(I.pop(), h)), f++;
            break;
          case 13:
            Z.push(P), G.push(f + 3 + T[f + 1] + T[f + 2]), I[I.length - 1] ? (P = f + 3 + T[f + 1], f += 3) : (P = f + 3 + T[f + 1] + T[f + 2], f += 3 + T[f + 1]);
            break;
          case 14:
            Z.push(P), G.push(f + 3 + T[f + 1] + T[f + 2]), I[I.length - 1] === t ? (P = f + 3 + T[f + 1], f += 3) : (P = f + 3 + T[f + 1] + T[f + 2], f += 3 + T[f + 1]);
            break;
          case 15:
            Z.push(P), G.push(f + 3 + T[f + 1] + T[f + 2]), I[I.length - 1] !== t ? (P = f + 3 + T[f + 1], f += 3) : (P = f + 3 + T[f + 1] + T[f + 2], f += 3 + T[f + 1]);
            break;
          case 16:
            I[I.length - 1] !== t ? (Z.push(P), G.push(f), P = f + 2 + T[f + 1], f += 2) : f += 2 + T[f + 1];
            break;
          case 17:
            Z.push(P), G.push(f + 3 + T[f + 1] + T[f + 2]), a.length > h ? (P = f + 3 + T[f + 1], f += 3) : (P = f + 3 + T[f + 1] + T[f + 2], f += 3 + T[f + 1]);
            break;
          case 18:
            Z.push(P), G.push(f + 4 + T[f + 2] + T[f + 3]), a.substr(h, n[T[f + 1]].length) === n[T[f + 1]] ? (P = f + 4 + T[f + 2], f += 4) : (P = f + 4 + T[f + 2] + T[f + 3], f += 4 + T[f + 2]);
            break;
          case 19:
            Z.push(P), G.push(f + 4 + T[f + 2] + T[f + 3]), a.substr(h, n[T[f + 1]].length).toLowerCase() === n[T[f + 1]] ? (P = f + 4 + T[f + 2], f += 4) : (P = f + 4 + T[f + 2] + T[f + 3], f += 4 + T[f + 2]);
            break;
          case 20:
            Z.push(P), G.push(f + 4 + T[f + 2] + T[f + 3]), n[T[f + 1]].test(a.charAt(h)) ? (P = f + 4 + T[f + 2], f += 4) : (P = f + 4 + T[f + 2] + T[f + 3], f += 4 + T[f + 2]);
            break;
          case 21:
            I.push(a.substr(h, T[f + 1])), h += T[f + 1], f += 2;
            break;
          case 22:
            I.push(n[T[f + 1]]), h += n[T[f + 1]].length, f += 2;
            break;
          case 23:
            I.push(t), S === 0 && C(n[T[f + 1]]), f += 2;
            break;
          case 24:
            u = I[I.length - 1 - T[f + 1]], f += 2;
            break;
          case 25:
            u = h, f++;
            break;
          case 26:
            Ve = T.slice(f + 4, f + 4 + T[f + 3]).map(function(lt) {
              return I[I.length - 1 - lt];
            }), I.splice(I.length - T[f + 2], T[f + 2], n[T[f + 1]].apply(null, Ve)), f += 4 + T[f + 3];
            break;
          case 27:
            I.push(ie(T[f + 1])), f += 2;
            break;
          case 28:
            S++, f++;
            break;
          case 29:
            S--, f++;
            break;
          default:
            throw new Error("Invalid opcode: " + T[f] + ".");
        }
      if (Z.length > 0)
        P = Z.pop(), f = G.pop();
      else
        break;
    }
    return I[0];
  }
  e.data = {};
  function _e(l, T) {
    return [l].concat(T);
  }
  if (D = ie(r), D !== t && h === a.length)
    return D;
  throw D !== t && h < a.length && C(ge()), W(E, g < a.length ? a.charAt(g) : null, g < a.length ? fe(g, g + 1) : fe(g, g));
}
const yt = Et;
var _;
(function(a) {
  function e(i, r) {
    const n = { startRule: r };
    try {
      yt(i, n);
    } catch {
      n.data = -1;
    }
    return n.data;
  }
  a.parse = e;
  function t(i) {
    const r = a.parse(i, "Name_Addr_Header");
    return r !== -1 ? r : void 0;
  }
  a.nameAddrHeaderParse = t;
  function s(i) {
    const r = a.parse(i, "SIP_URI");
    return r !== -1 ? r : void 0;
  }
  a.URIParse = s;
})(_ = _ || (_ = {}));
const bt = {
  100: "Trying",
  180: "Ringing",
  181: "Call Is Being Forwarded",
  182: "Queued",
  183: "Session Progress",
  199: "Early Dialog Terminated",
  200: "OK",
  202: "Accepted",
  204: "No Notification",
  300: "Multiple Choices",
  301: "Moved Permanently",
  302: "Moved Temporarily",
  305: "Use Proxy",
  380: "Alternative Service",
  400: "Bad Request",
  401: "Unauthorized",
  402: "Payment Required",
  403: "Forbidden",
  404: "Not Found",
  405: "Method Not Allowed",
  406: "Not Acceptable",
  407: "Proxy Authentication Required",
  408: "Request Timeout",
  410: "Gone",
  412: "Conditional Request Failed",
  413: "Request Entity Too Large",
  414: "Request-URI Too Long",
  415: "Unsupported Media Type",
  416: "Unsupported URI Scheme",
  417: "Unknown Resource-Priority",
  420: "Bad Extension",
  421: "Extension Required",
  422: "Session Interval Too Small",
  423: "Interval Too Brief",
  428: "Use Identity Header",
  429: "Provide Referrer Identity",
  430: "Flow Failed",
  433: "Anonymity Disallowed",
  436: "Bad Identity-Info",
  437: "Unsupported Certificate",
  438: "Invalid Identity Header",
  439: "First Hop Lacks Outbound Support",
  440: "Max-Breadth Exceeded",
  469: "Bad Info Package",
  470: "Consent Needed",
  478: "Unresolvable Destination",
  480: "Temporarily Unavailable",
  481: "Call/Transaction Does Not Exist",
  482: "Loop Detected",
  483: "Too Many Hops",
  484: "Address Incomplete",
  485: "Ambiguous",
  486: "Busy Here",
  487: "Request Terminated",
  488: "Not Acceptable Here",
  489: "Bad Event",
  491: "Request Pending",
  493: "Undecipherable",
  494: "Security Agreement Required",
  500: "Internal Server Error",
  501: "Not Implemented",
  502: "Bad Gateway",
  503: "Service Unavailable",
  504: "Server Time-out",
  505: "Version Not Supported",
  513: "Message Too Large",
  580: "Precondition Failure",
  600: "Busy Everywhere",
  603: "Decline",
  604: "Does Not Exist Anywhere",
  606: "Not Acceptable"
};
function de(a, e = 32) {
  let t = "";
  for (let s = 0; s < a; s++) {
    const i = Math.floor(Math.random() * e);
    t += i.toString(e);
  }
  return t;
}
function De(a) {
  return bt[a] || "";
}
function He() {
  return de(10);
}
function z(a) {
  const e = {
    "Call-Id": "Call-ID",
    Cseq: "CSeq",
    "Min-Se": "Min-SE",
    Rack: "RAck",
    Rseq: "RSeq",
    "Www-Authenticate": "WWW-Authenticate"
  }, t = a.toLowerCase().replace(/_/g, "-").split("-"), s = t.length;
  let i = "";
  for (let r = 0; r < s; r++)
    r !== 0 && (i += "-"), i += t[r].charAt(0).toUpperCase() + t[r].substring(1);
  return e[i] && (i = e[i]), i;
}
function be(a) {
  return encodeURIComponent(a).replace(/%[A-F\d]{2}/g, "U").length;
}
class et {
  constructor() {
    this.headers = {};
  }
  /**
   * Insert a header of the given name and value into the last position of the
   * header array.
   * @param name - header name
   * @param value - header value
   */
  addHeader(e, t) {
    const s = { raw: t };
    e = z(e), this.headers[e] ? this.headers[e].push(s) : this.headers[e] = [s];
  }
  /**
   * Get the value of the given header name at the given position.
   * @param name - header name
   * @returns Returns the specified header, undefined if header doesn't exist.
   */
  getHeader(e) {
    const t = this.headers[z(e)];
    if (t) {
      if (t[0])
        return t[0].raw;
    } else
      return;
  }
  /**
   * Get the header/s of the given name.
   * @param name - header name
   * @returns Array - with all the headers of the specified name.
   */
  getHeaders(e) {
    const t = this.headers[z(e)], s = [];
    if (!t)
      return [];
    for (const i of t)
      s.push(i.raw);
    return s;
  }
  /**
   * Verify the existence of the given header.
   * @param name - header name
   * @returns true if header with given name exists, false otherwise
   */
  hasHeader(e) {
    return !!this.headers[z(e)];
  }
  /**
   * Parse the given header on the given index.
   * @param name - header name
   * @param idx - header index
   * @returns Parsed header object, undefined if the
   *   header is not present or in case of a parsing error.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  parseHeader(e, t = 0) {
    if (e = z(e), this.headers[e]) {
      if (t >= this.headers[e].length)
        return;
    } else return;
    const s = this.headers[e][t], i = s.raw;
    if (s.parsed)
      return s.parsed;
    const r = _.parse(i, e.replace(/-/g, "_"));
    if (r === -1) {
      this.headers[e].splice(t, 1);
      return;
    } else
      return s.parsed = r, r;
  }
  /**
   * Message Header attribute selector. Alias of parseHeader.
   * @param name - header name
   * @param idx - header index
   * @returns Parsed header object, undefined if the
   *   header is not present or in case of a parsing error.
   *
   * @example
   * message.s('via',3).port
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  s(e, t = 0) {
    return this.parseHeader(e, t);
  }
  /**
   * Replace the value of the given header by the value.
   * @param name - header name
   * @param value - header value
   */
  setHeader(e, t) {
    this.headers[z(e)] = [{ raw: t }];
  }
  toString() {
    return this.data;
  }
}
class me extends et {
  constructor() {
    super();
  }
}
class he extends et {
  constructor() {
    super();
  }
}
class le {
  constructor(e, t, s, i, r, n, c) {
    this.headers = {}, this.extraHeaders = [], this.options = le.getDefaultOptions(), r && (this.options = Object.assign(Object.assign({}, this.options), r), this.options.optionTags && this.options.optionTags.length && (this.options.optionTags = this.options.optionTags.slice()), this.options.routeSet && this.options.routeSet.length && (this.options.routeSet = this.options.routeSet.slice())), n && n.length && (this.extraHeaders = n.slice()), c && (this.body = {
      body: c.content,
      contentType: c.contentType
    }), this.method = e, this.ruri = t.clone(), this.fromURI = s.clone(), this.fromTag = this.options.fromTag ? this.options.fromTag : He(), this.from = le.makeNameAddrHeader(this.fromURI, this.options.fromDisplayName, this.fromTag), this.toURI = i.clone(), this.toTag = this.options.toTag, this.to = le.makeNameAddrHeader(this.toURI, this.options.toDisplayName, this.toTag), this.callId = this.options.callId ? this.options.callId : this.options.callIdPrefix + de(15), this.cseq = this.options.cseq, this.setHeader("route", this.options.routeSet), this.setHeader("via", ""), this.setHeader("to", this.to.toString()), this.setHeader("from", this.from.toString()), this.setHeader("cseq", this.cseq + " " + this.method), this.setHeader("call-id", this.callId), this.setHeader("max-forwards", "70");
  }
  /** Get a copy of the default options. */
  static getDefaultOptions() {
    return {
      callId: "",
      callIdPrefix: "",
      cseq: 1,
      toDisplayName: "",
      toTag: "",
      fromDisplayName: "",
      fromTag: "",
      forceRport: !1,
      hackViaTcp: !1,
      optionTags: ["outbound"],
      routeSet: [],
      userAgentString: "sip.js",
      viaHost: ""
    };
  }
  static makeNameAddrHeader(e, t, s) {
    const i = {};
    return s && (i.tag = s), new U(e, t, i);
  }
  /**
   * Get the value of the given header name at the given position.
   * @param name - header name
   * @returns Returns the specified header, undefined if header doesn't exist.
   */
  getHeader(e) {
    const t = this.headers[z(e)];
    if (t) {
      if (t[0])
        return t[0];
    } else {
      const s = new RegExp("^\\s*" + e + "\\s*:", "i");
      for (const i of this.extraHeaders)
        if (s.test(i))
          return i.substring(i.indexOf(":") + 1).trim();
    }
  }
  /**
   * Get the header/s of the given name.
   * @param name - header name
   * @returns Array with all the headers of the specified name.
   */
  getHeaders(e) {
    const t = [], s = this.headers[z(e)];
    if (s)
      for (const i of s)
        t.push(i);
    else {
      const i = new RegExp("^\\s*" + e + "\\s*:", "i");
      for (const r of this.extraHeaders)
        i.test(r) && t.push(r.substring(r.indexOf(":") + 1).trim());
    }
    return t;
  }
  /**
   * Verify the existence of the given header.
   * @param name - header name
   * @returns true if header with given name exists, false otherwise
   */
  hasHeader(e) {
    if (this.headers[z(e)])
      return !0;
    {
      const t = new RegExp("^\\s*" + e + "\\s*:", "i");
      for (const s of this.extraHeaders)
        if (t.test(s))
          return !0;
    }
    return !1;
  }
  /**
   * Replace the the given header by the given value.
   * @param name - header name
   * @param value - header value
   */
  setHeader(e, t) {
    this.headers[z(e)] = t instanceof Array ? t : [t];
  }
  /**
   * The Via header field indicates the transport used for the transaction
   * and identifies the location where the response is to be sent.  A Via
   * header field value is added only after the transport that will be
   * used to reach the next hop has been selected (which may involve the
   * usage of the procedures in [4]).
   *
   * When the UAC creates a request, it MUST insert a Via into that
   * request.  The protocol name and protocol version in the header field
   * MUST be SIP and 2.0, respectively.  The Via header field value MUST
   * contain a branch parameter.  This parameter is used to identify the
   * transaction created by that request.  This parameter is used by both
   * the client and the server.
   * https://tools.ietf.org/html/rfc3261#section-8.1.1.7
   * @param branchParameter - The branch parameter.
   * @param transport - The sent protocol transport.
   */
  setViaHeader(e, t) {
    this.options.hackViaTcp && (t = "TCP");
    let s = "SIP/2.0/" + t;
    s += " " + this.options.viaHost + ";branch=" + e, this.options.forceRport && (s += ";rport"), this.setHeader("via", s), this.branch = e;
  }
  toString() {
    let e = "";
    e += this.method + " " + this.ruri.toRaw() + ` SIP/2.0\r
`;
    for (const t in this.headers)
      if (this.headers[t])
        for (const s of this.headers[t])
          e += t + ": " + s + `\r
`;
    for (const t of this.extraHeaders)
      e += t.trim() + `\r
`;
    return e += "Supported: " + this.options.optionTags.join(", ") + `\r
`, e += "User-Agent: " + this.options.userAgentString + `\r
`, this.body ? typeof this.body == "string" ? (e += "Content-Length: " + be(this.body) + `\r
\r
`, e += this.body) : this.body.body && this.body.contentType ? (e += "Content-Type: " + this.body.contentType + `\r
`, e += "Content-Length: " + be(this.body.body) + `\r
\r
`, e += this.body.body) : e += `Content-Length: 0\r
\r
` : e += `Content-Length: 0\r
\r
`, e;
  }
}
function tt(a) {
  return a === "application/sdp" ? "session" : "render";
}
function Se(a) {
  const e = typeof a == "string" ? a : a.body, t = typeof a == "string" ? "application/sdp" : a.contentType;
  return { contentDisposition: tt(t), contentType: t, content: e };
}
function st(a) {
  return a && typeof a.content == "string" && typeof a.contentType == "string" && a.contentDisposition === void 0 ? !0 : typeof a.contentDisposition == "string";
}
function Ee(a) {
  let e, t, s;
  if (a instanceof me && a.body) {
    const i = a.parseHeader("Content-Disposition");
    e = i ? i.type : void 0, t = a.parseHeader("Content-Type"), s = a.body;
  }
  if (a instanceof he && a.body) {
    const i = a.parseHeader("Content-Disposition");
    e = i ? i.type : void 0, t = a.parseHeader("Content-Type"), s = a.body;
  }
  if (a instanceof le && a.body)
    if (e = a.getHeader("Content-Disposition"), t = a.getHeader("Content-Type"), typeof a.body == "string") {
      if (!t)
        throw new Error("Header content type header does not equal body content type.");
      s = a.body;
    } else {
      if (t && t !== a.body.contentType)
        throw new Error("Header content type header does not equal body content type.");
      t = a.body.contentType, s = a.body.body;
    }
  if (st(a) && (e = a.contentDisposition, t = a.contentType, s = a.content), !!s) {
    if (t && !e && (e = tt(t)), !e)
      throw new Error("Content disposition undefined.");
    if (!t)
      throw new Error("Content type undefined.");
    return {
      contentDisposition: e,
      contentType: t,
      content: s
    };
  }
}
var K;
(function(a) {
  a.Initial = "Initial", a.Early = "Early", a.AckWait = "AckWait", a.Confirmed = "Confirmed", a.Terminated = "Terminated";
})(K = K || (K = {}));
var v;
(function(a) {
  a.Initial = "Initial", a.HaveLocalOffer = "HaveLocalOffer", a.HaveRemoteOffer = "HaveRemoteOffer", a.Stable = "Stable", a.Closed = "Closed";
})(v = v || (v = {}));
const te = 500, xt = 4e3, Ke = 5e3, N = {
  T1: te,
  T2: xt,
  TIMER_B: 64 * te,
  TIMER_D: 0 * te,
  TIMER_F: 64 * te,
  TIMER_H: 64 * te,
  TIMER_I: 0 * Ke,
  TIMER_J: 0 * te,
  TIMER_K: 0 * Ke,
  TIMER_L: 64 * te,
  TIMER_M: 64 * te,
  TIMER_N: 64 * te,
  PROVISIONAL_RESPONSE_INTERVAL: 6e4
  // See RFC 3261 Section 13.3.1.1
};
class ne extends ue {
  constructor(e) {
    super(e || "Transaction state error.");
  }
}
var y;
(function(a) {
  a.ACK = "ACK", a.BYE = "BYE", a.CANCEL = "CANCEL", a.INFO = "INFO", a.INVITE = "INVITE", a.MESSAGE = "MESSAGE", a.NOTIFY = "NOTIFY", a.OPTIONS = "OPTIONS", a.REGISTER = "REGISTER", a.UPDATE = "UPDATE", a.SUBSCRIBE = "SUBSCRIBE", a.PUBLISH = "PUBLISH", a.REFER = "REFER", a.PRACK = "PRACK";
})(y = y || (y = {}));
const ae = [
  y.ACK,
  y.BYE,
  y.CANCEL,
  y.INFO,
  y.INVITE,
  y.MESSAGE,
  y.NOTIFY,
  y.OPTIONS,
  y.PRACK,
  y.REFER,
  y.REGISTER,
  y.SUBSCRIBE
];
class it {
  /** @internal */
  constructor(e) {
    this.incomingMessageRequest = e;
  }
  /** Incoming MESSAGE request message. */
  get request() {
    return this.incomingMessageRequest.message;
  }
  /** Accept the request. */
  accept(e) {
    return this.incomingMessageRequest.accept(e), Promise.resolve();
  }
  /** Reject the request. */
  reject(e) {
    return this.incomingMessageRequest.reject(e), Promise.resolve();
  }
}
class je {
  /** @internal */
  constructor(e) {
    this.incomingNotifyRequest = e;
  }
  /** Incoming NOTIFY request message. */
  get request() {
    return this.incomingNotifyRequest.message;
  }
  /** Accept the request. */
  accept(e) {
    return this.incomingNotifyRequest.accept(e), Promise.resolve();
  }
  /** Reject the request. */
  reject(e) {
    return this.incomingNotifyRequest.reject(e), Promise.resolve();
  }
}
class Ct {
  /** @internal */
  constructor(e, t) {
    this.incomingReferRequest = e, this.session = t;
  }
  get referTo() {
    const e = this.incomingReferRequest.message.parseHeader("refer-to");
    if (!(e instanceof U))
      throw new Error("Failed to parse Refer-To header.");
    return e;
  }
  get referredBy() {
    return this.incomingReferRequest.message.getHeader("referred-by");
  }
  get replaces() {
    const e = this.referTo.uri.getHeader("replaces");
    return e instanceof Array ? e[0] : e;
  }
  /** Incoming REFER request message. */
  get request() {
    return this.incomingReferRequest.message;
  }
  /** Accept the request. */
  accept(e = { statusCode: 202 }) {
    return this.incomingReferRequest.accept(e), Promise.resolve();
  }
  /** Reject the request. */
  reject(e) {
    return this.incomingReferRequest.reject(e), Promise.resolve();
  }
  /**
   * Creates an inviter which may be used to send an out of dialog INVITE request.
   *
   * @remarks
   * This a helper method to create an Inviter which will execute the referral
   * of the `Session` which was referred. The appropriate headers are set and
   * the referred `Session` is linked to the new `Session`. Note that only a
   * single instance of the `Inviter` will be created and returned (if called
   * more than once a reference to the same `Inviter` will be returned every time).
   *
   * @param options - Options bucket.
   * @param modifiers - Session description handler modifiers.
   */
  makeInviter(e) {
    if (this.inviter)
      return this.inviter;
    const t = this.referTo.uri.clone();
    t.clearHeaders(), e = e || {};
    const s = (e.extraHeaders || []).slice(), i = this.replaces;
    i && s.push("Replaces: " + decodeURIComponent(i));
    const r = this.referredBy;
    return r && s.push("Referred-By: " + r), e.extraHeaders = s, this.inviter = this.session.userAgent._makeInviter(t, e), this.inviter._referred = this.session, this.session._referral = this.inviter, this.inviter;
  }
}
var w;
(function(a) {
  a.Initial = "Initial", a.Establishing = "Establishing", a.Established = "Established", a.Terminating = "Terminating", a.Terminated = "Terminated";
})(w = w || (w = {}));
class xe {
  /**
   * Constructor.
   * @param userAgent - User agent. See {@link UserAgent} for details.
   * @internal
   */
  constructor(e, t = {}) {
    this.pendingReinvite = !1, this.pendingReinviteAck = !1, this._state = w.Initial, this.delegate = t.delegate, this._stateEventEmitter = new ye(), this._userAgent = e;
  }
  /**
   * Destructor.
   */
  dispose() {
    switch (this.logger.log(`Session ${this.id} in state ${this._state} is being disposed`), delete this.userAgent._sessions[this.id], this._sessionDescriptionHandler && this._sessionDescriptionHandler.close(), this.state) {
      case w.Initial:
        break;
      // the Inviter/Invitation sub class dispose method handles this case
      case w.Establishing:
        break;
      // the Inviter/Invitation sub class dispose method handles this case
      case w.Established:
        return new Promise((e) => {
          this._bye({
            // wait for the response to the BYE before resolving
            onAccept: () => e(),
            onRedirect: () => e(),
            onReject: () => e()
          });
        });
      case w.Terminating:
        break;
      // nothing to be done
      case w.Terminated:
        break;
      // nothing to be done
      default:
        throw new Error("Unknown state.");
    }
    return Promise.resolve();
  }
  /**
   * The asserted identity of the remote user.
   */
  get assertedIdentity() {
    return this._assertedIdentity;
  }
  /**
   * The confirmed session dialog.
   */
  get dialog() {
    return this._dialog;
  }
  /**
   * A unique identifier for this session.
   */
  get id() {
    return this._id;
  }
  /**
   * The session being replace by this one.
   */
  get replacee() {
    return this._replacee;
  }
  /**
   * Session description handler.
   * @remarks
   * If `this` is an instance of `Invitation`,
   * `sessionDescriptionHandler` will be defined when the session state changes to "established".
   * If `this` is an instance of `Inviter` and an offer was sent in the INVITE,
   * `sessionDescriptionHandler` will be defined when the session state changes to "establishing".
   * If `this` is an instance of `Inviter` and an offer was not sent in the INVITE,
   * `sessionDescriptionHandler` will be defined when the session state changes to "established".
   * Otherwise `undefined`.
   */
  get sessionDescriptionHandler() {
    return this._sessionDescriptionHandler;
  }
  /**
   * Session description handler factory.
   */
  get sessionDescriptionHandlerFactory() {
    return this.userAgent.configuration.sessionDescriptionHandlerFactory;
  }
  /**
   * SDH modifiers for the initial INVITE transaction.
   * @remarks
   * Used in all cases when handling the initial INVITE transaction as either UAC or UAS.
   * May be set directly at anytime.
   * May optionally be set via constructor option.
   * May optionally be set via options passed to Inviter.invite() or Invitation.accept().
   */
  get sessionDescriptionHandlerModifiers() {
    return this._sessionDescriptionHandlerModifiers || [];
  }
  set sessionDescriptionHandlerModifiers(e) {
    this._sessionDescriptionHandlerModifiers = e.slice();
  }
  /**
   * SDH options for the initial INVITE transaction.
   * @remarks
   * Used in all cases when handling the initial INVITE transaction as either UAC or UAS.
   * May be set directly at anytime.
   * May optionally be set via constructor option.
   * May optionally be set via options passed to Inviter.invite() or Invitation.accept().
   */
  get sessionDescriptionHandlerOptions() {
    return this._sessionDescriptionHandlerOptions || {};
  }
  set sessionDescriptionHandlerOptions(e) {
    this._sessionDescriptionHandlerOptions = Object.assign({}, e);
  }
  /**
   * SDH modifiers for re-INVITE transactions.
   * @remarks
   * Used in all cases when handling a re-INVITE transaction as either UAC or UAS.
   * May be set directly at anytime.
   * May optionally be set via constructor option.
   * May optionally be set via options passed to Session.invite().
   */
  get sessionDescriptionHandlerModifiersReInvite() {
    return this._sessionDescriptionHandlerModifiersReInvite || [];
  }
  set sessionDescriptionHandlerModifiersReInvite(e) {
    this._sessionDescriptionHandlerModifiersReInvite = e.slice();
  }
  /**
   * SDH options for re-INVITE transactions.
   * @remarks
   * Used in all cases when handling a re-INVITE transaction as either UAC or UAS.
   * May be set directly at anytime.
   * May optionally be set via constructor option.
   * May optionally be set via options passed to Session.invite().
   */
  get sessionDescriptionHandlerOptionsReInvite() {
    return this._sessionDescriptionHandlerOptionsReInvite || {};
  }
  set sessionDescriptionHandlerOptionsReInvite(e) {
    this._sessionDescriptionHandlerOptionsReInvite = Object.assign({}, e);
  }
  /**
   * Session state.
   */
  get state() {
    return this._state;
  }
  /**
   * Session state change emitter.
   */
  get stateChange() {
    return this._stateEventEmitter;
  }
  /**
   * The user agent.
   */
  get userAgent() {
    return this._userAgent;
  }
  /**
   * End the {@link Session}. Sends a BYE.
   * @param options - Options bucket. See {@link SessionByeOptions} for details.
   */
  bye(e = {}) {
    let t = "Session.bye() may only be called if established session.";
    switch (this.state) {
      case w.Initial:
        typeof this.cancel == "function" ? (t += " However Inviter.invite() has not yet been called.", t += " Perhaps you should have called Inviter.cancel()?") : typeof this.reject == "function" && (t += " However Invitation.accept() has not yet been called.", t += " Perhaps you should have called Invitation.reject()?");
        break;
      case w.Establishing:
        typeof this.cancel == "function" ? (t += " However a dialog does not yet exist.", t += " Perhaps you should have called Inviter.cancel()?") : typeof this.reject == "function" && (t += " However Invitation.accept() has not yet been called (or not yet resolved).", t += " Perhaps you should have called Invitation.reject()?");
        break;
      case w.Established: {
        const s = e.requestDelegate, i = this.copyRequestOptions(e.requestOptions);
        return this._bye(s, i);
      }
      case w.Terminating:
        t += " However this session is already terminating.", typeof this.cancel == "function" ? t += " Perhaps you have already called Inviter.cancel()?" : typeof this.reject == "function" && (t += " Perhaps you have already called Session.bye()?");
        break;
      case w.Terminated:
        t += " However this session is already terminated.";
        break;
      default:
        throw new Error("Unknown state");
    }
    return this.logger.error(t), Promise.reject(new Error(`Invalid session state ${this.state}`));
  }
  /**
   * Share {@link Info} with peer. Sends an INFO.
   * @param options - Options bucket. See {@link SessionInfoOptions} for details.
   */
  info(e = {}) {
    if (this.state !== w.Established)
      return this.logger.error("Session.info() may only be called if established session."), Promise.reject(new Error(`Invalid session state ${this.state}`));
    const t = e.requestDelegate, s = this.copyRequestOptions(e.requestOptions);
    return this._info(t, s);
  }
  /**
   * Renegotiate the session. Sends a re-INVITE.
   * @param options - Options bucket. See {@link SessionInviteOptions} for details.
   */
  invite(e = {}) {
    if (this.logger.log("Session.invite"), this.state !== w.Established)
      return Promise.reject(new Error(`Invalid session state ${this.state}`));
    if (this.pendingReinvite)
      return Promise.reject(new Be("Reinvite in progress. Please wait until complete, then try again."));
    this.pendingReinvite = !0, e.sessionDescriptionHandlerModifiers && (this.sessionDescriptionHandlerModifiersReInvite = e.sessionDescriptionHandlerModifiers), e.sessionDescriptionHandlerOptions && (this.sessionDescriptionHandlerOptionsReInvite = e.sessionDescriptionHandlerOptions);
    const t = {
      onAccept: (r) => {
        const n = Ee(r.message);
        if (!n) {
          this.logger.error("Received 2xx response to re-INVITE without a session description"), this.ackAndBye(r, 400, "Missing session description"), this.stateTransition(w.Terminated), this.pendingReinvite = !1;
          return;
        }
        if (e.withoutSdp) {
          const c = {
            sessionDescriptionHandlerOptions: this.sessionDescriptionHandlerOptionsReInvite,
            sessionDescriptionHandlerModifiers: this.sessionDescriptionHandlerModifiersReInvite
          };
          this.setOfferAndGetAnswer(n, c).then((h) => {
            r.ack({ body: h });
          }).catch((h) => {
            this.logger.error("Failed to handle offer in 2xx response to re-INVITE"), this.logger.error(h.message), this.state === w.Terminated ? r.ack() : (this.ackAndBye(r, 488, "Bad Media Description"), this.stateTransition(w.Terminated));
          }).then(() => {
            this.pendingReinvite = !1, e.requestDelegate && e.requestDelegate.onAccept && e.requestDelegate.onAccept(r);
          });
        } else {
          const c = {
            sessionDescriptionHandlerOptions: this.sessionDescriptionHandlerOptionsReInvite,
            sessionDescriptionHandlerModifiers: this.sessionDescriptionHandlerModifiersReInvite
          };
          this.setAnswer(n, c).then(() => {
            r.ack();
          }).catch((h) => {
            this.logger.error("Failed to handle answer in 2xx response to re-INVITE"), this.logger.error(h.message), this.state !== w.Terminated ? (this.ackAndBye(r, 488, "Bad Media Description"), this.stateTransition(w.Terminated)) : r.ack();
          }).then(() => {
            this.pendingReinvite = !1, e.requestDelegate && e.requestDelegate.onAccept && e.requestDelegate.onAccept(r);
          });
        }
      },
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      onProgress: (r) => {
      },
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      onRedirect: (r) => {
      },
      onReject: (r) => {
        this.logger.warn("Received a non-2xx response to re-INVITE"), this.pendingReinvite = !1, e.withoutSdp ? e.requestDelegate && e.requestDelegate.onReject && e.requestDelegate.onReject(r) : this.rollbackOffer().catch((n) => {
          if (this.logger.error("Failed to rollback offer on non-2xx response to re-INVITE"), this.logger.error(n.message), this.state !== w.Terminated) {
            if (!this.dialog)
              throw new Error("Dialog undefined.");
            const c = [];
            c.push("Reason: " + this.getReasonHeaderValue(500, "Internal Server Error")), this.dialog.bye(void 0, { extraHeaders: c }), this.stateTransition(w.Terminated);
          }
        }).then(() => {
          e.requestDelegate && e.requestDelegate.onReject && e.requestDelegate.onReject(r);
        });
      },
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      onTrying: (r) => {
      }
    }, s = e.requestOptions || {};
    if (s.extraHeaders = (s.extraHeaders || []).slice(), s.extraHeaders.push("Allow: " + ae.toString()), s.extraHeaders.push("Contact: " + this._contact), e.withoutSdp) {
      if (!this.dialog)
        throw this.pendingReinvite = !1, new Error("Dialog undefined.");
      return Promise.resolve(this.dialog.invite(t, s));
    }
    const i = {
      sessionDescriptionHandlerOptions: this.sessionDescriptionHandlerOptionsReInvite,
      sessionDescriptionHandlerModifiers: this.sessionDescriptionHandlerModifiersReInvite
    };
    return this.getOffer(i).then((r) => {
      if (!this.dialog)
        throw this.pendingReinvite = !1, new Error("Dialog undefined.");
      return s.body = r, this.dialog.invite(t, s);
    }).catch((r) => {
      throw this.logger.error(r.message), this.logger.error("Failed to send re-INVITE"), this.pendingReinvite = !1, r;
    });
  }
  /**
   * Deliver a {@link Message}. Sends a MESSAGE.
   * @param options - Options bucket. See {@link SessionMessageOptions} for details.
   */
  message(e = {}) {
    if (this.state !== w.Established)
      return this.logger.error("Session.message() may only be called if established session."), Promise.reject(new Error(`Invalid session state ${this.state}`));
    const t = e.requestDelegate, s = this.copyRequestOptions(e.requestOptions);
    return this._message(t, s);
  }
  /**
   * Proffer a {@link Referral}. Send a REFER.
   * @param referTo - The referral target. If a `Session`, a REFER w/Replaces is sent.
   * @param options - Options bucket. See {@link SessionReferOptions} for details.
   */
  refer(e, t = {}) {
    if (this.state !== w.Established)
      return this.logger.error("Session.refer() may only be called if established session."), Promise.reject(new Error(`Invalid session state ${this.state}`));
    if (e instanceof xe && !e.dialog)
      return this.logger.error("Session.refer() may only be called with session which is established. You are perhaps attempting to attended transfer to a target for which there is not dialog yet established. Perhaps you are attempting a 'semi-attended' tansfer? Regardless, this is not supported. The recommended approached is to check to see if the target Session is in the Established state before calling refer(); if the state is not Established you may proceed by falling back using a URI as the target (blind transfer)."), Promise.reject(new Error(`Invalid session state ${this.state}`));
    const s = t.requestDelegate, i = this.copyRequestOptions(t.requestOptions);
    return i.extraHeaders = i.extraHeaders ? i.extraHeaders.concat(this.referExtraHeaders(this.referToString(e))) : this.referExtraHeaders(this.referToString(e)), this._refer(t.onNotify, s, i);
  }
  /**
   * Send BYE.
   * @param delegate - Request delegate.
   * @param options - Request options bucket.
   * @internal
   */
  _bye(e, t) {
    if (!this.dialog)
      return Promise.reject(new Error("Session dialog undefined."));
    const s = this.dialog;
    switch (s.sessionState) {
      case K.Initial:
        throw new Error(`Invalid dialog state ${s.sessionState}`);
      case K.Early:
        throw new Error(`Invalid dialog state ${s.sessionState}`);
      case K.AckWait:
        return this.stateTransition(w.Terminating), new Promise((i) => {
          s.delegate = {
            // When ACK shows up, say BYE.
            onAck: () => {
              const r = s.bye(e, t);
              return this.stateTransition(w.Terminated), i(r), Promise.resolve();
            },
            // Or the server transaction times out before the ACK arrives.
            onAckTimeout: () => {
              const r = s.bye(e, t);
              this.stateTransition(w.Terminated), i(r);
            }
          };
        });
      case K.Confirmed: {
        const i = s.bye(e, t);
        return this.stateTransition(w.Terminated), Promise.resolve(i);
      }
      case K.Terminated:
        throw new Error(`Invalid dialog state ${s.sessionState}`);
      default:
        throw new Error("Unrecognized state.");
    }
  }
  /**
   * Send INFO.
   * @param delegate - Request delegate.
   * @param options - Request options bucket.
   * @internal
   */
  _info(e, t) {
    return this.dialog ? Promise.resolve(this.dialog.info(e, t)) : Promise.reject(new Error("Session dialog undefined."));
  }
  /**
   * Send MESSAGE.
   * @param delegate - Request delegate.
   * @param options - Request options bucket.
   * @internal
   */
  _message(e, t) {
    return this.dialog ? Promise.resolve(this.dialog.message(e, t)) : Promise.reject(new Error("Session dialog undefined."));
  }
  /**
   * Send REFER.
   * @param onNotify - Notification callback.
   * @param delegate - Request delegate.
   * @param options - Request options bucket.
   * @internal
   */
  _refer(e, t, s) {
    return this.dialog ? (this.onNotify = e, Promise.resolve(this.dialog.refer(t, s))) : Promise.reject(new Error("Session dialog undefined."));
  }
  /**
   * Send ACK and then BYE. There are unrecoverable errors which can occur
   * while handling dialog forming and in-dialog INVITE responses and when
   * they occur we ACK the response and send a BYE.
   * Note that the BYE is sent in the dialog associated with the response
   * which is not necessarily `this.dialog`. And, accordingly, the
   * session state is not transitioned to terminated and session is not closed.
   * @param inviteResponse - The response causing the error.
   * @param statusCode - Status code for he reason phrase.
   * @param reasonPhrase - Reason phrase for the BYE.
   * @internal
   */
  ackAndBye(e, t, s) {
    e.ack();
    const i = [];
    t && i.push("Reason: " + this.getReasonHeaderValue(t, s)), e.session.bye(void 0, { extraHeaders: i });
  }
  /**
   * Handle in dialog ACK request.
   * @internal
   */
  onAckRequest(e) {
    if (this.logger.log("Session.onAckRequest"), this.state !== w.Established && this.state !== w.Terminating)
      return this.logger.error(`ACK received while in state ${this.state}, dropping request`), Promise.resolve();
    const t = this.dialog;
    if (!t)
      throw new Error("Dialog undefined.");
    const s = {
      sessionDescriptionHandlerOptions: this.pendingReinviteAck ? this.sessionDescriptionHandlerOptionsReInvite : this.sessionDescriptionHandlerOptions,
      sessionDescriptionHandlerModifiers: this.pendingReinviteAck ? this._sessionDescriptionHandlerModifiersReInvite : this._sessionDescriptionHandlerModifiers
    };
    if (this.delegate && this.delegate.onAck) {
      const i = new mt(e);
      this.delegate.onAck(i);
    }
    switch (this.pendingReinviteAck = !1, t.signalingState) {
      case v.Initial: {
        this.logger.error(`Invalid signaling state ${t.signalingState}.`);
        const i = ["Reason: " + this.getReasonHeaderValue(488, "Bad Media Description")];
        return t.bye(void 0, { extraHeaders: i }), this.stateTransition(w.Terminated), Promise.resolve();
      }
      case v.Stable: {
        const i = Ee(e.message);
        return i ? i.contentDisposition === "render" ? (this._renderbody = i.content, this._rendertype = i.contentType, Promise.resolve()) : i.contentDisposition !== "session" ? Promise.resolve() : this.setAnswer(i, s).catch((r) => {
          this.logger.error(r.message);
          const n = ["Reason: " + this.getReasonHeaderValue(488, "Bad Media Description")];
          t.bye(void 0, { extraHeaders: n }), this.stateTransition(w.Terminated);
        }) : Promise.resolve();
      }
      case v.HaveLocalOffer: {
        this.logger.error(`Invalid signaling state ${t.signalingState}.`);
        const i = ["Reason: " + this.getReasonHeaderValue(488, "Bad Media Description")];
        return t.bye(void 0, { extraHeaders: i }), this.stateTransition(w.Terminated), Promise.resolve();
      }
      case v.HaveRemoteOffer: {
        this.logger.error(`Invalid signaling state ${t.signalingState}.`);
        const i = ["Reason: " + this.getReasonHeaderValue(488, "Bad Media Description")];
        return t.bye(void 0, { extraHeaders: i }), this.stateTransition(w.Terminated), Promise.resolve();
      }
      case v.Closed:
        throw new Error(`Invalid signaling state ${t.signalingState}.`);
      default:
        throw new Error(`Invalid signaling state ${t.signalingState}.`);
    }
  }
  /**
   * Handle in dialog BYE request.
   * @internal
   */
  onByeRequest(e) {
    if (this.logger.log("Session.onByeRequest"), this.state !== w.Established) {
      this.logger.error(`BYE received while in state ${this.state}, dropping request`);
      return;
    }
    if (this.delegate && this.delegate.onBye) {
      const t = new wt(e);
      this.delegate.onBye(t);
    } else
      e.accept();
    this.stateTransition(w.Terminated);
  }
  /**
   * Handle in dialog INFO request.
   * @internal
   */
  onInfoRequest(e) {
    if (this.logger.log("Session.onInfoRequest"), this.state !== w.Established) {
      this.logger.error(`INFO received while in state ${this.state}, dropping request`);
      return;
    }
    if (this.delegate && this.delegate.onInfo) {
      const t = new vt(e);
      this.delegate.onInfo(t);
    } else
      e.accept();
  }
  /**
   * Handle in dialog INVITE request.
   * @internal
   */
  onInviteRequest(e) {
    if (this.logger.log("Session.onInviteRequest"), this.state !== w.Established) {
      this.logger.error(`INVITE received while in state ${this.state}, dropping request`);
      return;
    }
    this.pendingReinviteAck = !0;
    const t = ["Contact: " + this._contact];
    if (e.message.hasHeader("P-Asserted-Identity")) {
      const i = e.message.getHeader("P-Asserted-Identity");
      if (!i)
        throw new Error("Header undefined.");
      this._assertedIdentity = _.nameAddrHeaderParse(i);
    }
    const s = {
      sessionDescriptionHandlerOptions: this.sessionDescriptionHandlerOptionsReInvite,
      sessionDescriptionHandlerModifiers: this.sessionDescriptionHandlerModifiersReInvite
    };
    this.generateResponseOfferAnswerInDialog(s).then((i) => {
      const r = e.accept({ statusCode: 200, extraHeaders: t, body: i });
      this.delegate && this.delegate.onInvite && this.delegate.onInvite(e.message, r.message, 200);
    }).catch((i) => {
      if (this.logger.error(i.message), this.logger.error("Failed to handle to re-INVITE request"), !this.dialog)
        throw new Error("Dialog undefined.");
      if (this.logger.error(this.dialog.signalingState), this.dialog.signalingState === v.Stable) {
        const r = e.reject({ statusCode: 488 });
        this.delegate && this.delegate.onInvite && this.delegate.onInvite(e.message, r.message, 488);
        return;
      }
      this.rollbackOffer().then(() => {
        const r = e.reject({ statusCode: 488 });
        this.delegate && this.delegate.onInvite && this.delegate.onInvite(e.message, r.message, 488);
      }).catch((r) => {
        this.logger.error(r.message), this.logger.error("Failed to rollback offer on re-INVITE request");
        const n = e.reject({ statusCode: 488 });
        if (this.state !== w.Terminated) {
          if (!this.dialog)
            throw new Error("Dialog undefined.");
          const c = [];
          c.push("Reason: " + this.getReasonHeaderValue(500, "Internal Server Error")), this.dialog.bye(void 0, { extraHeaders: c }), this.stateTransition(w.Terminated);
        }
        this.delegate && this.delegate.onInvite && this.delegate.onInvite(e.message, n.message, 488);
      });
    });
  }
  /**
   * Handle in dialog MESSAGE request.
   * @internal
   */
  onMessageRequest(e) {
    if (this.logger.log("Session.onMessageRequest"), this.state !== w.Established) {
      this.logger.error(`MESSAGE received while in state ${this.state}, dropping request`);
      return;
    }
    if (this.delegate && this.delegate.onMessage) {
      const t = new it(e);
      this.delegate.onMessage(t);
    } else
      e.accept();
  }
  /**
   * Handle in dialog NOTIFY request.
   * @internal
   */
  onNotifyRequest(e) {
    if (this.logger.log("Session.onNotifyRequest"), this.state !== w.Established) {
      this.logger.error(`NOTIFY received while in state ${this.state}, dropping request`);
      return;
    }
    if (this.onNotify) {
      const t = new je(e);
      this.onNotify(t);
      return;
    }
    if (this.delegate && this.delegate.onNotify) {
      const t = new je(e);
      this.delegate.onNotify(t);
    } else
      e.accept();
  }
  /**
   * Handle in dialog PRACK request.
   * @internal
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onPrackRequest(e) {
    if (this.logger.log("Session.onPrackRequest"), this.state !== w.Established) {
      this.logger.error(`PRACK received while in state ${this.state}, dropping request`);
      return;
    }
    throw new Error("Unimplemented.");
  }
  /**
   * Handle in dialog REFER request.
   * @internal
   */
  onReferRequest(e) {
    if (this.logger.log("Session.onReferRequest"), this.state !== w.Established) {
      this.logger.error(`REFER received while in state ${this.state}, dropping request`);
      return;
    }
    if (!e.message.hasHeader("refer-to")) {
      this.logger.warn("Invalid REFER packet. A refer-to header is required. Rejecting."), e.reject();
      return;
    }
    const t = new Ct(e, this);
    this.delegate && this.delegate.onRefer ? this.delegate.onRefer(t) : (this.logger.log("No delegate available to handle REFER, automatically accepting and following."), t.accept().then(() => t.makeInviter(this._referralInviterOptions).invite()).catch((s) => {
      this.logger.error(s.message);
    }));
  }
  /**
   * Generate an offer or answer for a response to an INVITE request.
   * If a remote offer was provided in the request, set the remote
   * description and get a local answer. If a remote offer was not
   * provided, generates a local offer.
   * @internal
   */
  generateResponseOfferAnswer(e, t) {
    if (this.dialog)
      return this.generateResponseOfferAnswerInDialog(t);
    const s = Ee(e.message);
    return !s || s.contentDisposition !== "session" ? this.getOffer(t) : this.setOfferAndGetAnswer(s, t);
  }
  /**
   * Generate an offer or answer for a response to an INVITE request
   * when a dialog (early or otherwise) has already been established.
   * This method may NOT be called if a dialog has yet to be established.
   * @internal
   */
  generateResponseOfferAnswerInDialog(e) {
    if (!this.dialog)
      throw new Error("Dialog undefined.");
    switch (this.dialog.signalingState) {
      case v.Initial:
        return this.getOffer(e);
      case v.HaveLocalOffer:
        return Promise.resolve(void 0);
      case v.HaveRemoteOffer:
        if (!this.dialog.offer)
          throw new Error(`Session offer undefined in signaling state ${this.dialog.signalingState}.`);
        return this.setOfferAndGetAnswer(this.dialog.offer, e);
      case v.Stable:
        return this.state !== w.Established ? Promise.resolve(void 0) : this.getOffer(e);
      case v.Closed:
        throw new Error(`Invalid signaling state ${this.dialog.signalingState}.`);
      default:
        throw new Error(`Invalid signaling state ${this.dialog.signalingState}.`);
    }
  }
  /**
   * Get local offer.
   * @internal
   */
  getOffer(e) {
    const t = this.setupSessionDescriptionHandler(), s = e.sessionDescriptionHandlerOptions, i = e.sessionDescriptionHandlerModifiers;
    try {
      return t.getDescription(s, i).then((r) => Se(r)).catch((r) => {
        this.logger.error("Session.getOffer: SDH getDescription rejected...");
        const n = r instanceof Error ? r : new Error("Session.getOffer unknown error.");
        throw this.logger.error(n.message), n;
      });
    } catch (r) {
      this.logger.error("Session.getOffer: SDH getDescription threw...");
      const n = r instanceof Error ? r : new Error(r);
      return this.logger.error(n.message), Promise.reject(n);
    }
  }
  /**
   * Rollback local/remote offer.
   * @internal
   */
  rollbackOffer() {
    const e = this.setupSessionDescriptionHandler();
    if (e.rollbackDescription === void 0)
      return Promise.resolve();
    try {
      return e.rollbackDescription().catch((t) => {
        this.logger.error("Session.rollbackOffer: SDH rollbackDescription rejected...");
        const s = t instanceof Error ? t : new Error("Session.rollbackOffer unknown error.");
        throw this.logger.error(s.message), s;
      });
    } catch (t) {
      this.logger.error("Session.rollbackOffer: SDH rollbackDescription threw...");
      const s = t instanceof Error ? t : new Error(t);
      return this.logger.error(s.message), Promise.reject(s);
    }
  }
  /**
   * Set remote answer.
   * @internal
   */
  setAnswer(e, t) {
    const s = this.setupSessionDescriptionHandler(), i = t.sessionDescriptionHandlerOptions, r = t.sessionDescriptionHandlerModifiers;
    try {
      if (!s.hasDescription(e.contentType))
        return Promise.reject(new Le());
    } catch (n) {
      this.logger.error("Session.setAnswer: SDH hasDescription threw...");
      const c = n instanceof Error ? n : new Error(n);
      return this.logger.error(c.message), Promise.reject(c);
    }
    try {
      return s.setDescription(e.content, i, r).catch((n) => {
        this.logger.error("Session.setAnswer: SDH setDescription rejected...");
        const c = n instanceof Error ? n : new Error("Session.setAnswer unknown error.");
        throw this.logger.error(c.message), c;
      });
    } catch (n) {
      this.logger.error("Session.setAnswer: SDH setDescription threw...");
      const c = n instanceof Error ? n : new Error(n);
      return this.logger.error(c.message), Promise.reject(c);
    }
  }
  /**
   * Set remote offer and get local answer.
   * @internal
   */
  setOfferAndGetAnswer(e, t) {
    const s = this.setupSessionDescriptionHandler(), i = t.sessionDescriptionHandlerOptions, r = t.sessionDescriptionHandlerModifiers;
    try {
      if (!s.hasDescription(e.contentType))
        return Promise.reject(new Le());
    } catch (n) {
      this.logger.error("Session.setOfferAndGetAnswer: SDH hasDescription threw...");
      const c = n instanceof Error ? n : new Error(n);
      return this.logger.error(c.message), Promise.reject(c);
    }
    try {
      return s.setDescription(e.content, i, r).then(() => s.getDescription(i, r)).then((n) => Se(n)).catch((n) => {
        this.logger.error("Session.setOfferAndGetAnswer: SDH setDescription or getDescription rejected...");
        const c = n instanceof Error ? n : new Error("Session.setOfferAndGetAnswer unknown error.");
        throw this.logger.error(c.message), c;
      });
    } catch (n) {
      this.logger.error("Session.setOfferAndGetAnswer: SDH setDescription or getDescription threw...");
      const c = n instanceof Error ? n : new Error(n);
      return this.logger.error(c.message), Promise.reject(c);
    }
  }
  /**
   * SDH for confirmed dialog.
   * @internal
   */
  setSessionDescriptionHandler(e) {
    if (this._sessionDescriptionHandler)
      throw new Error("Session description handler defined.");
    this._sessionDescriptionHandler = e;
  }
  /**
   * SDH for confirmed dialog.
   * @internal
   */
  setupSessionDescriptionHandler() {
    var e;
    return this._sessionDescriptionHandler ? this._sessionDescriptionHandler : (this._sessionDescriptionHandler = this.sessionDescriptionHandlerFactory(this, this.userAgent.configuration.sessionDescriptionHandlerFactoryOptions), !((e = this.delegate) === null || e === void 0) && e.onSessionDescriptionHandler && this.delegate.onSessionDescriptionHandler(this._sessionDescriptionHandler, !1), this._sessionDescriptionHandler);
  }
  /**
   * Transition session state.
   * @internal
   */
  stateTransition(e) {
    const t = () => {
      throw new Error(`Invalid state transition from ${this._state} to ${e}`);
    };
    switch (this._state) {
      case w.Initial:
        e !== w.Establishing && e !== w.Established && e !== w.Terminating && e !== w.Terminated && t();
        break;
      case w.Establishing:
        e !== w.Established && e !== w.Terminating && e !== w.Terminated && t();
        break;
      case w.Established:
        e !== w.Terminating && e !== w.Terminated && t();
        break;
      case w.Terminating:
        e !== w.Terminated && t();
        break;
      case w.Terminated:
        t();
        break;
      default:
        throw new Error("Unrecognized state.");
    }
    this._state = e, this.logger.log(`Session ${this.id} transitioned to state ${this._state}`), this._stateEventEmitter.emit(this._state), e === w.Terminated && this.dispose();
  }
  copyRequestOptions(e = {}) {
    const t = e.extraHeaders ? e.extraHeaders.slice() : void 0, s = e.body ? {
      contentDisposition: e.body.contentDisposition || "render",
      contentType: e.body.contentType || "text/plain",
      content: e.body.content || ""
    } : void 0;
    return {
      extraHeaders: t,
      body: s
    };
  }
  getReasonHeaderValue(e, t) {
    const s = e;
    let i = De(e);
    return !i && t && (i = t), "SIP;cause=" + s + ';text="' + i + '"';
  }
  referExtraHeaders(e) {
    const t = [];
    return t.push("Referred-By: <" + this.userAgent.configuration.uri + ">"), t.push("Contact: " + this._contact), t.push("Allow: " + ["ACK", "CANCEL", "INVITE", "MESSAGE", "BYE", "OPTIONS", "INFO", "NOTIFY", "REFER"].toString()), t.push("Refer-To: " + e), t;
  }
  referToString(e) {
    let t;
    if (e instanceof Q)
      t = e.toString();
    else {
      if (!e.dialog)
        throw new Error("Dialog undefined.");
      const s = e.remoteIdentity.friendlyName, i = e.dialog.remoteTarget.toString(), r = e.dialog.callId, n = e.dialog.remoteTag, c = e.dialog.localTag, h = encodeURIComponent(`${r};to-tag=${n};from-tag=${c}`);
      t = `"${s}" <${i}?Replaces=${h}>`;
    }
    return t;
  }
}
var Y;
(function(a) {
  a.Required = "Required", a.Supported = "Supported", a.Unsupported = "Unsupported";
})(Y = Y || (Y = {}));
const Rt = {
  "100rel": !0,
  199: !0,
  answermode: !0,
  "early-session": !0,
  eventlist: !0,
  explicitsub: !0,
  "from-change": !0,
  "geolocation-http": !0,
  "geolocation-sip": !0,
  gin: !0,
  gruu: !0,
  histinfo: !0,
  ice: !0,
  join: !0,
  "multiple-refer": !0,
  norefersub: !0,
  nosub: !0,
  outbound: !0,
  path: !0,
  policy: !0,
  precondition: !0,
  pref: !0,
  privacy: !0,
  "recipient-list-invite": !0,
  "recipient-list-message": !0,
  "recipient-list-subscribe": !0,
  replaces: !0,
  "resource-priority": !0,
  "sdp-anat": !0,
  "sec-agree": !0,
  tdialog: !0,
  timer: !0,
  uui: !0
  // RFC 7433
};
class Ce extends xe {
  /** @internal */
  constructor(e, t) {
    super(e), this.incomingInviteRequest = t, this.disposed = !1, this.expiresTimer = void 0, this.isCanceled = !1, this.rel100 = "none", this.rseq = Math.floor(Math.random() * 1e4), this.userNoAnswerTimer = void 0, this.waitingForPrack = !1, this.logger = e.getLogger("sip.Invitation");
    const s = this.incomingInviteRequest.message, i = s.getHeader("require");
    i && i.toLowerCase().includes("100rel") && (this.rel100 = "required");
    const r = s.getHeader("supported");
    if (r && r.toLowerCase().includes("100rel") && (this.rel100 = "supported"), s.toTag = t.toTag, typeof s.toTag != "string")
      throw new TypeError("toTag should have been a string.");
    if (this.userNoAnswerTimer = setTimeout(() => {
      t.reject({ statusCode: 480 }), this.stateTransition(w.Terminated);
    }, this.userAgent.configuration.noAnswerTimeout ? this.userAgent.configuration.noAnswerTimeout * 1e3 : 6e4), s.hasHeader("expires")) {
      const h = Number(s.getHeader("expires") || 0) * 1e3;
      this.expiresTimer = setTimeout(() => {
        this.state === w.Initial && (t.reject({ statusCode: 487 }), this.stateTransition(w.Terminated));
      }, h);
    }
    const n = this.request.getHeader("P-Asserted-Identity");
    n && (this._assertedIdentity = _.nameAddrHeaderParse(n)), this._contact = this.userAgent.contact.toString();
    const c = s.parseHeader("Content-Disposition");
    c && c.type === "render" && (this._renderbody = s.body, this._rendertype = s.getHeader("Content-Type")), this._id = s.callId + s.fromTag, this.userAgent._sessions[this._id] = this;
  }
  /**
   * Destructor.
   */
  dispose() {
    if (this.disposed)
      return Promise.resolve();
    switch (this.disposed = !0, this.expiresTimer && (clearTimeout(this.expiresTimer), this.expiresTimer = void 0), this.userNoAnswerTimer && (clearTimeout(this.userNoAnswerTimer), this.userNoAnswerTimer = void 0), this.prackNeverArrived(), this.state) {
      case w.Initial:
        return this.reject().then(() => super.dispose());
      case w.Establishing:
        return this.reject().then(() => super.dispose());
      case w.Established:
        return super.dispose();
      case w.Terminating:
        return super.dispose();
      case w.Terminated:
        return super.dispose();
      default:
        throw new Error("Unknown state.");
    }
  }
  /**
   * If true, a first provisional response after the 100 Trying
   * will be sent automatically. This is false it the UAC required
   * reliable provisional responses (100rel in Require header) or
   * the user agent configuration has specified to not send an
   * initial response, otherwise it is true. The provisional is sent by
   * calling `progress()` without any options.
   */
  get autoSendAnInitialProvisionalResponse() {
    return this.rel100 !== "required" && this.userAgent.configuration.sendInitialProvisionalResponse;
  }
  /**
   * Initial incoming INVITE request message body.
   */
  get body() {
    return this.incomingInviteRequest.message.body;
  }
  /**
   * The identity of the local user.
   */
  get localIdentity() {
    return this.request.to;
  }
  /**
   * The identity of the remote user.
   */
  get remoteIdentity() {
    return this.request.from;
  }
  /**
   * Initial incoming INVITE request message.
   */
  get request() {
    return this.incomingInviteRequest.message;
  }
  /**
   * Accept the invitation.
   *
   * @remarks
   * Accept the incoming INVITE request to start a Session.
   * Replies to the INVITE request with a 200 Ok response.
   * Resolves once the response sent, otherwise rejects.
   *
   * This method may reject for a variety of reasons including
   * the receipt of a CANCEL request before `accept` is able
   * to construct a response.
   * @param options - Options bucket.
   */
  accept(e = {}) {
    if (this.logger.log("Invitation.accept"), this.state !== w.Initial) {
      const t = new Error(`Invalid session state ${this.state}`);
      return this.logger.error(t.message), Promise.reject(t);
    }
    return e.sessionDescriptionHandlerModifiers && (this.sessionDescriptionHandlerModifiers = e.sessionDescriptionHandlerModifiers), e.sessionDescriptionHandlerOptions && (this.sessionDescriptionHandlerOptions = e.sessionDescriptionHandlerOptions), this.stateTransition(w.Establishing), this.sendAccept(e).then(({ message: t, session: s }) => {
      s.delegate = {
        onAck: (i) => this.onAckRequest(i),
        onAckTimeout: () => this.onAckTimeout(),
        onBye: (i) => this.onByeRequest(i),
        onInfo: (i) => this.onInfoRequest(i),
        onInvite: (i) => this.onInviteRequest(i),
        onMessage: (i) => this.onMessageRequest(i),
        onNotify: (i) => this.onNotifyRequest(i),
        onPrack: (i) => this.onPrackRequest(i),
        onRefer: (i) => this.onReferRequest(i)
      }, this._dialog = s, this.stateTransition(w.Established), this._replacee && this._replacee._bye();
    }).catch((t) => this.handleResponseError(t));
  }
  /**
   * Indicate progress processing the invitation.
   *
   * @remarks
   * Report progress to the the caller.
   * Replies to the INVITE request with a 1xx provisional response.
   * Resolves once the response sent, otherwise rejects.
   * @param options - Options bucket.
   */
  progress(e = {}) {
    if (this.logger.log("Invitation.progress"), this.state !== w.Initial) {
      const s = new Error(`Invalid session state ${this.state}`);
      return this.logger.error(s.message), Promise.reject(s);
    }
    const t = e.statusCode || 180;
    if (t < 100 || t > 199)
      throw new TypeError("Invalid statusCode: " + t);
    return e.sessionDescriptionHandlerModifiers && (this.sessionDescriptionHandlerModifiers = e.sessionDescriptionHandlerModifiers), e.sessionDescriptionHandlerOptions && (this.sessionDescriptionHandlerOptions = e.sessionDescriptionHandlerOptions), this.waitingForPrack ? (this.logger.warn("Unexpected call for progress while waiting for prack, ignoring"), Promise.resolve()) : e.statusCode === 100 ? this.sendProgressTrying().then(() => {
    }).catch((s) => this.handleResponseError(s)) : this.rel100 !== "required" && !(this.rel100 === "supported" && e.rel100) && !(this.rel100 === "supported" && this.userAgent.configuration.sipExtension100rel === Y.Required) ? this.sendProgress(e).then(() => {
    }).catch((s) => this.handleResponseError(s)) : this.sendProgressReliableWaitForPrack(e).then(() => {
    }).catch((s) => this.handleResponseError(s));
  }
  /**
   * Reject the invitation.
   *
   * @remarks
   * Replies to the INVITE request with a 4xx, 5xx, or 6xx final response.
   * Resolves once the response sent, otherwise rejects.
   *
   * The expectation is that this method is used to reject an INVITE request.
   * That is indeed the case - a call to `progress` followed by `reject` is
   * a typical way to "decline" an incoming INVITE request. However it may
   * also be called after calling `accept` (but only before it completes)
   * which will reject the call and cause `accept` to reject.
   * @param options - Options bucket.
   */
  reject(e = {}) {
    if (this.logger.log("Invitation.reject"), this.state !== w.Initial && this.state !== w.Establishing) {
      const n = new Error(`Invalid session state ${this.state}`);
      return this.logger.error(n.message), Promise.reject(n);
    }
    const t = e.statusCode || 480, s = e.reasonPhrase ? e.reasonPhrase : De(t), i = e.extraHeaders || [];
    if (t < 300 || t > 699)
      throw new TypeError("Invalid statusCode: " + t);
    const r = e.body ? Se(e.body) : void 0;
    return t < 400 ? this.incomingInviteRequest.redirect([], { statusCode: t, reasonPhrase: s, extraHeaders: i, body: r }) : this.incomingInviteRequest.reject({ statusCode: t, reasonPhrase: s, extraHeaders: i, body: r }), this.stateTransition(w.Terminated), Promise.resolve();
  }
  /**
   * Handle CANCEL request.
   *
   * @param message - CANCEL message.
   * @internal
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _onCancel(e) {
    if (this.logger.log("Invitation._onCancel"), this.state !== w.Initial && this.state !== w.Establishing) {
      this.logger.error(`CANCEL received while in state ${this.state}, dropping request`);
      return;
    }
    if (this.delegate && this.delegate.onCancel) {
      const t = new Tt(e);
      this.delegate.onCancel(t);
    }
    this.isCanceled = !0, this.incomingInviteRequest.reject({ statusCode: 487 }), this.stateTransition(w.Terminated);
  }
  /**
   * Helper function to handle offer/answer in a PRACK.
   */
  handlePrackOfferAnswer(e) {
    if (!this.dialog)
      throw new Error("Dialog undefined.");
    const t = Ee(e.message);
    if (!t || t.contentDisposition !== "session")
      return Promise.resolve(void 0);
    const s = {
      sessionDescriptionHandlerOptions: this.sessionDescriptionHandlerOptions,
      sessionDescriptionHandlerModifiers: this.sessionDescriptionHandlerModifiers
    };
    switch (this.dialog.signalingState) {
      case v.Initial:
        throw new Error(`Invalid signaling state ${this.dialog.signalingState}.`);
      case v.Stable:
        return this.setAnswer(t, s).then(() => {
        });
      case v.HaveLocalOffer:
        throw new Error(`Invalid signaling state ${this.dialog.signalingState}.`);
      case v.HaveRemoteOffer:
        return this.setOfferAndGetAnswer(t, s);
      case v.Closed:
        throw new Error(`Invalid signaling state ${this.dialog.signalingState}.`);
      default:
        throw new Error(`Invalid signaling state ${this.dialog.signalingState}.`);
    }
  }
  /**
   * A handler for errors which occur while attempting to send 1xx and 2xx responses.
   * In all cases, an attempt is made to reject the request if it is still outstanding.
   * And while there are a variety of things which can go wrong and we log something here
   * for all errors, there are a handful of common exceptions we pay some extra attention to.
   * @param error - The error which occurred.
   */
  handleResponseError(e) {
    let t = 480;
    if (e instanceof Error ? this.logger.error(e.message) : this.logger.error(e), e instanceof Le ? (this.logger.error("A session description handler occurred while sending response (content type unsupported"), t = 415) : e instanceof pt ? this.logger.error("A session description handler occurred while sending response") : e instanceof qe ? this.logger.error("Session ended before response could be formulated and sent (while waiting for PRACK)") : e instanceof ne && this.logger.error("Session changed state before response could be formulated and sent"), this.state === w.Initial || this.state === w.Establishing)
      try {
        this.incomingInviteRequest.reject({ statusCode: t }), this.stateTransition(w.Terminated);
      } catch (s) {
        throw this.logger.error("An error occurred attempting to reject the request while handling another error"), s;
      }
    if (this.isCanceled) {
      this.logger.warn("An error occurred while attempting to formulate and send a response to an incoming INVITE. However a CANCEL was received and processed while doing so which can (and often does) result in errors occurring as the session terminates in the meantime. Said error is being ignored.");
      return;
    }
    throw e;
  }
  /**
   * Callback for when ACK for a 2xx response is never received.
   * @param session - Session the ACK never arrived for.
   */
  onAckTimeout() {
    if (this.logger.log("Invitation.onAckTimeout"), !this.dialog)
      throw new Error("Dialog undefined.");
    this.logger.log("No ACK received for an extended period of time, terminating session"), this.dialog.bye(), this.stateTransition(w.Terminated);
  }
  /**
   * A version of `accept` which resolves a session when the 200 Ok response is sent.
   * @param options - Options bucket.
   */
  sendAccept(e = {}) {
    const t = {
      sessionDescriptionHandlerOptions: this.sessionDescriptionHandlerOptions,
      sessionDescriptionHandlerModifiers: this.sessionDescriptionHandlerModifiers
    }, s = e.extraHeaders || [];
    return this.waitingForPrack ? this.waitForArrivalOfPrack().then(() => clearTimeout(this.userNoAnswerTimer)).then(() => this.generateResponseOfferAnswer(this.incomingInviteRequest, t)).then((i) => this.incomingInviteRequest.accept({ statusCode: 200, body: i, extraHeaders: s })) : (clearTimeout(this.userNoAnswerTimer), this.generateResponseOfferAnswer(this.incomingInviteRequest, t).then((i) => this.incomingInviteRequest.accept({ statusCode: 200, body: i, extraHeaders: s })));
  }
  /**
   * A version of `progress` which resolves when the provisional response is sent.
   * @param options - Options bucket.
   */
  sendProgress(e = {}) {
    const t = e.statusCode || 180, s = e.reasonPhrase, i = (e.extraHeaders || []).slice(), r = e.body ? Se(e.body) : void 0;
    if (t === 183 && !r)
      return this.sendProgressWithSDP(e);
    try {
      const n = this.incomingInviteRequest.progress({ statusCode: t, reasonPhrase: s, extraHeaders: i, body: r });
      return this._dialog = n.session, Promise.resolve(n);
    } catch (n) {
      return Promise.reject(n);
    }
  }
  /**
   * A version of `progress` which resolves when the provisional response with sdp is sent.
   * @param options - Options bucket.
   */
  sendProgressWithSDP(e = {}) {
    const t = {
      sessionDescriptionHandlerOptions: this.sessionDescriptionHandlerOptions,
      sessionDescriptionHandlerModifiers: this.sessionDescriptionHandlerModifiers
    }, s = e.statusCode || 183, i = e.reasonPhrase, r = (e.extraHeaders || []).slice();
    return this.generateResponseOfferAnswer(this.incomingInviteRequest, t).then((n) => this.incomingInviteRequest.progress({ statusCode: s, reasonPhrase: i, extraHeaders: r, body: n })).then((n) => (this._dialog = n.session, n));
  }
  /**
   * A version of `progress` which resolves when the reliable provisional response is sent.
   * @param options - Options bucket.
   */
  sendProgressReliable(e = {}) {
    return e.extraHeaders = (e.extraHeaders || []).slice(), e.extraHeaders.push("Require: 100rel"), e.extraHeaders.push("RSeq: " + Math.floor(Math.random() * 1e4)), this.sendProgressWithSDP(e);
  }
  /**
   * A version of `progress` which resolves when the reliable provisional response is acknowledged.
   * @param options - Options bucket.
   */
  sendProgressReliableWaitForPrack(e = {}) {
    const t = {
      sessionDescriptionHandlerOptions: this.sessionDescriptionHandlerOptions,
      sessionDescriptionHandlerModifiers: this.sessionDescriptionHandlerModifiers
    }, s = e.statusCode || 183, i = e.reasonPhrase, r = (e.extraHeaders || []).slice();
    r.push("Require: 100rel"), r.push("RSeq: " + this.rseq++);
    let n;
    return new Promise((c, h) => {
      this.waitingForPrack = !0, this.generateResponseOfferAnswer(this.incomingInviteRequest, t).then((u) => (n = u, this.incomingInviteRequest.progress({ statusCode: s, reasonPhrase: i, extraHeaders: r, body: n }))).then((u) => {
        this._dialog = u.session;
        let d, g;
        u.session.delegate = {
          onPrack: (m) => {
            d = m, clearTimeout(S), clearTimeout(O), this.waitingForPrack && (this.waitingForPrack = !1, this.handlePrackOfferAnswer(d).then((H) => {
              try {
                g = d.accept({ statusCode: 200, body: H }), this.prackArrived(), c({ prackRequest: d, prackResponse: g, progressResponse: u });
              } catch (ge) {
                h(ge);
              }
            }).catch((H) => h(H)));
          }
        };
        const S = setTimeout(() => {
          this.waitingForPrack && (this.waitingForPrack = !1, this.logger.warn("No PRACK received, rejecting INVITE."), clearTimeout(O), this.reject({ statusCode: 504 }).then(() => h(new qe())).catch((m) => h(m)));
        }, N.T1 * 64), D = () => {
          try {
            this.incomingInviteRequest.progress({ statusCode: s, reasonPhrase: i, extraHeaders: r, body: n });
          } catch (m) {
            this.waitingForPrack = !1, h(m);
            return;
          }
          O = setTimeout(D, R *= 2);
        };
        let R = N.T1, O = setTimeout(D, R);
      }).catch((u) => {
        this.waitingForPrack = !1, h(u);
      });
    });
  }
  /**
   * A version of `progress` which resolves when a 100 Trying provisional response is sent.
   */
  sendProgressTrying() {
    try {
      const e = this.incomingInviteRequest.trying();
      return Promise.resolve(e);
    } catch (e) {
      return Promise.reject(e);
    }
  }
  /**
   * When attempting to accept the INVITE, an invitation waits
   * for any outstanding PRACK to arrive before sending the 200 Ok.
   * It will be waiting on this Promise to resolve which lets it know
   * the PRACK has arrived and it may proceed to send the 200 Ok.
   */
  waitForArrivalOfPrack() {
    if (this.waitingForPrackPromise)
      throw new Error("Already waiting for PRACK");
    return this.waitingForPrackPromise = new Promise((e, t) => {
      this.waitingForPrackResolve = e, this.waitingForPrackReject = t;
    }), this.waitingForPrackPromise;
  }
  /**
   * Here we are resolving the promise which in turn will cause
   * the accept to proceed (it may still fail for other reasons, but...).
   */
  prackArrived() {
    this.waitingForPrackResolve && this.waitingForPrackResolve(), this.waitingForPrackPromise = void 0, this.waitingForPrackResolve = void 0, this.waitingForPrackReject = void 0;
  }
  /**
   * Here we are rejecting the promise which in turn will cause
   * the accept to fail and the session to transition to "terminated".
   */
  prackNeverArrived() {
    this.waitingForPrackReject && this.waitingForPrackReject(new qe()), this.waitingForPrackPromise = void 0, this.waitingForPrackResolve = void 0, this.waitingForPrackReject = void 0;
  }
}
class Re extends xe {
  /**
   * Constructs a new instance of the `Inviter` class.
   * @param userAgent - User agent. See {@link UserAgent} for details.
   * @param targetURI - Request URI identifying the target of the message.
   * @param options - Options bucket. See {@link InviterOptions} for details.
   */
  constructor(e, t, s = {}) {
    super(e, s), this.disposed = !1, this.earlyMedia = !1, this.earlyMediaSessionDescriptionHandlers = /* @__PURE__ */ new Map(), this.isCanceled = !1, this.inviteWithoutSdp = !1, this.logger = e.getLogger("sip.Inviter"), this.earlyMedia = s.earlyMedia !== void 0 ? s.earlyMedia : this.earlyMedia, this.fromTag = He(), this.inviteWithoutSdp = s.inviteWithoutSdp !== void 0 ? s.inviteWithoutSdp : this.inviteWithoutSdp;
    const i = Object.assign({}, s);
    i.params = Object.assign({}, s.params);
    const r = s.anonymous || !1, n = e.contact.toString({
      anonymous: r,
      // Do not add ;ob in initial forming dialog requests if the
      // registration over the current connection got a GRUU URI.
      outbound: r ? !e.contact.tempGruu : !e.contact.pubGruu
    });
    r && e.configuration.uri && (i.params.fromDisplayName = "Anonymous", i.params.fromUri = "sip:anonymous@anonymous.invalid");
    let c = e.userAgentCore.configuration.aor;
    if (i.params.fromUri && (c = typeof i.params.fromUri == "string" ? _.URIParse(i.params.fromUri) : i.params.fromUri), !c)
      throw new TypeError("Invalid from URI: " + i.params.fromUri);
    let h = t;
    if (i.params.toUri && (h = typeof i.params.toUri == "string" ? _.URIParse(i.params.toUri) : i.params.toUri), !h)
      throw new TypeError("Invalid to URI: " + i.params.toUri);
    const u = Object.assign({}, i.params);
    u.fromTag = this.fromTag;
    const d = (i.extraHeaders || []).slice();
    r && e.configuration.uri && (d.push("P-Preferred-Identity: " + e.configuration.uri.toString()), d.push("Privacy: id")), d.push("Contact: " + n), d.push("Allow: " + ["ACK", "CANCEL", "INVITE", "MESSAGE", "BYE", "OPTIONS", "INFO", "NOTIFY", "REFER"].toString()), e.configuration.sipExtension100rel === Y.Required && d.push("Require: 100rel"), e.configuration.sipExtensionReplaces === Y.Required && d.push("Require: replaces"), i.extraHeaders = d;
    const g = void 0;
    this.outgoingRequestMessage = e.userAgentCore.makeOutgoingRequestMessage(y.INVITE, t, c, h, u, d, g), this._contact = n, this._referralInviterOptions = i, this._renderbody = s.renderbody, this._rendertype = s.rendertype, s.sessionDescriptionHandlerModifiers && (this.sessionDescriptionHandlerModifiers = s.sessionDescriptionHandlerModifiers), s.sessionDescriptionHandlerOptions && (this.sessionDescriptionHandlerOptions = s.sessionDescriptionHandlerOptions), s.sessionDescriptionHandlerModifiersReInvite && (this.sessionDescriptionHandlerModifiersReInvite = s.sessionDescriptionHandlerModifiersReInvite), s.sessionDescriptionHandlerOptionsReInvite && (this.sessionDescriptionHandlerOptionsReInvite = s.sessionDescriptionHandlerOptionsReInvite), this._id = this.outgoingRequestMessage.callId + this.fromTag, this.userAgent._sessions[this._id] = this;
  }
  /**
   * Destructor.
   */
  dispose() {
    if (this.disposed)
      return Promise.resolve();
    switch (this.disposed = !0, this.disposeEarlyMedia(), this.state) {
      case w.Initial:
        return this.cancel().then(() => super.dispose());
      case w.Establishing:
        return this.cancel().then(() => super.dispose());
      case w.Established:
        return super.dispose();
      case w.Terminating:
        return super.dispose();
      case w.Terminated:
        return super.dispose();
      default:
        throw new Error("Unknown state.");
    }
  }
  /**
   * Initial outgoing INVITE request message body.
   */
  get body() {
    return this.outgoingRequestMessage.body;
  }
  /**
   * The identity of the local user.
   */
  get localIdentity() {
    return this.outgoingRequestMessage.from;
  }
  /**
   * The identity of the remote user.
   */
  get remoteIdentity() {
    return this.outgoingRequestMessage.to;
  }
  /**
   * Initial outgoing INVITE request message.
   */
  get request() {
    return this.outgoingRequestMessage;
  }
  /**
   * Cancels the INVITE request.
   *
   * @remarks
   * Sends a CANCEL request.
   * Resolves once the response sent, otherwise rejects.
   *
   * After sending a CANCEL request the expectation is that a 487 final response
   * will be received for the INVITE. However a 200 final response to the INVITE
   * may nonetheless arrive (it's a race between the CANCEL reaching the UAS before
   * the UAS sends a 200) in which case an ACK & BYE will be sent. The net effect
   * is that this method will terminate the session regardless of the race.
   * @param options - Options bucket.
   */
  cancel(e = {}) {
    if (this.logger.log("Inviter.cancel"), this.state !== w.Initial && this.state !== w.Establishing) {
      const s = new Error(`Invalid session state ${this.state}`);
      return this.logger.error(s.message), Promise.reject(s);
    }
    this.isCanceled = !0, this.stateTransition(w.Terminating);
    function t(s, i) {
      if (s && s < 200 || s > 699)
        throw new TypeError("Invalid statusCode: " + s);
      if (s) {
        const r = s, n = De(s) || i;
        return "SIP;cause=" + r + ';text="' + n + '"';
      }
    }
    if (this.outgoingInviteRequest) {
      let s;
      e.statusCode && e.reasonPhrase && (s = t(e.statusCode, e.reasonPhrase)), this.outgoingInviteRequest.cancel(s, e);
    } else
      this.logger.warn("Canceled session before INVITE was sent"), this.stateTransition(w.Terminated);
    return Promise.resolve();
  }
  /**
   * Sends the INVITE request.
   *
   * @remarks
   * TLDR...
   *  1) Only one offer/answer exchange permitted during initial INVITE.
   *  2) No "early media" if the initial offer is in an INVITE (default behavior).
   *  3) If "early media" and the initial offer is in an INVITE, no INVITE forking.
   *
   * 1) Only one offer/answer exchange permitted during initial INVITE.
   *
   * Our implementation replaces the following bullet point...
   *
   * o  After having sent or received an answer to the first offer, the
   *    UAC MAY generate subsequent offers in requests based on rules
   *    specified for that method, but only if it has received answers
   *    to any previous offers, and has not sent any offers to which it
   *    hasn't gotten an answer.
   * https://tools.ietf.org/html/rfc3261#section-13.2.1
   *
   * ...with...
   *
   * o  After having sent or received an answer to the first offer, the
   *    UAC MUST NOT generate subsequent offers in requests based on rules
   *    specified for that method.
   *
   * ...which in combination with this bullet point...
   *
   * o  Once the UAS has sent or received an answer to the initial
   *    offer, it MUST NOT generate subsequent offers in any responses
   *    to the initial INVITE.  This means that a UAS based on this
   *    specification alone can never generate subsequent offers until
   *    completion of the initial transaction.
   * https://tools.ietf.org/html/rfc3261#section-13.2.1
   *
   * ...ensures that EXACTLY ONE offer/answer exchange will occur
   * during an initial out of dialog INVITE request made by our UAC.
   *
   *
   * 2) No "early media" if the initial offer is in an INVITE (default behavior).
   *
   * While our implementation adheres to the following bullet point...
   *
   * o  If the initial offer is in an INVITE, the answer MUST be in a
   *    reliable non-failure message from UAS back to UAC which is
   *    correlated to that INVITE.  For this specification, that is
   *    only the final 2xx response to that INVITE.  That same exact
   *    answer MAY also be placed in any provisional responses sent
   *    prior to the answer.  The UAC MUST treat the first session
   *    description it receives as the answer, and MUST ignore any
   *    session descriptions in subsequent responses to the initial
   *    INVITE.
   * https://tools.ietf.org/html/rfc3261#section-13.2.1
   *
   * We have made the following implementation decision with regard to early media...
   *
   * o  If the initial offer is in the INVITE, the answer from the
   *    UAS back to the UAC will establish a media session only
   *    only after the final 2xx response to that INVITE is received.
   *
   * The reason for this decision is rooted in a restriction currently
   * inherent in WebRTC. Specifically, while a SIP INVITE request with an
   * initial offer may fork resulting in more than one provisional answer,
   * there is currently no easy/good way to to "fork" an offer generated
   * by a peer connection. In particular, a WebRTC offer currently may only
   * be matched with one answer and we have no good way to know which
   * "provisional answer" is going to be the "final answer". So we have
   * decided to punt and not create any "early media" sessions in this case.
   *
   * The upshot is that if you want "early media", you must not put the
   * initial offer in the INVITE. Instead, force the UAS to provide the
   * initial offer by sending an INVITE without an offer. In the WebRTC
   * case this allows us to create a unique peer connection with a unique
   * answer for every provisional offer with "early media" on all of them.
   *
   *
   * 3) If "early media" and the initial offer is in an INVITE, no INVITE forking.
   *
   * The default behavior may be altered and "early media" utilized if the
   * initial offer is in the an INVITE by setting the `earlyMedia` options.
   * However in that case the INVITE request MUST NOT fork. This allows for
   * "early media" in environments where the forking behavior of the SIP
   * servers being utilized is configured to disallow forking.
   */
  invite(e = {}) {
    if (this.logger.log("Inviter.invite"), this.state !== w.Initial)
      return super.invite(e);
    if (e.sessionDescriptionHandlerModifiers && (this.sessionDescriptionHandlerModifiers = e.sessionDescriptionHandlerModifiers), e.sessionDescriptionHandlerOptions && (this.sessionDescriptionHandlerOptions = e.sessionDescriptionHandlerOptions), e.withoutSdp || this.inviteWithoutSdp)
      return this._renderbody && this._rendertype && (this.outgoingRequestMessage.body = { contentType: this._rendertype, body: this._renderbody }), this.stateTransition(w.Establishing), Promise.resolve(this.sendInvite(e));
    const t = {
      sessionDescriptionHandlerModifiers: this.sessionDescriptionHandlerModifiers,
      sessionDescriptionHandlerOptions: this.sessionDescriptionHandlerOptions
    };
    return this.getOffer(t).then((s) => (this.outgoingRequestMessage.body = { body: s.content, contentType: s.contentType }, this.stateTransition(w.Establishing), this.sendInvite(e))).catch((s) => {
      throw this.logger.log(s.message), this.state !== w.Terminated && this.stateTransition(w.Terminated), s;
    });
  }
  /**
   * 13.2.1 Creating the Initial INVITE
   *
   * Since the initial INVITE represents a request outside of a dialog,
   * its construction follows the procedures of Section 8.1.1.  Additional
   * processing is required for the specific case of INVITE.
   *
   * An Allow header field (Section 20.5) SHOULD be present in the INVITE.
   * It indicates what methods can be invoked within a dialog, on the UA
   * sending the INVITE, for the duration of the dialog.  For example, a
   * UA capable of receiving INFO requests within a dialog [34] SHOULD
   * include an Allow header field listing the INFO method.
   *
   * A Supported header field (Section 20.37) SHOULD be present in the
   * INVITE.  It enumerates all the extensions understood by the UAC.
   *
   * An Accept (Section 20.1) header field MAY be present in the INVITE.
   * It indicates which Content-Types are acceptable to the UA, in both
   * the response received by it, and in any subsequent requests sent to
   * it within dialogs established by the INVITE.  The Accept header field
   * is especially useful for indicating support of various session
   * description formats.
   *
   * The UAC MAY add an Expires header field (Section 20.19) to limit the
   * validity of the invitation.  If the time indicated in the Expires
   * header field is reached and no final answer for the INVITE has been
   * received, the UAC core SHOULD generate a CANCEL request for the
   * INVITE, as per Section 9.
   *
   * A UAC MAY also find it useful to add, among others, Subject (Section
   * 20.36), Organization (Section 20.25) and User-Agent (Section 20.41)
   * header fields.  They all contain information related to the INVITE.
   *
   * The UAC MAY choose to add a message body to the INVITE.  Section
   * 8.1.1.10 deals with how to construct the header fields -- Content-
   * Type among others -- needed to describe the message body.
   *
   * https://tools.ietf.org/html/rfc3261#section-13.2.1
   */
  sendInvite(e = {}) {
    return this.outgoingInviteRequest = this.userAgent.userAgentCore.invite(this.outgoingRequestMessage, {
      onAccept: (t) => {
        if (this.dialog) {
          this.logger.log("Additional confirmed dialog, sending ACK and BYE"), this.ackAndBye(t);
          return;
        }
        if (this.isCanceled) {
          this.logger.log("Canceled session accepted, sending ACK and BYE"), this.ackAndBye(t), this.stateTransition(w.Terminated);
          return;
        }
        this.notifyReferer(t), this.onAccept(t).then(() => {
          this.disposeEarlyMedia();
        }).catch(() => {
          this.disposeEarlyMedia();
        }).then(() => {
          e.requestDelegate && e.requestDelegate.onAccept && e.requestDelegate.onAccept(t);
        });
      },
      onProgress: (t) => {
        this.isCanceled || (this.notifyReferer(t), this.onProgress(t).catch(() => {
          this.disposeEarlyMedia();
        }).then(() => {
          e.requestDelegate && e.requestDelegate.onProgress && e.requestDelegate.onProgress(t);
        }));
      },
      onRedirect: (t) => {
        this.notifyReferer(t), this.onRedirect(t), e.requestDelegate && e.requestDelegate.onRedirect && e.requestDelegate.onRedirect(t);
      },
      onReject: (t) => {
        this.notifyReferer(t), this.onReject(t), e.requestDelegate && e.requestDelegate.onReject && e.requestDelegate.onReject(t);
      },
      onTrying: (t) => {
        this.notifyReferer(t), this.onTrying(t), e.requestDelegate && e.requestDelegate.onTrying && e.requestDelegate.onTrying(t);
      }
    }), this.outgoingInviteRequest;
  }
  disposeEarlyMedia() {
    this.earlyMediaSessionDescriptionHandlers.forEach((e) => {
      e.close();
    }), this.earlyMediaSessionDescriptionHandlers.clear();
  }
  notifyReferer(e) {
    if (!this._referred)
      return;
    if (!(this._referred instanceof xe))
      throw new Error("Referred session not instance of session");
    if (!this._referred.dialog)
      return;
    if (!e.message.statusCode)
      throw new Error("Status code undefined.");
    if (!e.message.reasonPhrase)
      throw new Error("Reason phrase undefined.");
    const t = e.message.statusCode, s = e.message.reasonPhrase, i = `SIP/2.0 ${t} ${s}`.trim(), r = this._referred.dialog.notify(void 0, {
      extraHeaders: ["Event: refer", "Subscription-State: terminated"],
      body: {
        contentDisposition: "render",
        contentType: "message/sipfrag",
        content: i
      }
    });
    r.delegate = {
      onReject: () => {
        this._referred = void 0;
      }
    };
  }
  /**
   * Handle final response to initial INVITE.
   * @param inviteResponse - 2xx response.
   */
  onAccept(e) {
    if (this.logger.log("Inviter.onAccept"), this.state !== w.Establishing)
      return this.logger.error(`Accept received while in state ${this.state}, dropping response`), Promise.reject(new Error(`Invalid session state ${this.state}`));
    const t = e.message, s = e.session;
    switch (t.hasHeader("P-Asserted-Identity") && (this._assertedIdentity = _.nameAddrHeaderParse(t.getHeader("P-Asserted-Identity"))), s.delegate = {
      onAck: (i) => this.onAckRequest(i),
      onBye: (i) => this.onByeRequest(i),
      onInfo: (i) => this.onInfoRequest(i),
      onInvite: (i) => this.onInviteRequest(i),
      onMessage: (i) => this.onMessageRequest(i),
      onNotify: (i) => this.onNotifyRequest(i),
      onPrack: (i) => this.onPrackRequest(i),
      onRefer: (i) => this.onReferRequest(i)
    }, this._dialog = s, s.signalingState) {
      case v.Initial:
        return this.logger.error("Received 2xx response to INVITE without a session description"), this.ackAndBye(e, 400, "Missing session description"), this.stateTransition(w.Terminated), Promise.reject(new Error("Bad Media Description"));
      case v.HaveLocalOffer:
        return this.logger.error("Received 2xx response to INVITE without a session description"), this.ackAndBye(e, 400, "Missing session description"), this.stateTransition(w.Terminated), Promise.reject(new Error("Bad Media Description"));
      case v.HaveRemoteOffer: {
        if (!this._dialog.offer)
          throw new Error(`Session offer undefined in signaling state ${this._dialog.signalingState}.`);
        const i = {
          sessionDescriptionHandlerModifiers: this.sessionDescriptionHandlerModifiers,
          sessionDescriptionHandlerOptions: this.sessionDescriptionHandlerOptions
        };
        return this.setOfferAndGetAnswer(this._dialog.offer, i).then((r) => {
          e.ack({ body: r }), this.stateTransition(w.Established);
        }).catch((r) => {
          throw this.ackAndBye(e, 488, "Invalid session description"), this.stateTransition(w.Terminated), r;
        });
      }
      case v.Stable: {
        if (this.earlyMediaSessionDescriptionHandlers.size > 0) {
          const n = this.earlyMediaSessionDescriptionHandlers.get(s.id);
          if (!n)
            throw new Error("Session description handler undefined.");
          return this.setSessionDescriptionHandler(n), this.earlyMediaSessionDescriptionHandlers.delete(s.id), e.ack(), this.stateTransition(w.Established), Promise.resolve();
        }
        if (this.earlyMediaDialog) {
          if (this.earlyMediaDialog !== s) {
            this.earlyMedia && this.logger.error("You have set the 'earlyMedia' option to 'true' which requires that your INVITE requests do not fork and yet this INVITE request did in fact fork. Consequentially and not surprisingly the end point which accepted the INVITE (confirmed dialog) does not match the end point with which early media has been setup (early dialog) and thus this session is unable to proceed. In accordance with the SIP specifications, the SIP servers your end point is connected to determine if an INVITE forks and the forking behavior of those servers cannot be controlled by this library. If you wish to use early media with this library you must configure those servers accordingly. Alternatively you may set the 'earlyMedia' to 'false' which will allow this library to function with any INVITE requests which do fork.");
            const n = new Error("Early media dialog does not equal confirmed dialog, terminating session");
            return this.logger.error(n.message), this.ackAndBye(e, 488, "Not Acceptable Here"), this.stateTransition(w.Terminated), Promise.reject(n);
          }
          return e.ack(), this.stateTransition(w.Established), Promise.resolve();
        }
        const i = s.answer;
        if (!i)
          throw new Error("Answer is undefined.");
        const r = {
          sessionDescriptionHandlerModifiers: this.sessionDescriptionHandlerModifiers,
          sessionDescriptionHandlerOptions: this.sessionDescriptionHandlerOptions
        };
        return this.setAnswer(i, r).then(() => {
          let n;
          this._renderbody && this._rendertype && (n = {
            body: { contentDisposition: "render", contentType: this._rendertype, content: this._renderbody }
          }), e.ack(n), this.stateTransition(w.Established);
        }).catch((n) => {
          throw this.logger.error(n.message), this.ackAndBye(e, 488, "Not Acceptable Here"), this.stateTransition(w.Terminated), n;
        });
      }
      case v.Closed:
        return Promise.reject(new Error("Terminated."));
      default:
        throw new Error("Unknown session signaling state.");
    }
  }
  /**
   * Handle provisional response to initial INVITE.
   * @param inviteResponse - 1xx response.
   */
  onProgress(e) {
    var t;
    if (this.logger.log("Inviter.onProgress"), this.state !== w.Establishing)
      return this.logger.error(`Progress received while in state ${this.state}, dropping response`), Promise.reject(new Error(`Invalid session state ${this.state}`));
    if (!this.outgoingInviteRequest)
      throw new Error("Outgoing INVITE request undefined.");
    const s = e.message, i = e.session;
    s.hasHeader("P-Asserted-Identity") && (this._assertedIdentity = _.nameAddrHeaderParse(s.getHeader("P-Asserted-Identity")));
    const r = s.getHeader("require"), n = s.getHeader("rseq"), h = !!(r && r.includes("100rel") && n ? Number(n) : void 0), u = [];
    switch (h && u.push("RAck: " + s.getHeader("rseq") + " " + s.getHeader("cseq")), i.signalingState) {
      case v.Initial:
        return h && (this.logger.warn("First reliable provisional response received MUST contain an offer when INVITE does not contain an offer."), e.prack({ extraHeaders: u })), Promise.resolve();
      case v.HaveLocalOffer:
        return h && e.prack({ extraHeaders: u }), Promise.resolve();
      case v.HaveRemoteOffer:
        if (!h)
          return this.logger.warn("Non-reliable provisional response MUST NOT contain an initial offer, discarding response."), Promise.resolve();
        {
          const d = this.sessionDescriptionHandlerFactory(this, this.userAgent.configuration.sessionDescriptionHandlerFactoryOptions || {});
          return !((t = this.delegate) === null || t === void 0) && t.onSessionDescriptionHandler && this.delegate.onSessionDescriptionHandler(d, !0), this.earlyMediaSessionDescriptionHandlers.set(i.id, d), d.setDescription(s.body, this.sessionDescriptionHandlerOptions, this.sessionDescriptionHandlerModifiers).then(() => d.getDescription(this.sessionDescriptionHandlerOptions, this.sessionDescriptionHandlerModifiers)).then((g) => {
            const E = {
              contentDisposition: "session",
              contentType: g.contentType,
              content: g.body
            };
            e.prack({ extraHeaders: u, body: E });
          }).catch((g) => {
            throw this.stateTransition(w.Terminated), g;
          });
        }
      case v.Stable:
        if (h && e.prack({ extraHeaders: u }), this.earlyMedia && !this.earlyMediaDialog) {
          this.earlyMediaDialog = i;
          const d = i.answer;
          if (!d)
            throw new Error("Answer is undefined.");
          const g = {
            sessionDescriptionHandlerModifiers: this.sessionDescriptionHandlerModifiers,
            sessionDescriptionHandlerOptions: this.sessionDescriptionHandlerOptions
          };
          return this.setAnswer(d, g).catch((E) => {
            throw this.stateTransition(w.Terminated), E;
          });
        }
        return Promise.resolve();
      case v.Closed:
        return Promise.reject(new Error("Terminated."));
      default:
        throw new Error("Unknown session signaling state.");
    }
  }
  /**
   * Handle final response to initial INVITE.
   * @param inviteResponse - 3xx response.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onRedirect(e) {
    if (this.logger.log("Inviter.onRedirect"), this.state !== w.Establishing && this.state !== w.Terminating) {
      this.logger.error(`Redirect received while in state ${this.state}, dropping response`);
      return;
    }
    this.stateTransition(w.Terminated);
  }
  /**
   * Handle final response to initial INVITE.
   * @param inviteResponse - 4xx, 5xx, or 6xx response.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onReject(e) {
    if (this.logger.log("Inviter.onReject"), this.state !== w.Establishing && this.state !== w.Terminating) {
      this.logger.error(`Reject received while in state ${this.state}, dropping response`);
      return;
    }
    this.stateTransition(w.Terminated);
  }
  /**
   * Handle final response to initial INVITE.
   * @param inviteResponse - 100 response.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onTrying(e) {
    if (this.logger.log("Inviter.onTrying"), this.state !== w.Establishing) {
      this.logger.error(`Trying received while in state ${this.state}, dropping response`);
      return;
    }
  }
}
var $;
(function(a) {
  a.Initial = "Initial", a.Registered = "Registered", a.Unregistered = "Unregistered", a.Terminated = "Terminated";
})($ = $ || ($ = {}));
class X {
  /**
   * Constructs a new instance of the `Registerer` class.
   * @param userAgent - User agent. See {@link UserAgent} for details.
   * @param options - Options bucket. See {@link RegistererOptions} for details.
   */
  constructor(e, t = {}) {
    this.disposed = !1, this._contacts = [], this._retryAfter = void 0, this._state = $.Initial, this._waiting = !1, this._stateEventEmitter = new ye(), this._waitingEventEmitter = new ye(), this.userAgent = e;
    const s = e.configuration.uri.clone();
    if (s.user = void 0, this.options = Object.assign(Object.assign(Object.assign({}, X.defaultOptions()), { registrar: s }), X.stripUndefinedProperties(t)), this.options.extraContactHeaderParams = (this.options.extraContactHeaderParams || []).slice(), this.options.extraHeaders = (this.options.extraHeaders || []).slice(), !this.options.registrar)
      throw new Error("Registrar undefined.");
    if (this.options.registrar = this.options.registrar.clone(), this.options.regId && !this.options.instanceId ? this.options.instanceId = this.userAgent.instanceId : !this.options.regId && this.options.instanceId && (this.options.regId = 1), this.options.instanceId && _.parse(this.options.instanceId, "uuid") === -1)
      throw new Error("Invalid instanceId.");
    if (this.options.regId && this.options.regId < 0)
      throw new Error("Invalid regId.");
    const i = this.options.registrar, r = this.options.params && this.options.params.fromUri || e.userAgentCore.configuration.aor, n = this.options.params && this.options.params.toUri || e.configuration.uri, c = this.options.params || {}, h = (t.extraHeaders || []).slice();
    if (this.request = e.userAgentCore.makeOutgoingRequestMessage(y.REGISTER, i, r, n, c, h, void 0), this.expires = this.options.expires || X.defaultExpires, this.expires < 0)
      throw new Error("Invalid expires.");
    if (this.refreshFrequency = this.options.refreshFrequency || X.defaultRefreshFrequency, this.refreshFrequency < 50 || this.refreshFrequency > 99)
      throw new Error("Invalid refresh frequency. The value represents a percentage of the expiration time and should be between 50 and 99.");
    this.logger = e.getLogger("sip.Registerer"), this.options.logConfiguration && (this.logger.log("Configuration:"), Object.keys(this.options).forEach((u) => {
      const d = this.options[u];
      switch (u) {
        case "registrar":
          this.logger.log("· " + u + ": " + d);
          break;
        default:
          this.logger.log("· " + u + ": " + JSON.stringify(d));
      }
    })), this.id = this.request.callId + this.request.from.parameters.tag, this.userAgent._registerers[this.id] = this;
  }
  /** Default registerer options. */
  static defaultOptions() {
    return {
      expires: X.defaultExpires,
      extraContactHeaderParams: [],
      extraHeaders: [],
      logConfiguration: !0,
      instanceId: "",
      params: {},
      regId: 0,
      registrar: new Q("sip", "anonymous", "anonymous.invalid"),
      refreshFrequency: X.defaultRefreshFrequency
    };
  }
  /**
   * Strip properties with undefined values from options.
   * This is a work around while waiting for missing vs undefined to be addressed (or not)...
   * https://github.com/Microsoft/TypeScript/issues/13195
   * @param options - Options to reduce
   */
  static stripUndefinedProperties(e) {
    return Object.keys(e).reduce((t, s) => (e[s] !== void 0 && (t[s] = e[s]), t), {});
  }
  /** The registered contacts. */
  get contacts() {
    return this._contacts.slice();
  }
  /**
   * The number of seconds to wait before retrying to register.
   * @defaultValue `undefined`
   * @remarks
   * When the server rejects a registration request, if it provides a suggested
   * duration to wait before retrying, that value is available here when and if
   * the state transitions to `Unsubscribed`. It is also available during the
   * callback to `onReject` after a call to `register`. (Note that if the state
   * if already `Unsubscribed`, a rejected request created by `register` will
   * not cause the state to transition to `Unsubscribed`. One way to avoid this
   * case is to dispose of `Registerer` when unregistered and create a new
   * `Registerer` for any attempts to retry registering.)
   * @example
   * ```ts
   * // Checking for retry after on state change
   * registerer.stateChange.addListener((newState) => {
   *   switch (newState) {
   *     case RegistererState.Unregistered:
   *       const retryAfter = registerer.retryAfter;
   *       break;
   *   }
   * });
   *
   * // Checking for retry after on request rejection
   * registerer.register({
   *   requestDelegate: {
   *     onReject: () => {
   *       const retryAfter = registerer.retryAfter;
   *     }
   *   }
   * });
   * ```
   */
  get retryAfter() {
    return this._retryAfter;
  }
  /** The registration state. */
  get state() {
    return this._state;
  }
  /** Emits when the registerer state changes. */
  get stateChange() {
    return this._stateEventEmitter;
  }
  /** Destructor. */
  dispose() {
    return this.disposed ? Promise.resolve() : (this.disposed = !0, this.logger.log(`Registerer ${this.id} in state ${this.state} is being disposed`), delete this.userAgent._registerers[this.id], new Promise((e) => {
      const t = () => {
        if (!this.waiting && this._state === $.Registered) {
          this.stateChange.addListener(() => {
            this.terminated(), e();
          }, { once: !0 }), this.unregister();
          return;
        }
        this.terminated(), e();
      };
      this.waiting ? this.waitingChange.addListener(() => {
        t();
      }, { once: !0 }) : t();
    }));
  }
  /**
   * Sends the REGISTER request.
   * @remarks
   * If successful, sends re-REGISTER requests prior to registration expiration until `unsubscribe()` is called.
   * Rejects with `RequestPendingError` if a REGISTER request is already in progress.
   */
  register(e = {}) {
    if (this.state === $.Terminated)
      throw this.stateError(), new Error("Registerer terminated. Unable to register.");
    if (this.disposed)
      throw this.stateError(), new Error("Registerer disposed. Unable to register.");
    if (this.waiting) {
      this.waitingWarning();
      const i = new Be("REGISTER request already in progress, waiting for final response");
      return Promise.reject(i);
    }
    e.requestOptions && (this.options = Object.assign(Object.assign({}, this.options), e.requestOptions));
    const t = (this.options.extraHeaders || []).slice();
    t.push("Contact: " + this.generateContactHeader(this.expires)), t.push("Allow: " + ["ACK", "CANCEL", "INVITE", "MESSAGE", "BYE", "OPTIONS", "INFO", "NOTIFY", "REFER"].toString()), this.request.cseq++, this.request.setHeader("cseq", this.request.cseq + " REGISTER"), this.request.extraHeaders = t, this.waitingToggle(!0);
    const s = this.userAgent.userAgentCore.register(this.request, {
      onAccept: (i) => {
        let r;
        i.message.hasHeader("expires") && (r = Number(i.message.getHeader("expires"))), this._contacts = i.message.getHeaders("contact");
        let n = this._contacts.length;
        if (!n) {
          this.logger.error("No Contact header in response to REGISTER, dropping response."), this.unregistered();
          return;
        }
        let c;
        for (; n--; ) {
          if (c = i.message.parseHeader("contact", n), !c)
            throw new Error("Contact undefined");
          if (this.userAgent.contact.pubGruu && Ge(c.uri, this.userAgent.contact.pubGruu)) {
            r = Number(c.getParam("expires"));
            break;
          }
          if (this.userAgent.configuration.contactName === "") {
            if (c.uri.user === this.userAgent.contact.uri.user) {
              r = Number(c.getParam("expires"));
              break;
            }
          } else if (Ge(c.uri, this.userAgent.contact.uri)) {
            r = Number(c.getParam("expires"));
            break;
          }
          c = void 0;
        }
        if (c === void 0) {
          this.logger.error("No Contact header pointing to us, dropping response"), this.unregistered(), this.waitingToggle(!1);
          return;
        }
        if (r === void 0) {
          this.logger.error("Contact pointing to us is missing expires parameter, dropping response"), this.unregistered(), this.waitingToggle(!1);
          return;
        }
        if (c.hasParam("temp-gruu")) {
          const h = c.getParam("temp-gruu");
          h && (this.userAgent.contact.tempGruu = _.URIParse(h.replace(/"/g, "")));
        }
        if (c.hasParam("pub-gruu")) {
          const h = c.getParam("pub-gruu");
          h && (this.userAgent.contact.pubGruu = _.URIParse(h.replace(/"/g, "")));
        }
        this.registered(r), e.requestDelegate && e.requestDelegate.onAccept && e.requestDelegate.onAccept(i), this.waitingToggle(!1);
      },
      onProgress: (i) => {
        e.requestDelegate && e.requestDelegate.onProgress && e.requestDelegate.onProgress(i);
      },
      onRedirect: (i) => {
        this.logger.error("Redirect received. Not supported."), this.unregistered(), e.requestDelegate && e.requestDelegate.onRedirect && e.requestDelegate.onRedirect(i), this.waitingToggle(!1);
      },
      onReject: (i) => {
        if (i.message.statusCode === 423) {
          if (!i.message.hasHeader("min-expires")) {
            this.logger.error("423 response received for REGISTER without Min-Expires, dropping response"), this.unregistered(), this.waitingToggle(!1);
            return;
          }
          this.expires = Number(i.message.getHeader("min-expires")), this.waitingToggle(!1), this.register();
          return;
        }
        this.logger.warn(`Failed to register, status code ${i.message.statusCode}`);
        let r = NaN;
        if (i.message.statusCode === 500 || i.message.statusCode === 503) {
          const n = i.message.getHeader("retry-after");
          n && (r = Number.parseInt(n, void 0));
        }
        this._retryAfter = isNaN(r) ? void 0 : r, this.unregistered(), e.requestDelegate && e.requestDelegate.onReject && e.requestDelegate.onReject(i), this._retryAfter = void 0, this.waitingToggle(!1);
      },
      onTrying: (i) => {
        e.requestDelegate && e.requestDelegate.onTrying && e.requestDelegate.onTrying(i);
      }
    });
    return Promise.resolve(s);
  }
  /**
   * Sends the REGISTER request with expires equal to zero.
   * @remarks
   * Rejects with `RequestPendingError` if a REGISTER request is already in progress.
   */
  unregister(e = {}) {
    if (this.state === $.Terminated)
      throw this.stateError(), new Error("Registerer terminated. Unable to register.");
    if (this.disposed && this.state !== $.Registered)
      throw this.stateError(), new Error("Registerer disposed. Unable to register.");
    if (this.waiting) {
      this.waitingWarning();
      const i = new Be("REGISTER request already in progress, waiting for final response");
      return Promise.reject(i);
    }
    this._state !== $.Registered && !e.all && this.logger.warn("Not currently registered, but sending an unregister anyway.");
    const t = (e.requestOptions && e.requestOptions.extraHeaders || []).slice();
    this.request.extraHeaders = t, e.all ? (t.push("Contact: *"), t.push("Expires: 0")) : t.push("Contact: " + this.generateContactHeader(0)), this.request.cseq++, this.request.setHeader("cseq", this.request.cseq + " REGISTER"), this.registrationTimer !== void 0 && (clearTimeout(this.registrationTimer), this.registrationTimer = void 0), this.waitingToggle(!0);
    const s = this.userAgent.userAgentCore.register(this.request, {
      onAccept: (i) => {
        this._contacts = i.message.getHeaders("contact"), this.unregistered(), e.requestDelegate && e.requestDelegate.onAccept && e.requestDelegate.onAccept(i), this.waitingToggle(!1);
      },
      onProgress: (i) => {
        e.requestDelegate && e.requestDelegate.onProgress && e.requestDelegate.onProgress(i);
      },
      onRedirect: (i) => {
        this.logger.error("Unregister redirected. Not currently supported."), this.unregistered(), e.requestDelegate && e.requestDelegate.onRedirect && e.requestDelegate.onRedirect(i), this.waitingToggle(!1);
      },
      onReject: (i) => {
        this.logger.error(`Unregister rejected with status code ${i.message.statusCode}`), this.unregistered(), e.requestDelegate && e.requestDelegate.onReject && e.requestDelegate.onReject(i), this.waitingToggle(!1);
      },
      onTrying: (i) => {
        e.requestDelegate && e.requestDelegate.onTrying && e.requestDelegate.onTrying(i);
      }
    });
    return Promise.resolve(s);
  }
  /**
   * Clear registration timers.
   */
  clearTimers() {
    this.registrationTimer !== void 0 && (clearTimeout(this.registrationTimer), this.registrationTimer = void 0), this.registrationExpiredTimer !== void 0 && (clearTimeout(this.registrationExpiredTimer), this.registrationExpiredTimer = void 0);
  }
  /**
   * Generate Contact Header
   */
  generateContactHeader(e) {
    let t = this.userAgent.contact.toString({ register: !0 });
    return this.options.regId && this.options.instanceId && (t += ";reg-id=" + this.options.regId, t += ';+sip.instance="<urn:uuid:' + this.options.instanceId + '>"'), this.options.extraContactHeaderParams && this.options.extraContactHeaderParams.forEach((s) => {
      t += ";" + s;
    }), t += ";expires=" + e, t;
  }
  /**
   * Helper function, called when registered.
   */
  registered(e) {
    this.clearTimers(), this.registrationTimer = setTimeout(() => {
      this.registrationTimer = void 0, this.register();
    }, this.refreshFrequency / 100 * e * 1e3), this.registrationExpiredTimer = setTimeout(() => {
      this.logger.warn("Registration expired"), this.unregistered();
    }, e * 1e3), this._state !== $.Registered && this.stateTransition($.Registered);
  }
  /**
   * Helper function, called when unregistered.
   */
  unregistered() {
    this.clearTimers(), this._state !== $.Unregistered && this.stateTransition($.Unregistered);
  }
  /**
   * Helper function, called when terminated.
   */
  terminated() {
    this.clearTimers(), this._state !== $.Terminated && this.stateTransition($.Terminated);
  }
  /**
   * Transition registration state.
   */
  stateTransition(e) {
    const t = () => {
      throw new Error(`Invalid state transition from ${this._state} to ${e}`);
    };
    switch (this._state) {
      case $.Initial:
        e !== $.Registered && e !== $.Unregistered && e !== $.Terminated && t();
        break;
      case $.Registered:
        e !== $.Unregistered && e !== $.Terminated && t();
        break;
      case $.Unregistered:
        e !== $.Registered && e !== $.Terminated && t();
        break;
      case $.Terminated:
        t();
        break;
      default:
        throw new Error("Unrecognized state.");
    }
    this._state = e, this.logger.log(`Registration transitioned to state ${this._state}`), this._stateEventEmitter.emit(this._state), e === $.Terminated && this.dispose();
  }
  /** True if the registerer is currently waiting for final response to a REGISTER request. */
  get waiting() {
    return this._waiting;
  }
  /** Emits when the registerer waiting state changes. */
  get waitingChange() {
    return this._waitingEventEmitter;
  }
  /**
   * Toggle waiting.
   */
  waitingToggle(e) {
    if (this._waiting === e)
      throw new Error(`Invalid waiting transition from ${this._waiting} to ${e}`);
    this._waiting = e, this.logger.log(`Waiting toggled to ${this._waiting}`), this._waitingEventEmitter.emit(this._waiting);
  }
  /** Hopefully helpful as the standard behavior has been found to be unexpected. */
  waitingWarning() {
    let e = "An attempt was made to send a REGISTER request while a prior one was still in progress.";
    e += " RFC 3261 requires UAs MUST NOT send a new registration until they have received a final response", e += " from the registrar for the previous one or the previous REGISTER request has timed out.", e += " Note that if the transport disconnects, you still must wait for the prior request to time out before", e += " sending a new REGISTER request or alternatively dispose of the current Registerer and create a new Registerer.", this.logger.warn(e);
  }
  /** Hopefully helpful as the standard behavior has been found to be unexpected. */
  stateError() {
    let t = `An attempt was made to send a REGISTER request when the Registerer ${this.state === $.Terminated ? "is in 'Terminated' state" : "has been disposed"}.`;
    t += " The Registerer transitions to 'Terminated' when Registerer.dispose() is called.", t += " Perhaps you called UserAgent.stop() which dipsoses of all Registerers?", this.logger.error(t);
  }
}
X.defaultExpires = 600;
X.defaultRefreshFrequency = 99;
var A;
(function(a) {
  a.Initial = "Initial", a.NotifyWait = "NotifyWait", a.Pending = "Pending", a.Active = "Active", a.Terminated = "Terminated";
})(A = A || (A = {}));
var x;
(function(a) {
  a.Connecting = "Connecting", a.Connected = "Connected", a.Disconnecting = "Disconnecting", a.Disconnected = "Disconnected";
})(x = x || (x = {}));
var q;
(function(a) {
  a.Started = "Started", a.Stopped = "Stopped";
})(q = q || (q = {}));
class k {
  constructor() {
    this._dataLength = 0, this._bufferLength = 0, this._state = new Int32Array(4), this._buffer = new ArrayBuffer(68), this._buffer8 = new Uint8Array(this._buffer, 0, 68), this._buffer32 = new Uint32Array(this._buffer, 0, 17), this.start();
  }
  static hashStr(e, t = !1) {
    return this.onePassHasher.start().appendStr(e).end(t);
  }
  static hashAsciiStr(e, t = !1) {
    return this.onePassHasher.start().appendAsciiStr(e).end(t);
  }
  static _hex(e) {
    const t = k.hexChars, s = k.hexOut;
    let i, r, n, c;
    for (c = 0; c < 4; c += 1)
      for (r = c * 8, i = e[c], n = 0; n < 8; n += 2)
        s[r + 1 + n] = t.charAt(i & 15), i >>>= 4, s[r + 0 + n] = t.charAt(i & 15), i >>>= 4;
    return s.join("");
  }
  static _md5cycle(e, t) {
    let s = e[0], i = e[1], r = e[2], n = e[3];
    s += (i & r | ~i & n) + t[0] - 680876936 | 0, s = (s << 7 | s >>> 25) + i | 0, n += (s & i | ~s & r) + t[1] - 389564586 | 0, n = (n << 12 | n >>> 20) + s | 0, r += (n & s | ~n & i) + t[2] + 606105819 | 0, r = (r << 17 | r >>> 15) + n | 0, i += (r & n | ~r & s) + t[3] - 1044525330 | 0, i = (i << 22 | i >>> 10) + r | 0, s += (i & r | ~i & n) + t[4] - 176418897 | 0, s = (s << 7 | s >>> 25) + i | 0, n += (s & i | ~s & r) + t[5] + 1200080426 | 0, n = (n << 12 | n >>> 20) + s | 0, r += (n & s | ~n & i) + t[6] - 1473231341 | 0, r = (r << 17 | r >>> 15) + n | 0, i += (r & n | ~r & s) + t[7] - 45705983 | 0, i = (i << 22 | i >>> 10) + r | 0, s += (i & r | ~i & n) + t[8] + 1770035416 | 0, s = (s << 7 | s >>> 25) + i | 0, n += (s & i | ~s & r) + t[9] - 1958414417 | 0, n = (n << 12 | n >>> 20) + s | 0, r += (n & s | ~n & i) + t[10] - 42063 | 0, r = (r << 17 | r >>> 15) + n | 0, i += (r & n | ~r & s) + t[11] - 1990404162 | 0, i = (i << 22 | i >>> 10) + r | 0, s += (i & r | ~i & n) + t[12] + 1804603682 | 0, s = (s << 7 | s >>> 25) + i | 0, n += (s & i | ~s & r) + t[13] - 40341101 | 0, n = (n << 12 | n >>> 20) + s | 0, r += (n & s | ~n & i) + t[14] - 1502002290 | 0, r = (r << 17 | r >>> 15) + n | 0, i += (r & n | ~r & s) + t[15] + 1236535329 | 0, i = (i << 22 | i >>> 10) + r | 0, s += (i & n | r & ~n) + t[1] - 165796510 | 0, s = (s << 5 | s >>> 27) + i | 0, n += (s & r | i & ~r) + t[6] - 1069501632 | 0, n = (n << 9 | n >>> 23) + s | 0, r += (n & i | s & ~i) + t[11] + 643717713 | 0, r = (r << 14 | r >>> 18) + n | 0, i += (r & s | n & ~s) + t[0] - 373897302 | 0, i = (i << 20 | i >>> 12) + r | 0, s += (i & n | r & ~n) + t[5] - 701558691 | 0, s = (s << 5 | s >>> 27) + i | 0, n += (s & r | i & ~r) + t[10] + 38016083 | 0, n = (n << 9 | n >>> 23) + s | 0, r += (n & i | s & ~i) + t[15] - 660478335 | 0, r = (r << 14 | r >>> 18) + n | 0, i += (r & s | n & ~s) + t[4] - 405537848 | 0, i = (i << 20 | i >>> 12) + r | 0, s += (i & n | r & ~n) + t[9] + 568446438 | 0, s = (s << 5 | s >>> 27) + i | 0, n += (s & r | i & ~r) + t[14] - 1019803690 | 0, n = (n << 9 | n >>> 23) + s | 0, r += (n & i | s & ~i) + t[3] - 187363961 | 0, r = (r << 14 | r >>> 18) + n | 0, i += (r & s | n & ~s) + t[8] + 1163531501 | 0, i = (i << 20 | i >>> 12) + r | 0, s += (i & n | r & ~n) + t[13] - 1444681467 | 0, s = (s << 5 | s >>> 27) + i | 0, n += (s & r | i & ~r) + t[2] - 51403784 | 0, n = (n << 9 | n >>> 23) + s | 0, r += (n & i | s & ~i) + t[7] + 1735328473 | 0, r = (r << 14 | r >>> 18) + n | 0, i += (r & s | n & ~s) + t[12] - 1926607734 | 0, i = (i << 20 | i >>> 12) + r | 0, s += (i ^ r ^ n) + t[5] - 378558 | 0, s = (s << 4 | s >>> 28) + i | 0, n += (s ^ i ^ r) + t[8] - 2022574463 | 0, n = (n << 11 | n >>> 21) + s | 0, r += (n ^ s ^ i) + t[11] + 1839030562 | 0, r = (r << 16 | r >>> 16) + n | 0, i += (r ^ n ^ s) + t[14] - 35309556 | 0, i = (i << 23 | i >>> 9) + r | 0, s += (i ^ r ^ n) + t[1] - 1530992060 | 0, s = (s << 4 | s >>> 28) + i | 0, n += (s ^ i ^ r) + t[4] + 1272893353 | 0, n = (n << 11 | n >>> 21) + s | 0, r += (n ^ s ^ i) + t[7] - 155497632 | 0, r = (r << 16 | r >>> 16) + n | 0, i += (r ^ n ^ s) + t[10] - 1094730640 | 0, i = (i << 23 | i >>> 9) + r | 0, s += (i ^ r ^ n) + t[13] + 681279174 | 0, s = (s << 4 | s >>> 28) + i | 0, n += (s ^ i ^ r) + t[0] - 358537222 | 0, n = (n << 11 | n >>> 21) + s | 0, r += (n ^ s ^ i) + t[3] - 722521979 | 0, r = (r << 16 | r >>> 16) + n | 0, i += (r ^ n ^ s) + t[6] + 76029189 | 0, i = (i << 23 | i >>> 9) + r | 0, s += (i ^ r ^ n) + t[9] - 640364487 | 0, s = (s << 4 | s >>> 28) + i | 0, n += (s ^ i ^ r) + t[12] - 421815835 | 0, n = (n << 11 | n >>> 21) + s | 0, r += (n ^ s ^ i) + t[15] + 530742520 | 0, r = (r << 16 | r >>> 16) + n | 0, i += (r ^ n ^ s) + t[2] - 995338651 | 0, i = (i << 23 | i >>> 9) + r | 0, s += (r ^ (i | ~n)) + t[0] - 198630844 | 0, s = (s << 6 | s >>> 26) + i | 0, n += (i ^ (s | ~r)) + t[7] + 1126891415 | 0, n = (n << 10 | n >>> 22) + s | 0, r += (s ^ (n | ~i)) + t[14] - 1416354905 | 0, r = (r << 15 | r >>> 17) + n | 0, i += (n ^ (r | ~s)) + t[5] - 57434055 | 0, i = (i << 21 | i >>> 11) + r | 0, s += (r ^ (i | ~n)) + t[12] + 1700485571 | 0, s = (s << 6 | s >>> 26) + i | 0, n += (i ^ (s | ~r)) + t[3] - 1894986606 | 0, n = (n << 10 | n >>> 22) + s | 0, r += (s ^ (n | ~i)) + t[10] - 1051523 | 0, r = (r << 15 | r >>> 17) + n | 0, i += (n ^ (r | ~s)) + t[1] - 2054922799 | 0, i = (i << 21 | i >>> 11) + r | 0, s += (r ^ (i | ~n)) + t[8] + 1873313359 | 0, s = (s << 6 | s >>> 26) + i | 0, n += (i ^ (s | ~r)) + t[15] - 30611744 | 0, n = (n << 10 | n >>> 22) + s | 0, r += (s ^ (n | ~i)) + t[6] - 1560198380 | 0, r = (r << 15 | r >>> 17) + n | 0, i += (n ^ (r | ~s)) + t[13] + 1309151649 | 0, i = (i << 21 | i >>> 11) + r | 0, s += (r ^ (i | ~n)) + t[4] - 145523070 | 0, s = (s << 6 | s >>> 26) + i | 0, n += (i ^ (s | ~r)) + t[11] - 1120210379 | 0, n = (n << 10 | n >>> 22) + s | 0, r += (s ^ (n | ~i)) + t[2] + 718787259 | 0, r = (r << 15 | r >>> 17) + n | 0, i += (n ^ (r | ~s)) + t[9] - 343485551 | 0, i = (i << 21 | i >>> 11) + r | 0, e[0] = s + e[0] | 0, e[1] = i + e[1] | 0, e[2] = r + e[2] | 0, e[3] = n + e[3] | 0;
  }
  start() {
    return this._dataLength = 0, this._bufferLength = 0, this._state.set(k.stateIdentity), this;
  }
  // Char to code point to to array conversion:
  // https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/charCodeAt
  // #Example.3A_Fixing_charCodeAt_to_handle_non-Basic-Multilingual-Plane_characters_if_their_presence_earlier_in_the_string_is_unknown
  appendStr(e) {
    const t = this._buffer8, s = this._buffer32;
    let i = this._bufferLength, r, n;
    for (n = 0; n < e.length; n += 1) {
      if (r = e.charCodeAt(n), r < 128)
        t[i++] = r;
      else if (r < 2048)
        t[i++] = (r >>> 6) + 192, t[i++] = r & 63 | 128;
      else if (r < 55296 || r > 56319)
        t[i++] = (r >>> 12) + 224, t[i++] = r >>> 6 & 63 | 128, t[i++] = r & 63 | 128;
      else {
        if (r = (r - 55296) * 1024 + (e.charCodeAt(++n) - 56320) + 65536, r > 1114111)
          throw new Error("Unicode standard supports code points up to U+10FFFF");
        t[i++] = (r >>> 18) + 240, t[i++] = r >>> 12 & 63 | 128, t[i++] = r >>> 6 & 63 | 128, t[i++] = r & 63 | 128;
      }
      i >= 64 && (this._dataLength += 64, k._md5cycle(this._state, s), i -= 64, s[0] = s[16]);
    }
    return this._bufferLength = i, this;
  }
  appendAsciiStr(e) {
    const t = this._buffer8, s = this._buffer32;
    let i = this._bufferLength, r, n = 0;
    for (; ; ) {
      for (r = Math.min(e.length - n, 64 - i); r--; )
        t[i++] = e.charCodeAt(n++);
      if (i < 64)
        break;
      this._dataLength += 64, k._md5cycle(this._state, s), i = 0;
    }
    return this._bufferLength = i, this;
  }
  appendByteArray(e) {
    const t = this._buffer8, s = this._buffer32;
    let i = this._bufferLength, r, n = 0;
    for (; ; ) {
      for (r = Math.min(e.length - n, 64 - i); r--; )
        t[i++] = e[n++];
      if (i < 64)
        break;
      this._dataLength += 64, k._md5cycle(this._state, s), i = 0;
    }
    return this._bufferLength = i, this;
  }
  getState() {
    const e = this, t = e._state;
    return {
      buffer: String.fromCharCode.apply(null, e._buffer8),
      buflen: e._bufferLength,
      length: e._dataLength,
      state: [t[0], t[1], t[2], t[3]]
    };
  }
  setState(e) {
    const t = e.buffer, s = e.state, i = this._state;
    let r;
    for (this._dataLength = e.length, this._bufferLength = e.buflen, i[0] = s[0], i[1] = s[1], i[2] = s[2], i[3] = s[3], r = 0; r < t.length; r += 1)
      this._buffer8[r] = t.charCodeAt(r);
  }
  end(e = !1) {
    const t = this._bufferLength, s = this._buffer8, i = this._buffer32, r = (t >> 2) + 1;
    let n;
    if (this._dataLength += t, s[t] = 128, s[t + 1] = s[t + 2] = s[t + 3] = 0, i.set(k.buffer32Identity.subarray(r), r), t > 55 && (k._md5cycle(this._state, i), i.set(k.buffer32Identity)), n = this._dataLength * 8, n <= 4294967295)
      i[14] = n;
    else {
      const c = n.toString(16).match(/(.*?)(.{0,8})$/);
      if (c === null)
        return;
      const h = parseInt(c[2], 16), u = parseInt(c[1], 16) || 0;
      i[14] = h, i[15] = u;
    }
    return k._md5cycle(this._state, i), e ? this._state : k._hex(this._state);
  }
}
k.stateIdentity = new Int32Array([1732584193, -271733879, -1732584194, 271733878]);
k.buffer32Identity = new Int32Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
k.hexChars = "0123456789abcdef";
k.hexOut = [];
k.onePassHasher = new k();
k.hashStr("hello") !== "5d41402abc4b2a76b9719d911017c592" && console.error("Md5 self test failed.");
function re(a) {
  return k.hashStr(a);
}
class It {
  /**
   * Constructor.
   * @param loggerFactory - LoggerFactory.
   * @param username - Username.
   * @param password - Password.
   */
  constructor(e, t, s, i) {
    this.logger = e.getLogger("sipjs.digestauthentication"), this.username = s, this.password = i, this.ha1 = t, this.nc = 0, this.ncHex = "00000000";
  }
  /**
   * Performs Digest authentication given a SIP request and the challenge
   * received in a response to that request.
   * @param request -
   * @param challenge -
   * @returns true if credentials were successfully generated, false otherwise.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  authenticate(e, t, s) {
    if (this.algorithm = t.algorithm, this.realm = t.realm, this.nonce = t.nonce, this.opaque = t.opaque, this.stale = t.stale, this.algorithm) {
      if (this.algorithm !== "MD5")
        return this.logger.warn("challenge with Digest algorithm different than 'MD5', authentication aborted"), !1;
    } else
      this.algorithm = "MD5";
    if (!this.realm)
      return this.logger.warn("challenge without Digest realm, authentication aborted"), !1;
    if (!this.nonce)
      return this.logger.warn("challenge without Digest nonce, authentication aborted"), !1;
    if (t.qop)
      if (t.qop.indexOf("auth") > -1)
        this.qop = "auth";
      else if (t.qop.indexOf("auth-int") > -1)
        this.qop = "auth-int";
      else
        return this.logger.warn("challenge without Digest qop different than 'auth' or 'auth-int', authentication aborted"), !1;
    else
      this.qop = void 0;
    return this.method = e.method, this.uri = e.ruri, this.cnonce = de(12), this.nc += 1, this.updateNcHex(), this.nc === 4294967296 && (this.nc = 1, this.ncHex = "00000001"), this.calculateResponse(s), !0;
  }
  /**
   * Return the Proxy-Authorization or WWW-Authorization header value.
   */
  toString() {
    const e = [];
    if (!this.response)
      throw new Error("response field does not exist, cannot generate Authorization header");
    return e.push("algorithm=" + this.algorithm), e.push('username="' + this.username + '"'), e.push('realm="' + this.realm + '"'), e.push('nonce="' + this.nonce + '"'), e.push('uri="' + this.uri + '"'), e.push('response="' + this.response + '"'), this.opaque && e.push('opaque="' + this.opaque + '"'), this.qop && (e.push("qop=" + this.qop), e.push('cnonce="' + this.cnonce + '"'), e.push("nc=" + this.ncHex)), "Digest " + e.join(", ");
  }
  /**
   * Generate the 'nc' value as required by Digest in this.ncHex by reading this.nc.
   */
  updateNcHex() {
    const e = Number(this.nc).toString(16);
    this.ncHex = "00000000".substr(0, 8 - e.length) + e;
  }
  /**
   * Generate Digest 'response' value.
   */
  calculateResponse(e) {
    let t, s;
    t = this.ha1, (t === "" || t === void 0) && (t = re(this.username + ":" + this.realm + ":" + this.password)), this.qop === "auth" ? (s = re(this.method + ":" + this.uri), this.response = re(t + ":" + this.nonce + ":" + this.ncHex + ":" + this.cnonce + ":auth:" + s)) : this.qop === "auth-int" ? (s = re(this.method + ":" + this.uri + ":" + re(e || "")), this.response = re(t + ":" + this.nonce + ":" + this.ncHex + ":" + this.cnonce + ":auth-int:" + s)) : this.qop === void 0 && (s = re(this.method + ":" + this.uri), this.response = re(t + ":" + this.nonce + ":" + s));
  }
}
var F;
(function(a) {
  a[a.error = 0] = "error", a[a.warn = 1] = "warn", a[a.log = 2] = "log", a[a.debug = 3] = "debug";
})(F = F || (F = {}));
class We {
  constructor(e, t, s) {
    this.logger = e, this.category = t, this.label = s;
  }
  error(e) {
    this.genericLog(F.error, e);
  }
  warn(e) {
    this.genericLog(F.warn, e);
  }
  log(e) {
    this.genericLog(F.log, e);
  }
  debug(e) {
    this.genericLog(F.debug, e);
  }
  genericLog(e, t) {
    this.logger.genericLog(e, this.category, this.label, t);
  }
  get level() {
    return this.logger.level;
  }
  set level(e) {
    this.logger.level = e;
  }
}
class St {
  constructor() {
    this.builtinEnabled = !0, this._level = F.log, this.loggers = {}, this.logger = this.getLogger("sip:loggerfactory");
  }
  get level() {
    return this._level;
  }
  set level(e) {
    e >= 0 && e <= 3 ? this._level = e : e > 3 ? this._level = 3 : F.hasOwnProperty(e) ? this._level = e : this.logger.error("invalid 'level' parameter value: " + JSON.stringify(e));
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  get connector() {
    return this._connector;
  }
  set connector(e) {
    e ? typeof e == "function" ? this._connector = e : this.logger.error("invalid 'connector' parameter value: " + JSON.stringify(e)) : this._connector = void 0;
  }
  getLogger(e, t) {
    if (t && this.level === 3)
      return new We(this, e, t);
    if (this.loggers[e])
      return this.loggers[e];
    {
      const s = new We(this, e);
      return this.loggers[e] = s, s;
    }
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  genericLog(e, t, s, i) {
    this.level >= e && this.builtinEnabled && this.print(e, t, s, i), this.connector && this.connector(F[e], t, s, i);
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  print(e, t, s, i) {
    if (typeof i == "string") {
      const r = [/* @__PURE__ */ new Date(), t];
      s && r.push(s), i = r.concat(i).join(" | ");
    }
    switch (e) {
      case F.error:
        console.error(i);
        break;
      case F.warn:
        console.warn(i);
        break;
      case F.log:
        console.log(i);
        break;
      case F.debug:
        console.debug(i);
        break;
    }
  }
}
var Ie;
(function(a) {
  function e(i, r) {
    let n = r, c = 0, h = 0;
    if (i.substring(n, n + 2).match(/(^\r\n)/))
      return -2;
    for (; c === 0; ) {
      if (h = i.indexOf(`\r
`, n), h === -1)
        return h;
      !i.substring(h + 2, h + 4).match(/(^\r\n)/) && i.charAt(h + 2).match(/(^\s+)/) ? n = h + 2 : c = h;
    }
    return c;
  }
  a.getHeader = e;
  function t(i, r, n, c) {
    const h = r.indexOf(":", n), u = r.substring(n, h).trim(), d = r.substring(h + 1, c).trim();
    let g;
    switch (u.toLowerCase()) {
      case "via":
      case "v":
        i.addHeader("via", d), i.getHeaders("via").length === 1 ? (g = i.parseHeader("Via"), g && (i.via = g, i.viaBranch = g.branch)) : g = 0;
        break;
      case "from":
      case "f":
        i.setHeader("from", d), g = i.parseHeader("from"), g && (i.from = g, i.fromTag = g.getParam("tag"));
        break;
      case "to":
      case "t":
        i.setHeader("to", d), g = i.parseHeader("to"), g && (i.to = g, i.toTag = g.getParam("tag"));
        break;
      case "record-route":
        if (g = _.parse(d, "Record_Route"), g === -1) {
          g = void 0;
          break;
        }
        if (!(g instanceof Array)) {
          g = void 0;
          break;
        }
        g.forEach((E) => {
          i.addHeader("record-route", d.substring(E.position, E.offset)), i.headers["Record-Route"][i.getHeaders("record-route").length - 1].parsed = E.parsed;
        });
        break;
      case "call-id":
      case "i":
        i.setHeader("call-id", d), g = i.parseHeader("call-id"), g && (i.callId = d);
        break;
      case "contact":
      case "m":
        if (g = _.parse(d, "Contact"), g === -1) {
          g = void 0;
          break;
        }
        if (!(g instanceof Array)) {
          g = void 0;
          break;
        }
        g.forEach((E) => {
          i.addHeader("contact", d.substring(E.position, E.offset)), i.headers.Contact[i.getHeaders("contact").length - 1].parsed = E.parsed;
        });
        break;
      case "content-length":
      case "l":
        i.setHeader("content-length", d), g = i.parseHeader("content-length");
        break;
      case "content-type":
      case "c":
        i.setHeader("content-type", d), g = i.parseHeader("content-type");
        break;
      case "cseq":
        i.setHeader("cseq", d), g = i.parseHeader("cseq"), g && (i.cseq = g.value), i instanceof he && (i.method = g.method);
        break;
      case "max-forwards":
        i.setHeader("max-forwards", d), g = i.parseHeader("max-forwards");
        break;
      case "www-authenticate":
        i.setHeader("www-authenticate", d), g = i.parseHeader("www-authenticate");
        break;
      case "proxy-authenticate":
        i.setHeader("proxy-authenticate", d), g = i.parseHeader("proxy-authenticate");
        break;
      case "refer-to":
      case "r":
        i.setHeader("refer-to", d), g = i.parseHeader("refer-to"), g && (i.referTo = g);
        break;
      default:
        i.addHeader(u.toLowerCase(), d), g = 0;
    }
    return g === void 0 ? {
      error: "error parsing header '" + u + "'"
    } : !0;
  }
  a.parseHeader = t;
  function s(i, r) {
    let n = 0, c = i.indexOf(`\r
`);
    if (c === -1) {
      r.warn("no CRLF found, not a SIP message, discarded");
      return;
    }
    const h = i.substring(0, c), u = _.parse(h, "Request_Response");
    let d;
    if (u === -1) {
      r.warn('error parsing first line of SIP message: "' + h + '"');
      return;
    } else u.status_code ? (d = new he(), d.statusCode = u.status_code, d.reasonPhrase = u.reason_phrase) : (d = new me(), d.method = u.method, d.ruri = u.uri);
    d.data = i, n = c + 2;
    let g;
    for (; ; ) {
      if (c = e(i, n), c === -2) {
        g = n + 2;
        break;
      } else if (c === -1) {
        r.error("malformed message");
        return;
      }
      const E = t(d, i, n, c);
      if (E && E !== !0) {
        r.error(E.error);
        return;
      }
      n = c + 2;
    }
    return d.hasHeader("content-length") ? d.body = i.substr(g, Number(d.getHeader("content-length"))) : d.body = i.substring(g), d;
  }
  a.parseMessage = s;
})(Ie = Ie || (Ie = {}));
function rt(a, e) {
  if (e.statusCode < 100 || e.statusCode > 699)
    throw new TypeError("Invalid statusCode: " + e.statusCode);
  const s = e.reasonPhrase ? e.reasonPhrase : De(e.statusCode);
  let i = "SIP/2.0 " + e.statusCode + " " + s + `\r
`;
  e.statusCode >= 100 && e.statusCode < 200, e.statusCode;
  const r = "From: " + a.getHeader("From") + `\r
`, n = "Call-ID: " + a.callId + `\r
`, c = "CSeq: " + a.cseq + " " + a.method + `\r
`, h = a.getHeaders("via").reduce((S, D) => S + "Via: " + D + `\r
`, "");
  let u = "To: " + a.getHeader("to");
  if (e.statusCode > 100 && !a.parseHeader("to").hasParam("tag")) {
    let S = e.toTag;
    S || (S = He()), u += ";tag=" + S;
  }
  u += `\r
`;
  let d = "";
  e.supported && (d = "Supported: " + e.supported.join(", ") + `\r
`);
  let g = "";
  e.userAgent && (g = "User-Agent: " + e.userAgent + `\r
`);
  let E = "";
  return e.extraHeaders && (E = e.extraHeaders.reduce((S, D) => S + D.trim() + `\r
`, "")), i += h, i += r, i += u, i += c, i += n, i += d, i += g, i += E, e.body ? (i += "Content-Type: " + e.body.contentType + `\r
`, i += "Content-Length: " + be(e.body.content) + `\r
\r
`, i += e.body.content) : i += `Content-Length: 0\r
\r
`, { message: i };
}
class Ne extends ue {
  constructor(e) {
    super(e || "Unspecified transport error.");
  }
}
class nt {
  constructor(e, t, s, i, r) {
    this._transport = e, this._user = t, this._id = s, this._state = i, this.listeners = new Array(), this.logger = t.loggerFactory.getLogger(r, s), this.logger.debug(`Constructing ${this.typeToString()} with id ${this.id}.`);
  }
  /**
   * Destructor.
   * Once the transaction is in the "terminated" state, it is destroyed
   * immediately and there is no need to call `dispose`. However, if a
   * transaction needs to be ended prematurely, the transaction user may
   * do so by calling this method (for example, perhaps the UA is shutting down).
   * No state transition will occur upon calling this method, all outstanding
   * transmission timers will be cancelled, and use of the transaction after
   * calling `dispose` is undefined.
   */
  dispose() {
    this.logger.debug(`Destroyed ${this.typeToString()} with id ${this.id}.`);
  }
  /** Transaction id. */
  get id() {
    return this._id;
  }
  /** Transaction kind. Deprecated. */
  get kind() {
    throw new Error("Invalid kind.");
  }
  /** Transaction state. */
  get state() {
    return this._state;
  }
  /** Transaction transport. */
  get transport() {
    return this._transport;
  }
  /**
   * Sets up a function that will be called whenever the transaction state changes.
   * @param listener - Callback function.
   * @param options - An options object that specifies characteristics about the listener.
   *                  If once true, indicates that the listener should be invoked at most once after being added.
   *                  If once true, the listener would be automatically removed when invoked.
   */
  addStateChangeListener(e, t) {
    const s = () => {
      this.removeStateChangeListener(s), e();
    };
    (t == null ? void 0 : t.once) === !0 ? this.listeners.push(s) : this.listeners.push(e);
  }
  /**
   * This is currently public so tests may spy on it.
   * @internal
   */
  notifyStateChangeListeners() {
    this.listeners.slice().forEach((e) => e());
  }
  /**
   * Removes a listener previously registered with addStateListener.
   * @param listener - Callback function.
   */
  removeStateChangeListener(e) {
    this.listeners = this.listeners.filter((t) => t !== e);
  }
  logTransportError(e, t) {
    this.logger.error(e.message), this.logger.error(`Transport error occurred in ${this.typeToString()} with id ${this.id}.`), this.logger.error(t);
  }
  /**
   * Pass message to transport for transmission. If transport fails,
   * the transaction user is notified by callback to onTransportError().
   * @returns
   * Rejects with `TransportError` if transport fails.
   */
  send(e) {
    return this.transport.send(e).catch((t) => {
      if (t instanceof Ne)
        throw this.onTransportError(t), t;
      let s;
      throw t && typeof t.message == "string" ? s = new Ne(t.message) : s = new Ne(), this.onTransportError(s), s;
    });
  }
  setState(e) {
    this.logger.debug(`State change to "${e}" on ${this.typeToString()} with id ${this.id}.`), this._state = e, this._user.onStateChange && this._user.onStateChange(e), this.notifyStateChangeListeners();
  }
  typeToString() {
    return "UnknownType";
  }
}
class at extends nt {
  constructor(e, t, s, i, r) {
    super(t, s, e.viaBranch, i, r), this._request = e, this.user = s;
  }
  /** The incoming request the transaction handling. */
  get request() {
    return this._request;
  }
}
var p;
(function(a) {
  a.Accepted = "Accepted", a.Calling = "Calling", a.Completed = "Completed", a.Confirmed = "Confirmed", a.Proceeding = "Proceeding", a.Terminated = "Terminated", a.Trying = "Trying";
})(p = p || (p = {}));
class L extends at {
  /**
   * Constructor.
   * Upon construction, a "100 Trying" reply will be immediately sent.
   * After construction the transaction will be in the "proceeding" state and the transaction
   * `id` will equal the branch parameter set in the Via header of the incoming request.
   * https://tools.ietf.org/html/rfc3261#section-17.2.1
   * @param request - Incoming INVITE request from the transport.
   * @param transport - The transport.
   * @param user - The transaction user.
   */
  constructor(e, t, s) {
    super(e, t, s, p.Proceeding, "sip.transaction.ist");
  }
  /**
   * Destructor.
   */
  dispose() {
    this.stopProgressExtensionTimer(), this.H && (clearTimeout(this.H), this.H = void 0), this.I && (clearTimeout(this.I), this.I = void 0), this.L && (clearTimeout(this.L), this.L = void 0), super.dispose();
  }
  /** Transaction kind. Deprecated. */
  get kind() {
    return "ist";
  }
  /**
   * Receive requests from transport matching this transaction.
   * @param request - Request matching this transaction.
   */
  receiveRequest(e) {
    switch (this.state) {
      case p.Proceeding:
        if (e.method === y.INVITE) {
          this.lastProvisionalResponse && this.send(this.lastProvisionalResponse).catch((s) => {
            this.logTransportError(s, "Failed to send retransmission of provisional response.");
          });
          return;
        }
        break;
      case p.Accepted:
        if (e.method === y.INVITE)
          return;
        break;
      case p.Completed:
        if (e.method === y.INVITE) {
          if (!this.lastFinalResponse)
            throw new Error("Last final response undefined.");
          this.send(this.lastFinalResponse).catch((s) => {
            this.logTransportError(s, "Failed to send retransmission of final response.");
          });
          return;
        }
        if (e.method === y.ACK) {
          this.stateTransition(p.Confirmed);
          return;
        }
        break;
      case p.Confirmed:
        if (e.method === y.INVITE || e.method === y.ACK)
          return;
        break;
      case p.Terminated:
        if (e.method === y.INVITE || e.method === y.ACK)
          return;
        break;
      default:
        throw new Error(`Invalid state ${this.state}`);
    }
    const t = `INVITE server transaction received unexpected ${e.method} request while in state ${this.state}.`;
    this.logger.warn(t);
  }
  /**
   * Receive responses from TU for this transaction.
   * @param statusCode - Status code of response.
   * @param response - Response.
   */
  receiveResponse(e, t) {
    if (e < 100 || e > 699)
      throw new Error(`Invalid status code ${e}`);
    switch (this.state) {
      case p.Proceeding:
        if (e >= 100 && e <= 199) {
          this.lastProvisionalResponse = t, e > 100 && this.startProgressExtensionTimer(), this.send(t).catch((i) => {
            this.logTransportError(i, "Failed to send 1xx response.");
          });
          return;
        }
        if (e >= 200 && e <= 299) {
          this.lastFinalResponse = t, this.stateTransition(p.Accepted), this.send(t).catch((i) => {
            this.logTransportError(i, "Failed to send 2xx response.");
          });
          return;
        }
        if (e >= 300 && e <= 699) {
          this.lastFinalResponse = t, this.stateTransition(p.Completed), this.send(t).catch((i) => {
            this.logTransportError(i, "Failed to send non-2xx final response.");
          });
          return;
        }
        break;
      case p.Accepted:
        if (e >= 200 && e <= 299) {
          this.send(t).catch((i) => {
            this.logTransportError(i, "Failed to send 2xx response.");
          });
          return;
        }
        break;
      case p.Completed:
        break;
      case p.Confirmed:
        break;
      case p.Terminated:
        break;
      default:
        throw new Error(`Invalid state ${this.state}`);
    }
    const s = `INVITE server transaction received unexpected ${e} response from TU while in state ${this.state}.`;
    throw this.logger.error(s), new Error(s);
  }
  /**
   * Retransmit the last 2xx response. This is a noop if not in the "accepted" state.
   */
  retransmitAcceptedResponse() {
    this.state === p.Accepted && this.lastFinalResponse && this.send(this.lastFinalResponse).catch((e) => {
      this.logTransportError(e, "Failed to send 2xx response.");
    });
  }
  /**
   * First, the procedures in [4] are followed, which attempt to deliver the response to a backup.
   * If those should all fail, based on the definition of failure in [4], the server transaction SHOULD
   * inform the TU that a failure has occurred, and MUST remain in the current state.
   * https://tools.ietf.org/html/rfc6026#section-8.8
   */
  onTransportError(e) {
    this.user.onTransportError && this.user.onTransportError(e);
  }
  /** For logging. */
  typeToString() {
    return "INVITE server transaction";
  }
  /**
   * Execute a state transition.
   * @param newState - New state.
   */
  stateTransition(e) {
    const t = () => {
      throw new Error(`Invalid state transition from ${this.state} to ${e}`);
    };
    switch (e) {
      case p.Proceeding:
        t();
        break;
      case p.Accepted:
      case p.Completed:
        this.state !== p.Proceeding && t();
        break;
      case p.Confirmed:
        this.state !== p.Completed && t();
        break;
      case p.Terminated:
        this.state !== p.Accepted && this.state !== p.Completed && this.state !== p.Confirmed && t();
        break;
      default:
        t();
    }
    this.stopProgressExtensionTimer(), e === p.Accepted && (this.L = setTimeout(() => this.timerL(), N.TIMER_L)), e === p.Completed && (this.H = setTimeout(() => this.timerH(), N.TIMER_H)), e === p.Confirmed && (this.I = setTimeout(() => this.timerI(), N.TIMER_I)), e === p.Terminated && this.dispose(), this.setState(e);
  }
  /**
   * FIXME: UAS Provisional Retransmission Timer. See RFC 3261 Section 13.3.1.1
   * This is in the wrong place. This is not a transaction level thing. It's a UAS level thing.
   */
  startProgressExtensionTimer() {
    this.progressExtensionTimer === void 0 && (this.progressExtensionTimer = setInterval(() => {
      if (this.logger.debug(`Progress extension timer expired for INVITE server transaction ${this.id}.`), !this.lastProvisionalResponse)
        throw new Error("Last provisional response undefined.");
      this.send(this.lastProvisionalResponse).catch((e) => {
        this.logTransportError(e, "Failed to send retransmission of provisional response.");
      });
    }, N.PROVISIONAL_RESPONSE_INTERVAL));
  }
  /**
   * FIXME: UAS Provisional Retransmission Timer id. See RFC 3261 Section 13.3.1.1
   * This is in the wrong place. This is not a transaction level thing. It's a UAS level thing.
   */
  stopProgressExtensionTimer() {
    this.progressExtensionTimer !== void 0 && (clearInterval(this.progressExtensionTimer), this.progressExtensionTimer = void 0);
  }
  /**
   * While in the "Proceeding" state, if the TU passes a response with status code
   * from 300 to 699 to the server transaction, the response MUST be passed to the
   * transport layer for transmission, and the state machine MUST enter the "Completed" state.
   * For unreliable transports, timer G is set to fire in T1 seconds, and is not set to fire for
   * reliable transports. If timer G fires, the response is passed to the transport layer once
   * more for retransmission, and timer G is set to fire in MIN(2*T1, T2) seconds. From then on,
   * when timer G fires, the response is passed to the transport again for transmission, and
   * timer G is reset with a value that doubles, unless that value exceeds T2, in which case
   * it is reset with the value of T2.
   * https://tools.ietf.org/html/rfc3261#section-17.2.1
   */
  timerG() {
  }
  /**
   * If timer H fires while in the "Completed" state, it implies that the ACK was never received.
   * In this case, the server transaction MUST transition to the "Terminated" state, and MUST
   * indicate to the TU that a transaction failure has occurred.
   * https://tools.ietf.org/html/rfc3261#section-17.2.1
   */
  timerH() {
    this.logger.debug(`Timer H expired for INVITE server transaction ${this.id}.`), this.state === p.Completed && (this.logger.warn("ACK to negative final response was never received, terminating transaction."), this.stateTransition(p.Terminated));
  }
  /**
   * Once timer I fires, the server MUST transition to the "Terminated" state.
   * https://tools.ietf.org/html/rfc3261#section-17.2.1
   */
  timerI() {
    this.logger.debug(`Timer I expired for INVITE server transaction ${this.id}.`), this.stateTransition(p.Terminated);
  }
  /**
   * When Timer L fires and the state machine is in the "Accepted" state, the machine MUST
   * transition to the "Terminated" state. Once the transaction is in the "Terminated" state,
   * it MUST be destroyed immediately. Timer L reflects the amount of time the server
   * transaction could receive 2xx responses for retransmission from the
   * TU while it is waiting to receive an ACK.
   * https://tools.ietf.org/html/rfc6026#section-7.1
   * https://tools.ietf.org/html/rfc6026#section-8.7
   */
  timerL() {
    this.logger.debug(`Timer L expired for INVITE server transaction ${this.id}.`), this.state === p.Accepted && this.stateTransition(p.Terminated);
  }
}
class Pe extends nt {
  constructor(e, t, s, i, r) {
    super(t, s, Pe.makeId(e), i, r), this._request = e, this.user = s, e.setViaHeader(this.id, t.protocol);
  }
  static makeId(e) {
    if (e.method === "CANCEL") {
      if (!e.branch)
        throw new Error("Outgoing CANCEL request without a branch.");
      return e.branch;
    } else
      return "z9hG4bK" + Math.floor(Math.random() * 1e7);
  }
  /** The outgoing request the transaction handling. */
  get request() {
    return this._request;
  }
  /**
   * A 408 to non-INVITE will always arrive too late to be useful ([3]),
   * The client already has full knowledge of the timeout. The only
   * information this message would convey is whether or not the server
   * believed the transaction timed out. However, with the current design
   * of the NIT, a client cannot do anything with this knowledge. Thus,
   * the 408 is simply wasting network resources and contributes to the
   * response bombardment illustrated in [3].
   * https://tools.ietf.org/html/rfc4320#section-4.1
   */
  onRequestTimeout() {
    this.user.onRequestTimeout && this.user.onRequestTimeout();
  }
}
class V extends Pe {
  /**
   * Constructor
   * Upon construction, the outgoing request's Via header is updated by calling `setViaHeader`.
   * Then `toString` is called on the outgoing request and the message is sent via the transport.
   * After construction the transaction will be in the "calling" state and the transaction id
   * will equal the branch parameter set in the Via header of the outgoing request.
   * https://tools.ietf.org/html/rfc3261#section-17.1.2
   * @param request - The outgoing Non-INVITE request.
   * @param transport - The transport.
   * @param user - The transaction user.
   */
  constructor(e, t, s) {
    super(e, t, s, p.Trying, "sip.transaction.nict"), this.F = setTimeout(() => this.timerF(), N.TIMER_F), this.send(e.toString()).catch((i) => {
      this.logTransportError(i, "Failed to send initial outgoing request.");
    });
  }
  /**
   * Destructor.
   */
  dispose() {
    this.F && (clearTimeout(this.F), this.F = void 0), this.K && (clearTimeout(this.K), this.K = void 0), super.dispose();
  }
  /** Transaction kind. Deprecated. */
  get kind() {
    return "nict";
  }
  /**
   * Handler for incoming responses from the transport which match this transaction.
   * @param response - The incoming response.
   */
  receiveResponse(e) {
    const t = e.statusCode;
    if (!t || t < 100 || t > 699)
      throw new Error(`Invalid status code ${t}`);
    switch (this.state) {
      case p.Trying:
        if (t >= 100 && t <= 199) {
          this.stateTransition(p.Proceeding), this.user.receiveResponse && this.user.receiveResponse(e);
          return;
        }
        if (t >= 200 && t <= 699) {
          if (this.stateTransition(p.Completed), t === 408) {
            this.onRequestTimeout();
            return;
          }
          this.user.receiveResponse && this.user.receiveResponse(e);
          return;
        }
        break;
      case p.Proceeding:
        if (t >= 100 && t <= 199 && this.user.receiveResponse)
          return this.user.receiveResponse(e);
        if (t >= 200 && t <= 699) {
          if (this.stateTransition(p.Completed), t === 408) {
            this.onRequestTimeout();
            return;
          }
          this.user.receiveResponse && this.user.receiveResponse(e);
          return;
        }
        break;
      case p.Completed:
        return;
      case p.Terminated:
        return;
      default:
        throw new Error(`Invalid state ${this.state}`);
    }
    const s = `Non-INVITE client transaction received unexpected ${t} response while in state ${this.state}.`;
    this.logger.warn(s);
  }
  /**
   * The client transaction SHOULD inform the TU that a transport failure has occurred,
   * and the client transaction SHOULD transition directly to the "Terminated" state.
   * The TU will handle the fail over mechanisms described in [4].
   * https://tools.ietf.org/html/rfc3261#section-17.1.4
   * @param error - Transport error
   */
  onTransportError(e) {
    this.user.onTransportError && this.user.onTransportError(e), this.stateTransition(p.Terminated, !0);
  }
  /** For logging. */
  typeToString() {
    return "non-INVITE client transaction";
  }
  /**
   * Execute a state transition.
   * @param newState - New state.
   */
  stateTransition(e, t = !1) {
    const s = () => {
      throw new Error(`Invalid state transition from ${this.state} to ${e}`);
    };
    switch (e) {
      case p.Trying:
        s();
        break;
      case p.Proceeding:
        this.state !== p.Trying && s();
        break;
      case p.Completed:
        this.state !== p.Trying && this.state !== p.Proceeding && s();
        break;
      case p.Terminated:
        this.state !== p.Trying && this.state !== p.Proceeding && this.state !== p.Completed && (t || s());
        break;
      default:
        s();
    }
    e === p.Completed && (this.F && (clearTimeout(this.F), this.F = void 0), this.K = setTimeout(() => this.timerK(), N.TIMER_K)), e === p.Terminated && this.dispose(), this.setState(e);
  }
  /**
   * If Timer F fires while the client transaction is still in the
   * "Trying" state, the client transaction SHOULD inform the TU about the
   * timeout, and then it SHOULD enter the "Terminated" state.
   * If timer F fires while in the "Proceeding" state, the TU MUST be informed of
   * a timeout, and the client transaction MUST transition to the terminated state.
   * https://tools.ietf.org/html/rfc3261#section-17.1.2.2
   */
  timerF() {
    this.logger.debug(`Timer F expired for non-INVITE client transaction ${this.id}.`), (this.state === p.Trying || this.state === p.Proceeding) && (this.onRequestTimeout(), this.stateTransition(p.Terminated));
  }
  /**
   * If Timer K fires while in this (COMPLETED) state, the client transaction
   * MUST transition to the "Terminated" state.
   * https://tools.ietf.org/html/rfc3261#section-17.1.2.2
   */
  timerK() {
    this.state === p.Completed && this.stateTransition(p.Terminated);
  }
}
class we {
  /**
   * Dialog constructor.
   * @param core - User agent core.
   * @param dialogState - Initial dialog state.
   */
  constructor(e, t) {
    this.core = e, this.dialogState = t, this.core.dialogs.set(this.id, this);
  }
  /**
   * When a UAC receives a response that establishes a dialog, it
   * constructs the state of the dialog.  This state MUST be maintained
   * for the duration of the dialog.
   * https://tools.ietf.org/html/rfc3261#section-12.1.2
   * @param outgoingRequestMessage - Outgoing request message for dialog.
   * @param incomingResponseMessage - Incoming response message creating dialog.
   */
  static initialDialogStateForUserAgentClient(e, t) {
    const i = t.getHeaders("record-route").reverse(), r = t.parseHeader("contact");
    if (!r)
      throw new Error("Contact undefined.");
    if (!(r instanceof U))
      throw new Error("Contact not instance of NameAddrHeader.");
    const n = r.uri, c = e.cseq, h = void 0, u = e.callId, d = e.fromTag, g = t.toTag;
    if (!u)
      throw new Error("Call id undefined.");
    if (!d)
      throw new Error("From tag undefined.");
    if (!g)
      throw new Error("To tag undefined.");
    if (!e.from)
      throw new Error("From undefined.");
    if (!e.to)
      throw new Error("To undefined.");
    const E = e.from.uri, S = e.to.uri;
    if (!t.statusCode)
      throw new Error("Incoming response status code undefined.");
    const D = t.statusCode < 200;
    return {
      id: u + d + g,
      early: D,
      callId: u,
      localTag: d,
      remoteTag: g,
      localSequenceNumber: c,
      remoteSequenceNumber: h,
      localURI: E,
      remoteURI: S,
      remoteTarget: n,
      routeSet: i,
      secure: !1
    };
  }
  /**
   * The UAS then constructs the state of the dialog.  This state MUST be
   * maintained for the duration of the dialog.
   * https://tools.ietf.org/html/rfc3261#section-12.1.1
   * @param incomingRequestMessage - Incoming request message creating dialog.
   * @param toTag - Tag in the To field in the response to the incoming request.
   */
  static initialDialogStateForUserAgentServer(e, t, s = !1) {
    const r = e.getHeaders("record-route"), n = e.parseHeader("contact");
    if (!n)
      throw new Error("Contact undefined.");
    if (!(n instanceof U))
      throw new Error("Contact not instance of NameAddrHeader.");
    const c = n.uri, h = e.cseq, u = void 0, d = e.callId, g = t, E = e.fromTag, S = e.from.uri, D = e.to.uri;
    return {
      id: d + g + E,
      early: s,
      callId: d,
      localTag: g,
      remoteTag: E,
      localSequenceNumber: u,
      remoteSequenceNumber: h,
      localURI: D,
      remoteURI: S,
      remoteTarget: c,
      routeSet: r,
      secure: !1
    };
  }
  /** Destructor. */
  dispose() {
    this.core.dialogs.delete(this.id);
  }
  /**
   * A dialog is identified at each UA with a dialog ID, which consists of
   * a Call-ID value, a local tag and a remote tag.  The dialog ID at each
   * UA involved in the dialog is not the same.  Specifically, the local
   * tag at one UA is identical to the remote tag at the peer UA.  The
   * tags are opaque tokens that facilitate the generation of unique
   * dialog IDs.
   * https://tools.ietf.org/html/rfc3261#section-12
   */
  get id() {
    return this.dialogState.id;
  }
  /**
   * A dialog can also be in the "early" state, which occurs when it is
   * created with a provisional response, and then it transition to the
   * "confirmed" state when a 2xx final response received or is sent.
   *
   * Note: RFC 3261 is concise on when a dialog is "confirmed", but it
   * can be a point of confusion if an INVITE dialog is "confirmed" after
   * a 2xx is sent or after receiving the ACK for the 2xx response.
   * With careful reading it can be inferred a dialog is always is
   * "confirmed" when the 2xx is sent (regardless of type of dialog).
   * However a INVITE dialog does have additional considerations
   * when it is confirmed but an ACK has not yet been received (in
   * particular with regard to a callee sending BYE requests).
   */
  get early() {
    return this.dialogState.early;
  }
  /** Call identifier component of the dialog id. */
  get callId() {
    return this.dialogState.callId;
  }
  /** Local tag component of the dialog id. */
  get localTag() {
    return this.dialogState.localTag;
  }
  /** Remote tag component of the dialog id. */
  get remoteTag() {
    return this.dialogState.remoteTag;
  }
  /** Local sequence number (used to order requests from the UA to its peer). */
  get localSequenceNumber() {
    return this.dialogState.localSequenceNumber;
  }
  /** Remote sequence number (used to order requests from its peer to the UA). */
  get remoteSequenceNumber() {
    return this.dialogState.remoteSequenceNumber;
  }
  /** Local URI. */
  get localURI() {
    return this.dialogState.localURI;
  }
  /** Remote URI. */
  get remoteURI() {
    return this.dialogState.remoteURI;
  }
  /** Remote target. */
  get remoteTarget() {
    return this.dialogState.remoteTarget;
  }
  /**
   * Route set, which is an ordered list of URIs. The route set is the
   * list of servers that need to be traversed to send a request to the peer.
   */
  get routeSet() {
    return this.dialogState.routeSet;
  }
  /**
   * If the request was sent over TLS, and the Request-URI contained
   * a SIPS URI, the "secure" flag is set to true. *NOT IMPLEMENTED*
   */
  get secure() {
    return this.dialogState.secure;
  }
  /** The user agent core servicing this dialog. */
  get userAgentCore() {
    return this.core;
  }
  /** Confirm the dialog. Only matters if dialog is currently early. */
  confirm() {
    this.dialogState.early = !1;
  }
  /**
   * Requests sent within a dialog, as any other requests, are atomic.  If
   * a particular request is accepted by the UAS, all the state changes
   * associated with it are performed.  If the request is rejected, none
   * of the state changes are performed.
   *
   *    Note that some requests, such as INVITEs, affect several pieces of
   *    state.
   *
   * https://tools.ietf.org/html/rfc3261#section-12.2.2
   * @param message - Incoming request message within this dialog.
   */
  receiveRequest(e) {
    if (e.method !== y.ACK) {
      if (this.remoteSequenceNumber) {
        if (e.cseq <= this.remoteSequenceNumber)
          throw new Error("Out of sequence in dialog request. Did you forget to call sequenceGuard()?");
        this.dialogState.remoteSequenceNumber = e.cseq;
      }
      this.remoteSequenceNumber || (this.dialogState.remoteSequenceNumber = e.cseq);
    }
  }
  /**
   * If the dialog identifier in the 2xx response matches the dialog
   * identifier of an existing dialog, the dialog MUST be transitioned to
   * the "confirmed" state, and the route set for the dialog MUST be
   * recomputed based on the 2xx response using the procedures of Section
   * 12.2.1.2.  Otherwise, a new dialog in the "confirmed" state MUST be
   * constructed using the procedures of Section 12.1.2.
   *
   * Note that the only piece of state that is recomputed is the route
   * set.  Other pieces of state such as the highest sequence numbers
   * (remote and local) sent within the dialog are not recomputed.  The
   * route set only is recomputed for backwards compatibility.  RFC
   * 2543 did not mandate mirroring of the Record-Route header field in
   * a 1xx, only 2xx.  However, we cannot update the entire state of
   * the dialog, since mid-dialog requests may have been sent within
   * the early dialog, modifying the sequence numbers, for example.
   *
   *  https://tools.ietf.org/html/rfc3261#section-13.2.2.4
   */
  recomputeRouteSet(e) {
    this.dialogState.routeSet = e.getHeaders("record-route").reverse();
  }
  /**
   * A request within a dialog is constructed by using many of the
   * components of the state stored as part of the dialog.
   * https://tools.ietf.org/html/rfc3261#section-12.2.1.1
   * @param method - Outgoing request method.
   */
  createOutgoingRequestMessage(e, t) {
    const s = this.remoteURI, i = this.remoteTag, r = this.localURI, n = this.localTag, c = this.callId;
    let h;
    t && t.cseq ? h = t.cseq : this.dialogState.localSequenceNumber ? h = this.dialogState.localSequenceNumber += 1 : h = this.dialogState.localSequenceNumber = 1;
    const u = this.remoteTarget, d = this.routeSet, g = t && t.extraHeaders, E = t && t.body;
    return this.userAgentCore.makeOutgoingRequestMessage(e, u, r, s, {
      callId: c,
      cseq: h,
      fromTag: n,
      toTag: i,
      routeSet: d
    }, g, E);
  }
  /**
   * Increment the local sequence number by one.
   * It feels like this should be protected, but the current authentication handling currently
   * needs this to keep the dialog in sync when "auto re-sends" request messages.
   * @internal
   */
  incrementLocalSequenceNumber() {
    if (!this.dialogState.localSequenceNumber)
      throw new Error("Local sequence number undefined.");
    this.dialogState.localSequenceNumber += 1;
  }
  /**
   * If the remote sequence number was not empty, but the sequence number
   * of the request is lower than the remote sequence number, the request
   * is out of order and MUST be rejected with a 500 (Server Internal
   * Error) response.
   * https://tools.ietf.org/html/rfc3261#section-12.2.2
   * @param request - Incoming request to guard.
   * @returns True if the program execution is to continue in the branch in question.
   *          Otherwise a 500 Server Internal Error was stateless sent and request processing must stop.
   */
  sequenceGuard(e) {
    return e.method === y.ACK ? !0 : this.remoteSequenceNumber && e.cseq <= this.remoteSequenceNumber ? (this.core.replyStateless(e, { statusCode: 500 }), !1) : !0;
  }
}
class oe extends Pe {
  /**
   * Constructor.
   * Upon construction, the outgoing request's Via header is updated by calling `setViaHeader`.
   * Then `toString` is called on the outgoing request and the message is sent via the transport.
   * After construction the transaction will be in the "calling" state and the transaction id
   * will equal the branch parameter set in the Via header of the outgoing request.
   * https://tools.ietf.org/html/rfc3261#section-17.1.1
   * @param request - The outgoing INVITE request.
   * @param transport - The transport.
   * @param user - The transaction user.
   */
  constructor(e, t, s) {
    super(e, t, s, p.Calling, "sip.transaction.ict"), this.ackRetransmissionCache = /* @__PURE__ */ new Map(), this.B = setTimeout(() => this.timerB(), N.TIMER_B), this.send(e.toString()).catch((i) => {
      this.logTransportError(i, "Failed to send initial outgoing request.");
    });
  }
  /**
   * Destructor.
   */
  dispose() {
    this.B && (clearTimeout(this.B), this.B = void 0), this.D && (clearTimeout(this.D), this.D = void 0), this.M && (clearTimeout(this.M), this.M = void 0), super.dispose();
  }
  /** Transaction kind. Deprecated. */
  get kind() {
    return "ict";
  }
  /**
   * ACK a 2xx final response.
   *
   * The transaction includes the ACK only if the final response was not a 2xx response (the
   * transaction will generate and send the ACK to the transport automagically). If the
   * final response was a 2xx, the ACK is not considered part of the transaction (the
   * transaction user needs to generate and send the ACK).
   *
   * This library is not strictly RFC compliant with regard to ACK handling for 2xx final
   * responses. Specifically, retransmissions of ACKs to a 2xx final responses is handled
   * by the transaction layer (instead of the UAC core). The "standard" approach is for
   * the UAC core to receive all 2xx responses and manage sending ACK retransmissions to
   * the transport directly. Herein the transaction layer manages sending ACKs to 2xx responses
   * and any retransmissions of those ACKs as needed.
   *
   * @param ack - The outgoing ACK request.
   */
  ackResponse(e) {
    const t = e.toTag;
    if (!t)
      throw new Error("To tag undefined.");
    const s = "z9hG4bK" + Math.floor(Math.random() * 1e7);
    e.setViaHeader(s, this.transport.protocol), this.ackRetransmissionCache.set(t, e), this.send(e.toString()).catch((i) => {
      this.logTransportError(i, "Failed to send ACK to 2xx response.");
    });
  }
  /**
   * Handler for incoming responses from the transport which match this transaction.
   * @param response - The incoming response.
   */
  receiveResponse(e) {
    const t = e.statusCode;
    if (!t || t < 100 || t > 699)
      throw new Error(`Invalid status code ${t}`);
    switch (this.state) {
      case p.Calling:
        if (t >= 100 && t <= 199) {
          this.stateTransition(p.Proceeding), this.user.receiveResponse && this.user.receiveResponse(e);
          return;
        }
        if (t >= 200 && t <= 299) {
          this.ackRetransmissionCache.set(e.toTag, void 0), this.stateTransition(p.Accepted), this.user.receiveResponse && this.user.receiveResponse(e);
          return;
        }
        if (t >= 300 && t <= 699) {
          this.stateTransition(p.Completed), this.ack(e), this.user.receiveResponse && this.user.receiveResponse(e);
          return;
        }
        break;
      case p.Proceeding:
        if (t >= 100 && t <= 199) {
          this.user.receiveResponse && this.user.receiveResponse(e);
          return;
        }
        if (t >= 200 && t <= 299) {
          this.ackRetransmissionCache.set(e.toTag, void 0), this.stateTransition(p.Accepted), this.user.receiveResponse && this.user.receiveResponse(e);
          return;
        }
        if (t >= 300 && t <= 699) {
          this.stateTransition(p.Completed), this.ack(e), this.user.receiveResponse && this.user.receiveResponse(e);
          return;
        }
        break;
      case p.Accepted:
        if (t >= 200 && t <= 299) {
          if (!this.ackRetransmissionCache.has(e.toTag)) {
            this.ackRetransmissionCache.set(e.toTag, void 0), this.user.receiveResponse && this.user.receiveResponse(e);
            return;
          }
          const i = this.ackRetransmissionCache.get(e.toTag);
          if (i) {
            this.send(i.toString()).catch((r) => {
              this.logTransportError(r, "Failed to send retransmission of ACK to 2xx response.");
            });
            return;
          }
          return;
        }
        break;
      case p.Completed:
        if (t >= 300 && t <= 699) {
          this.ack(e);
          return;
        }
        break;
      case p.Terminated:
        break;
      default:
        throw new Error(`Invalid state ${this.state}`);
    }
    const s = `Received unexpected ${t} response while in state ${this.state}.`;
    this.logger.warn(s);
  }
  /**
   * The client transaction SHOULD inform the TU that a transport failure
   * has occurred, and the client transaction SHOULD transition directly
   * to the "Terminated" state.  The TU will handle the failover
   * mechanisms described in [4].
   * https://tools.ietf.org/html/rfc3261#section-17.1.4
   * @param error - The error.
   */
  onTransportError(e) {
    this.user.onTransportError && this.user.onTransportError(e), this.stateTransition(p.Terminated, !0);
  }
  /** For logging. */
  typeToString() {
    return "INVITE client transaction";
  }
  ack(e) {
    const t = this.request.ruri, s = this.request.callId, i = this.request.cseq, r = this.request.getHeader("from"), n = e.getHeader("to"), c = this.request.getHeader("via"), h = this.request.getHeader("route");
    if (!r)
      throw new Error("From undefined.");
    if (!n)
      throw new Error("To undefined.");
    if (!c)
      throw new Error("Via undefined.");
    let u = `ACK ${t} SIP/2.0\r
`;
    h && (u += `Route: ${h}\r
`), u += `Via: ${c}\r
`, u += `To: ${n}\r
`, u += `From: ${r}\r
`, u += `Call-ID: ${s}\r
`, u += `CSeq: ${i} ACK\r
`, u += `Max-Forwards: 70\r
`, u += `Content-Length: 0\r
\r
`, this.send(u).catch((d) => {
      this.logTransportError(d, "Failed to send ACK to non-2xx response.");
    });
  }
  /**
   * Execute a state transition.
   * @param newState - New state.
   */
  stateTransition(e, t = !1) {
    const s = () => {
      throw new Error(`Invalid state transition from ${this.state} to ${e}`);
    };
    switch (e) {
      case p.Calling:
        s();
        break;
      case p.Proceeding:
        this.state !== p.Calling && s();
        break;
      case p.Accepted:
      case p.Completed:
        this.state !== p.Calling && this.state !== p.Proceeding && s();
        break;
      case p.Terminated:
        this.state !== p.Calling && this.state !== p.Accepted && this.state !== p.Completed && (t || s());
        break;
      default:
        s();
    }
    this.B && (clearTimeout(this.B), this.B = void 0), p.Proceeding, e === p.Completed && (this.D = setTimeout(() => this.timerD(), N.TIMER_D)), e === p.Accepted && (this.M = setTimeout(() => this.timerM(), N.TIMER_M)), e === p.Terminated && this.dispose(), this.setState(e);
  }
  /**
   * When timer A fires, the client transaction MUST retransmit the
   * request by passing it to the transport layer, and MUST reset the
   * timer with a value of 2*T1.
   * When timer A fires 2*T1 seconds later, the request MUST be
   * retransmitted again (assuming the client transaction is still in this
   * state). This process MUST continue so that the request is
   * retransmitted with intervals that double after each transmission.
   * These retransmissions SHOULD only be done while the client
   * transaction is in the "Calling" state.
   * https://tools.ietf.org/html/rfc3261#section-17.1.1.2
   */
  timerA() {
  }
  /**
   * If the client transaction is still in the "Calling" state when timer
   * B fires, the client transaction SHOULD inform the TU that a timeout
   * has occurred.  The client transaction MUST NOT generate an ACK.
   * https://tools.ietf.org/html/rfc3261#section-17.1.1.2
   */
  timerB() {
    this.logger.debug(`Timer B expired for INVITE client transaction ${this.id}.`), this.state === p.Calling && (this.onRequestTimeout(), this.stateTransition(p.Terminated));
  }
  /**
   * If Timer D fires while the client transaction is in the "Completed" state,
   * the client transaction MUST move to the "Terminated" state.
   * https://tools.ietf.org/html/rfc6026#section-8.4
   */
  timerD() {
    this.logger.debug(`Timer D expired for INVITE client transaction ${this.id}.`), this.state === p.Completed && this.stateTransition(p.Terminated);
  }
  /**
   * If Timer M fires while the client transaction is in the "Accepted"
   * state, the client transaction MUST move to the "Terminated" state.
   * https://tools.ietf.org/html/rfc6026#section-8.4
   */
  timerM() {
    this.logger.debug(`Timer M expired for INVITE client transaction ${this.id}.`), this.state === p.Accepted && this.stateTransition(p.Terminated);
  }
}
class M {
  constructor(e, t, s, i) {
    this.transactionConstructor = e, this.core = t, this.message = s, this.delegate = i, this.challenged = !1, this.stale = !1, this.logger = this.loggerFactory.getLogger("sip.user-agent-client"), this.init();
  }
  dispose() {
    this.transaction.dispose();
  }
  get loggerFactory() {
    return this.core.loggerFactory;
  }
  /** The transaction associated with this request. */
  get transaction() {
    if (!this._transaction)
      throw new Error("Transaction undefined.");
    return this._transaction;
  }
  /**
   * Since requests other than INVITE are responded to immediately, sending a
   * CANCEL for a non-INVITE request would always create a race condition.
   * A CANCEL request SHOULD NOT be sent to cancel a request other than INVITE.
   * https://tools.ietf.org/html/rfc3261#section-9.1
   * @param options - Cancel options bucket.
   */
  cancel(e, t = {}) {
    if (!this.transaction)
      throw new Error("Transaction undefined.");
    if (!this.message.to)
      throw new Error("To undefined.");
    if (!this.message.from)
      throw new Error("From undefined.");
    const s = this.core.makeOutgoingRequestMessage(y.CANCEL, this.message.ruri, this.message.from.uri, this.message.to.uri, {
      toTag: this.message.toTag,
      fromTag: this.message.fromTag,
      callId: this.message.callId,
      cseq: this.message.cseq
    }, t.extraHeaders);
    return s.branch = this.message.branch, this.message.headers.Route && (s.headers.Route = this.message.headers.Route), e && s.setHeader("Reason", e), this.transaction.state === p.Proceeding ? new M(V, this.core, s) : this.transaction.addStateChangeListener(() => {
      this.transaction && this.transaction.state === p.Proceeding && new M(V, this.core, s);
    }, { once: !0 }), s;
  }
  /**
   * If a 401 (Unauthorized) or 407 (Proxy Authentication Required)
   * response is received, the UAC SHOULD follow the authorization
   * procedures of Section 22.2 and Section 22.3 to retry the request with
   * credentials.
   * https://tools.ietf.org/html/rfc3261#section-8.1.3.5
   * 22 Usage of HTTP Authentication
   * https://tools.ietf.org/html/rfc3261#section-22
   * 22.1 Framework
   * https://tools.ietf.org/html/rfc3261#section-22.1
   * 22.2 User-to-User Authentication
   * https://tools.ietf.org/html/rfc3261#section-22.2
   * 22.3 Proxy-to-User Authentication
   * https://tools.ietf.org/html/rfc3261#section-22.3
   *
   * FIXME: This "guard for and retry the request with credentials"
   * implementation is not complete and at best minimally passable.
   * @param response - The incoming response to guard.
   * @param dialog - If defined, the dialog within which the response was received.
   * @returns True if the program execution is to continue in the branch in question.
   *          Otherwise the request is retried with credentials and current request processing must stop.
   */
  authenticationGuard(e, t) {
    const s = e.statusCode;
    if (!s)
      throw new Error("Response status code undefined.");
    if (s !== 401 && s !== 407)
      return !0;
    let i, r;
    if (s === 401 ? (i = e.parseHeader("www-authenticate"), r = "authorization") : (i = e.parseHeader("proxy-authenticate"), r = "proxy-authorization"), !i)
      return this.logger.warn(s + " with wrong or missing challenge, cannot authenticate"), !0;
    if (this.challenged && (this.stale || i.stale !== !0))
      return this.logger.warn(s + " apparently in authentication loop, cannot authenticate"), !0;
    if (!this.credentials && (this.credentials = this.core.configuration.authenticationFactory(), !this.credentials))
      return this.logger.warn("Unable to obtain credentials, cannot authenticate"), !0;
    if (!this.credentials.authenticate(this.message, i))
      return !0;
    this.challenged = !0, i.stale && (this.stale = !0);
    let n = this.message.cseq += 1;
    return t && t.localSequenceNumber && (t.incrementLocalSequenceNumber(), n = this.message.cseq = t.localSequenceNumber), this.message.setHeader("cseq", n + " " + this.message.method), this.message.setHeader(r, this.credentials.toString()), this.init(), !1;
  }
  /**
   * 8.1.3.1 Transaction Layer Errors
   * In some cases, the response returned by the transaction layer will
   * not be a SIP message, but rather a transaction layer error.  When a
   * timeout error is received from the transaction layer, it MUST be
   * treated as if a 408 (Request Timeout) status code has been received.
   * If a fatal transport error is reported by the transport layer
   * (generally, due to fatal ICMP errors in UDP or connection failures in
   * TCP), the condition MUST be treated as a 503 (Service Unavailable)
   * status code.
   * https://tools.ietf.org/html/rfc3261#section-8.1.3.1
   */
  onRequestTimeout() {
    this.logger.warn("User agent client request timed out. Generating internal 408 Request Timeout.");
    const e = new he();
    e.statusCode = 408, e.reasonPhrase = "Request Timeout", this.receiveResponse(e);
  }
  /**
   * 8.1.3.1 Transaction Layer Errors
   * In some cases, the response returned by the transaction layer will
   * not be a SIP message, but rather a transaction layer error.  When a
   * timeout error is received from the transaction layer, it MUST be
   * treated as if a 408 (Request Timeout) status code has been received.
   * If a fatal transport error is reported by the transport layer
   * (generally, due to fatal ICMP errors in UDP or connection failures in
   * TCP), the condition MUST be treated as a 503 (Service Unavailable)
   * status code.
   * https://tools.ietf.org/html/rfc3261#section-8.1.3.1
   * @param error - Transport error
   */
  onTransportError(e) {
    this.logger.error(e.message), this.logger.error("User agent client request transport error. Generating internal 503 Service Unavailable.");
    const t = new he();
    t.statusCode = 503, t.reasonPhrase = "Service Unavailable", this.receiveResponse(t);
  }
  /**
   * Receive a response from the transaction layer.
   * @param message - Incoming response message.
   */
  receiveResponse(e) {
    if (!this.authenticationGuard(e))
      return;
    const t = e.statusCode ? e.statusCode.toString() : "";
    if (!t)
      throw new Error("Response status code undefined.");
    switch (!0) {
      case /^100$/.test(t):
        this.delegate && this.delegate.onTrying && this.delegate.onTrying({ message: e });
        break;
      case /^1[0-9]{2}$/.test(t):
        this.delegate && this.delegate.onProgress && this.delegate.onProgress({ message: e });
        break;
      case /^2[0-9]{2}$/.test(t):
        this.delegate && this.delegate.onAccept && this.delegate.onAccept({ message: e });
        break;
      case /^3[0-9]{2}$/.test(t):
        this.delegate && this.delegate.onRedirect && this.delegate.onRedirect({ message: e });
        break;
      case /^[4-6][0-9]{2}$/.test(t):
        this.delegate && this.delegate.onReject && this.delegate.onReject({ message: e });
        break;
      default:
        throw new Error(`Invalid status code ${t}`);
    }
  }
  init() {
    const e = {
      loggerFactory: this.loggerFactory,
      onRequestTimeout: () => this.onRequestTimeout(),
      onStateChange: (i) => {
        i === p.Terminated && (this.core.userAgentClients.delete(s), t === this._transaction && this.dispose());
      },
      onTransportError: (i) => this.onTransportError(i),
      receiveResponse: (i) => this.receiveResponse(i)
    }, t = new this.transactionConstructor(this.message, this.core.transport, e);
    this._transaction = t;
    const s = t.id + t.request.method;
    this.core.userAgentClients.set(s, this);
  }
}
class $t extends M {
  constructor(e, t, s) {
    const i = e.createOutgoingRequestMessage(y.BYE, s);
    super(V, e.userAgentCore, i, t), e.dispose();
  }
}
class j extends at {
  /**
   * Constructor.
   * After construction the transaction will be in the "trying": state and the transaction
   * `id` will equal the branch parameter set in the Via header of the incoming request.
   * https://tools.ietf.org/html/rfc3261#section-17.2.2
   * @param request - Incoming Non-INVITE request from the transport.
   * @param transport - The transport.
   * @param user - The transaction user.
   */
  constructor(e, t, s) {
    super(e, t, s, p.Trying, "sip.transaction.nist");
  }
  /**
   * Destructor.
   */
  dispose() {
    this.J && (clearTimeout(this.J), this.J = void 0), super.dispose();
  }
  /** Transaction kind. Deprecated. */
  get kind() {
    return "nist";
  }
  /**
   * Receive requests from transport matching this transaction.
   * @param request - Request matching this transaction.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  receiveRequest(e) {
    switch (this.state) {
      case p.Trying:
        break;
      case p.Proceeding:
        if (!this.lastResponse)
          throw new Error("Last response undefined.");
        this.send(this.lastResponse).catch((t) => {
          this.logTransportError(t, "Failed to send retransmission of provisional response.");
        });
        break;
      case p.Completed:
        if (!this.lastResponse)
          throw new Error("Last response undefined.");
        this.send(this.lastResponse).catch((t) => {
          this.logTransportError(t, "Failed to send retransmission of final response.");
        });
        break;
      case p.Terminated:
        break;
      default:
        throw new Error(`Invalid state ${this.state}`);
    }
  }
  /**
   * Receive responses from TU for this transaction.
   * @param statusCode - Status code of response. 101-199 not allowed per RFC 4320.
   * @param response - Response to send.
   */
  receiveResponse(e, t) {
    if (e < 100 || e > 699)
      throw new Error(`Invalid status code ${e}`);
    if (e > 100 && e <= 199)
      throw new Error("Provisional response other than 100 not allowed.");
    switch (this.state) {
      case p.Trying:
        if (this.lastResponse = t, e >= 100 && e < 200) {
          this.stateTransition(p.Proceeding), this.send(t).catch((i) => {
            this.logTransportError(i, "Failed to send provisional response.");
          });
          return;
        }
        if (e >= 200 && e <= 699) {
          this.stateTransition(p.Completed), this.send(t).catch((i) => {
            this.logTransportError(i, "Failed to send final response.");
          });
          return;
        }
        break;
      case p.Proceeding:
        if (this.lastResponse = t, e >= 200 && e <= 699) {
          this.stateTransition(p.Completed), this.send(t).catch((i) => {
            this.logTransportError(i, "Failed to send final response.");
          });
          return;
        }
        break;
      case p.Completed:
        return;
      case p.Terminated:
        break;
      default:
        throw new Error(`Invalid state ${this.state}`);
    }
    const s = `Non-INVITE server transaction received unexpected ${e} response from TU while in state ${this.state}.`;
    throw this.logger.error(s), new Error(s);
  }
  /**
   * First, the procedures in [4] are followed, which attempt to deliver the response to a backup.
   * If those should all fail, based on the definition of failure in [4], the server transaction SHOULD
   * inform the TU that a failure has occurred, and SHOULD transition to the terminated state.
   * https://tools.ietf.org/html/rfc3261#section-17.2.4
   */
  onTransportError(e) {
    this.user.onTransportError && this.user.onTransportError(e), this.stateTransition(p.Terminated, !0);
  }
  /** For logging. */
  typeToString() {
    return "non-INVITE server transaction";
  }
  stateTransition(e, t = !1) {
    const s = () => {
      throw new Error(`Invalid state transition from ${this.state} to ${e}`);
    };
    switch (e) {
      case p.Trying:
        s();
        break;
      case p.Proceeding:
        this.state !== p.Trying && s();
        break;
      case p.Completed:
        this.state !== p.Trying && this.state !== p.Proceeding && s();
        break;
      case p.Terminated:
        this.state !== p.Proceeding && this.state !== p.Completed && (t || s());
        break;
      default:
        s();
    }
    e === p.Completed && (this.J = setTimeout(() => this.timerJ(), N.TIMER_J)), e === p.Terminated && this.dispose(), this.setState(e);
  }
  /**
   * The server transaction remains in this state until Timer J fires,
   * at which point it MUST transition to the "Terminated" state.
   * https://tools.ietf.org/html/rfc3261#section-17.2.2
   */
  timerJ() {
    this.logger.debug(`Timer J expired for NON-INVITE server transaction ${this.id}.`), this.state === p.Completed && this.stateTransition(p.Terminated);
  }
}
class ee {
  constructor(e, t, s, i) {
    this.transactionConstructor = e, this.core = t, this.message = s, this.delegate = i, this.logger = this.loggerFactory.getLogger("sip.user-agent-server"), this.toTag = s.toTag ? s.toTag : He(), this.init();
  }
  dispose() {
    this.transaction.dispose();
  }
  get loggerFactory() {
    return this.core.loggerFactory;
  }
  /** The transaction associated with this request. */
  get transaction() {
    if (!this._transaction)
      throw new Error("Transaction undefined.");
    return this._transaction;
  }
  accept(e = { statusCode: 200 }) {
    if (!this.acceptable)
      throw new ne(`${this.message.method} not acceptable in state ${this.transaction.state}.`);
    const t = e.statusCode;
    if (t < 200 || t > 299)
      throw new TypeError(`Invalid statusCode: ${t}`);
    return this.reply(e);
  }
  progress(e = { statusCode: 180 }) {
    if (!this.progressable)
      throw new ne(`${this.message.method} not progressable in state ${this.transaction.state}.`);
    const t = e.statusCode;
    if (t < 101 || t > 199)
      throw new TypeError(`Invalid statusCode: ${t}`);
    return this.reply(e);
  }
  redirect(e, t = { statusCode: 302 }) {
    if (!this.redirectable)
      throw new ne(`${this.message.method} not redirectable in state ${this.transaction.state}.`);
    const s = t.statusCode;
    if (s < 300 || s > 399)
      throw new TypeError(`Invalid statusCode: ${s}`);
    const i = new Array();
    return e.forEach((n) => i.push(`Contact: ${n.toString()}`)), t.extraHeaders = (t.extraHeaders || []).concat(i), this.reply(t);
  }
  reject(e = { statusCode: 480 }) {
    if (!this.rejectable)
      throw new ne(`${this.message.method} not rejectable in state ${this.transaction.state}.`);
    const t = e.statusCode;
    if (t < 400 || t > 699)
      throw new TypeError(`Invalid statusCode: ${t}`);
    return this.reply(e);
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  trying(e) {
    if (!this.tryingable)
      throw new ne(`${this.message.method} not tryingable in state ${this.transaction.state}.`);
    return this.reply({ statusCode: 100 });
  }
  /**
   * If the UAS did not find a matching transaction for the CANCEL
   * according to the procedure above, it SHOULD respond to the CANCEL
   * with a 481 (Call Leg/Transaction Does Not Exist).  If the transaction
   * for the original request still exists, the behavior of the UAS on
   * receiving a CANCEL request depends on whether it has already sent a
   * final response for the original request.  If it has, the CANCEL
   * request has no effect on the processing of the original request, no
   * effect on any session state, and no effect on the responses generated
   * for the original request.  If the UAS has not issued a final response
   * for the original request, its behavior depends on the method of the
   * original request.  If the original request was an INVITE, the UAS
   * SHOULD immediately respond to the INVITE with a 487 (Request
   * Terminated).  A CANCEL request has no impact on the processing of
   * transactions with any other method defined in this specification.
   * https://tools.ietf.org/html/rfc3261#section-9.2
   * @param request - Incoming CANCEL request.
   */
  receiveCancel(e) {
    this.delegate && this.delegate.onCancel && this.delegate.onCancel(e);
  }
  get acceptable() {
    if (this.transaction instanceof L)
      return this.transaction.state === p.Proceeding || this.transaction.state === p.Accepted;
    if (this.transaction instanceof j)
      return this.transaction.state === p.Trying || this.transaction.state === p.Proceeding;
    throw new Error("Unknown transaction type.");
  }
  get progressable() {
    if (this.transaction instanceof L)
      return this.transaction.state === p.Proceeding;
    if (this.transaction instanceof j)
      return !1;
    throw new Error("Unknown transaction type.");
  }
  get redirectable() {
    if (this.transaction instanceof L)
      return this.transaction.state === p.Proceeding;
    if (this.transaction instanceof j)
      return this.transaction.state === p.Trying || this.transaction.state === p.Proceeding;
    throw new Error("Unknown transaction type.");
  }
  get rejectable() {
    if (this.transaction instanceof L)
      return this.transaction.state === p.Proceeding;
    if (this.transaction instanceof j)
      return this.transaction.state === p.Trying || this.transaction.state === p.Proceeding;
    throw new Error("Unknown transaction type.");
  }
  get tryingable() {
    if (this.transaction instanceof L)
      return this.transaction.state === p.Proceeding;
    if (this.transaction instanceof j)
      return this.transaction.state === p.Trying;
    throw new Error("Unknown transaction type.");
  }
  /**
   * When a UAS wishes to construct a response to a request, it follows
   * the general procedures detailed in the following subsections.
   * Additional behaviors specific to the response code in question, which
   * are not detailed in this section, may also be required.
   *
   * Once all procedures associated with the creation of a response have
   * been completed, the UAS hands the response back to the server
   * transaction from which it received the request.
   * https://tools.ietf.org/html/rfc3261#section-8.2.6
   * @param statusCode - Status code to reply with.
   * @param options - Reply options bucket.
   */
  reply(e) {
    !e.toTag && e.statusCode !== 100 && (e.toTag = this.toTag), e.userAgent = e.userAgent || this.core.configuration.userAgentHeaderFieldValue, e.supported = e.supported || this.core.configuration.supportedOptionTagsResponse;
    const t = rt(this.message, e);
    return this.transaction.receiveResponse(e.statusCode, t.message), t;
  }
  init() {
    const e = {
      loggerFactory: this.loggerFactory,
      onStateChange: (i) => {
        i === p.Terminated && (this.core.userAgentServers.delete(s), this.dispose());
      },
      onTransportError: (i) => {
        this.logger.error(i.message), this.delegate && this.delegate.onTransportError ? this.delegate.onTransportError(i) : this.logger.error("User agent server response transport error.");
      }
    }, t = new this.transactionConstructor(this.message, this.core.transport, e);
    this._transaction = t;
    const s = t.id;
    this.core.userAgentServers.set(t.id, this);
  }
}
class At extends ee {
  constructor(e, t, s) {
    super(j, e.userAgentCore, t, s);
  }
}
class Dt extends M {
  constructor(e, t, s) {
    const i = e.createOutgoingRequestMessage(y.INFO, s);
    super(V, e.userAgentCore, i, t);
  }
}
class Ht extends ee {
  constructor(e, t, s) {
    super(j, e.userAgentCore, t, s);
  }
}
class ot extends M {
  constructor(e, t, s) {
    super(V, e, t, s);
  }
}
class ct extends ee {
  constructor(e, t, s) {
    super(j, e, t, s);
  }
}
class Pt extends M {
  constructor(e, t, s) {
    const i = e.createOutgoingRequestMessage(y.NOTIFY, s);
    super(V, e.userAgentCore, i, t);
  }
}
function kt(a) {
  return a.userAgentCore !== void 0;
}
class $e extends ee {
  /**
   * NOTIFY UAS constructor.
   * @param dialogOrCore - Dialog for in dialog NOTIFY, UserAgentCore for out of dialog NOTIFY (deprecated).
   * @param message - Incoming NOTIFY request message.
   */
  constructor(e, t, s) {
    const i = kt(e) ? e.userAgentCore : e;
    super(j, i, t, s);
  }
}
class _t extends M {
  constructor(e, t, s) {
    const i = e.createOutgoingRequestMessage(y.PRACK, s);
    super(V, e.userAgentCore, i, t), e.signalingStateTransition(i);
  }
}
class qt extends ee {
  constructor(e, t, s) {
    super(j, e.userAgentCore, t, s), e.signalingStateTransition(t), this.dialog = e;
  }
  /**
   * Update the dialog signaling state on a 2xx response.
   * @param options - Options bucket.
   */
  accept(e = { statusCode: 200 }) {
    return e.body && this.dialog.signalingStateTransition(e.body), super.accept(e);
  }
}
class Ft extends M {
  constructor(e, t, s) {
    const i = e.createOutgoingRequestMessage(y.INVITE, s);
    super(oe, e.userAgentCore, i, t), this.delegate = t, e.signalingStateTransition(i), e.reinviteUserAgentClient = this, this.dialog = e;
  }
  receiveResponse(e) {
    if (!this.authenticationGuard(e, this.dialog))
      return;
    const t = e.statusCode ? e.statusCode.toString() : "";
    if (!t)
      throw new Error("Response status code undefined.");
    switch (!0) {
      case /^100$/.test(t):
        this.delegate && this.delegate.onTrying && this.delegate.onTrying({ message: e });
        break;
      case /^1[0-9]{2}$/.test(t):
        this.delegate && this.delegate.onProgress && this.delegate.onProgress({
          message: e,
          session: this.dialog,
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          prack: (s) => {
            throw new Error("Unimplemented.");
          }
        });
        break;
      case /^2[0-9]{2}$/.test(t):
        this.dialog.signalingStateTransition(e), this.delegate && this.delegate.onAccept && this.delegate.onAccept({
          message: e,
          session: this.dialog,
          ack: (s) => this.dialog.ack(s)
        });
        break;
      case /^3[0-9]{2}$/.test(t):
        this.dialog.signalingStateRollback(), this.dialog.reinviteUserAgentClient = void 0, this.delegate && this.delegate.onRedirect && this.delegate.onRedirect({ message: e });
        break;
      case /^[4-6][0-9]{2}$/.test(t):
        this.dialog.signalingStateRollback(), this.dialog.reinviteUserAgentClient = void 0, this.delegate && this.delegate.onReject && this.delegate.onReject({ message: e });
        break;
      default:
        throw new Error(`Invalid status code ${t}`);
    }
  }
}
class Nt extends ee {
  constructor(e, t, s) {
    super(L, e.userAgentCore, t, s), e.reinviteUserAgentServer = this, this.dialog = e;
  }
  /**
   * Update the dialog signaling state on a 2xx response.
   * @param options - Options bucket.
   */
  accept(e = { statusCode: 200 }) {
    e.extraHeaders = e.extraHeaders || [], e.extraHeaders = e.extraHeaders.concat(this.dialog.routeSet.map((r) => `Record-Route: ${r}`));
    const t = super.accept(e), s = this.dialog, i = Object.assign(Object.assign({}, t), { session: s });
    return e.body && this.dialog.signalingStateTransition(e.body), this.dialog.reConfirm(), i;
  }
  /**
   * Update the dialog signaling state on a 1xx response.
   * @param options - Progress options bucket.
   */
  progress(e = { statusCode: 180 }) {
    const t = super.progress(e), s = this.dialog, i = Object.assign(Object.assign({}, t), { session: s });
    return e.body && this.dialog.signalingStateTransition(e.body), i;
  }
  /**
   * TODO: Not Yet Supported
   * @param contacts - Contacts to redirect to.
   * @param options - Redirect options bucket.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  redirect(e, t = { statusCode: 302 }) {
    throw this.dialog.signalingStateRollback(), this.dialog.reinviteUserAgentServer = void 0, new Error("Unimplemented.");
  }
  /**
   * 3.1 Background on Re-INVITE Handling by UASs
   * An error response to a re-INVITE has the following semantics.  As
   * specified in Section 12.2.2 of RFC 3261 [RFC3261], if a re-INVITE is
   * rejected, no state changes are performed.
   * https://tools.ietf.org/html/rfc6141#section-3.1
   * @param options - Reject options bucket.
   */
  reject(e = { statusCode: 488 }) {
    return this.dialog.signalingStateRollback(), this.dialog.reinviteUserAgentServer = void 0, super.reject(e);
  }
}
class Ot extends M {
  constructor(e, t, s) {
    const i = e.createOutgoingRequestMessage(y.REFER, s);
    super(V, e.userAgentCore, i, t);
  }
}
function Mt(a) {
  return a.userAgentCore !== void 0;
}
class ht extends ee {
  /**
   * REFER UAS constructor.
   * @param dialogOrCore - Dialog for in dialog REFER, UserAgentCore for out of dialog REFER.
   * @param message - Incoming REFER request message.
   */
  constructor(e, t, s) {
    const i = Mt(e) ? e.userAgentCore : e;
    super(j, i, t, s);
  }
}
class Ae extends we {
  constructor(e, t, s, i) {
    super(t, s), this.initialTransaction = e, this._signalingState = v.Initial, this.ackWait = !1, this.ackProcessing = !1, this.delegate = i, e instanceof L && (this.ackWait = !0), this.early || this.start2xxRetransmissionTimer(), this.signalingStateTransition(e.request), this.logger = t.loggerFactory.getLogger("sip.invite-dialog"), this.logger.log(`INVITE dialog ${this.id} constructed`);
  }
  dispose() {
    super.dispose(), this._signalingState = v.Closed, this._offer = void 0, this._answer = void 0, this.invite2xxTimer && (clearTimeout(this.invite2xxTimer), this.invite2xxTimer = void 0), this.logger.log(`INVITE dialog ${this.id} destroyed`);
  }
  // FIXME: Need real state machine
  get sessionState() {
    return this.early ? K.Early : this.ackWait ? K.AckWait : this._signalingState === v.Closed ? K.Terminated : K.Confirmed;
  }
  /** The state of the offer/answer exchange. */
  get signalingState() {
    return this._signalingState;
  }
  /** The current offer. Undefined unless signaling state HaveLocalOffer, HaveRemoteOffer, of Stable. */
  get offer() {
    return this._offer;
  }
  /** The current answer. Undefined unless signaling state Stable. */
  get answer() {
    return this._answer;
  }
  /** Confirm the dialog. Only matters if dialog is currently early. */
  confirm() {
    this.early && this.start2xxRetransmissionTimer(), super.confirm();
  }
  /** Re-confirm the dialog. Only matters if handling re-INVITE request. */
  reConfirm() {
    this.reinviteUserAgentServer && this.startReInvite2xxRetransmissionTimer();
  }
  /**
   * The UAC core MUST generate an ACK request for each 2xx received from
   * the transaction layer.  The header fields of the ACK are constructed
   * in the same way as for any request sent within a dialog (see Section
   * 12) with the exception of the CSeq and the header fields related to
   * authentication.  The sequence number of the CSeq header field MUST be
   * the same as the INVITE being acknowledged, but the CSeq method MUST
   * be ACK.  The ACK MUST contain the same credentials as the INVITE.  If
   * the 2xx contains an offer (based on the rules above), the ACK MUST
   * carry an answer in its body.  If the offer in the 2xx response is not
   * acceptable, the UAC core MUST generate a valid answer in the ACK and
   * then send a BYE immediately.
   * https://tools.ietf.org/html/rfc3261#section-13.2.2.4
   * @param options - ACK options bucket.
   */
  ack(e = {}) {
    this.logger.log(`INVITE dialog ${this.id} sending ACK request`);
    let t;
    if (this.reinviteUserAgentClient) {
      if (!(this.reinviteUserAgentClient.transaction instanceof oe))
        throw new Error("Transaction not instance of InviteClientTransaction.");
      t = this.reinviteUserAgentClient.transaction, this.reinviteUserAgentClient = void 0;
    } else {
      if (!(this.initialTransaction instanceof oe))
        throw new Error("Initial transaction not instance of InviteClientTransaction.");
      t = this.initialTransaction;
    }
    const s = this.createOutgoingRequestMessage(y.ACK, {
      cseq: t.request.cseq,
      extraHeaders: e.extraHeaders,
      body: e.body
    });
    return t.ackResponse(s), this.signalingStateTransition(s), { message: s };
  }
  /**
   * Terminating a Session
   *
   * This section describes the procedures for terminating a session
   * established by SIP.  The state of the session and the state of the
   * dialog are very closely related.  When a session is initiated with an
   * INVITE, each 1xx or 2xx response from a distinct UAS creates a
   * dialog, and if that response completes the offer/answer exchange, it
   * also creates a session.  As a result, each session is "associated"
   * with a single dialog - the one which resulted in its creation.  If an
   * initial INVITE generates a non-2xx final response, that terminates
   * all sessions (if any) and all dialogs (if any) that were created
   * through responses to the request.  By virtue of completing the
   * transaction, a non-2xx final response also prevents further sessions
   * from being created as a result of the INVITE.  The BYE request is
   * used to terminate a specific session or attempted session.  In this
   * case, the specific session is the one with the peer UA on the other
   * side of the dialog.  When a BYE is received on a dialog, any session
   * associated with that dialog SHOULD terminate.  A UA MUST NOT send a
   * BYE outside of a dialog.  The caller's UA MAY send a BYE for either
   * confirmed or early dialogs, and the callee's UA MAY send a BYE on
   * confirmed dialogs, but MUST NOT send a BYE on early dialogs.
   *
   * However, the callee's UA MUST NOT send a BYE on a confirmed dialog
   * until it has received an ACK for its 2xx response or until the server
   * transaction times out.  If no SIP extensions have defined other
   * application layer states associated with the dialog, the BYE also
   * terminates the dialog.
   *
   * https://tools.ietf.org/html/rfc3261#section-15
   * FIXME: Make these proper Exceptions...
   * @param options - BYE options bucket.
   * @returns
   * Throws `Error` if callee's UA attempts a BYE on an early dialog.
   * Throws `Error` if callee's UA attempts a BYE on a confirmed dialog
   *                while it's waiting on the ACK for its 2xx response.
   */
  bye(e, t) {
    if (this.logger.log(`INVITE dialog ${this.id} sending BYE request`), this.initialTransaction instanceof L) {
      if (this.early)
        throw new Error("UAS MUST NOT send a BYE on early dialogs.");
      if (this.ackWait && this.initialTransaction.state !== p.Terminated)
        throw new Error("UAS MUST NOT send a BYE on a confirmed dialog until it has received an ACK for its 2xx response or until the server transaction times out.");
    }
    return new $t(this, e, t);
  }
  /**
   * An INFO request can be associated with an Info Package (see
   * Section 5), or associated with a legacy INFO usage (see Section 2).
   *
   * The construction of the INFO request is the same as any other
   * non-target refresh request within an existing invite dialog usage as
   * described in Section 12.2 of RFC 3261.
   * https://tools.ietf.org/html/rfc6086#section-4.2.1
   * @param options - Options bucket.
   */
  info(e, t) {
    if (this.logger.log(`INVITE dialog ${this.id} sending INFO request`), this.early)
      throw new Error("Dialog not confirmed.");
    return new Dt(this, e, t);
  }
  /**
   * Modifying an Existing Session
   *
   * A successful INVITE request (see Section 13) establishes both a
   * dialog between two user agents and a session using the offer-answer
   * model.  Section 12 explains how to modify an existing dialog using a
   * target refresh request (for example, changing the remote target URI
   * of the dialog).  This section describes how to modify the actual
   * session.  This modification can involve changing addresses or ports,
   * adding a media stream, deleting a media stream, and so on.  This is
   * accomplished by sending a new INVITE request within the same dialog
   * that established the session.  An INVITE request sent within an
   * existing dialog is known as a re-INVITE.
   *
   *    Note that a single re-INVITE can modify the dialog and the
   *    parameters of the session at the same time.
   *
   * Either the caller or callee can modify an existing session.
   * https://tools.ietf.org/html/rfc3261#section-14
   * @param options - Options bucket
   */
  invite(e, t) {
    if (this.logger.log(`INVITE dialog ${this.id} sending INVITE request`), this.early)
      throw new Error("Dialog not confirmed.");
    if (this.reinviteUserAgentClient)
      throw new Error("There is an ongoing re-INVITE client transaction.");
    if (this.reinviteUserAgentServer)
      throw new Error("There is an ongoing re-INVITE server transaction.");
    return new Ft(this, e, t);
  }
  /**
   * A UAC MAY associate a MESSAGE request with an existing dialog.  If a
   * MESSAGE request is sent within a dialog, it is "associated" with any
   * media session or sessions associated with that dialog.
   * https://tools.ietf.org/html/rfc3428#section-4
   * @param options - Options bucket.
   */
  message(e, t) {
    if (this.logger.log(`INVITE dialog ${this.id} sending MESSAGE request`), this.early)
      throw new Error("Dialog not confirmed.");
    const s = this.createOutgoingRequestMessage(y.MESSAGE, t);
    return new ot(this.core, s, e);
  }
  /**
   * The NOTIFY mechanism defined in [2] MUST be used to inform the agent
   * sending the REFER of the status of the reference.
   * https://tools.ietf.org/html/rfc3515#section-2.4.4
   * @param options - Options bucket.
   */
  notify(e, t) {
    if (this.logger.log(`INVITE dialog ${this.id} sending NOTIFY request`), this.early)
      throw new Error("Dialog not confirmed.");
    return new Pt(this, e, t);
  }
  /**
   * Assuming the response is to be transmitted reliably, the UAC MUST
   * create a new request with method PRACK.  This request is sent within
   * the dialog associated with the provisional response (indeed, the
   * provisional response may have created the dialog).  PRACK requests
   * MAY contain bodies, which are interpreted according to their type and
   * disposition.
   * https://tools.ietf.org/html/rfc3262#section-4
   * @param options - Options bucket.
   */
  prack(e, t) {
    return this.logger.log(`INVITE dialog ${this.id} sending PRACK request`), new _t(this, e, t);
  }
  /**
   * REFER is a SIP request and is constructed as defined in [1].  A REFER
   * request MUST contain exactly one Refer-To header field value.
   * https://tools.ietf.org/html/rfc3515#section-2.4.1
   * @param options - Options bucket.
   */
  refer(e, t) {
    if (this.logger.log(`INVITE dialog ${this.id} sending REFER request`), this.early)
      throw new Error("Dialog not confirmed.");
    return new Ot(this, e, t);
  }
  /**
   * Requests sent within a dialog, as any other requests, are atomic.  If
   * a particular request is accepted by the UAS, all the state changes
   * associated with it are performed.  If the request is rejected, none
   * of the state changes are performed.
   * https://tools.ietf.org/html/rfc3261#section-12.2.2
   * @param message - Incoming request message within this dialog.
   */
  receiveRequest(e) {
    if (this.logger.log(`INVITE dialog ${this.id} received ${e.method} request`), e.method === y.ACK) {
      if (this.ackWait) {
        if (this.initialTransaction instanceof oe) {
          this.logger.warn(`INVITE dialog ${this.id} received unexpected ${e.method} request, dropping.`);
          return;
        }
        if (this.initialTransaction.request.cseq !== e.cseq) {
          this.logger.warn(`INVITE dialog ${this.id} received unexpected ${e.method} request, dropping.`);
          return;
        }
        this.ackWait = !1;
      } else {
        if (!this.reinviteUserAgentServer) {
          this.logger.warn(`INVITE dialog ${this.id} received unexpected ${e.method} request, dropping.`);
          return;
        }
        if (this.reinviteUserAgentServer.transaction.request.cseq !== e.cseq) {
          this.logger.warn(`INVITE dialog ${this.id} received unexpected ${e.method} request, dropping.`);
          return;
        }
        this.reinviteUserAgentServer = void 0;
      }
      if (this.signalingStateTransition(e), this.delegate && this.delegate.onAck) {
        const t = this.delegate.onAck({ message: e });
        t instanceof Promise && (this.ackProcessing = !0, t.then(() => this.ackProcessing = !1).catch(() => this.ackProcessing = !1));
      }
      return;
    }
    if (!this.sequenceGuard(e)) {
      this.logger.log(`INVITE dialog ${this.id} rejected out of order ${e.method} request.`);
      return;
    }
    if (super.receiveRequest(e), e.method === y.INVITE) {
      const t = () => {
        const r = this.ackWait ? "waiting for initial ACK" : "processing initial ACK";
        this.logger.warn(`INVITE dialog ${this.id} received re-INVITE while ${r}`);
        let n = "RFC 5407 suggests the following to avoid this race condition... ";
        n += " Note: Implementation issues are outside the scope of this document,", n += " but the following tip is provided for avoiding race conditions of", n += " this type.  The caller can delay sending re-INVITE F6 for some period", n += " of time (2 seconds, perhaps), after which the caller can reasonably", n += " assume that its ACK has been received.  Implementors can decouple the", n += " actions of the user (e.g., pressing the hold button) from the actions", n += " of the protocol (the sending of re-INVITE F6), so that the UA can", n += " behave like this.  In this case, it is the implementor's choice as to", n += " how long to wait.  In most cases, such an implementation may be", n += " useful to prevent the type of race condition shown in this section.", n += " This document expresses no preference about whether or not they", n += " should wait for an ACK to be delivered.  After considering the impact", n += " on user experience, implementors should decide whether or not to wait", n += " for a while, because the user experience depends on the", n += " implementation and has no direct bearing on protocol behavior.", this.logger.warn(n);
      }, i = [`Retry-After: ${Math.floor(Math.random() * 10) + 1}`];
      if (this.ackProcessing) {
        this.core.replyStateless(e, { statusCode: 500, extraHeaders: i }), t();
        return;
      }
      if (this.ackWait && this.signalingState !== v.Stable) {
        this.core.replyStateless(e, { statusCode: 500, extraHeaders: i }), t();
        return;
      }
      if (this.reinviteUserAgentServer) {
        this.core.replyStateless(e, { statusCode: 500, extraHeaders: i });
        return;
      }
      if (this.reinviteUserAgentClient) {
        this.core.replyStateless(e, { statusCode: 491 });
        return;
      }
    }
    if (e.method === y.INVITE) {
      const t = e.parseHeader("contact");
      if (!t)
        throw new Error("Contact undefined.");
      if (!(t instanceof U))
        throw new Error("Contact not instance of NameAddrHeader.");
      this.dialogState.remoteTarget = t.uri;
    }
    switch (e.method) {
      case y.BYE:
        {
          const t = new At(this, e);
          this.delegate && this.delegate.onBye ? this.delegate.onBye(t) : t.accept(), this.dispose();
        }
        break;
      case y.INFO:
        {
          const t = new Ht(this, e);
          this.delegate && this.delegate.onInfo ? this.delegate.onInfo(t) : t.reject({
            statusCode: 469,
            extraHeaders: ["Recv-Info:"]
          });
        }
        break;
      case y.INVITE:
        {
          const t = new Nt(this, e);
          this.signalingStateTransition(e), this.delegate && this.delegate.onInvite ? this.delegate.onInvite(t) : t.reject({ statusCode: 488 });
        }
        break;
      case y.MESSAGE:
        {
          const t = new ct(this.core, e);
          this.delegate && this.delegate.onMessage ? this.delegate.onMessage(t) : t.accept();
        }
        break;
      case y.NOTIFY:
        {
          const t = new $e(this, e);
          this.delegate && this.delegate.onNotify ? this.delegate.onNotify(t) : t.accept();
        }
        break;
      case y.PRACK:
        {
          const t = new qt(this, e);
          this.delegate && this.delegate.onPrack ? this.delegate.onPrack(t) : t.accept();
        }
        break;
      case y.REFER:
        {
          const t = new ht(this, e);
          this.delegate && this.delegate.onRefer ? this.delegate.onRefer(t) : t.reject();
        }
        break;
      default:
        this.logger.log(`INVITE dialog ${this.id} received unimplemented ${e.method} request`), this.core.replyStateless(e, { statusCode: 501 });
        break;
    }
  }
  /**
   * Guard against out of order reliable provisional responses and retransmissions.
   * Returns false if the response should be discarded, otherwise true.
   * @param message - Incoming response message within this dialog.
   */
  reliableSequenceGuard(e) {
    const t = e.statusCode;
    if (!t)
      throw new Error("Status code undefined");
    if (t > 100 && t < 200) {
      const s = e.getHeader("require"), i = e.getHeader("rseq"), r = s && s.includes("100rel") && i ? Number(i) : void 0;
      if (r) {
        if (this.rseq && this.rseq + 1 !== r)
          return !1;
        this.rseq = this.rseq ? this.rseq + 1 : r;
      }
    }
    return !0;
  }
  /**
   * If not in a stable signaling state, rollback to prior stable signaling state.
   */
  signalingStateRollback() {
    (this._signalingState === v.HaveLocalOffer || this.signalingState === v.HaveRemoteOffer) && this._rollbackOffer && this._rollbackAnswer && (this._signalingState = v.Stable, this._offer = this._rollbackOffer, this._answer = this._rollbackAnswer);
  }
  /**
   * Update the signaling state of the dialog.
   * @param message - The message to base the update off of.
   */
  signalingStateTransition(e) {
    const t = Ee(e);
    if (!(!t || t.contentDisposition !== "session")) {
      if (this._signalingState === v.Stable && (this._rollbackOffer = this._offer, this._rollbackAnswer = this._answer), e instanceof me)
        switch (this._signalingState) {
          case v.Initial:
          case v.Stable:
            this._signalingState = v.HaveRemoteOffer, this._offer = t, this._answer = void 0;
            break;
          case v.HaveLocalOffer:
            this._signalingState = v.Stable, this._answer = t;
            break;
          case v.HaveRemoteOffer:
            break;
          case v.Closed:
            break;
          default:
            throw new Error("Unexpected signaling state.");
        }
      if (e instanceof he)
        switch (this._signalingState) {
          case v.Initial:
          case v.Stable:
            this._signalingState = v.HaveRemoteOffer, this._offer = t, this._answer = void 0;
            break;
          case v.HaveLocalOffer:
            this._signalingState = v.Stable, this._answer = t;
            break;
          case v.HaveRemoteOffer:
            break;
          case v.Closed:
            break;
          default:
            throw new Error("Unexpected signaling state.");
        }
      if (e instanceof le)
        switch (this._signalingState) {
          case v.Initial:
          case v.Stable:
            this._signalingState = v.HaveLocalOffer, this._offer = t, this._answer = void 0;
            break;
          case v.HaveLocalOffer:
            break;
          case v.HaveRemoteOffer:
            this._signalingState = v.Stable, this._answer = t;
            break;
          case v.Closed:
            break;
          default:
            throw new Error("Unexpected signaling state.");
        }
      if (st(e))
        switch (this._signalingState) {
          case v.Initial:
          case v.Stable:
            this._signalingState = v.HaveLocalOffer, this._offer = t, this._answer = void 0;
            break;
          case v.HaveLocalOffer:
            break;
          case v.HaveRemoteOffer:
            this._signalingState = v.Stable, this._answer = t;
            break;
          case v.Closed:
            break;
          default:
            throw new Error("Unexpected signaling state.");
        }
    }
  }
  start2xxRetransmissionTimer() {
    if (this.initialTransaction instanceof L) {
      const e = this.initialTransaction;
      let t = N.T1;
      const s = () => {
        if (!this.ackWait) {
          this.invite2xxTimer = void 0;
          return;
        }
        this.logger.log("No ACK for 2xx response received, attempting retransmission"), e.retransmitAcceptedResponse(), t = Math.min(t * 2, N.T2), this.invite2xxTimer = setTimeout(s, t);
      };
      this.invite2xxTimer = setTimeout(s, t);
      const i = () => {
        e.state === p.Terminated && (e.removeStateChangeListener(i), this.invite2xxTimer && (clearTimeout(this.invite2xxTimer), this.invite2xxTimer = void 0), this.ackWait && (this.delegate && this.delegate.onAckTimeout ? this.delegate.onAckTimeout() : this.bye()));
      };
      e.addStateChangeListener(i);
    }
  }
  // FIXME: Refactor
  startReInvite2xxRetransmissionTimer() {
    if (this.reinviteUserAgentServer && this.reinviteUserAgentServer.transaction instanceof L) {
      const e = this.reinviteUserAgentServer.transaction;
      let t = N.T1;
      const s = () => {
        if (!this.reinviteUserAgentServer) {
          this.invite2xxTimer = void 0;
          return;
        }
        this.logger.log("No ACK for 2xx response received, attempting retransmission"), e.retransmitAcceptedResponse(), t = Math.min(t * 2, N.T2), this.invite2xxTimer = setTimeout(s, t);
      };
      this.invite2xxTimer = setTimeout(s, t);
      const i = () => {
        e.state === p.Terminated && (e.removeStateChangeListener(i), this.invite2xxTimer && (clearTimeout(this.invite2xxTimer), this.invite2xxTimer = void 0), this.reinviteUserAgentServer);
      };
      e.addStateChangeListener(i);
    }
  }
}
class Ut extends M {
  constructor(e, t, s) {
    super(oe, e, t, s), this.confirmedDialogAcks = /* @__PURE__ */ new Map(), this.confirmedDialogs = /* @__PURE__ */ new Map(), this.earlyDialogs = /* @__PURE__ */ new Map(), this.delegate = s;
  }
  dispose() {
    this.earlyDialogs.forEach((e) => e.dispose()), this.earlyDialogs.clear(), super.dispose();
  }
  /**
   * Special case for transport error while sending ACK.
   * @param error - Transport error
   */
  onTransportError(e) {
    if (this.transaction.state === p.Calling)
      return super.onTransportError(e);
    this.logger.error(e.message), this.logger.error("User agent client request transport error while sending ACK.");
  }
  /**
   * Once the INVITE has been passed to the INVITE client transaction, the
   * UAC waits for responses for the INVITE.
   * https://tools.ietf.org/html/rfc3261#section-13.2.2
   * @param incomingResponse - Incoming response to INVITE request.
   */
  receiveResponse(e) {
    if (!this.authenticationGuard(e))
      return;
    const t = e.statusCode ? e.statusCode.toString() : "";
    if (!t)
      throw new Error("Response status code undefined.");
    switch (!0) {
      case /^100$/.test(t):
        this.delegate && this.delegate.onTrying && this.delegate.onTrying({ message: e });
        return;
      case /^1[0-9]{2}$/.test(t):
        {
          if (!e.toTag) {
            this.logger.warn("Non-100 1xx INVITE response received without a to tag, dropping.");
            return;
          }
          if (!e.parseHeader("contact")) {
            this.logger.error("Non-100 1xx INVITE response received without a Contact header field, dropping.");
            return;
          }
          const i = we.initialDialogStateForUserAgentClient(this.message, e);
          let r = this.earlyDialogs.get(i.id);
          if (!r) {
            const c = this.transaction;
            if (!(c instanceof oe))
              throw new Error("Transaction not instance of InviteClientTransaction.");
            r = new Ae(c, this.core, i), this.earlyDialogs.set(r.id, r);
          }
          if (!r.reliableSequenceGuard(e)) {
            this.logger.warn("1xx INVITE reliable response received out of order or is a retransmission, dropping.");
            return;
          }
          (r.signalingState === v.Initial || r.signalingState === v.HaveLocalOffer) && r.signalingStateTransition(e);
          const n = r;
          this.delegate && this.delegate.onProgress && this.delegate.onProgress({
            message: e,
            session: n,
            prack: (c) => n.prack(void 0, c)
          });
        }
        return;
      case /^2[0-9]{2}$/.test(t):
        {
          if (!e.toTag) {
            this.logger.error("2xx INVITE response received without a to tag, dropping.");
            return;
          }
          if (!e.parseHeader("contact")) {
            this.logger.error("2xx INVITE response received without a Contact header field, dropping.");
            return;
          }
          const i = we.initialDialogStateForUserAgentClient(this.message, e);
          let r = this.confirmedDialogs.get(i.id);
          if (r) {
            const c = this.confirmedDialogAcks.get(i.id);
            if (c) {
              const h = this.transaction;
              if (!(h instanceof oe))
                throw new Error("Client transaction not instance of InviteClientTransaction.");
              h.ackResponse(c.message);
            }
            return;
          }
          if (r = this.earlyDialogs.get(i.id), r)
            r.confirm(), r.recomputeRouteSet(e), this.earlyDialogs.delete(r.id), this.confirmedDialogs.set(r.id, r);
          else {
            const c = this.transaction;
            if (!(c instanceof oe))
              throw new Error("Transaction not instance of InviteClientTransaction.");
            r = new Ae(c, this.core, i), this.confirmedDialogs.set(r.id, r);
          }
          (r.signalingState === v.Initial || r.signalingState === v.HaveLocalOffer) && r.signalingStateTransition(e);
          const n = r;
          if (this.delegate && this.delegate.onAccept)
            this.delegate.onAccept({
              message: e,
              session: n,
              ack: (c) => {
                const h = n.ack(c);
                return this.confirmedDialogAcks.set(n.id, h), h;
              }
            });
          else {
            const c = n.ack();
            this.confirmedDialogAcks.set(n.id, c);
          }
        }
        return;
      case /^3[0-9]{2}$/.test(t):
        this.earlyDialogs.forEach((s) => s.dispose()), this.earlyDialogs.clear(), this.delegate && this.delegate.onRedirect && this.delegate.onRedirect({ message: e });
        return;
      case /^[4-6][0-9]{2}$/.test(t):
        this.earlyDialogs.forEach((s) => s.dispose()), this.earlyDialogs.clear(), this.delegate && this.delegate.onReject && this.delegate.onReject({ message: e });
        return;
      default:
        throw new Error(`Invalid status code ${t}`);
    }
  }
}
class Oe extends ee {
  constructor(e, t, s) {
    super(L, e, t, s), this.core = e;
  }
  dispose() {
    this.earlyDialog && this.earlyDialog.dispose(), super.dispose();
  }
  /**
   * 13.3.1.4 The INVITE is Accepted
   * The UAS core generates a 2xx response.  This response establishes a
   * dialog, and therefore follows the procedures of Section 12.1.1 in
   * addition to those of Section 8.2.6.
   * https://tools.ietf.org/html/rfc3261#section-13.3.1.4
   * @param options - Accept options bucket.
   */
  accept(e = { statusCode: 200 }) {
    if (!this.acceptable)
      throw new ne(`${this.message.method} not acceptable in state ${this.transaction.state}.`);
    if (!this.confirmedDialog)
      if (this.earlyDialog)
        this.earlyDialog.confirm(), this.confirmedDialog = this.earlyDialog, this.earlyDialog = void 0;
      else {
        const h = this.transaction;
        if (!(h instanceof L))
          throw new Error("Transaction not instance of InviteClientTransaction.");
        const u = we.initialDialogStateForUserAgentServer(this.message, this.toTag);
        this.confirmedDialog = new Ae(h, this.core, u);
      }
    const t = this.message.getHeaders("record-route").map((h) => `Record-Route: ${h}`), s = `Contact: ${this.core.configuration.contact.toString()}`, i = "Allow: " + ae.toString();
    if (!e.body) {
      if (this.confirmedDialog.signalingState === v.Stable)
        e.body = this.confirmedDialog.answer;
      else if (this.confirmedDialog.signalingState === v.Initial || this.confirmedDialog.signalingState === v.HaveRemoteOffer)
        throw new Error("Response must have a body.");
    }
    e.statusCode = e.statusCode || 200, e.extraHeaders = e.extraHeaders || [], e.extraHeaders = e.extraHeaders.concat(t), e.extraHeaders.push(i), e.extraHeaders.push(s);
    const r = super.accept(e), n = this.confirmedDialog, c = Object.assign(Object.assign({}, r), { session: n });
    return e.body && this.confirmedDialog.signalingState !== v.Stable && this.confirmedDialog.signalingStateTransition(e.body), c;
  }
  /**
   * 13.3.1.1 Progress
   * If the UAS is not able to answer the invitation immediately, it can
   * choose to indicate some kind of progress to the UAC (for example, an
   * indication that a phone is ringing).  This is accomplished with a
   * provisional response between 101 and 199.  These provisional
   * responses establish early dialogs and therefore follow the procedures
   * of Section 12.1.1 in addition to those of Section 8.2.6.  A UAS MAY
   * send as many provisional responses as it likes.  Each of these MUST
   * indicate the same dialog ID.  However, these will not be delivered
   * reliably.
   *
   * If the UAS desires an extended period of time to answer the INVITE,
   * it will need to ask for an "extension" in order to prevent proxies
   * from canceling the transaction.  A proxy has the option of canceling
   * a transaction when there is a gap of 3 minutes between responses in a
   * transaction.  To prevent cancellation, the UAS MUST send a non-100
   * provisional response at every minute, to handle the possibility of
   * lost provisional responses.
   * https://tools.ietf.org/html/rfc3261#section-13.3.1.1
   * @param options - Progress options bucket.
   */
  progress(e = { statusCode: 180 }) {
    if (!this.progressable)
      throw new ne(`${this.message.method} not progressable in state ${this.transaction.state}.`);
    if (!this.earlyDialog) {
      const c = this.transaction;
      if (!(c instanceof L))
        throw new Error("Transaction not instance of InviteClientTransaction.");
      const h = we.initialDialogStateForUserAgentServer(this.message, this.toTag, !0);
      this.earlyDialog = new Ae(c, this.core, h);
    }
    const t = this.message.getHeaders("record-route").map((c) => `Record-Route: ${c}`), s = `Contact: ${this.core.configuration.contact}`;
    e.extraHeaders = e.extraHeaders || [], e.extraHeaders = e.extraHeaders.concat(t), e.extraHeaders.push(s);
    const i = super.progress(e), r = this.earlyDialog, n = Object.assign(Object.assign({}, i), { session: r });
    return e.body && this.earlyDialog.signalingState !== v.Stable && this.earlyDialog.signalingStateTransition(e.body), n;
  }
  /**
   * 13.3.1.2 The INVITE is Redirected
   * If the UAS decides to redirect the call, a 3xx response is sent.  A
   * 300 (Multiple Choices), 301 (Moved Permanently) or 302 (Moved
   * Temporarily) response SHOULD contain a Contact header field
   * containing one or more URIs of new addresses to be tried.  The
   * response is passed to the INVITE server transaction, which will deal
   * with its retransmissions.
   * https://tools.ietf.org/html/rfc3261#section-13.3.1.2
   * @param contacts - Contacts to redirect to.
   * @param options - Redirect options bucket.
   */
  redirect(e, t = { statusCode: 302 }) {
    return super.redirect(e, t);
  }
  /**
   * 13.3.1.3 The INVITE is Rejected
   * A common scenario occurs when the callee is currently not willing or
   * able to take additional calls at this end system.  A 486 (Busy Here)
   * SHOULD be returned in such a scenario.
   * https://tools.ietf.org/html/rfc3261#section-13.3.1.3
   * @param options - Reject options bucket.
   */
  reject(e = { statusCode: 486 }) {
    return super.reject(e);
  }
}
class Lt extends M {
  constructor(e, t, s) {
    super(V, e, t, s);
  }
}
class Bt extends M {
  constructor(e, t, s) {
    super(V, e, t, s);
  }
}
class jt extends ee {
  constructor(e, t, s) {
    super(j, e, t, s), this.core = e;
  }
}
class Vt extends M {
  constructor(e, t, s) {
    const i = e.createOutgoingRequestMessage(y.SUBSCRIBE, s);
    super(V, e.userAgentCore, i, t), this.dialog = e;
  }
  waitNotifyStop() {
  }
  /**
   * Receive a response from the transaction layer.
   * @param message - Incoming response message.
   */
  receiveResponse(e) {
    if (e.statusCode && e.statusCode >= 200 && e.statusCode < 300) {
      const t = e.getHeader("Expires");
      if (!t)
        this.logger.warn("Expires header missing in a 200-class response to SUBSCRIBE");
      else {
        const s = Number(t);
        this.dialog.subscriptionExpires > s && (this.dialog.subscriptionExpires = s);
      }
    }
    e.statusCode && e.statusCode >= 400 && e.statusCode < 700 && [404, 405, 410, 416, 480, 481, 482, 483, 484, 485, 489, 501, 604].includes(e.statusCode) && this.dialog.terminate(), super.receiveResponse(e);
  }
}
class Ye extends we {
  constructor(e, t, s, i, r, n) {
    super(i, r), this.delegate = n, this._autoRefresh = !1, this._subscriptionEvent = e, this._subscriptionExpires = t, this._subscriptionExpiresInitial = t, this._subscriptionExpiresLastSet = Math.floor(Date.now() / 1e3), this._subscriptionRefresh = void 0, this._subscriptionRefreshLastSet = void 0, this._subscriptionState = s, this.logger = i.loggerFactory.getLogger("sip.subscribe-dialog"), this.logger.log(`SUBSCRIBE dialog ${this.id} constructed`);
  }
  /**
   * When a UAC receives a response that establishes a dialog, it
   * constructs the state of the dialog.  This state MUST be maintained
   * for the duration of the dialog.
   * https://tools.ietf.org/html/rfc3261#section-12.1.2
   * @param outgoingRequestMessage - Outgoing request message for dialog.
   * @param incomingResponseMessage - Incoming response message creating dialog.
   */
  static initialDialogStateForSubscription(e, t) {
    const i = t.getHeaders("record-route"), r = t.parseHeader("contact");
    if (!r)
      throw new Error("Contact undefined.");
    if (!(r instanceof U))
      throw new Error("Contact not instance of NameAddrHeader.");
    const n = r.uri, c = e.cseq, h = void 0, u = e.callId, d = e.fromTag, g = t.fromTag;
    if (!u)
      throw new Error("Call id undefined.");
    if (!d)
      throw new Error("From tag undefined.");
    if (!g)
      throw new Error("To tag undefined.");
    if (!e.from)
      throw new Error("From undefined.");
    if (!e.to)
      throw new Error("To undefined.");
    const E = e.from.uri, S = e.to.uri;
    return {
      id: u + d + g,
      early: !1,
      callId: u,
      localTag: d,
      remoteTag: g,
      localSequenceNumber: c,
      remoteSequenceNumber: h,
      localURI: E,
      remoteURI: S,
      remoteTarget: n,
      routeSet: i,
      secure: !1
    };
  }
  dispose() {
    super.dispose(), this.N && (clearTimeout(this.N), this.N = void 0), this.refreshTimerClear(), this.logger.log(`SUBSCRIBE dialog ${this.id} destroyed`);
  }
  get autoRefresh() {
    return this._autoRefresh;
  }
  set autoRefresh(e) {
    this._autoRefresh = !0, this.refreshTimerSet();
  }
  get subscriptionEvent() {
    return this._subscriptionEvent;
  }
  /** Number of seconds until subscription expires. */
  get subscriptionExpires() {
    const e = Math.floor(Date.now() / 1e3) - this._subscriptionExpiresLastSet, t = this._subscriptionExpires - e;
    return Math.max(t, 0);
  }
  set subscriptionExpires(e) {
    if (e < 0)
      throw new Error("Expires must be greater than or equal to zero.");
    if (this._subscriptionExpires = e, this._subscriptionExpiresLastSet = Math.floor(Date.now() / 1e3), this.autoRefresh) {
      const t = this.subscriptionRefresh;
      (t === void 0 || t >= e) && this.refreshTimerSet();
    }
  }
  get subscriptionExpiresInitial() {
    return this._subscriptionExpiresInitial;
  }
  /** Number of seconds until subscription auto refresh. */
  get subscriptionRefresh() {
    if (this._subscriptionRefresh === void 0 || this._subscriptionRefreshLastSet === void 0)
      return;
    const e = Math.floor(Date.now() / 1e3) - this._subscriptionRefreshLastSet, t = this._subscriptionRefresh - e;
    return Math.max(t, 0);
  }
  get subscriptionState() {
    return this._subscriptionState;
  }
  /**
   * Receive in dialog request message from transport.
   * @param message -  The incoming request message.
   */
  receiveRequest(e) {
    if (this.logger.log(`SUBSCRIBE dialog ${this.id} received ${e.method} request`), !this.sequenceGuard(e)) {
      this.logger.log(`SUBSCRIBE dialog ${this.id} rejected out of order ${e.method} request.`);
      return;
    }
    switch (super.receiveRequest(e), e.method) {
      case y.NOTIFY:
        this.onNotify(e);
        break;
      default:
        this.logger.log(`SUBSCRIBE dialog ${this.id} received unimplemented ${e.method} request`), this.core.replyStateless(e, { statusCode: 501 });
        break;
    }
  }
  /**
   * 4.1.2.2.  Refreshing of Subscriptions
   * https://tools.ietf.org/html/rfc6665#section-4.1.2.2
   */
  refresh() {
    const e = "Allow: " + ae.toString(), t = {};
    return t.extraHeaders = (t.extraHeaders || []).slice(), t.extraHeaders.push(e), t.extraHeaders.push("Event: " + this.subscriptionEvent), t.extraHeaders.push("Expires: " + this.subscriptionExpiresInitial), t.extraHeaders.push("Contact: " + this.core.configuration.contact.toString()), this.subscribe(void 0, t);
  }
  /**
   * 4.1.2.2.  Refreshing of Subscriptions
   * https://tools.ietf.org/html/rfc6665#section-4.1.2.2
   * @param delegate - Delegate to handle responses.
   * @param options - Options bucket.
   */
  subscribe(e, t = {}) {
    var s;
    if (this.subscriptionState !== A.Pending && this.subscriptionState !== A.Active)
      throw new Error(`Invalid state ${this.subscriptionState}. May only re-subscribe while in state "pending" or "active".`);
    this.logger.log(`SUBSCRIBE dialog ${this.id} sending SUBSCRIBE request`);
    const i = new Vt(this, e, t);
    return this.N && (clearTimeout(this.N), this.N = void 0), !((s = t.extraHeaders) === null || s === void 0) && s.includes("Expires: 0") || (this.N = setTimeout(() => this.timerN(), N.TIMER_N)), i;
  }
  /**
   * 4.4.1.  Dialog Creation and Termination
   * A subscription is destroyed after a notifier sends a NOTIFY request
   * with a "Subscription-State" of "terminated", or in certain error
   * situations described elsewhere in this document.
   * https://tools.ietf.org/html/rfc6665#section-4.4.1
   */
  terminate() {
    this.stateTransition(A.Terminated), this.onTerminated();
  }
  /**
   * 4.1.2.3.  Unsubscribing
   * https://tools.ietf.org/html/rfc6665#section-4.1.2.3
   */
  unsubscribe() {
    const e = "Allow: " + ae.toString(), t = {};
    return t.extraHeaders = (t.extraHeaders || []).slice(), t.extraHeaders.push(e), t.extraHeaders.push("Event: " + this.subscriptionEvent), t.extraHeaders.push("Expires: 0"), t.extraHeaders.push("Contact: " + this.core.configuration.contact.toString()), this.subscribe(void 0, t);
  }
  /**
   * Handle in dialog NOTIFY requests.
   * This does not include the first NOTIFY which created the dialog.
   * @param message - The incoming NOTIFY request message.
   */
  onNotify(e) {
    const t = e.parseHeader("Event").event;
    if (!t || t !== this.subscriptionEvent) {
      this.core.replyStateless(e, { statusCode: 489 });
      return;
    }
    this.N && (clearTimeout(this.N), this.N = void 0);
    const s = e.parseHeader("Subscription-State");
    if (!s || !s.state) {
      this.core.replyStateless(e, { statusCode: 489 });
      return;
    }
    const i = s.state, r = s.expires ? Math.max(s.expires, 0) : void 0;
    switch (i) {
      case "pending":
        this.stateTransition(A.Pending, r);
        break;
      case "active":
        this.stateTransition(A.Active, r);
        break;
      case "terminated":
        this.stateTransition(A.Terminated, r);
        break;
      default:
        this.logger.warn("Unrecognized subscription state.");
        break;
    }
    const n = new $e(this, e);
    this.delegate && this.delegate.onNotify ? this.delegate.onNotify(n) : n.accept();
  }
  onRefresh(e) {
    this.delegate && this.delegate.onRefresh && this.delegate.onRefresh(e);
  }
  onTerminated() {
    this.delegate && this.delegate.onTerminated && this.delegate.onTerminated();
  }
  refreshTimerClear() {
    this.refreshTimer && (clearTimeout(this.refreshTimer), this.refreshTimer = void 0);
  }
  refreshTimerSet() {
    if (this.refreshTimerClear(), this.autoRefresh && this.subscriptionExpires > 0) {
      const e = this.subscriptionExpires * 900;
      this._subscriptionRefresh = Math.floor(e / 1e3), this._subscriptionRefreshLastSet = Math.floor(Date.now() / 1e3), this.refreshTimer = setTimeout(() => {
        this.refreshTimer = void 0, this._subscriptionRefresh = void 0, this._subscriptionRefreshLastSet = void 0, this.onRefresh(this.refresh());
      }, e);
    }
  }
  stateTransition(e, t) {
    const s = () => {
      this.logger.warn(`Invalid subscription state transition from ${this.subscriptionState} to ${e}`);
    };
    switch (e) {
      case A.Initial:
        s();
        return;
      case A.NotifyWait:
        s();
        return;
      case A.Pending:
        if (this.subscriptionState !== A.NotifyWait && this.subscriptionState !== A.Pending) {
          s();
          return;
        }
        break;
      case A.Active:
        if (this.subscriptionState !== A.NotifyWait && this.subscriptionState !== A.Pending && this.subscriptionState !== A.Active) {
          s();
          return;
        }
        break;
      case A.Terminated:
        if (this.subscriptionState !== A.NotifyWait && this.subscriptionState !== A.Pending && this.subscriptionState !== A.Active) {
          s();
          return;
        }
        break;
      default:
        s();
        return;
    }
    e === A.Pending && t && (this.subscriptionExpires = t), e === A.Active && t && (this.subscriptionExpires = t), e === A.Terminated && this.dispose(), this._subscriptionState = e;
  }
  /**
   * When refreshing a subscription, a subscriber starts Timer N, set to
   * 64*T1, when it sends the SUBSCRIBE request.  If this Timer N expires
   * prior to the receipt of a NOTIFY request, the subscriber considers
   * the subscription terminated.  If the subscriber receives a success
   * response to the SUBSCRIBE request that indicates that no NOTIFY
   * request will be generated -- such as the 204 response defined for use
   * with the optional extension described in [RFC5839] -- then it MUST
   * cancel Timer N.
   * https://tools.ietf.org/html/rfc6665#section-4.1.2.2
   */
  timerN() {
    this.logger.warn("Timer N expired for SUBSCRIBE dialog. Timed out waiting for NOTIFY."), this.subscriptionState !== A.Terminated && (this.stateTransition(A.Terminated), this.onTerminated());
  }
}
class Gt extends M {
  constructor(e, t, s) {
    const i = t.getHeader("Event");
    if (!i)
      throw new Error("Event undefined");
    const r = t.getHeader("Expires");
    if (!r)
      throw new Error("Expires undefined");
    super(V, e, t, s), this.delegate = s, this.subscriberId = t.callId + t.fromTag + i, this.subscriptionExpiresRequested = this.subscriptionExpires = Number(r), this.subscriptionEvent = i, this.subscriptionState = A.NotifyWait, this.waitNotifyStart();
  }
  /**
   * Destructor.
   * Note that Timer N may live on waiting for an initial NOTIFY and
   * the delegate may still receive that NOTIFY. If you don't want
   * that behavior then either clear the delegate so the delegate
   * doesn't get called (a 200 will be sent in response to the NOTIFY)
   * or call `waitNotifyStop` which will clear Timer N and remove this
   * UAC from the core (a 481 will be sent in response to the NOTIFY).
   */
  dispose() {
    super.dispose();
  }
  /**
   * Handle out of dialog NOTIFY associated with SUBSCRIBE request.
   * This is the first NOTIFY received after the SUBSCRIBE request.
   * @param uas - User agent server handling the subscription creating NOTIFY.
   */
  onNotify(e) {
    const t = e.message.parseHeader("Event").event;
    if (!t || t !== this.subscriptionEvent) {
      this.logger.warn("Failed to parse event."), e.reject({ statusCode: 489 });
      return;
    }
    const s = e.message.parseHeader("Subscription-State");
    if (!s || !s.state) {
      this.logger.warn("Failed to parse subscription state."), e.reject({ statusCode: 489 });
      return;
    }
    const i = s.state;
    switch (i) {
      case "pending":
        break;
      case "active":
        break;
      case "terminated":
        break;
      default:
        this.logger.warn(`Invalid subscription state ${i}`), e.reject({ statusCode: 489 });
        return;
    }
    if (i !== "terminated" && !e.message.parseHeader("contact")) {
      this.logger.warn("Failed to parse contact."), e.reject({ statusCode: 489 });
      return;
    }
    if (this.dialog)
      throw new Error("Dialog already created. This implementation only supports install of single subscriptions.");
    switch (this.waitNotifyStop(), this.subscriptionExpires = s.expires ? Math.min(this.subscriptionExpires, Math.max(s.expires, 0)) : this.subscriptionExpires, i) {
      case "pending":
        this.subscriptionState = A.Pending;
        break;
      case "active":
        this.subscriptionState = A.Active;
        break;
      case "terminated":
        this.subscriptionState = A.Terminated;
        break;
      default:
        throw new Error(`Unrecognized state ${i}.`);
    }
    if (this.subscriptionState !== A.Terminated) {
      const r = Ye.initialDialogStateForSubscription(this.message, e.message);
      this.dialog = new Ye(this.subscriptionEvent, this.subscriptionExpires, this.subscriptionState, this.core, r);
    }
    if (this.delegate && this.delegate.onNotify) {
      const r = e, n = this.dialog;
      this.delegate.onNotify({ request: r, subscription: n });
    } else
      e.accept();
  }
  waitNotifyStart() {
    this.N || (this.core.subscribers.set(this.subscriberId, this), this.N = setTimeout(() => this.timerN(), N.TIMER_N));
  }
  waitNotifyStop() {
    this.N && (this.core.subscribers.delete(this.subscriberId), clearTimeout(this.N), this.N = void 0);
  }
  /**
   * Receive a response from the transaction layer.
   * @param message - Incoming response message.
   */
  receiveResponse(e) {
    if (this.authenticationGuard(e)) {
      if (e.statusCode && e.statusCode >= 200 && e.statusCode < 300) {
        const t = e.getHeader("Expires");
        if (!t)
          this.logger.warn("Expires header missing in a 200-class response to SUBSCRIBE");
        else {
          const s = Number(t);
          s > this.subscriptionExpiresRequested && this.logger.warn("Expires header in a 200-class response to SUBSCRIBE with a higher value than the one in the request"), s < this.subscriptionExpires && (this.subscriptionExpires = s);
        }
        this.dialog && this.dialog.subscriptionExpires > this.subscriptionExpires && (this.dialog.subscriptionExpires = this.subscriptionExpires);
      }
      e.statusCode && e.statusCode >= 300 && e.statusCode < 700 && this.waitNotifyStop(), super.receiveResponse(e);
    }
  }
  /**
   * To ensure that subscribers do not wait indefinitely for a
   * subscription to be established, a subscriber starts a Timer N, set to
   * 64*T1, when it sends a SUBSCRIBE request.  If this Timer N expires
   * prior to the receipt of a NOTIFY request, the subscriber considers
   * the subscription failed, and cleans up any state associated with the
   * subscription attempt.
   * https://tools.ietf.org/html/rfc6665#section-4.1.2.4
   */
  timerN() {
    this.logger.warn("Timer N expired for SUBSCRIBE user agent client. Timed out waiting for NOTIFY."), this.waitNotifyStop(), this.delegate && this.delegate.onNotifyTimeout && this.delegate.onNotifyTimeout();
  }
}
class Kt extends ee {
  constructor(e, t, s) {
    super(j, e, t, s), this.core = e;
  }
}
const Ze = ["application/sdp", "application/dtmf-relay"];
class Wt {
  /**
   * Constructor.
   * @param configuration - Configuration.
   * @param delegate - Delegate.
   */
  constructor(e, t = {}) {
    this.userAgentClients = /* @__PURE__ */ new Map(), this.userAgentServers = /* @__PURE__ */ new Map(), this.configuration = e, this.delegate = t, this.dialogs = /* @__PURE__ */ new Map(), this.subscribers = /* @__PURE__ */ new Map(), this.logger = e.loggerFactory.getLogger("sip.user-agent-core");
  }
  /** Destructor. */
  dispose() {
    this.reset();
  }
  /** Reset. */
  reset() {
    this.dialogs.forEach((e) => e.dispose()), this.dialogs.clear(), this.subscribers.forEach((e) => e.dispose()), this.subscribers.clear(), this.userAgentClients.forEach((e) => e.dispose()), this.userAgentClients.clear(), this.userAgentServers.forEach((e) => e.dispose()), this.userAgentServers.clear();
  }
  /** Logger factory. */
  get loggerFactory() {
    return this.configuration.loggerFactory;
  }
  /** Transport. */
  get transport() {
    const e = this.configuration.transportAccessor();
    if (!e)
      throw new Error("Transport undefined.");
    return e;
  }
  /**
   * Send INVITE.
   * @param request - Outgoing request.
   * @param delegate - Request delegate.
   */
  invite(e, t) {
    return new Ut(this, e, t);
  }
  /**
   * Send MESSAGE.
   * @param request - Outgoing request.
   * @param delegate - Request delegate.
   */
  message(e, t) {
    return new ot(this, e, t);
  }
  /**
   * Send PUBLISH.
   * @param request - Outgoing request.
   * @param delegate - Request delegate.
   */
  publish(e, t) {
    return new Lt(this, e, t);
  }
  /**
   * Send REGISTER.
   * @param request - Outgoing request.
   * @param delegate - Request delegate.
   */
  register(e, t) {
    return new Bt(this, e, t);
  }
  /**
   * Send SUBSCRIBE.
   * @param request - Outgoing request.
   * @param delegate - Request delegate.
   */
  subscribe(e, t) {
    return new Gt(this, e, t);
  }
  /**
   * Send a request.
   * @param request - Outgoing request.
   * @param delegate - Request delegate.
   */
  request(e, t) {
    return new M(V, this, e, t);
  }
  /**
   * Outgoing request message factory function.
   * @param method - Method.
   * @param requestURI - Request-URI.
   * @param fromURI - From URI.
   * @param toURI - To URI.
   * @param options - Request options.
   * @param extraHeaders - Extra headers to add.
   * @param body - Message body.
   */
  makeOutgoingRequestMessage(e, t, s, i, r, n, c) {
    const h = this.configuration.sipjsId, u = this.configuration.displayName, d = this.configuration.viaForceRport, g = this.configuration.hackViaTcp, E = this.configuration.supportedOptionTags.slice();
    e === y.REGISTER && E.push("path", "gruu"), e === y.INVITE && (this.configuration.contact.pubGruu || this.configuration.contact.tempGruu) && E.push("gruu");
    const S = this.configuration.routeSet, D = this.configuration.userAgentHeaderFieldValue, R = this.configuration.viaHost, m = Object.assign(Object.assign({}, {
      callIdPrefix: h,
      forceRport: d,
      fromDisplayName: u,
      hackViaTcp: g,
      optionTags: E,
      routeSet: S,
      userAgentString: D,
      viaHost: R
    }), r);
    return new le(e, t, s, i, m, n, c);
  }
  /**
   * Handle an incoming request message from the transport.
   * @param message - Incoming request message from transport layer.
   */
  receiveIncomingRequestFromTransport(e) {
    this.receiveRequestFromTransport(e);
  }
  /**
   * Handle an incoming response message from the transport.
   * @param message - Incoming response message from transport layer.
   */
  receiveIncomingResponseFromTransport(e) {
    this.receiveResponseFromTransport(e);
  }
  /**
   * A stateless UAS is a UAS that does not maintain transaction state.
   * It replies to requests normally, but discards any state that would
   * ordinarily be retained by a UAS after a response has been sent.  If a
   * stateless UAS receives a retransmission of a request, it regenerates
   * the response and re-sends it, just as if it were replying to the first
   * instance of the request. A UAS cannot be stateless unless the request
   * processing for that method would always result in the same response
   * if the requests are identical. This rules out stateless registrars,
   * for example.  Stateless UASs do not use a transaction layer; they
   * receive requests directly from the transport layer and send responses
   * directly to the transport layer.
   * https://tools.ietf.org/html/rfc3261#section-8.2.7
   * @param message - Incoming request message to reply to.
   * @param statusCode - Status code to reply with.
   */
  replyStateless(e, t) {
    const s = this.configuration.userAgentHeaderFieldValue, i = this.configuration.supportedOptionTagsResponse;
    t = Object.assign(Object.assign({}, t), { userAgent: s, supported: i });
    const r = rt(e, t);
    return this.transport.send(r.message).catch((n) => {
      n instanceof Error && this.logger.error(n.message), this.logger.error(`Transport error occurred sending stateless reply to ${e.method} request.`);
    }), r;
  }
  /**
   * In Section 18.2.1, replace the last paragraph with:
   *
   * Next, the server transport attempts to match the request to a
   * server transaction.  It does so using the matching rules described
   * in Section 17.2.3.  If a matching server transaction is found, the
   * request is passed to that transaction for processing.  If no match
   * is found, the request is passed to the core, which may decide to
   * construct a new server transaction for that request.
   * https://tools.ietf.org/html/rfc6026#section-8.10
   * @param message - Incoming request message from transport layer.
   */
  receiveRequestFromTransport(e) {
    const t = e.viaBranch, s = this.userAgentServers.get(t);
    if (e.method === y.ACK && s && s.transaction.state === p.Accepted && s instanceof Oe) {
      this.logger.warn(`Discarding out of dialog ACK after 2xx response sent on transaction ${t}.`);
      return;
    }
    if (e.method === y.CANCEL) {
      s ? (this.replyStateless(e, { statusCode: 200 }), s.transaction instanceof L && s.transaction.state === p.Proceeding && s instanceof Oe && s.receiveCancel(e)) : this.replyStateless(e, { statusCode: 481 });
      return;
    }
    if (s) {
      s.transaction.receiveRequest(e);
      return;
    }
    this.receiveRequest(e);
  }
  /**
   * UAC and UAS procedures depend strongly on two factors.  First, based
   * on whether the request or response is inside or outside of a dialog,
   * and second, based on the method of a request.  Dialogs are discussed
   * thoroughly in Section 12; they represent a peer-to-peer relationship
   * between user agents and are established by specific SIP methods, such
   * as INVITE.
   * @param message - Incoming request message.
   */
  receiveRequest(e) {
    if (!ae.includes(e.method)) {
      const i = "Allow: " + ae.toString();
      this.replyStateless(e, {
        statusCode: 405,
        extraHeaders: [i]
      });
      return;
    }
    if (!e.ruri)
      throw new Error("Request-URI undefined.");
    if (e.ruri.scheme !== "sip") {
      this.replyStateless(e, { statusCode: 416 });
      return;
    }
    const t = e.ruri, s = (i) => !!i && i.user === t.user;
    if (!s(this.configuration.aor) && !(s(this.configuration.contact.uri) || s(this.configuration.contact.pubGruu) || s(this.configuration.contact.tempGruu))) {
      this.logger.warn("Request-URI does not point to us."), e.method !== y.ACK && this.replyStateless(e, { statusCode: 404 });
      return;
    }
    if (e.method === y.INVITE && !e.hasHeader("Contact")) {
      this.replyStateless(e, {
        statusCode: 400,
        reasonPhrase: "Missing Contact Header"
      });
      return;
    }
    if (!e.toTag) {
      const i = e.viaBranch;
      if (!this.userAgentServers.has(i) && Array.from(this.userAgentServers.values()).some((n) => n.transaction.request.fromTag === e.fromTag && n.transaction.request.callId === e.callId && n.transaction.request.cseq === e.cseq)) {
        this.replyStateless(e, { statusCode: 482 });
        return;
      }
    }
    e.toTag ? this.receiveInsideDialogRequest(e) : this.receiveOutsideDialogRequest(e);
  }
  /**
   * Once a dialog has been established between two UAs, either of them
   * MAY initiate new transactions as needed within the dialog.  The UA
   * sending the request will take the UAC role for the transaction.  The
   * UA receiving the request will take the UAS role.  Note that these may
   * be different roles than the UAs held during the transaction that
   * established the dialog.
   * https://tools.ietf.org/html/rfc3261#section-12.2
   * @param message - Incoming request message.
   */
  receiveInsideDialogRequest(e) {
    if (e.method === y.NOTIFY) {
      const i = e.parseHeader("Event");
      if (!i || !i.event) {
        this.replyStateless(e, { statusCode: 489 });
        return;
      }
      const r = e.callId + e.toTag + i.event, n = this.subscribers.get(r);
      if (n) {
        const c = new $e(this, e);
        n.onNotify(c);
        return;
      }
    }
    const t = e.callId + e.toTag + e.fromTag, s = this.dialogs.get(t);
    if (s) {
      if (e.method === y.OPTIONS) {
        const i = "Allow: " + ae.toString(), r = "Accept: " + Ze.toString();
        this.replyStateless(e, {
          statusCode: 200,
          extraHeaders: [i, r]
        });
        return;
      }
      s.receiveRequest(e);
      return;
    }
    e.method !== y.ACK && this.replyStateless(e, { statusCode: 481 });
  }
  /**
   * Assuming all of the checks in the previous subsections are passed,
   * the UAS processing becomes method-specific.
   *  https://tools.ietf.org/html/rfc3261#section-8.2.5
   * @param message - Incoming request message.
   */
  receiveOutsideDialogRequest(e) {
    switch (e.method) {
      case y.ACK:
        break;
      case y.BYE:
        this.replyStateless(e, { statusCode: 481 });
        break;
      case y.CANCEL:
        throw new Error(`Unexpected out of dialog request method ${e.method}.`);
      case y.INFO:
        this.replyStateless(e, { statusCode: 405 });
        break;
      case y.INVITE:
        {
          const t = new Oe(this, e);
          this.delegate.onInvite ? this.delegate.onInvite(t) : t.reject();
        }
        break;
      case y.MESSAGE:
        {
          const t = new ct(this, e);
          this.delegate.onMessage ? this.delegate.onMessage(t) : t.accept();
        }
        break;
      case y.NOTIFY:
        {
          const t = new $e(this, e);
          this.delegate.onNotify ? this.delegate.onNotify(t) : t.reject({ statusCode: 405 });
        }
        break;
      case y.OPTIONS:
        {
          const t = "Allow: " + ae.toString(), s = "Accept: " + Ze.toString();
          this.replyStateless(e, {
            statusCode: 200,
            extraHeaders: [t, s]
          });
        }
        break;
      case y.REFER:
        {
          const t = new ht(this, e);
          this.delegate.onRefer ? this.delegate.onRefer(t) : t.reject({ statusCode: 405 });
        }
        break;
      case y.REGISTER:
        {
          const t = new jt(this, e);
          this.delegate.onRegister ? this.delegate.onRegister(t) : t.reject({ statusCode: 405 });
        }
        break;
      case y.SUBSCRIBE:
        {
          const t = new Kt(this, e);
          this.delegate.onSubscribe ? this.delegate.onSubscribe(t) : t.reject({ statusCode: 480 });
        }
        break;
      default:
        throw new Error(`Unexpected out of dialog request method ${e.method}.`);
    }
  }
  /**
   * Responses are first processed by the transport layer and then passed
   * up to the transaction layer.  The transaction layer performs its
   * processing and then passes the response up to the TU.  The majority
   * of response processing in the TU is method specific.  However, there
   * are some general behaviors independent of the method.
   * https://tools.ietf.org/html/rfc3261#section-8.1.3
   * @param message - Incoming response message from transport layer.
   */
  receiveResponseFromTransport(e) {
    if (e.getHeaders("via").length > 1) {
      this.logger.warn("More than one Via header field present in the response, dropping");
      return;
    }
    const t = e.viaBranch + e.method, s = this.userAgentClients.get(t);
    s ? s.transaction.receiveResponse(e) : this.logger.warn(`Discarding unmatched ${e.statusCode} response to ${e.method} ${t}.`);
  }
}
function Yt() {
  return (a) => !a.audio && !a.video ? Promise.resolve(new MediaStream()) : navigator.mediaDevices === void 0 ? Promise.reject(new Error("Media devices not available in insecure contexts.")) : navigator.mediaDevices.getUserMedia.call(navigator.mediaDevices, a);
}
function Zt() {
  return {
    bundlePolicy: "balanced",
    certificates: void 0,
    iceCandidatePoolSize: 0,
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    iceTransportPolicy: "all",
    rtcpMuxPolicy: "require"
  };
}
class se {
  /**
   * Constructor
   * @param logger - A logger
   * @param mediaStreamFactory - A factory to provide a MediaStream
   * @param options - Options passed from the SessionDescriptionHandleFactory
   */
  constructor(e, t, s) {
    e.debug("SessionDescriptionHandler.constructor"), this.logger = e, this.mediaStreamFactory = t, this.sessionDescriptionHandlerConfiguration = s, this._localMediaStream = new MediaStream(), this._remoteMediaStream = new MediaStream(), this._peerConnection = new RTCPeerConnection(s == null ? void 0 : s.peerConnectionConfiguration), this.initPeerConnectionEventHandlers();
  }
  /**
   * The local media stream currently being sent.
   *
   * @remarks
   * The local media stream initially has no tracks, so the presence of tracks
   * should not be assumed. Furthermore, tracks may be added or removed if the
   * local media changes - for example, on upgrade from audio only to a video session.
   * At any given time there will be at most one audio track and one video track
   * (it's possible that this restriction may not apply to sub-classes).
   * Use `MediaStream.onaddtrack` or add a listener for the `addtrack` event
   * to detect when a new track becomes available:
   * https://developer.mozilla.org/en-US/docs/Web/API/MediaStream/onaddtrack
   */
  get localMediaStream() {
    return this._localMediaStream;
  }
  /**
   * The remote media stream currently being received.
   *
   * @remarks
   * The remote media stream initially has no tracks, so the presence of tracks
   * should not be assumed. Furthermore, tracks may be added or removed if the
   * remote media changes - for example, on upgrade from audio only to a video session.
   * At any given time there will be at most one audio track and one video track
   * (it's possible that this restriction may not apply to sub-classes).
   * Use `MediaStream.onaddtrack` or add a listener for the `addtrack` event
   * to detect when a new track becomes available:
   * https://developer.mozilla.org/en-US/docs/Web/API/MediaStream/onaddtrack
   */
  get remoteMediaStream() {
    return this._remoteMediaStream;
  }
  /**
   * The data channel. Undefined before it is created.
   */
  get dataChannel() {
    return this._dataChannel;
  }
  /**
   * The peer connection. Undefined if peer connection has closed.
   *
   * @remarks
   * Use the peerConnectionDelegate to get access to the events associated
   * with the RTCPeerConnection. For example...
   *
   * Do NOT do this...
   * ```ts
   * peerConnection.onicecandidate = (event) => {
   *   // do something
   * };
   * ```
   * Instead, do this...
   * ```ts
   * peerConnection.peerConnectionDelegate = {
   *   onicecandidate: (event) => {
   *     // do something
   *   }
   * };
   * ```
   * While access to the underlying `RTCPeerConnection` is provided, note that
   * using methods which modify it may break the operation of this class.
   * In particular, this class depends on exclusive access to the
   * event handler properties. If you need access to the peer connection
   * events, either register for events using `addEventListener()` on
   * the `RTCPeerConnection` or set the `peerConnectionDelegate` on
   * this `SessionDescriptionHandler`.
   */
  get peerConnection() {
    return this._peerConnection;
  }
  /**
   * A delegate which provides access to the peer connection event handlers.
   *
   * @remarks
   * Use the peerConnectionDelegate to get access to the events associated
   * with the RTCPeerConnection. For example...
   *
   * Do NOT do this...
   * ```ts
   * peerConnection.onicecandidate = (event) => {
   *   // do something
   * };
   * ```
   * Instead, do this...
   * ```
   * peerConnection.peerConnectionDelegate = {
   *   onicecandidate: (event) => {
   *     // do something
   *   }
   * };
   * ```
   * Setting the peer connection event handlers directly is not supported
   * and may break this class. As this class depends on exclusive access
   * to them. This delegate is intended to provide access to the
   * RTCPeerConnection events in a fashion which is supported.
   */
  get peerConnectionDelegate() {
    return this._peerConnectionDelegate;
  }
  set peerConnectionDelegate(e) {
    this._peerConnectionDelegate = e;
  }
  // The addtrack event does not get fired when JavaScript code explicitly adds tracks to the stream (by calling addTrack()).
  // https://developer.mozilla.org/en-US/docs/Web/API/MediaStream/onaddtrack
  static dispatchAddTrackEvent(e, t) {
    e.dispatchEvent(new MediaStreamTrackEvent("addtrack", { track: t }));
  }
  // The removetrack event does not get fired when JavaScript code explicitly removes tracks from the stream (by calling removeTrack()).
  // https://developer.mozilla.org/en-US/docs/Web/API/MediaStream/onremovetrack
  static dispatchRemoveTrackEvent(e, t) {
    e.dispatchEvent(new MediaStreamTrackEvent("removetrack", { track: t }));
  }
  /**
   * Stop tracks and close peer connection.
   */
  close() {
    this.logger.debug("SessionDescriptionHandler.close"), this._peerConnection !== void 0 && (this._peerConnection.getReceivers().forEach((e) => {
      e.track && e.track.stop();
    }), this._peerConnection.getSenders().forEach((e) => {
      e.track && e.track.stop();
    }), this._dataChannel && this._dataChannel.close(), this._peerConnection.close(), this._peerConnection = void 0);
  }
  /**
   * Helper function to enable/disable media tracks.
   * @param enable - If true enable tracks, otherwise disable tracks.
   */
  enableReceiverTracks(e) {
    const t = this.peerConnection;
    if (!t)
      throw new Error("Peer connection closed.");
    t.getReceivers().forEach((s) => {
      s.track && (s.track.enabled = e);
    });
  }
  /**
   * Helper function to enable/disable media tracks.
   * @param enable - If true enable tracks, otherwise disable tracks.
   */
  enableSenderTracks(e) {
    const t = this.peerConnection;
    if (!t)
      throw new Error("Peer connection closed.");
    t.getSenders().forEach((s) => {
      s.track && (s.track.enabled = e);
    });
  }
  /**
   * Creates an offer or answer.
   * @param options - Options bucket.
   * @param modifiers - Modifiers.
   */
  getDescription(e, t) {
    var s, i;
    if (this.logger.debug("SessionDescriptionHandler.getDescription"), this._peerConnection === void 0)
      return Promise.reject(new Error("Peer connection closed."));
    this.onDataChannel = e == null ? void 0 : e.onDataChannel;
    const r = (s = e == null ? void 0 : e.offerOptions) === null || s === void 0 ? void 0 : s.iceRestart, n = (e == null ? void 0 : e.iceGatheringTimeout) === void 0 ? (i = this.sessionDescriptionHandlerConfiguration) === null || i === void 0 ? void 0 : i.iceGatheringTimeout : e == null ? void 0 : e.iceGatheringTimeout;
    return this.getLocalMediaStream(e).then(() => this.updateDirection(e)).then(() => this.createDataChannel(e)).then(() => this.createLocalOfferOrAnswer(e)).then((c) => this.applyModifiers(c, t)).then((c) => this.setLocalSessionDescription(c)).then(() => this.waitForIceGatheringComplete(r, n)).then(() => this.getLocalSessionDescription()).then((c) => ({
      body: c.sdp,
      contentType: "application/sdp"
    })).catch((c) => {
      throw this.logger.error("SessionDescriptionHandler.getDescription failed - " + c), c;
    });
  }
  /**
   * Returns true if the SessionDescriptionHandler can handle the Content-Type described by a SIP message.
   * @param contentType - The content type that is in the SIP Message.
   */
  hasDescription(e) {
    return this.logger.debug("SessionDescriptionHandler.hasDescription"), e === "application/sdp";
  }
  /**
   * Called when ICE gathering completes and resolves any waiting promise.
   * @remarks
   * May be called prior to ICE gathering actually completing to allow the
   * session descirption handler proceed with whatever candidates have been
   * gathered up to this point in time. Use this to stop waiting on ICE to
   * complete if you are implementing your own ICE gathering completion strategy.
   */
  iceGatheringComplete() {
    this.logger.debug("SessionDescriptionHandler.iceGatheringComplete"), this.iceGatheringCompleteTimeoutId !== void 0 && (this.logger.debug("SessionDescriptionHandler.iceGatheringComplete - clearing timeout"), clearTimeout(this.iceGatheringCompleteTimeoutId), this.iceGatheringCompleteTimeoutId = void 0), this.iceGatheringCompletePromise !== void 0 && (this.logger.debug("SessionDescriptionHandler.iceGatheringComplete - resolving promise"), this.iceGatheringCompleteResolve && this.iceGatheringCompleteResolve(), this.iceGatheringCompletePromise = void 0, this.iceGatheringCompleteResolve = void 0, this.iceGatheringCompleteReject = void 0);
  }
  /**
   * Send DTMF via RTP (RFC 4733).
   * Returns true if DTMF send is successful, false otherwise.
   * @param tones - A string containing DTMF digits.
   * @param options - Options object to be used by sendDtmf.
   */
  sendDtmf(e, t) {
    if (this.logger.debug("SessionDescriptionHandler.sendDtmf"), this._peerConnection === void 0)
      return this.logger.error("SessionDescriptionHandler.sendDtmf failed - peer connection closed"), !1;
    const s = this._peerConnection.getSenders();
    if (s.length === 0)
      return this.logger.error("SessionDescriptionHandler.sendDtmf failed - no senders"), !1;
    const i = s[0].dtmf;
    if (!i)
      return this.logger.error("SessionDescriptionHandler.sendDtmf failed - no DTMF sender"), !1;
    const r = t == null ? void 0 : t.duration, n = t == null ? void 0 : t.interToneGap;
    try {
      i.insertDTMF(e, r, n);
    } catch (c) {
      return this.logger.error(c.toString()), !1;
    }
    return this.logger.log("SessionDescriptionHandler.sendDtmf sent via RTP: " + e.toString()), !0;
  }
  /**
   * Sets an offer or answer.
   * @param sdp - The session description.
   * @param options - Options bucket.
   * @param modifiers - Modifiers.
   */
  setDescription(e, t, s) {
    if (this.logger.debug("SessionDescriptionHandler.setDescription"), this._peerConnection === void 0)
      return Promise.reject(new Error("Peer connection closed."));
    this.onDataChannel = t == null ? void 0 : t.onDataChannel;
    const i = this._peerConnection.signalingState === "have-local-offer" ? "answer" : "offer";
    return this.getLocalMediaStream(t).then(() => this.applyModifiers({ sdp: e, type: i }, s)).then((r) => this.setRemoteSessionDescription(r)).catch((r) => {
      throw this.logger.error("SessionDescriptionHandler.setDescription failed - " + r), r;
    });
  }
  /**
   * Applies modifiers to SDP prior to setting the local or remote description.
   * @param sdp - SDP to modify.
   * @param modifiers - Modifiers to apply.
   */
  applyModifiers(e, t) {
    return this.logger.debug("SessionDescriptionHandler.applyModifiers"), !t || t.length === 0 ? Promise.resolve(e) : t.reduce((s, i) => s.then(i), Promise.resolve(e)).then((s) => {
      if (this.logger.debug("SessionDescriptionHandler.applyModifiers - modified sdp"), !s.sdp || !s.type)
        throw new Error("Invalid SDP.");
      return { sdp: s.sdp, type: s.type };
    });
  }
  /**
   * Create a data channel.
   * @remarks
   * Only creates a data channel if SessionDescriptionHandlerOptions.dataChannel is true.
   * Only creates a data channel if creating a local offer.
   * Only if one does not already exist.
   * @param options - Session description handler options.
   */
  createDataChannel(e) {
    if (this._peerConnection === void 0)
      return Promise.reject(new Error("Peer connection closed."));
    if ((e == null ? void 0 : e.dataChannel) !== !0 || this._dataChannel)
      return Promise.resolve();
    switch (this._peerConnection.signalingState) {
      case "stable":
        this.logger.debug("SessionDescriptionHandler.createDataChannel - creating data channel");
        try {
          return this._dataChannel = this._peerConnection.createDataChannel((e == null ? void 0 : e.dataChannelLabel) || "", e == null ? void 0 : e.dataChannelOptions), this.onDataChannel && this.onDataChannel(this._dataChannel), Promise.resolve();
        } catch (t) {
          return Promise.reject(t);
        }
      case "have-remote-offer":
        return Promise.resolve();
      case "have-local-offer":
      case "have-local-pranswer":
      case "have-remote-pranswer":
      case "closed":
      default:
        return Promise.reject(new Error("Invalid signaling state " + this._peerConnection.signalingState));
    }
  }
  /**
   * Depending on current signaling state, create a local offer or answer.
   * @param options - Session description handler options.
   */
  createLocalOfferOrAnswer(e) {
    if (this._peerConnection === void 0)
      return Promise.reject(new Error("Peer connection closed."));
    switch (this._peerConnection.signalingState) {
      case "stable":
        return this.logger.debug("SessionDescriptionHandler.createLocalOfferOrAnswer - creating SDP offer"), this._peerConnection.createOffer(e == null ? void 0 : e.offerOptions);
      case "have-remote-offer":
        return this.logger.debug("SessionDescriptionHandler.createLocalOfferOrAnswer - creating SDP answer"), this._peerConnection.createAnswer(e == null ? void 0 : e.answerOptions);
      case "have-local-offer":
      case "have-local-pranswer":
      case "have-remote-pranswer":
      case "closed":
      default:
        return Promise.reject(new Error("Invalid signaling state " + this._peerConnection.signalingState));
    }
  }
  /**
   * Get a media stream from the media stream factory and set the local media stream.
   * @param options - Session description handler options.
   */
  getLocalMediaStream(e) {
    if (this.logger.debug("SessionDescriptionHandler.getLocalMediaStream"), this._peerConnection === void 0)
      return Promise.reject(new Error("Peer connection closed."));
    let t = Object.assign({}, e == null ? void 0 : e.constraints);
    if (this.localMediaStreamConstraints) {
      if (t.audio = t.audio || this.localMediaStreamConstraints.audio, t.video = t.video || this.localMediaStreamConstraints.video, JSON.stringify(this.localMediaStreamConstraints.audio) === JSON.stringify(t.audio) && JSON.stringify(this.localMediaStreamConstraints.video) === JSON.stringify(t.video))
        return Promise.resolve();
    } else
      t.audio === void 0 && t.video === void 0 && (t = { audio: !0 });
    return this.localMediaStreamConstraints = t, this.mediaStreamFactory(t, this, e).then((s) => this.setLocalMediaStream(s));
  }
  /**
   * Sets the peer connection's sender tracks and local media stream tracks.
   *
   * @remarks
   * Only the first audio and video tracks of the provided MediaStream are utilized.
   * Adds tracks if audio and/or video tracks are not already present, otherwise replaces tracks.
   *
   * @param stream - Media stream containing tracks to be utilized.
   */
  setLocalMediaStream(e) {
    if (this.logger.debug("SessionDescriptionHandler.setLocalMediaStream"), !this._peerConnection)
      throw new Error("Peer connection undefined.");
    const t = this._peerConnection, s = this._localMediaStream, i = [], r = (h) => {
      const u = h.kind;
      if (u !== "audio" && u !== "video")
        throw new Error(`Unknown new track kind ${u}.`);
      const d = t.getSenders().find((g) => g.track && g.track.kind === u);
      d ? i.push(new Promise((g) => {
        this.logger.debug(`SessionDescriptionHandler.setLocalMediaStream - replacing sender ${u} track`), g();
      }).then(() => d.replaceTrack(h).then(() => {
        const g = s.getTracks().find((E) => E.kind === u);
        g && (g.stop(), s.removeTrack(g), se.dispatchRemoveTrackEvent(s, g)), s.addTrack(h), se.dispatchAddTrackEvent(s, h);
      }).catch((g) => {
        throw this.logger.error(`SessionDescriptionHandler.setLocalMediaStream - failed to replace sender ${u} track`), g;
      }))) : i.push(new Promise((g) => {
        this.logger.debug(`SessionDescriptionHandler.setLocalMediaStream - adding sender ${u} track`), g();
      }).then(() => {
        try {
          t.addTrack(h, s);
        } catch (g) {
          throw this.logger.error(`SessionDescriptionHandler.setLocalMediaStream - failed to add sender ${u} track`), g;
        }
        s.addTrack(h), se.dispatchAddTrackEvent(s, h);
      }));
    }, n = e.getAudioTracks();
    n.length && r(n[0]);
    const c = e.getVideoTracks();
    return c.length && r(c[0]), i.reduce((h, u) => h.then(() => u), Promise.resolve());
  }
  /**
   * Gets the peer connection's local session description.
   */
  getLocalSessionDescription() {
    if (this.logger.debug("SessionDescriptionHandler.getLocalSessionDescription"), this._peerConnection === void 0)
      return Promise.reject(new Error("Peer connection closed."));
    const e = this._peerConnection.localDescription;
    return e ? Promise.resolve(e) : Promise.reject(new Error("Failed to get local session description"));
  }
  /**
   * Sets the peer connection's local session description.
   * @param sessionDescription - sessionDescription The session description.
   */
  setLocalSessionDescription(e) {
    return this.logger.debug("SessionDescriptionHandler.setLocalSessionDescription"), this._peerConnection === void 0 ? Promise.reject(new Error("Peer connection closed.")) : this._peerConnection.setLocalDescription(e);
  }
  /**
   * Sets the peer connection's remote session description.
   * @param sessionDescription - The session description.
   */
  setRemoteSessionDescription(e) {
    if (this.logger.debug("SessionDescriptionHandler.setRemoteSessionDescription"), this._peerConnection === void 0)
      return Promise.reject(new Error("Peer connection closed."));
    const t = e.sdp;
    let s;
    switch (this._peerConnection.signalingState) {
      case "stable":
        s = "offer";
        break;
      case "have-local-offer":
        s = "answer";
        break;
      case "have-local-pranswer":
      case "have-remote-offer":
      case "have-remote-pranswer":
      case "closed":
      default:
        return Promise.reject(new Error("Invalid signaling state " + this._peerConnection.signalingState));
    }
    return t ? this._peerConnection.setRemoteDescription({ sdp: t, type: s }) : (this.logger.error("SessionDescriptionHandler.setRemoteSessionDescription failed - cannot set null sdp"), Promise.reject(new Error("SDP is undefined")));
  }
  /**
   * Sets a remote media stream track.
   *
   * @remarks
   * Adds tracks if audio and/or video tracks are not already present, otherwise replaces tracks.
   *
   * @param track - Media stream track to be utilized.
   */
  setRemoteTrack(e) {
    this.logger.debug("SessionDescriptionHandler.setRemoteTrack");
    const t = this._remoteMediaStream;
    t.getTrackById(e.id) ? this.logger.debug(`SessionDescriptionHandler.setRemoteTrack - have remote ${e.kind} track`) : e.kind === "audio" ? (this.logger.debug(`SessionDescriptionHandler.setRemoteTrack - adding remote ${e.kind} track`), t.getAudioTracks().forEach((s) => {
      s.stop(), t.removeTrack(s), se.dispatchRemoveTrackEvent(t, s);
    }), t.addTrack(e), se.dispatchAddTrackEvent(t, e)) : e.kind === "video" && (this.logger.debug(`SessionDescriptionHandler.setRemoteTrack - adding remote ${e.kind} track`), t.getVideoTracks().forEach((s) => {
      s.stop(), t.removeTrack(s), se.dispatchRemoveTrackEvent(t, s);
    }), t.addTrack(e), se.dispatchAddTrackEvent(t, e));
  }
  /**
   * Depending on the current signaling state and the session hold state, update transceiver direction.
   * @param options - Session description handler options.
   */
  updateDirection(e) {
    if (this._peerConnection === void 0)
      return Promise.reject(new Error("Peer connection closed."));
    switch (this._peerConnection.signalingState) {
      case "stable":
        this.logger.debug("SessionDescriptionHandler.updateDirection - setting offer direction");
        {
          const t = (s) => {
            switch (s) {
              case "inactive":
                return e != null && e.hold ? "inactive" : "recvonly";
              case "recvonly":
                return e != null && e.hold ? "inactive" : "recvonly";
              case "sendonly":
                return e != null && e.hold ? "sendonly" : "sendrecv";
              case "sendrecv":
                return e != null && e.hold ? "sendonly" : "sendrecv";
              case "stopped":
                return "stopped";
              default:
                throw new Error("Should never happen");
            }
          };
          this._peerConnection.getTransceivers().forEach((s) => {
            if (s.direction) {
              const i = t(s.direction);
              s.direction !== i && (s.direction = i);
            }
          });
        }
        break;
      case "have-remote-offer":
        this.logger.debug("SessionDescriptionHandler.updateDirection - setting answer direction");
        {
          const t = (() => {
            const i = this._peerConnection.remoteDescription;
            if (!i)
              throw new Error("Failed to read remote offer");
            const r = /a=sendrecv\r\n|a=sendonly\r\n|a=recvonly\r\n|a=inactive\r\n/.exec(i.sdp);
            if (r)
              switch (r[0]) {
                case `a=inactive\r
`:
                  return "inactive";
                case `a=recvonly\r
`:
                  return "recvonly";
                case `a=sendonly\r
`:
                  return "sendonly";
                case `a=sendrecv\r
`:
                  return "sendrecv";
                default:
                  throw new Error("Should never happen");
              }
            return "sendrecv";
          })(), s = (() => {
            switch (t) {
              case "inactive":
                return "inactive";
              case "recvonly":
                return "sendonly";
              case "sendonly":
                return e != null && e.hold ? "inactive" : "recvonly";
              case "sendrecv":
                return e != null && e.hold ? "sendonly" : "sendrecv";
              default:
                throw new Error("Should never happen");
            }
          })();
          this._peerConnection.getTransceivers().forEach((i) => {
            i.direction && i.direction !== "stopped" && i.direction !== s && (i.direction = s);
          });
        }
        break;
      case "have-local-offer":
      case "have-local-pranswer":
      case "have-remote-pranswer":
      case "closed":
      default:
        return Promise.reject(new Error("Invalid signaling state " + this._peerConnection.signalingState));
    }
    return Promise.resolve();
  }
  /**
   * Wait for ICE gathering to complete.
   * @param restart - If true, waits if current state is "complete" (waits for transition to "complete").
   * @param timeout - Milliseconds after which waiting times out. No timeout if 0.
   */
  waitForIceGatheringComplete(e = !1, t = 0) {
    return this.logger.debug("SessionDescriptionHandler.waitForIceGatheringToComplete"), this._peerConnection === void 0 ? Promise.reject("Peer connection closed.") : !e && this._peerConnection.iceGatheringState === "complete" ? (this.logger.debug("SessionDescriptionHandler.waitForIceGatheringToComplete - already complete"), Promise.resolve()) : (this.iceGatheringCompletePromise !== void 0 && (this.logger.debug("SessionDescriptionHandler.waitForIceGatheringToComplete - rejecting prior waiting promise"), this.iceGatheringCompleteReject && this.iceGatheringCompleteReject(new Error("Promise superseded.")), this.iceGatheringCompletePromise = void 0, this.iceGatheringCompleteResolve = void 0, this.iceGatheringCompleteReject = void 0), this.iceGatheringCompletePromise = new Promise((s, i) => {
      this.iceGatheringCompleteResolve = s, this.iceGatheringCompleteReject = i, t > 0 && (this.logger.debug("SessionDescriptionHandler.waitForIceGatheringToComplete - timeout in " + t), this.iceGatheringCompleteTimeoutId = setTimeout(() => {
        this.logger.debug("SessionDescriptionHandler.waitForIceGatheringToComplete - timeout"), this.iceGatheringComplete();
      }, t));
    }), this.iceGatheringCompletePromise);
  }
  /**
   * Initializes the peer connection event handlers
   */
  initPeerConnectionEventHandlers() {
    if (this.logger.debug("SessionDescriptionHandler.initPeerConnectionEventHandlers"), !this._peerConnection)
      throw new Error("Peer connection undefined.");
    const e = this._peerConnection;
    e.onconnectionstatechange = (t) => {
      var s;
      const i = e.connectionState;
      this.logger.debug(`SessionDescriptionHandler.onconnectionstatechange ${i}`), !((s = this._peerConnectionDelegate) === null || s === void 0) && s.onconnectionstatechange && this._peerConnectionDelegate.onconnectionstatechange(t);
    }, e.ondatachannel = (t) => {
      var s;
      this.logger.debug("SessionDescriptionHandler.ondatachannel"), this._dataChannel = t.channel, this.onDataChannel && this.onDataChannel(this._dataChannel), !((s = this._peerConnectionDelegate) === null || s === void 0) && s.ondatachannel && this._peerConnectionDelegate.ondatachannel(t);
    }, e.onicecandidate = (t) => {
      var s;
      this.logger.debug("SessionDescriptionHandler.onicecandidate"), !((s = this._peerConnectionDelegate) === null || s === void 0) && s.onicecandidate && this._peerConnectionDelegate.onicecandidate(t);
    }, e.onicecandidateerror = (t) => {
      var s;
      this.logger.debug("SessionDescriptionHandler.onicecandidateerror"), !((s = this._peerConnectionDelegate) === null || s === void 0) && s.onicecandidateerror && this._peerConnectionDelegate.onicecandidateerror(t);
    }, e.oniceconnectionstatechange = (t) => {
      var s;
      const i = e.iceConnectionState;
      this.logger.debug(`SessionDescriptionHandler.oniceconnectionstatechange ${i}`), !((s = this._peerConnectionDelegate) === null || s === void 0) && s.oniceconnectionstatechange && this._peerConnectionDelegate.oniceconnectionstatechange(t);
    }, e.onicegatheringstatechange = (t) => {
      var s;
      const i = e.iceGatheringState;
      this.logger.debug(`SessionDescriptionHandler.onicegatheringstatechange ${i}`), i === "complete" && this.iceGatheringComplete(), !((s = this._peerConnectionDelegate) === null || s === void 0) && s.onicegatheringstatechange && this._peerConnectionDelegate.onicegatheringstatechange(t);
    }, e.onnegotiationneeded = (t) => {
      var s;
      this.logger.debug("SessionDescriptionHandler.onnegotiationneeded"), !((s = this._peerConnectionDelegate) === null || s === void 0) && s.onnegotiationneeded && this._peerConnectionDelegate.onnegotiationneeded(t);
    }, e.onsignalingstatechange = (t) => {
      var s;
      const i = e.signalingState;
      this.logger.debug(`SessionDescriptionHandler.onsignalingstatechange ${i}`), !((s = this._peerConnectionDelegate) === null || s === void 0) && s.onsignalingstatechange && this._peerConnectionDelegate.onsignalingstatechange(t);
    }, e.ontrack = (t) => {
      var s;
      const i = t.track.kind, r = t.track.enabled ? "enabled" : "disabled";
      this.logger.debug(`SessionDescriptionHandler.ontrack ${i} ${r}`), this.setRemoteTrack(t.track), !((s = this._peerConnectionDelegate) === null || s === void 0) && s.ontrack && this._peerConnectionDelegate.ontrack(t);
    };
  }
}
function dt(a) {
  return (e, t) => {
    a === void 0 && (a = Yt());
    const i = {
      iceGatheringTimeout: (t == null ? void 0 : t.iceGatheringTimeout) !== void 0 ? t == null ? void 0 : t.iceGatheringTimeout : 5e3,
      peerConnectionConfiguration: Object.assign(Object.assign({}, Zt()), t == null ? void 0 : t.peerConnectionConfiguration)
    }, r = e.userAgent.getLogger("sip.SessionDescriptionHandler");
    return new se(r, a, i);
  };
}
class ke {
  constructor(e, t) {
    if (this._state = x.Disconnected, this.transitioningState = !1, this._stateEventEmitter = new ye(), this.logger = e, t) {
      const r = t, n = r == null ? void 0 : r.wsServers, c = r == null ? void 0 : r.maxReconnectionAttempts;
      n !== void 0 && this.logger.warn('The transport option "wsServers" as has apparently been specified and has been deprecated. It will no longer be available starting with SIP.js release 0.16.0. Please update accordingly.'), c !== void 0 && this.logger.warn('The transport option "maxReconnectionAttempts" as has apparently been specified and has been deprecated. It will no longer be available starting with SIP.js release 0.16.0. Please update accordingly.'), n && !t.server && (typeof n == "string" && (t.server = n), n instanceof Array && (t.server = n[0]));
    }
    this.configuration = Object.assign(Object.assign({}, ke.defaultOptions), t);
    const s = this.configuration.server, i = _.parse(s, "absoluteURI");
    if (i === -1)
      throw this.logger.error(`Invalid WebSocket Server URL "${s}"`), new Error("Invalid WebSocket Server URL");
    if (!["wss", "ws", "udp"].includes(i.scheme))
      throw this.logger.error(`Invalid scheme in WebSocket Server URL "${s}"`), new Error("Invalid scheme in WebSocket Server URL");
    this._protocol = i.scheme.toUpperCase();
  }
  dispose() {
    return this.disconnect();
  }
  /**
   * The protocol.
   *
   * @remarks
   * Formatted as defined for the Via header sent-protocol transport.
   * https://tools.ietf.org/html/rfc3261#section-20.42
   */
  get protocol() {
    return this._protocol;
  }
  /**
   * The URL of the WebSocket Server.
   */
  get server() {
    return this.configuration.server;
  }
  /**
   * Transport state.
   */
  get state() {
    return this._state;
  }
  /**
   * Transport state change emitter.
   */
  get stateChange() {
    return this._stateEventEmitter;
  }
  /**
   * The WebSocket.
   */
  get ws() {
    return this._ws;
  }
  /**
   * Connect to network.
   * Resolves once connected. Otherwise rejects with an Error.
   */
  connect() {
    return this._connect();
  }
  /**
   * Disconnect from network.
   * Resolves once disconnected. Otherwise rejects with an Error.
   */
  disconnect() {
    return this._disconnect();
  }
  /**
   * Returns true if the `state` equals "Connected".
   * @remarks
   * This is equivalent to `state === TransportState.Connected`.
   */
  isConnected() {
    return this.state === x.Connected;
  }
  /**
   * Sends a message.
   * Resolves once message is sent. Otherwise rejects with an Error.
   * @param message - Message to send.
   */
  send(e) {
    return this._send(e);
  }
  _connect() {
    switch (this.logger.log(`Connecting ${this.server}`), this.state) {
      case x.Connecting:
        if (this.transitioningState)
          return Promise.reject(this.transitionLoopDetectedError(x.Connecting));
        if (!this.connectPromise)
          throw new Error("Connect promise must be defined.");
        return this.connectPromise;
      // Already connecting
      case x.Connected:
        if (this.transitioningState)
          return Promise.reject(this.transitionLoopDetectedError(x.Connecting));
        if (this.connectPromise)
          throw new Error("Connect promise must not be defined.");
        return Promise.resolve();
      // Already connected
      case x.Disconnecting:
        if (this.connectPromise)
          throw new Error("Connect promise must not be defined.");
        try {
          this.transitionState(x.Connecting);
        } catch (t) {
          if (t instanceof ve)
            return Promise.reject(t);
          throw t;
        }
        break;
      case x.Disconnected:
        if (this.connectPromise)
          throw new Error("Connect promise must not be defined.");
        try {
          this.transitionState(x.Connecting);
        } catch (t) {
          if (t instanceof ve)
            return Promise.reject(t);
          throw t;
        }
        break;
      default:
        throw new Error("Unknown state");
    }
    let e;
    try {
      e = new WebSocket(this.server, "sip"), e.binaryType = "arraybuffer", e.addEventListener("close", (t) => this.onWebSocketClose(t, e)), e.addEventListener("error", (t) => this.onWebSocketError(t, e)), e.addEventListener("open", (t) => this.onWebSocketOpen(t, e)), e.addEventListener("message", (t) => this.onWebSocketMessage(t, e)), this._ws = e;
    } catch (t) {
      return this._ws = void 0, this.logger.error("WebSocket construction failed."), this.logger.error(t.toString()), new Promise((s, i) => {
        this.connectResolve = s, this.connectReject = i, this.transitionState(x.Disconnected, t);
      });
    }
    return this.connectPromise = new Promise((t, s) => {
      this.connectResolve = t, this.connectReject = s, this.connectTimeout = setTimeout(() => {
        this.logger.warn("Connect timed out. Exceeded time set in configuration.connectionTimeout: " + this.configuration.connectionTimeout + "s."), e.close(1e3);
      }, this.configuration.connectionTimeout * 1e3);
    }), this.connectPromise;
  }
  _disconnect() {
    switch (this.logger.log(`Disconnecting ${this.server}`), this.state) {
      case x.Connecting:
        if (this.disconnectPromise)
          throw new Error("Disconnect promise must not be defined.");
        try {
          this.transitionState(x.Disconnecting);
        } catch (t) {
          if (t instanceof ve)
            return Promise.reject(t);
          throw t;
        }
        break;
      case x.Connected:
        if (this.disconnectPromise)
          throw new Error("Disconnect promise must not be defined.");
        try {
          this.transitionState(x.Disconnecting);
        } catch (t) {
          if (t instanceof ve)
            return Promise.reject(t);
          throw t;
        }
        break;
      case x.Disconnecting:
        if (this.transitioningState)
          return Promise.reject(this.transitionLoopDetectedError(x.Disconnecting));
        if (!this.disconnectPromise)
          throw new Error("Disconnect promise must be defined.");
        return this.disconnectPromise;
      // Already disconnecting
      case x.Disconnected:
        if (this.transitioningState)
          return Promise.reject(this.transitionLoopDetectedError(x.Disconnecting));
        if (this.disconnectPromise)
          throw new Error("Disconnect promise must not be defined.");
        return Promise.resolve();
      // Already disconnected
      default:
        throw new Error("Unknown state");
    }
    if (!this._ws)
      throw new Error("WebSocket must be defined.");
    const e = this._ws;
    return this.disconnectPromise = new Promise((t, s) => {
      this.disconnectResolve = t, this.disconnectReject = s;
      try {
        e.close(1e3);
      } catch (i) {
        throw this.logger.error("WebSocket close failed."), this.logger.error(i.toString()), i;
      }
    }), this.disconnectPromise;
  }
  _send(e) {
    if (this.configuration.traceSip === !0 && this.logger.log(`Sending WebSocket message:

` + e + `
`), this._state !== x.Connected)
      return Promise.reject(new Error("Not connected."));
    if (!this._ws)
      throw new Error("WebSocket undefined.");
    try {
      this._ws.send(e);
    } catch (t) {
      return t instanceof Error ? Promise.reject(t) : Promise.reject(new Error("WebSocket send failed."));
    }
    return Promise.resolve();
  }
  /**
   * WebSocket "onclose" event handler.
   * @param ev - Event.
   */
  onWebSocketClose(e, t) {
    if (t !== this._ws)
      return;
    const s = `WebSocket closed ${this.server} (code: ${e.code})`, i = this.disconnectPromise ? void 0 : new Error(s);
    i && this.logger.warn("WebSocket closed unexpectedly"), this.logger.log(s), this._ws = void 0, this.transitionState(x.Disconnected, i);
  }
  /**
   * WebSocket "onerror" event handler.
   * @param ev - Event.
   */
  onWebSocketError(e, t) {
    t === this._ws && this.logger.error("WebSocket error occurred.");
  }
  /**
   * WebSocket "onmessage" event handler.
   * @param ev - Event.
   */
  onWebSocketMessage(e, t) {
    if (t !== this._ws)
      return;
    const s = e.data;
    let i;
    if (/^(\r\n)+$/.test(s)) {
      this.clearKeepAliveTimeout(), this.configuration.traceSip === !0 && this.logger.log("Received WebSocket message with CRLF Keep Alive response");
      return;
    }
    if (!s) {
      this.logger.warn("Received empty message, discarding...");
      return;
    }
    if (typeof s != "string") {
      try {
        i = new TextDecoder().decode(new Uint8Array(s));
      } catch (r) {
        this.logger.error(r.toString()), this.logger.error("Received WebSocket binary message failed to be converted into string, message discarded");
        return;
      }
      this.configuration.traceSip === !0 && this.logger.log(`Received WebSocket binary message:

` + i + `
`);
    } else
      i = s, this.configuration.traceSip === !0 && this.logger.log(`Received WebSocket text message:

` + i + `
`);
    if (this.state !== x.Connected) {
      this.logger.warn("Received message while not connected, discarding...");
      return;
    }
    if (this.onMessage)
      try {
        this.onMessage(i);
      } catch (r) {
        throw this.logger.error(r.toString()), this.logger.error("Exception thrown by onMessage callback"), r;
      }
  }
  /**
   * WebSocket "onopen" event handler.
   * @param ev - Event.
   */
  onWebSocketOpen(e, t) {
    t === this._ws && this._state === x.Connecting && (this.logger.log(`WebSocket opened ${this.server}`), this.transitionState(x.Connected));
  }
  /**
   * Helper function to generate an Error.
   * @param state - State transitioning to.
   */
  transitionLoopDetectedError(e) {
    let t = "A state transition loop has been detected.";
    return t += ` An attempt to transition from ${this._state} to ${e} before the prior transition completed.`, t += " Perhaps you are synchronously calling connect() or disconnect() from a callback or state change handler?", this.logger.error(t), new ve("Loop detected.");
  }
  /**
   * Transition transport state.
   * @internal
   */
  transitionState(e, t) {
    const s = () => {
      throw new Error(`Invalid state transition from ${this._state} to ${e}`);
    };
    if (this.transitioningState)
      throw this.transitionLoopDetectedError(e);
    switch (this.transitioningState = !0, this._state) {
      case x.Connecting:
        e !== x.Connected && e !== x.Disconnecting && e !== x.Disconnected && s();
        break;
      case x.Connected:
        e !== x.Disconnecting && e !== x.Disconnected && s();
        break;
      case x.Disconnecting:
        e !== x.Connecting && e !== x.Disconnected && s();
        break;
      case x.Disconnected:
        e !== x.Connecting && s();
        break;
      default:
        throw new Error("Unknown state.");
    }
    const i = this._state;
    this._state = e;
    const r = this.connectResolve, n = this.connectReject;
    i === x.Connecting && (this.connectPromise = void 0, this.connectResolve = void 0, this.connectReject = void 0);
    const c = this.disconnectResolve, h = this.disconnectReject;
    if (i === x.Disconnecting && (this.disconnectPromise = void 0, this.disconnectResolve = void 0, this.disconnectReject = void 0), this.connectTimeout && (clearTimeout(this.connectTimeout), this.connectTimeout = void 0), this.logger.log(`Transitioned from ${i} to ${this._state}`), this._stateEventEmitter.emit(this._state), e === x.Connected && (this.startSendingKeepAlives(), this.onConnect))
      try {
        this.onConnect();
      } catch (u) {
        throw this.logger.error(u.toString()), this.logger.error("Exception thrown by onConnect callback"), u;
      }
    if (i === x.Connected && (this.stopSendingKeepAlives(), this.onDisconnect))
      try {
        t ? this.onDisconnect(t) : this.onDisconnect();
      } catch (u) {
        throw this.logger.error(u.toString()), this.logger.error("Exception thrown by onDisconnect callback"), u;
      }
    if (i === x.Connecting) {
      if (!r)
        throw new Error("Connect resolve undefined.");
      if (!n)
        throw new Error("Connect reject undefined.");
      e === x.Connected ? r() : n(t || new Error("Connect aborted."));
    }
    if (i === x.Disconnecting) {
      if (!c)
        throw new Error("Disconnect resolve undefined.");
      if (!h)
        throw new Error("Disconnect reject undefined.");
      e === x.Disconnected ? c() : h(t || new Error("Disconnect aborted."));
    }
    this.transitioningState = !1;
  }
  // TODO: Review "KeepAlive Stuff".
  // It is not clear if it works and there are no tests for it.
  // It was blindly lifted the keep alive code unchanged from earlier transport code.
  //
  // From the RFC...
  //
  // SIP WebSocket Clients and Servers may keep their WebSocket
  // connections open by sending periodic WebSocket "Ping" frames as
  // described in [RFC6455], Section 5.5.2.
  // ...
  // The indication and use of the CRLF NAT keep-alive mechanism defined
  // for SIP connection-oriented transports in [RFC5626], Section 3.5.1 or
  // [RFC6223] are, of course, usable over the transport defined in this
  // specification.
  // https://tools.ietf.org/html/rfc7118#section-6
  //
  // and...
  //
  // The Ping frame contains an opcode of 0x9.
  // https://tools.ietf.org/html/rfc6455#section-5.5.2
  //
  // ==============================
  // KeepAlive Stuff
  // ==============================
  clearKeepAliveTimeout() {
    this.keepAliveDebounceTimeout && clearTimeout(this.keepAliveDebounceTimeout), this.keepAliveDebounceTimeout = void 0;
  }
  /**
   * Send a keep-alive (a double-CRLF sequence).
   */
  sendKeepAlive() {
    return this.keepAliveDebounceTimeout ? Promise.resolve() : (this.keepAliveDebounceTimeout = setTimeout(() => {
      this.clearKeepAliveTimeout();
    }, this.configuration.keepAliveDebounce * 1e3), this.send(`\r
\r
`));
  }
  /**
   * Start sending keep-alives.
   */
  startSendingKeepAlives() {
    const e = (t) => {
      const s = t * 0.8;
      return 1e3 * (Math.random() * (t - s) + s);
    };
    this.configuration.keepAliveInterval && !this.keepAliveInterval && (this.keepAliveInterval = setInterval(() => {
      this.sendKeepAlive(), this.startSendingKeepAlives();
    }, e(this.configuration.keepAliveInterval)));
  }
  /**
   * Stop sending keep-alives.
   */
  stopSendingKeepAlives() {
    this.keepAliveInterval && clearInterval(this.keepAliveInterval), this.keepAliveDebounceTimeout && clearTimeout(this.keepAliveDebounceTimeout), this.keepAliveInterval = void 0, this.keepAliveDebounceTimeout = void 0;
  }
}
ke.defaultOptions = {
  server: "",
  connectionTimeout: 5,
  keepAliveInterval: 0,
  keepAliveDebounce: 10,
  traceSip: !0
};
class ce {
  /**
   * Constructs a new instance of the `UserAgent` class.
   * @param options - Options bucket. See {@link UserAgentOptions} for details.
   */
  constructor(e = {}) {
    if (this._publishers = {}, this._registerers = {}, this._sessions = {}, this._subscriptions = {}, this._state = q.Stopped, this._stateEventEmitter = new ye(), this.delegate = e.delegate, this.options = Object.assign(Object.assign(Object.assign(Object.assign(Object.assign({}, ce.defaultOptions()), { sipjsId: de(5) }), { uri: new Q("sip", "anonymous." + de(6), "anonymous.invalid") }), { viaHost: de(12) + ".invalid" }), ce.stripUndefinedProperties(e)), this.options.hackIpInContact)
      if (typeof this.options.hackIpInContact == "boolean" && this.options.hackIpInContact) {
        const i = Math.floor(Math.random() * 254 + 1);
        this.options.viaHost = "192.0.2." + i;
      } else this.options.hackIpInContact && (this.options.viaHost = this.options.hackIpInContact);
    switch (this.loggerFactory = new St(), this.logger = this.loggerFactory.getLogger("sip.UserAgent"), this.loggerFactory.builtinEnabled = this.options.logBuiltinEnabled, this.loggerFactory.connector = this.options.logConnector, this.options.logLevel) {
      case "error":
        this.loggerFactory.level = F.error;
        break;
      case "warn":
        this.loggerFactory.level = F.warn;
        break;
      case "log":
        this.loggerFactory.level = F.log;
        break;
      case "debug":
        this.loggerFactory.level = F.debug;
        break;
    }
    if (this.options.logConfiguration && (this.logger.log("Configuration:"), Object.keys(this.options).forEach((t) => {
      const s = this.options[t];
      switch (t) {
        case "uri":
        case "sessionDescriptionHandlerFactory":
          this.logger.log("· " + t + ": " + s);
          break;
        case "authorizationPassword":
          this.logger.log("· " + t + ": NOT SHOWN");
          break;
        case "transportConstructor":
          this.logger.log("· " + t + ": " + s.name);
          break;
        default:
          this.logger.log("· " + t + ": " + JSON.stringify(s));
      }
    })), this.options.transportOptions) {
      const t = this.options.transportOptions, s = t.maxReconnectionAttempts, i = t.reconnectionTimeout;
      s !== void 0 && this.logger.warn('The transport option "maxReconnectionAttempts" as has apparently been specified and has been deprecated. It will no longer be available starting with SIP.js release 0.16.0. Please update accordingly.'), i !== void 0 && this.logger.warn('The transport option "reconnectionTimeout" as has apparently been specified and has been deprecated. It will no longer be available starting with SIP.js release 0.16.0. Please update accordingly.'), e.reconnectionDelay === void 0 && i !== void 0 && (this.options.reconnectionDelay = i), e.reconnectionAttempts === void 0 && s !== void 0 && (this.options.reconnectionAttempts = s);
    }
    if (e.reconnectionDelay !== void 0 && this.logger.warn('The user agent option "reconnectionDelay" as has apparently been specified and has been deprecated. It will no longer be available starting with SIP.js release 0.16.0. Please update accordingly.'), e.reconnectionAttempts !== void 0 && this.logger.warn('The user agent option "reconnectionAttempts" as has apparently been specified and has been deprecated. It will no longer be available starting with SIP.js release 0.16.0. Please update accordingly.'), this._transport = new this.options.transportConstructor(this.getLogger("sip.Transport"), this.options.transportOptions), this.initTransportCallbacks(), this._contact = this.initContact(), this._instanceId = this.options.instanceId ? this.options.instanceId : ce.newUUID(), _.parse(this._instanceId, "uuid") === -1)
      throw new Error("Invalid instanceId.");
    this._userAgentCore = this.initCore();
  }
  /**
   * Create a URI instance from a string.
   * @param uri - The string to parse.
   *
   * @remarks
   * Returns undefined if the syntax of the URI is invalid.
   * The syntax must conform to a SIP URI as defined in the RFC.
   * 25 Augmented BNF for the SIP Protocol
   * https://tools.ietf.org/html/rfc3261#section-25
   *
   * @example
   * ```ts
   * const uri = UserAgent.makeURI("sip:edgar@example.com");
   * ```
   */
  static makeURI(e) {
    return _.URIParse(e);
  }
  /** Default user agent options. */
  static defaultOptions() {
    return {
      allowLegacyNotifications: !1,
      authorizationHa1: "",
      authorizationPassword: "",
      authorizationUsername: "",
      delegate: {},
      contactName: "",
      contactParams: { transport: "ws" },
      displayName: "",
      forceRport: !1,
      gracefulShutdown: !0,
      hackAllowUnregisteredOptionTags: !1,
      hackIpInContact: !1,
      hackViaTcp: !1,
      instanceId: "",
      instanceIdAlwaysAdded: !1,
      logBuiltinEnabled: !0,
      logConfiguration: !0,
      logConnector: () => {
      },
      logLevel: "log",
      noAnswerTimeout: 60,
      preloadedRouteSet: [],
      reconnectionAttempts: 0,
      reconnectionDelay: 4,
      sendInitialProvisionalResponse: !0,
      sessionDescriptionHandlerFactory: dt(),
      sessionDescriptionHandlerFactoryOptions: {},
      sipExtension100rel: Y.Unsupported,
      sipExtensionReplaces: Y.Unsupported,
      sipExtensionExtraSupported: [],
      sipjsId: "",
      transportConstructor: ke,
      transportOptions: {},
      uri: new Q("sip", "anonymous", "anonymous.invalid"),
      userAgentString: "SIP.js/" + ft,
      viaHost: ""
    };
  }
  // http://stackoverflow.com/users/109538/broofa
  static newUUID() {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (t) => {
      const s = Math.floor(Math.random() * 16);
      return (t === "x" ? s : s % 4 + 8).toString(16);
    });
  }
  /**
   * Strip properties with undefined values from options.
   * This is a work around while waiting for missing vs undefined to be addressed (or not)...
   * https://github.com/Microsoft/TypeScript/issues/13195
   * @param options - Options to reduce
   */
  static stripUndefinedProperties(e) {
    return Object.keys(e).reduce((t, s) => (e[s] !== void 0 && (t[s] = e[s]), t), {});
  }
  /**
   * User agent configuration.
   */
  get configuration() {
    return this.options;
  }
  /**
   * User agent contact.
   */
  get contact() {
    return this._contact;
  }
  /**
   * User agent instance id.
   */
  get instanceId() {
    return this._instanceId;
  }
  /**
   * User agent state.
   */
  get state() {
    return this._state;
  }
  /**
   * User agent state change emitter.
   */
  get stateChange() {
    return this._stateEventEmitter;
  }
  /**
   * User agent transport.
   */
  get transport() {
    return this._transport;
  }
  /**
   * User agent core.
   */
  get userAgentCore() {
    return this._userAgentCore;
  }
  /**
   * The logger.
   */
  getLogger(e, t) {
    return this.loggerFactory.getLogger(e, t);
  }
  /**
   * The logger factory.
   */
  getLoggerFactory() {
    return this.loggerFactory;
  }
  /**
   * True if transport is connected.
   */
  isConnected() {
    return this.transport.isConnected();
  }
  /**
   * Reconnect the transport.
   */
  reconnect() {
    return this.state === q.Stopped ? Promise.reject(new Error("User agent stopped.")) : Promise.resolve().then(() => this.transport.connect());
  }
  /**
   * Start the user agent.
   *
   * @remarks
   * Resolves if transport connects, otherwise rejects.
   * Calling `start()` after calling `stop()` will fail if `stop()` has yet to resolve.
   *
   * @example
   * ```ts
   * userAgent.start()
   *   .then(() => {
   *     // userAgent.isConnected() === true
   *   })
   *   .catch((error: Error) => {
   *     // userAgent.isConnected() === false
   *   });
   * ```
   */
  start() {
    return this.state === q.Started ? (this.logger.warn("User agent already started"), Promise.resolve()) : (this.logger.log(`Starting ${this.configuration.uri}`), this.transitionState(q.Started), this.transport.connect());
  }
  /**
   * Stop the user agent.
   *
   * @remarks
   * Resolves when the user agent has completed a graceful shutdown.
   * ```txt
   * 1) Sessions terminate.
   * 2) Registerers unregister.
   * 3) Subscribers unsubscribe.
   * 4) Publishers unpublish.
   * 5) Transport disconnects.
   * 6) User Agent Core resets.
   * ```
   * The user agent state transistions to stopped once these steps have been completed.
   * Calling `start()` after calling `stop()` will fail if `stop()` has yet to resolve.
   *
   * NOTE: While this is a "graceful shutdown", it can also be very slow one if you
   * are waiting for the returned Promise to resolve. The disposal of the clients and
   * dialogs is done serially - waiting on one to finish before moving on to the next.
   * This can be slow if there are lot of subscriptions to unsubscribe for example.
   *
   * THE SLOW PACE IS INTENTIONAL!
   * While one could spin them all down in parallel, this could slam the remote server.
   * It is bad practice to denial of service attack (DoS attack) servers!!!
   * Moreover, production servers will automatically blacklist clients which send too
   * many requests in too short a period of time - dropping any additional requests.
   *
   * If a different approach to disposing is needed, one can implement whatever is
   * needed and execute that prior to calling `stop()`. Alternatively one may simply
   * not wait for the Promise returned by `stop()` to complete.
   */
  async stop() {
    if (this.state === q.Stopped)
      return this.logger.warn("User agent already stopped"), Promise.resolve();
    if (this.logger.log(`Stopping ${this.configuration.uri}`), !this.options.gracefulShutdown)
      return this.logger.log("Dispose of transport"), this.transport.dispose().catch((c) => {
        throw this.logger.error(c.message), c;
      }), this.logger.log("Dispose of core"), this.userAgentCore.dispose(), this._publishers = {}, this._registerers = {}, this._sessions = {}, this._subscriptions = {}, this.transitionState(q.Stopped), Promise.resolve();
    const e = Object.assign({}, this._publishers), t = Object.assign({}, this._registerers), s = Object.assign({}, this._sessions), i = Object.assign({}, this._subscriptions), r = this.transport, n = this.userAgentCore;
    this.logger.log("Dispose of registerers");
    for (const c in t)
      t[c] && await t[c].dispose().catch((h) => {
        throw this.logger.error(h.message), delete this._registerers[c], h;
      });
    this.logger.log("Dispose of sessions");
    for (const c in s)
      s[c] && await s[c].dispose().catch((h) => {
        throw this.logger.error(h.message), delete this._sessions[c], h;
      });
    this.logger.log("Dispose of subscriptions");
    for (const c in i)
      i[c] && await i[c].dispose().catch((h) => {
        throw this.logger.error(h.message), delete this._subscriptions[c], h;
      });
    this.logger.log("Dispose of publishers");
    for (const c in e)
      e[c] && await e[c].dispose().catch((h) => {
        throw this.logger.error(h.message), delete this._publishers[c], h;
      });
    this.logger.log("Dispose of transport"), await r.dispose().catch((c) => {
      throw this.logger.error(c.message), c;
    }), this.logger.log("Dispose of core"), n.dispose(), this.transitionState(q.Stopped);
  }
  /**
   * Used to avoid circular references.
   * @internal
   */
  _makeInviter(e, t) {
    return new Re(this, e, t);
  }
  /**
   * Attempt reconnection up to `maxReconnectionAttempts` times.
   * @param reconnectionAttempt - Current attempt number.
   */
  attemptReconnection(e = 1) {
    const t = this.options.reconnectionAttempts, s = this.options.reconnectionDelay;
    if (e > t) {
      this.logger.log("Maximum reconnection attempts reached");
      return;
    }
    this.logger.log(`Reconnection attempt ${e} of ${t} - trying`), setTimeout(() => {
      this.reconnect().then(() => {
        this.logger.log(`Reconnection attempt ${e} of ${t} - succeeded`);
      }).catch((i) => {
        this.logger.error(i.message), this.logger.log(`Reconnection attempt ${e} of ${t} - failed`), this.attemptReconnection(++e);
      });
    }, e === 1 ? 0 : s * 1e3);
  }
  /**
   * Initialize contact.
   */
  initContact() {
    const e = this.options.contactName !== "" ? this.options.contactName : de(8), t = this.options.contactParams;
    return {
      pubGruu: void 0,
      tempGruu: void 0,
      uri: new Q("sip", e, this.options.viaHost, void 0, t),
      toString: (i = {}) => {
        const r = i.anonymous || !1, n = i.outbound || !1, c = i.register || !1;
        let h = "<";
        return r ? h += this.contact.tempGruu || `sip:anonymous@anonymous.invalid;transport=${t.transport ? t.transport : "ws"}` : c ? h += this.contact.uri : h += this.contact.pubGruu || this.contact.uri, n && (h += ";ob"), h += ">", this.options.instanceIdAlwaysAdded && (h += ';+sip.instance="<urn:uuid:' + this._instanceId + '>"'), h;
      }
    };
  }
  /**
   * Initialize user agent core.
   */
  initCore() {
    let e = [];
    e.push("outbound"), this.options.sipExtension100rel === Y.Supported && e.push("100rel"), this.options.sipExtensionReplaces === Y.Supported && e.push("replaces"), this.options.sipExtensionExtraSupported && e.push(...this.options.sipExtensionExtraSupported), this.options.hackAllowUnregisteredOptionTags || (e = e.filter((r) => Rt[r])), e = Array.from(new Set(e));
    const t = e.slice();
    (this.contact.pubGruu || this.contact.tempGruu) && t.push("gruu");
    const s = {
      aor: this.options.uri,
      contact: this.contact,
      displayName: this.options.displayName,
      loggerFactory: this.loggerFactory,
      hackViaTcp: this.options.hackViaTcp,
      routeSet: this.options.preloadedRouteSet,
      supportedOptionTags: e,
      supportedOptionTagsResponse: t,
      sipjsId: this.options.sipjsId,
      userAgentHeaderFieldValue: this.options.userAgentString,
      viaForceRport: this.options.forceRport,
      viaHost: this.options.viaHost,
      authenticationFactory: () => {
        const r = this.options.authorizationUsername ? this.options.authorizationUsername : this.options.uri.user, n = this.options.authorizationPassword ? this.options.authorizationPassword : void 0, c = this.options.authorizationHa1 ? this.options.authorizationHa1 : void 0;
        return new It(this.getLoggerFactory(), c, r, n);
      },
      transportAccessor: () => this.transport
    }, i = {
      onInvite: (r) => {
        var n;
        const c = new Ce(this, r);
        if (r.delegate = {
          onCancel: (h) => {
            c._onCancel(h);
          },
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          onTransportError: (h) => {
            this.logger.error("A transport error has occurred while handling an incoming INVITE request.");
          }
        }, r.trying(), this.options.sipExtensionReplaces !== Y.Unsupported) {
          const u = r.message.parseHeader("replaces");
          if (u) {
            const d = u.call_id;
            if (typeof d != "string")
              throw new Error("Type of call id is not string");
            const g = u.replaces_to_tag;
            if (typeof g != "string")
              throw new Error("Type of to tag is not string");
            const E = u.replaces_from_tag;
            if (typeof E != "string")
              throw new Error("type of from tag is not string");
            const S = d + g + E, D = this.userAgentCore.dialogs.get(S);
            if (!D) {
              c.reject({ statusCode: 481 });
              return;
            }
            if (!D.early && u.early_only === !0) {
              c.reject({ statusCode: 486 });
              return;
            }
            const R = this._sessions[d + E] || this._sessions[d + g] || void 0;
            if (!R)
              throw new Error("Session does not exist.");
            c._replacee = R;
          }
        }
        if (!((n = this.delegate) === null || n === void 0) && n.onInvite) {
          if (c.autoSendAnInitialProvisionalResponse) {
            c.progress().then(() => {
              var h;
              if (((h = this.delegate) === null || h === void 0 ? void 0 : h.onInvite) === void 0)
                throw new Error("onInvite undefined.");
              this.delegate.onInvite(c);
            });
            return;
          }
          this.delegate.onInvite(c);
          return;
        }
        c.reject({ statusCode: 486 });
      },
      onMessage: (r) => {
        if (this.delegate && this.delegate.onMessage) {
          const n = new it(r);
          this.delegate.onMessage(n);
        } else
          r.accept();
      },
      onNotify: (r) => {
        if (this.delegate && this.delegate.onNotify) {
          const n = new je(r);
          this.delegate.onNotify(n);
        } else
          this.options.allowLegacyNotifications ? r.accept() : r.reject({ statusCode: 481 });
      },
      onRefer: (r) => {
        this.logger.warn("Received an out of dialog REFER request"), this.delegate && this.delegate.onReferRequest ? this.delegate.onReferRequest(r) : r.reject({ statusCode: 405 });
      },
      onRegister: (r) => {
        this.logger.warn("Received an out of dialog REGISTER request"), this.delegate && this.delegate.onRegisterRequest ? this.delegate.onRegisterRequest(r) : r.reject({ statusCode: 405 });
      },
      onSubscribe: (r) => {
        this.logger.warn("Received an out of dialog SUBSCRIBE request"), this.delegate && this.delegate.onSubscribeRequest ? this.delegate.onSubscribeRequest(r) : r.reject({ statusCode: 405 });
      }
    };
    return new Wt(s, i);
  }
  initTransportCallbacks() {
    this.transport.onConnect = () => this.onTransportConnect(), this.transport.onDisconnect = (e) => this.onTransportDisconnect(e), this.transport.onMessage = (e) => this.onTransportMessage(e);
  }
  onTransportConnect() {
    this.state !== q.Stopped && this.delegate && this.delegate.onConnect && this.delegate.onConnect();
  }
  onTransportDisconnect(e) {
    this.state !== q.Stopped && (this.delegate && this.delegate.onDisconnect && this.delegate.onDisconnect(e), e && this.options.reconnectionAttempts > 0 && this.attemptReconnection());
  }
  onTransportMessage(e) {
    const t = Ie.parseMessage(e, this.getLogger("sip.Parser"));
    if (!t) {
      this.logger.warn("Failed to parse incoming message. Dropping.");
      return;
    }
    if (this.state === q.Stopped && t instanceof me) {
      this.logger.warn(`Received ${t.method} request while stopped. Dropping.`);
      return;
    }
    const s = () => {
      const i = ["from", "to", "call_id", "cseq", "via"];
      for (const r of i)
        if (!t.hasHeader(r))
          return this.logger.warn(`Missing mandatory header field : ${r}.`), !1;
      return !0;
    };
    if (t instanceof me) {
      if (!s()) {
        this.logger.warn("Request missing mandatory header field. Dropping.");
        return;
      }
      if (!t.toTag && t.callId.substr(0, 5) === this.options.sipjsId) {
        this.userAgentCore.replyStateless(t, { statusCode: 482 });
        return;
      }
      const i = be(t.body), r = t.getHeader("content-length");
      if (r && i < Number(r)) {
        this.userAgentCore.replyStateless(t, { statusCode: 400 });
        return;
      }
    }
    if (t instanceof he) {
      if (!s()) {
        this.logger.warn("Response missing mandatory header field. Dropping.");
        return;
      }
      if (t.getHeaders("via").length > 1) {
        this.logger.warn("More than one Via header field present in the response. Dropping.");
        return;
      }
      if (t.via.host !== this.options.viaHost || t.via.port !== void 0) {
        this.logger.warn("Via sent-by in the response does not match UA Via host value. Dropping.");
        return;
      }
      const i = be(t.body), r = t.getHeader("content-length");
      if (r && i < Number(r)) {
        this.logger.warn("Message body length is lower than the value in Content-Length header field. Dropping.");
        return;
      }
    }
    if (t instanceof me) {
      this.userAgentCore.receiveIncomingRequestFromTransport(t);
      return;
    }
    if (t instanceof he) {
      this.userAgentCore.receiveIncomingResponseFromTransport(t);
      return;
    }
    throw new Error("Invalid message type.");
  }
  /**
   * Transition state.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  transitionState(e, t) {
    const s = () => {
      throw new Error(`Invalid state transition from ${this._state} to ${e}`);
    };
    switch (this._state) {
      case q.Started:
        e !== q.Stopped && s();
        break;
      case q.Stopped:
        e !== q.Started && s();
        break;
      default:
        throw new Error("Unknown state.");
    }
    this.logger.log(`Transitioned from ${this._state} to ${e}`), this._state = e, this._stateEventEmitter.emit(this._state);
  }
}
class Jt {
  constructor() {
    b(this, "listeners", /* @__PURE__ */ new Map());
  }
  on(e, t) {
    let s = this.listeners.get(e);
    return s || (s = /* @__PURE__ */ new Set(), this.listeners.set(e, s)), s.add(t), () => this.off(e, t);
  }
  off(e, t) {
    var s;
    (s = this.listeners.get(e)) == null || s.delete(t);
  }
  emit(e, t) {
    const s = this.listeners.get(e);
    if (s)
      for (const i of s)
        try {
          i(t);
        } catch {
        }
  }
  clear() {
    this.listeners.clear();
  }
}
function zt(a, e) {
  var m, H, ge, Te, fe;
  const t = [];
  a.forEach((C) => t.push(C));
  const s = (C) => typeof C == "number" && Number.isFinite(C) ? C : null, i = (C) => {
    var W;
    return C.kind === "audio" || C.mediaType === "audio" || String(((W = a.get(C.codecId)) == null ? void 0 : W.mimeType) || "").startsWith("audio/");
  }, r = t.filter((C) => C.type === "inbound-rtp" && !C.isRemote && i(C)), n = t.filter((C) => C.type === "outbound-rtp" && !C.isRemote && i(C)), c = (C, W) => {
    const o = C.map((ie) => s(ie[W])).filter((ie) => ie !== null);
    return o.length ? o.reduce((ie, _e) => ie + Math.max(0, _e), 0) : null;
  }, h = (C) => {
    const W = C.map((o) => a.get(o.codecId)).find((o) => o == null ? void 0 : o.mimeType);
    return W ? `${W.mimeType}${s(W.clockRate) !== null ? ` (${W.clockRate} Hz)` : ""}` : null;
  }, d = (m = [...n, ...r].map((C) => a.get(C.transportId)).find((C) => C == null ? void 0 : C.selectedCandidatePairId) || t.find((C) => C.type === "transport" && C.selectedCandidatePairId)) == null ? void 0 : m.selectedCandidatePairId, g = (d ? a.get(d) : void 0) || t.find((C) => C.type === "candidate-pair" && C.state === "succeeded" && C.nominated), E = t.find((C) => C.type === "remote-inbound-rtp" && i(C) && s(C.roundTripTime) !== null), S = s(g == null ? void 0 : g.currentRoundTripTime) ?? s(E == null ? void 0 : E.roundTripTime), D = r.map((C) => s(C.jitter)).filter((C) => C !== null), R = c(r, "packetsReceived"), O = c(r, "packetsLost");
  return {
    callId: e,
    sampledAt: (/* @__PURE__ */ new Date()).toISOString(),
    packetsSent: c(n, "packetsSent"),
    packetsReceived: R,
    packetsLost: O,
    packetLossPercent: R !== null && O !== null && R + O > 0 ? O * 100 / (R + O) : null,
    jitterMs: D.length ? Math.max(...D) * 1e3 : null,
    roundTripTimeMs: S === null ? null : S * 1e3,
    sendCodec: h(n),
    receiveCodec: h(r),
    candidateType: g ? ((H = a.get(g.localCandidateId)) == null ? void 0 : H.candidateType) ?? null : null,
    remoteCandidateType: g ? ((ge = a.get(g.remoteCandidateId)) == null ? void 0 : ge.candidateType) ?? null : null,
    transportProtocol: g ? ((Te = a.get(g.localCandidateId)) == null ? void 0 : Te.protocol) ?? null : null,
    relayProtocol: g ? ((fe = a.get(g.localCandidateId)) == null ? void 0 : fe.relayProtocol) ?? null : null
  };
}
const Je = () => ({ callId: null, connection: "idle", microphone: "idle", playback: "idle" }), Xt = 2e4;
class B extends Error {
  constructor() {
    super("Thao tác âm thanh đã được hủy");
    b(this, "code", "MEDIA_CANCELLED");
  }
}
class Qt {
  constructor(e) {
    b(this, "status", Je());
    b(this, "epoch", 0);
    b(this, "local", null);
    b(this, "remote", null);
    b(this, "pc", null);
    b(this, "audio", null);
    b(this, "capture", null);
    b(this, "timer", null);
    b(this, "removers", []);
    b(this, "statsRequest", null);
    b(this, "replacement", null);
    b(this, "playbackVersion", 0);
    this.events = e;
  }
  getStatus() {
    return { ...this.status };
  }
  begin(e) {
    this.stop(), this.update({ callId: e, connection: "connecting" });
  }
  update(e) {
    this.status = { ...this.status, ...e }, this.events.emit("mediaState", this.getStatus());
  }
  current(e) {
    return this.epoch === e;
  }
  release(e) {
    e == null || e.getTracks().forEach((t) => t.stop());
  }
  microphoneError(e) {
    const t = e == null ? void 0 : e.name;
    let s = "unavailable", i = "MIC_CAPTURE_FAILED", r = "Không thể mở micro. Kiểm tra thiết bị rồi thử lại.";
    return t === "NotAllowedError" || t === "PermissionDeniedError" || t === "SecurityError" ? (s = "denied", i = "MIC_PERMISSION_DENIED", r = "Chưa được cấp quyền micro. Cho phép micro trong cài đặt trang rồi thử lại.") : t === "NotFoundError" || t === "DevicesNotFoundError" ? (s = "missing", i = "MIC_NOT_FOUND", r = "Không tìm thấy micro. Kết nối micro hoặc tai nghe rồi thử lại.") : t === "NotReadableError" || t === "TrackStartError" || t === "AbortError" ? (i = "MIC_DEVICE_UNAVAILABLE", r = "Micro không dùng được hoặc đang bị ứng dụng khác giữ. Kiểm tra thiết bị rồi thử lại.") : t === "MicTimeoutError" ? (i = "MIC_TIMEOUT", r = "Trình duyệt chưa cấp micro. Bấm biểu tượng micro trên thanh địa chỉ, chọn Cho phép rồi gọi lại.") : t === "NotSupportedError" && (s = "unsupported", i = "MIC_UNSUPPORTED", r = "Trình duyệt không hỗ trợ micro tại đây. Dùng HTTPS hoặc localhost trên trình duyệt hỗ trợ WebRTC."), this.update({ microphone: s }), this.events.emit("error", { code: i, message: r }), Object.assign(new Error(r), { code: i });
  }
  async open(e, t) {
    var s, i;
    this.update({ microphone: "requesting" });
    try {
      if (typeof navigator > "u" || !((s = navigator.mediaDevices) != null && s.getUserMedia))
        throw Object.assign(new Error(), { name: "NotSupportedError" });
      let r = !1;
      try {
        const c = await ((i = navigator.permissions) == null ? void 0 : i.query({ name: "microphone" }));
        r = (c == null ? void 0 : c.state) === "denied";
      } catch {
      }
      if (!this.current(t)) throw new B();
      if (r) throw Object.assign(new Error(), { name: "NotAllowedError" });
      const n = await this.requestWithTimeout(navigator.mediaDevices.getUserMedia(e));
      if (!this.current(t))
        throw this.release(n), new B();
      if (!n.getAudioTracks().some((c) => c.readyState === "live"))
        throw this.release(n), Object.assign(new Error(), { name: "NotFoundError" });
      return this.update({ microphone: "ready" }), n;
    } catch (r) {
      throw !this.current(t) || r instanceof B ? new B() : this.microphoneError(r);
    }
  }
  /** Không thể hủy getUserMedia: stream tới sau khi quá hạn được dừng ngay để không giữ đèn micro. */
  requestWithTimeout(e) {
    return new Promise((t, s) => {
      let i = !1;
      const r = setTimeout(() => {
        i = !0, s(Object.assign(new Error(), { name: "MicTimeoutError" }));
      }, Xt);
      e.then((n) => {
        clearTimeout(r), i ? this.release(n) : t(n);
      }, (n) => {
        clearTimeout(r), i || s(n);
      });
    });
  }
  async checkMicrophone(e) {
    if (this.status.callId || this.capture) throw new Error("Hãy kết thúc cuộc gọi hoặc đợi kiểm tra micro hiện tại");
    const t = ++this.epoch, s = this.open(e, t);
    this.capture = s;
    try {
      this.release(await s);
    } finally {
      this.capture === s && (this.capture = null);
    }
  }
  acquire(e, t) {
    var r;
    if (this.status.callId !== t) return Promise.reject(new B());
    if ((r = this.local) != null && r.getAudioTracks().some((n) => n.readyState === "live")) return Promise.resolve(this.local);
    if (this.capture) return this.capture;
    const s = this.epoch, i = this.open(e, s).then((n) => {
      if (!this.current(s))
        throw this.release(n), new B();
      return this.local = n, this.watchMicrophone(n, s), n;
    }).finally(() => {
      this.capture === i && (this.capture = null);
    });
    return this.capture = i, i;
  }
  watchMicrophone(e, t) {
    for (const s of e.getAudioTracks()) {
      const i = () => {
        var r;
        !this.current(t) || !((r = this.local) != null && r.getTracks().includes(s)) || (this.update({ microphone: "ended" }), this.events.emit("error", { code: "MIC_DISCONNECTED", message: "Micro đã ngắt. Kết nối lại thiết bị rồi bấm Thử lại micro." }));
      };
      this.listen(s, "ended", i);
    }
  }
  bind(e, t, s) {
    if (this.status.callId !== t) return;
    if (this.pc === e) {
      this.attachRemote(e, s);
      return;
    }
    this.timer !== null && clearTimeout(this.timer), this.timer = null, this.statsRequest = null, this.pc = e;
    const i = this.epoch, r = () => {
      if (!this.current(i) || this.pc !== e) return;
      const c = e.connectionState, h = e.iceConnectionState;
      this.update({ connection: c === "failed" || h === "failed" ? "failed" : c === "closed" || h === "closed" ? "closed" : c === "disconnected" || h === "disconnected" ? "disconnected" : c === "connected" || h === "connected" || h === "completed" ? "connected" : "connecting" });
    };
    this.listen(e, "connectionstatechange", r), this.listen(e, "iceconnectionstatechange", r), this.listen(e, "track", () => {
      this.current(i) && this.pc === e && this.attachRemote(e, s);
    }), typeof navigator < "u" && navigator.mediaDevices && this.listen(navigator.mediaDevices, "devicechange", () => {
      this.current(i) && this.pc === e && this.events.emit("mediaDevicesChanged", { callId: t });
    }), r(), this.attachRemote(e, s);
    const n = async () => {
      await this.getStats(), this.current(i) && this.pc === e && (this.timer = setTimeout(n, 2e3));
    };
    n();
  }
  attachRemote(e, t) {
    var i;
    if (typeof document > "u") return;
    const s = e.getReceivers().map((r) => r.track).filter((r) => (r == null ? void 0 : r.kind) === "audio" && r.readyState !== "ended");
    this.remote || (this.remote = new MediaStream());
    for (const r of this.remote.getTracks())
      s.includes(r) || this.remote.removeTrack(r);
    for (const r of s)
      if (!this.remote.getTracks().includes(r)) {
        this.remote.addTrack(r);
        const n = this.epoch;
        this.listen(r, "ended", () => {
          this.current(n) && this.pc === e && this.attachRemote(e, t);
        });
      }
    if (!s.length) {
      this.playbackVersion++, (i = this.audio) == null || i.pause(), this.update({ playback: "idle" });
      return;
    }
    this.audio || (this.audio = document.createElement("audio"), this.audio.autoplay = !0, this.audio.style.display = "none", document.body.appendChild(this.audio)), this.audio.volume = t ? 0.35 : 1, this.audio.srcObject !== this.remote && (this.audio.srcObject = this.remote), this.status.playback !== "blocked" && this.resumeAudio().catch(() => {
    });
  }
  async resumeAudio() {
    const e = this.audio;
    if (!(e != null && e.srcObject)) throw new Error("Chưa có âm thanh từ phía bên kia để phát");
    const t = this.epoch, s = ++this.playbackVersion;
    try {
      await e.play(), this.current(t) && s === this.playbackVersion && this.update({ playback: "playing" });
    } catch (i) {
      if (!this.current(t) || s !== this.playbackVersion) return;
      const r = (i == null ? void 0 : i.name) === "NotAllowedError";
      this.update({ playback: r ? "blocked" : "error" });
      const n = r ? "Trình duyệt đang chặn âm thanh. Bấm Bật âm thanh để nghe." : "Không phát được âm thanh. Kiểm tra loa hoặc tai nghe rồi thử lại.";
      throw this.events.emit("error", { code: r ? "AUDIO_PLAYBACK_BLOCKED" : "AUDIO_PLAYBACK_FAILED", message: n }), Object.assign(new Error(n), { code: r ? "AUDIO_PLAYBACK_BLOCKED" : "AUDIO_PLAYBACK_FAILED" });
    }
  }
  replaceMicrophone(e, t, s) {
    if (this.replacement) return this.replacement;
    const i = this.replaceSource(e, t, s).finally(() => {
      this.replacement === i && (this.replacement = null);
    });
    return this.replacement = i, i;
  }
  async replaceSource(e, t, s) {
    const i = this.pc, r = this.epoch;
    if (!i || !this.status.callId) throw new Error("Chưa có cuộc gọi để khôi phục micro");
    const n = await this.open(e, r), c = n.getAudioTracks()[0], h = i.getSenders().find((u) => {
      var d;
      return ((d = u.track) == null ? void 0 : d.kind) === "audio";
    });
    try {
      if (!this.current(r) || this.pc !== i) throw new B();
      if (!h) throw new Error("Không tìm thấy luồng gửi micro");
      if (c.enabled = t, await h.replaceTrack(c), !this.current(r) || this.pc !== i) throw new B();
      const u = this.local;
      if (this.local = n, s) {
        for (const d of s.getAudioTracks()) s.removeTrack(d);
        s.addTrack(c);
      }
      this.release(u), this.watchMicrophone(n, r), this.update({ microphone: "ready" });
    } catch (u) {
      throw this.release(n), !this.current(r) || u instanceof B ? new B() : this.microphoneError(u);
    }
  }
  getStats() {
    if (this.statsRequest) return this.statsRequest;
    const e = this.pc, t = this.status.callId, s = this.epoch;
    if (!e || !t || typeof e.getStats != "function") return Promise.resolve(null);
    const i = Promise.resolve().then(() => e.getStats()).then((r) => {
      if (!this.current(s) || this.pc !== e) return null;
      const n = zt(r, t);
      return this.events.emit("mediaStats", n), n;
    }).catch(() => null).finally(() => {
      this.statsRequest === i && (this.statsRequest = null);
    });
    return this.statsRequest = i, i;
  }
  listen(e, t, s) {
    typeof e.addEventListener == "function" && (e.addEventListener(t, s), this.removers.push(() => e.removeEventListener(t, s)));
  }
  releaseMicrophone() {
    this.local && (this.release(this.local), this.local = null, this.update({ microphone: "idle" }));
  }
  stop() {
    this.epoch++, this.timer !== null && clearTimeout(this.timer), this.timer = null, this.removers.splice(0).forEach((e) => e()), this.release(this.local), this.local = null, this.capture = null, this.statsRequest = null, this.replacement = null, this.pc = null, this.remote = null, this.audio && (this.audio.pause(), this.audio.srcObject = null, this.audio.remove(), this.audio = null), this.status = Je(), this.events.emit("mediaState", this.getStatus());
  }
}
function ze(a, e = "auto") {
  if (e === "auto") return a;
  const t = (a ?? []).flatMap((s) => {
    const i = (typeof s.urls == "string" ? [s.urls] : s.urls).filter((r) => e === "tls" ? /^turns:[^?#]+(?:\?transport=tcp)?$/i.test(r) : new RegExp(`^turn:[^?#]+${e === "udp" ? "(?:\\?transport=udp)?" : "\\?transport=tcp"}$`, "i").test(r));
    return i.length ? [{ ...s, urls: i }] : [];
  });
  if (!t.length) throw Object.assign(new Error(`Chưa có URL TURN/${e.toUpperCase()} phù hợp. Kiểm tra TURN_URLS trên máy chủ.`), { code: "NETWORK_CONFIG_ERROR" });
  return t;
}
function Xe(a, e, t) {
  const s = (h) => {
    throw Object.assign(new Error(h), { code: "NETWORK_CONFIG_ERROR" });
  }, i = (h) => /^(localhost|.*\.localhost|127(?:\.\d+){3}|\[::1\]|0\.0\.0\.0)$/i.test(h.replace(/\.$/, ""));
  let r;
  try {
    r = new URL(a);
  } catch {
    return s("Địa chỉ SIP WebSocket không hợp lệ. Kiểm tra VOICE_WS_URL.");
  }
  ["ws:", "wss:"].includes(r.protocol) || s("VOICE_WS_URL phải dùng ws:// hoặc wss://.");
  const n = typeof location < "u" ? location : void 0;
  n && !i(n.hostname) && i(r.hostname) && s("Máy chủ đang trả địa chỉ SIP localhost cho thiết bị ở xa. Hãy cấu hình VOICE_WS_URL công khai."), (n == null ? void 0 : n.protocol) === "https:" && r.protocol !== "wss:" && s("Trang HTTPS cần SIP qua WSS. Hãy cấu hình wss://<tên-miền>/sip.");
  let c = !1;
  for (const h of e ?? [])
    for (const u of typeof h.urls == "string" ? [h.urls] : h.urls) {
      const d = /^(stun|stuns|turn|turns):([^/?#]+)(?:\?transport=(udp|tcp))?$/i.exec(u);
      d || s("URL STUN/TURN không hợp lệ. Kiểm tra TURN_URLS."), d[1].toLowerCase() === "turns" && d[3] === "udp" && s("TURN qua TLS cần transport=tcp.");
      let g;
      try {
        g = new URL(`https://${d[2]}`);
      } catch {
        return s("Hostname/cổng STUN/TURN không hợp lệ.");
      }
      (g.username || g.password) && s("Thông tin đăng nhập TURN phải nằm trong username/credential."), n && !i(n.hostname) && i(g.hostname) && s("Máy chủ đang trả STUN/TURN localhost cho thiết bị ở xa. Kiểm tra TURN_URLS."), /^turns?$/i.test(d[1]) && ((!h.username || !h.credential) && s("Thiếu tài khoản TURN. Kiểm tra TURN_USER và TURN_PASSWORD."), c = !0);
    }
  t && !c && s("Chế độ ép relay cần ít nhất một máy chủ TURN có tài khoản hợp lệ.");
}
const es = 0.8, ts = 3e4, ss = 6e4, Me = 6e4;
class rs {
  constructor(e) {
    b(this, "config", null);
    b(this, "sip", null);
    b(this, "tokenIceServers");
    b(this, "tokenTimer", null);
    // Thời điểm lấy và hết hạn của voice-token hiện tại (ms); 0 = chưa có.
    b(this, "tokenIssuedAt", 0);
    b(this, "tokenExpiresAt", 0);
    b(this, "emitter", new Jt());
    b(this, "media", new Qt(this.emitter));
    b(this, "ua", null);
    b(this, "registerer", null);
    b(this, "session", null);
    b(this, "callInfo", null);
    b(this, "answerPromise", null);
    b(this, "destroyed", !1);
    b(this, "reconnectAttempt", 0);
    b(this, "reconnectTimer", null);
    b(this, "onlineHandler", null);
    b(this, "offlineHandler", null);
    b(this, "connectionState", "idle");
    b(this, "connectionWanted", !1);
    b(this, "lifecycle", 0);
    b(this, "connectPromise", null);
    b(this, "reconnectPromise", null);
    b(this, "stopPromise", Promise.resolve());
    b(this, "registerPromise", null);
    b(this, "cancelRegister", null);
    b(this, "cancelConnect", null);
    b(this, "callRecoveryTimer", null);
    b(this, "callRecoveryReasons", /* @__PURE__ */ new Set());
    b(this, "controlCancellations", /* @__PURE__ */ new Set());
    b(this, "holdPending", !1);
    b(this, "transferPending", !1);
    b(this, "callSequence", 0);
    b(this, "locallyEndedCall", -1);
    e && this.init(e), this.emitter.on("incomingCall", (t) => this.diagnostic("call.incoming", t)), this.emitter.on("callStarted", (t) => this.diagnostic("call.started", t)), this.emitter.on("callEnded", (t) => this.diagnostic("call.ended", t, t.reason)), this.emitter.on("mediaState", (t) => {
      !this.session || t.callId !== this.session.id || (this.diagnostic("media.state", this.callInfo, t.connection), ["disconnected", "failed", "closed"].includes(t.connection) ? this.waitForCallRecovery("media") : t.connection === "connected" && this.clearCallRecovery("media"));
    });
  }
  diagnostic(e, t = this.callInfo, s, i) {
    this.emitter.emit("diagnostic", {
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      event: e,
      ...t ? { sessionId: t.id, ...t.sipCallId ? { sipCallId: t.sipCallId } : {} } : {},
      ...s ? { state: s } : {},
      ...i ? { statusCode: i } : {}
    });
  }
  control(e, t) {
    return new Promise((s, i) => {
      let r = !1;
      const n = () => h(Object.assign(new Error("Cuộc gọi đã kết thúc, thao tác chưa được xác nhận."), { code: "CONTROL_CANCELLED" })), c = setTimeout(() => h(Object.assign(new Error("Hết thời gian chờ xác nhận từ tổng đài."), { code: "CONTROL_TIMEOUT" })), e), h = (u) => {
        r || (r = !0, clearTimeout(c), this.controlCancellations.delete(n), u ? i(u) : s());
      };
      this.controlCancellations.add(n);
      try {
        t(h);
      } catch (u) {
        h(u instanceof Error ? u : new Error(String(u)));
      }
    });
  }
  init(e) {
    if (this.destroyed) throw new Error("VoiceSDK đã bị hủy");
    if (this.ua || this.connectPromise || this.connectionWanted)
      throw new Error("Hãy ngắt kết nối trước khi đổi cấu hình máy nhánh");
    this.config = { autoReconnect: !0, ...e }, this.tokenIceServers = void 0, this.tokenIssuedAt = 0, this.tokenExpiresAt = 0, this.sip = e.tokenProvider ? null : { server: e.server, extension: e.extension, password: e.password, ...e.domain ? { domain: e.domain } : {} };
  }
  /**
   * Lấy voice-token mới, cập nhật mật khẩu cho các lần đăng ký sau và hẹn lần làm mới kế tiếp.
   * quiet: không phát sự kiện error khi lỗi (người gọi tự quyết định lỗi có nghiêm trọng không).
   */
  async refreshToken(e = !1) {
    var n, c, h, u;
    const t = this.lifecycle, s = (n = this.config) == null ? void 0 : n.tokenProvider;
    if (!s) throw new Error("VoiceSDK không dùng voice-token");
    let i;
    try {
      i = await s();
    } catch (d) {
      throw t !== this.lifecycle || this.destroyed ? new J() : (e || this.emitter.emit("error", {
        code: "TOKEN_ERROR",
        message: `Không lấy được voice-token: ${d instanceof Error ? d.message : String(d)}`,
        cause: d
      }), d);
    }
    if (t !== this.lifecycle || this.destroyed) throw new J();
    Xe(i.server, ze(((c = this.config) == null ? void 0 : c.iceServers) ?? i.ice_servers, (h = this.config) == null ? void 0 : h.turnTransport), ((u = this.config) == null ? void 0 : u.iceTransportPolicy) === "relay"), this.sip = { server: i.server, extension: i.extension, password: i.password, ...i.domain ? { domain: i.domain } : {} }, this.tokenIceServers = i.ice_servers, this.ua && (this.ua.configuration.authorizationPassword = i.password);
    const r = new Date(i.expires_at).getTime();
    return this.tokenIssuedAt = Date.now(), this.tokenExpiresAt = Number.isFinite(r) ? r : 0, this.scheduleTokenRefresh(this.tokenExpiresAt - Date.now()), this.sip;
  }
  /**
   * Chuẩn bị token cho một cuộc gọi đi. Mật khẩu có thể đã đổi dù socket SIP còn sống (tab khác làm mới,
   * backend khởi động lại, máy nhánh bị thu hồi), nên vẫn hỏi lại provider; backend trả lại token cũ nếu
   * còn hạn. Token vừa lấy thì dùng lại luôn; lỗi provider chỉ làm hỏng cuộc gọi khi token đang có sắp hết hạn.
   */
  async prepareCallToken() {
    var s;
    if (!((s = this.config) != null && s.tokenProvider)) return;
    const e = Date.now(), t = this.tokenExpiresAt - e;
    if (!(e - this.tokenIssuedAt < ss && t > Me))
      try {
        await this.refreshToken(t > Me);
      } catch (i) {
        if (i instanceof J || t <= Me) throw i;
        this.diagnostic("token.refresh_failed_reused");
      }
  }
  scheduleTokenRefresh(e) {
    this.tokenTimer && clearTimeout(this.tokenTimer);
    const t = e > 0 ? Math.max(1e3, e * es) : ts;
    this.tokenTimer = setTimeout(async () => {
      if (this.tokenTimer = null, this.destroyed || !this.connectionWanted) return;
      const s = this.lifecycle;
      try {
        await this.refreshToken(), this.assertCurrent(s), await this.registerWithRecovery(s);
      } catch (i) {
        if (!this.isCurrent(s)) return;
        this.setConnectionState("disconnected"), this.handleConnectionFailure(i);
      }
    }, t);
  }
  getPeerConfig() {
    var s, i, r, n;
    const e = {}, t = ze(((s = this.config) == null ? void 0 : s.iceServers) ?? this.tokenIceServers, (i = this.config) == null ? void 0 : i.turnTransport);
    return this.sip && Xe(this.sip.server, t, ((r = this.config) == null ? void 0 : r.iceTransportPolicy) === "relay"), t !== void 0 ? e.iceServers = t : this.sip && ["localhost", "127.0.0.1", "[::1]"].includes(new URL(this.sip.server).hostname) && (e.iceServers = []), (n = this.config) != null && n.iceTransportPolicy && (e.iceTransportPolicy = this.config.iceTransportPolicy), e;
  }
  getSDHOptions(e) {
    var i;
    const t = e === "600" || ((i = this.callInfo) == null ? void 0 : i.direction) === "outbound" && this.callInfo.remoteNumber === "600";
    return {
      constraints: { audio: {
        channelCount: { ideal: 1 },
        echoCancellation: { ideal: !0 },
        noiseSuppression: { ideal: !0 },
        autoGainControl: { ideal: !t }
      }, video: !1 }
    };
  }
  register() {
    if (this.destroyed) return Promise.reject(new Error("VoiceSDK đã bị hủy"));
    if (!this.config) return Promise.reject(new Error("VoiceSDK chưa được init()"));
    if (this.connectPromise) return this.connectPromise;
    if (this.reconnectPromise) return this.reconnectPromise;
    if (this.connectionState === "registered") return Promise.resolve();
    this.clearConnectionTimers();
    const e = this.releaseAgent(), t = ++this.lifecycle;
    this.connectionWanted = !0, this.setConnectionState("connecting");
    const s = new Promise((n, c) => {
      this.cancelConnect = () => c(new J());
    }), i = this.startRegistration(t, e), r = Promise.race([i, s]).catch((n) => {
      throw this.isCurrent(t) && this.handleConnectionFailure(n), n;
    }).finally(() => {
      this.connectPromise === r && (this.connectPromise = null, this.cancelConnect = null);
    });
    return this.connectPromise = r, r;
  }
  async startRegistration(e, t) {
    await t, this.assertCurrent(e);
    const { server: s, extension: i, password: r, domain: n } = this.sip ?? await this.refreshToken();
    this.assertCurrent(e);
    const { displayName: c } = this.config, h = n || new URL(s).hostname, u = ce.makeURI(`sip:${i}@${h}`);
    if (!u) throw new Error(`SIP URI không hợp lệ: sip:${i}@${h}`);
    const d = this.createUserAgent({
      uri: u,
      displayName: c || `Ext ${i}`,
      authorizationUsername: i,
      authorizationPassword: r,
      transportOptions: { server: s },
      sessionDescriptionHandlerFactoryOptions: {
        peerConnectionConfiguration: this.getPeerConfig()
      },
      sessionDescriptionHandlerFactory: (g, E) => {
        var O;
        const D = dt((m) => this.media.acquire(m, g.id))(g, E), R = D.peerConnection;
        return R && this.media.bind(R, g.id, ((O = this.callInfo) == null ? void 0 : O.direction) === "outbound" && this.callInfo.remoteNumber === "600"), D;
      },
      delegate: {
        onInvite: (g) => {
          if (!this.isCurrent(e) || this.ua !== d) {
            g.reject({ statusCode: 480 }).catch(() => {
            });
            return;
          }
          this.handleIncomingInvite(g);
        }
      },
      logLevel: "warn"
    });
    if (this.ua = d, this.attachTransportLifecycle(), await d.start(), !this.isCurrent(e))
      throw await d.stop(), new J();
    this.ensureRegisterer(d, e), await this.registerWithRecovery(e);
  }
  createUserAgent(e) {
    return new ce(e);
  }
  createRegisterer(e) {
    return new X(e, { expires: 120, refreshFrequency: 75 });
  }
  ensureRegisterer(e, t) {
    if (this.registerer && this.registerer.state !== $.Terminated) return;
    const s = this.createRegisterer(e);
    this.registerer = s, s.stateChange.addListener((i) => {
      var r;
      !this.isCurrent(t) || this.registerer !== s || (i === $.Registered && e.isConnected() ? this.markRegistered() : (i === $.Unregistered || i === $.Terminated) && (this.setConnectionState("disconnected"), this.emitter.emit("unregistered", { extension: ((r = this.sip) == null ? void 0 : r.extension) ?? "" }), this.registerPromise || this.scheduleReconnect()));
    });
  }
  async registerWithRecovery(e) {
    var t;
    try {
      await this.sendRegister();
    } catch (s) {
      if (this.assertCurrent(e), !((t = this.config) != null && t.tokenProvider) || !(s instanceof Ue)) throw s;
      await this.refreshToken(), this.assertCurrent(e), await Promise.resolve(), await this.sendRegister();
    }
    if (this.assertCurrent(e), this.connectionState !== "registered") throw new Error("Máy nhánh chưa được tổng đài xác nhận");
  }
  sendRegister() {
    if (this.registerPromise) return this.registerPromise;
    const e = this.ua, t = this.registerer, s = this.lifecycle;
    if (!e || !t || !e.isConnected())
      return Promise.reject(new Error("Chưa kết nối tới tổng đài"));
    const r = new Promise((n, c) => {
      let h = !1;
      const u = setTimeout(() => d(new Error("Tổng đài không phản hồi đăng ký trong 30 giây")), 3e4), d = (g) => {
        h || (h = !0, clearTimeout(u), this.cancelRegister = null, g ? c(g) : n());
      };
      this.cancelRegister = () => d(new J());
      try {
        t.register({
          requestDelegate: {
            onAccept: () => {
              if (!this.isCurrent(s) || this.ua !== e || !e.isConnected() || typeof navigator < "u" && navigator.onLine === !1) {
                d(new J());
                return;
              }
              this.markRegistered(), d();
            },
            onReject: (g) => {
              const E = g.message.statusCode || 401, S = g.message.reasonPhrase || "Authentication failed";
              d(E === 401 || E === 403 ? new Ue(E) : new Error(`Đăng ký thất bại (${E}): ${S}`));
            }
          }
        }).catch(d);
      } catch (g) {
        d(g);
      }
    }).finally(() => {
      this.registerPromise === r && (this.registerPromise = null);
    });
    return this.registerPromise = r, r;
  }
  unregister() {
    var e, t;
    return this.connectionWanted = !1, this.lifecycle++, (e = this.cancelConnect) == null || e.call(this), this.cancelConnect = null, this.connectPromise = null, this.reconnectPromise = null, (t = this.cancelRegister) == null || t.call(this), this.registerPromise = null, this.clearConnectionTimers(), this.removeNetworkListeners(), this.reconnectAttempt = 0, this.endLocalSession(), this.sip = this.config && !this.config.tokenProvider ? this.sip : null, this.tokenIceServers = void 0, this.tokenIssuedAt = 0, this.tokenExpiresAt = 0, this.setConnectionState("idle"), this.emitter.emit("unregistered", { extension: this.config && !this.config.tokenProvider ? this.config.extension : "" }), this.releaseAgent();
  }
  async call(e) {
    var r, n;
    if (this.connectionState !== "registered" || !((r = this.ua) != null && r.isConnected()) || !this.sip)
      throw new Error("Máy nhánh chưa sẵn sàng, hãy chờ đăng ký thành công");
    if (this.session) throw new Error("Đang có cuộc gọi hoạt động");
    const t = this.createInviter(e), s = ++this.callSequence, i = this.lifecycle;
    this.session = t, this.callInfo = {
      id: t.id,
      ...(n = t.request) != null && n.callId ? { sipCallId: t.request.callId } : {},
      remoteNumber: e,
      direction: "outbound",
      state: "connecting",
      muted: !1,
      held: !1
    }, this.media.begin(t.id), this.bindSession(t), this.diagnostic("call.created");
    try {
      const c = this.prepareCallToken();
      if (c.catch(() => {
      }), await this.media.acquire(this.getSDHOptions(e).constraints ?? { audio: !0 }, t.id), this.session !== t) throw new B();
      if (await c, this.session !== t) throw new B();
      await t.invite({ requestDelegate: { onReject: (h) => {
        var g;
        if (this.callSequence !== s || this.lifecycle !== i || this.locallyEndedCall === s) return;
        const u = h.message.statusCode || 0;
        this.diagnostic("call.rejected", { id: t.id, sipCallId: (g = t.request) == null ? void 0 : g.callId }, void 0, u);
        const d = u === 486 || u === 600 ? "Máy đích đang bận." : u === 408 || u === 480 ? "Máy đích không nghe hoặc chưa sẵn sàng." : u === 403 ? "Cuộc gọi bị từ chối quyền truy cập." : u === 404 ? "Không tìm thấy số đích." : `Không kết nối được cuộc gọi (SIP ${u}).`;
        this.emitter.emit("error", { code: "CALL_REJECTED", message: d });
      } } });
    } catch (c) {
      if (this.session === t) {
        const h = { ...this.callInfo, state: "ended" };
        this.cleanupSession(), this.emitter.emit("callEnded", h);
      }
      throw await t.dispose().catch(() => {
      }), c;
    }
  }
  createInviter(e) {
    const t = this.sip.domain || new URL(this.sip.server).hostname, s = ce.makeURI(`sip:${e}@${t}`);
    if (!s) throw new Error(`Số đích không hợp lệ: ${e}`);
    return new Re(this.ua, s, { sessionDescriptionHandlerOptions: this.getSDHOptions(e) });
  }
  answer() {
    if (this.answerPromise) return this.answerPromise;
    if (!(this.session instanceof Ce))
      return Promise.reject(new Error("Không có cuộc gọi đến để trả lời"));
    const e = this.session, t = (async () => {
      if (await this.media.acquire(this.getSDHOptions().constraints ?? { audio: !0 }, e.id), this.session !== e) throw new B();
      try {
        await e.accept({ sessionDescriptionHandlerOptions: this.getSDHOptions() });
      } catch (s) {
        throw this.media.releaseMicrophone(), s;
      }
    })().finally(() => {
      this.answerPromise === t && (this.answerPromise = null);
    });
    return this.answerPromise = t, t;
  }
  async hangup() {
    const e = this.session;
    if (e)
      switch (this.endLocalSession("local_hangup"), e.state) {
        case w.Initial:
          if (e instanceof Re) {
            await e.dispose();
            break;
          }
          e instanceof Ce && await e.reject();
          break;
        case w.Establishing:
          e instanceof Re ? await e.cancel() : e instanceof Ce && await e.reject();
          break;
        case w.Established:
          await e.bye();
          break;
      }
  }
  async hold() {
    await this.setHold(!0);
  }
  async unhold() {
    await this.setHold(!1);
  }
  async setHold(e) {
    if (!this.session || this.session.state !== w.Established || !this.callInfo)
      throw new Error("Không có cuộc gọi đang kết nối");
    if (this.holdPending || this.transferPending) throw new Error("Đang chờ tổng đài xác nhận thao tác trước.");
    const t = this.session;
    this.holdPending = !0;
    try {
      if (await this.control(15e3, (s) => {
        t.invite({
          requestDelegate: {
            onAccept: () => s(),
            onReject: (i) => s(new Error(`Tổng đài từ chối ${e ? "giữ máy" : "tiếp tục cuộc gọi"} (SIP ${i.message.statusCode}).`))
          },
          sessionDescriptionHandlerOptions: {
            ...this.getSDHOptions(),
            hold: e
          }
        }).catch(s);
      }), this.session !== t || !this.callInfo) throw new Error("Cuộc gọi đã kết thúc.");
      this.setLocalTracksEnabled(!e && !this.callInfo.muted), this.callInfo.held = e, this.callInfo.state = e ? "held" : "active";
    } finally {
      this.holdPending = !1;
    }
  }
  mute() {
    this.setLocalTracksEnabled(!1), this.callInfo && (this.callInfo.muted = !0);
  }
  unmute() {
    var e;
    this.setLocalTracksEnabled(!(((e = this.callInfo) == null ? void 0 : e.held) ?? !1)), this.callInfo && (this.callInfo.muted = !1);
  }
  sendDTMF(e) {
    if (!/^[0-9A-D*#]$/i.test(e)) throw new Error("DTMF chỉ nhận một phím 0–9, *, # hoặc A–D.");
    if (e = e.toUpperCase(), !this.session || this.session.state !== w.Established) return;
    const t = this.session.sessionDescriptionHandler;
    if (t && typeof t.sendDtmf == "function")
      try {
        if (t.sendDtmf(e)) return;
      } catch {
      }
    this.session.info({
      requestDelegate: { onReject: (s) => this.emitter.emit("error", { code: "DTMF_FAILED", message: `Tổng đài từ chối phím DTMF (SIP ${s.message.statusCode}).` }) },
      requestOptions: {
        body: {
          contentDisposition: "render",
          contentType: "application/dtmf-relay",
          content: `Signal=${e}\r
Duration=160`
        }
      }
    }).catch(() => this.emitter.emit("error", { code: "DTMF_FAILED", message: "Không gửi được phím DTMF. Kiểm tra kết nối cuộc gọi." }));
  }
  setLocalTracksEnabled(e) {
    var i;
    const t = (i = this.session) == null ? void 0 : i.sessionDescriptionHandler, s = t == null ? void 0 : t.peerConnection;
    if (s)
      for (const r of s.getSenders())
        r.track && r.track.kind === "audio" && (r.track.enabled = e);
  }
  async blindTransfer(e) {
    if (!this.session || this.session.state !== w.Established || !this.sip)
      throw new Error("Không có cuộc gọi đang kết nối để chuyển máy");
    if (this.transferPending || this.holdPending) throw new Error("Đang chờ tổng đài xác nhận thao tác trước.");
    if (!/^\+?\d{2,15}$/.test(e)) throw new Error("Số đích chuyển máy không hợp lệ.");
    if (e === this.sip.extension) throw new Error("Không thể chuyển về chính máy nhánh đang sử dụng.");
    const t = this.session, s = t.id, i = this.sip.domain || new URL(this.sip.server).hostname, r = ce.makeURI(`sip:${e}@${i}`);
    if (!r) throw new Error(`Số đích chuyển máy không hợp lệ: ${e}`);
    this.transferPending = !0;
    let n = !1;
    const c = (h, u, d) => {
      this.emitter.emit("transferState", { callId: s, target: e, state: h, message: u, ...d ? { statusCode: d } : {} });
    };
    c("requesting", `Đang yêu cầu chuyển tới ${e}…`);
    try {
      await this.control(45e3, (h) => {
        t.refer(r, {
          requestDelegate: {
            onAccept: () => {
              !n && this.session === t && c("accepted", "Tổng đài đã nhận yêu cầu; đang chờ máy đích.");
            },
            onReject: (u) => {
              n || (n = !0, c("failed", `Chuyển máy bị từ chối (SIP ${u.message.statusCode}).`, u.message.statusCode), h(new Error("Tổng đài từ chối chuyển máy.")));
            }
          },
          onNotify: (u) => {
            var S;
            if (u.accept().catch(() => {
            }), n || this.session !== t) return;
            const d = u.request.body || "", g = u.request.getHeader("content-type") || "";
            if (!/^message\/sipfrag(?:\s*;|$)/i.test(g)) return;
            const E = Number((S = /^SIP\/2\.0\s+(\d{3})\b/i.exec(d.trim())) == null ? void 0 : S[1]);
            if (E >= 200 && E < 300)
              n = !0, c("succeeded", `Đã chuyển cuộc gọi tới ${e}.`, E), h();
            else if (E >= 300 && E <= 699) {
              n = !0;
              const D = E === 486 || E === 600 ? "Máy đích đang bận." : E === 408 || E === 480 ? "Máy đích không nghe hoặc chưa sẵn sàng." : `Không chuyển được cuộc gọi (SIP ${E}).`;
              c("failed", D, E), h(new Error(D));
            } else E >= 100 && E < 200 && c("ringing", `Đang kết nối máy nhánh ${e}…`, E);
          }
        }).catch(h);
      });
    } catch (h) {
      throw n || (n = !0, c("unknown", "Chưa xác nhận được kết quả chuyển máy. Kiểm tra cuộc gọi hiện tại trước khi thử lại.")), h;
    } finally {
      this.transferPending = !1;
    }
  }
  handleIncomingInvite(e) {
    var s;
    if (this.session) {
      e.reject({ statusCode: 486, reasonPhrase: "Busy Here" });
      return;
    }
    const t = e.remoteIdentity;
    this.session = e, this.callSequence++, this.callInfo = {
      id: e.id,
      ...(s = e.request) != null && s.callId ? { sipCallId: e.request.callId } : {},
      remoteNumber: t.uri.user || "unknown",
      remoteName: t.displayName || void 0,
      direction: "inbound",
      state: "ringing",
      muted: !1,
      held: !1
    }, this.media.begin(e.id), this.bindSession(e), e.progress().catch(() => {
    }), this.emitter.emit("incomingCall", { ...this.callInfo });
  }
  bindSession(e) {
    e.stateChange.addListener((t) => {
      if (!(this.session !== e || !this.callInfo)) {
        if (t === w.Established)
          this.callInfo.state = "active", this.callInfo.startedAt = (/* @__PURE__ */ new Date()).toISOString(), this.attachRemoteAudio(e), this.emitter.emit("callStarted", { ...this.callInfo });
        else if (t === w.Terminated) {
          const s = { ...this.callInfo, state: "ended" };
          this.cleanupSession(), this.emitter.emit("callEnded", s);
        }
      }
    });
  }
  attachRemoteAudio(e) {
    var i;
    const t = e.sessionDescriptionHandler, s = t == null ? void 0 : t.peerConnection;
    s && this.media.bind(s, e.id, ((i = this.callInfo) == null ? void 0 : i.direction) === "outbound" && this.callInfo.remoteNumber === "600");
  }
  cleanupSession() {
    this.controlCancellations.forEach((e) => e()), this.clearCallRecovery(), this.media.stop(), this.answerPromise = null, this.session = null, this.callInfo = null;
  }
  checkMicrophone() {
    return this.session ? Promise.reject(new Error("Hãy dùng Thử lại micro trong cuộc gọi đang diễn ra")) : this.media.checkMicrophone(this.getSDHOptions().constraints ?? { audio: !0 });
  }
  async retryMicrophone() {
    var s, i, r, n;
    const e = this.session;
    if (!e || e.state !== w.Established) throw new Error("Chưa có cuộc gọi đang kết nối");
    const t = e.sessionDescriptionHandler;
    await this.media.replaceMicrophone(
      this.getSDHOptions().constraints ?? { audio: !0 },
      !((s = this.callInfo) != null && s.muted || (i = this.callInfo) != null && i.held),
      t.localMediaStream
    ), this.session === e && this.setLocalTracksEnabled(!((r = this.callInfo) != null && r.muted || (n = this.callInfo) != null && n.held));
  }
  resumeAudio() {
    return this.media.resumeAudio();
  }
  getMediaStatus() {
    return this.media.getStatus();
  }
  getMediaStats() {
    return this.media.getStats();
  }
  attachTransportLifecycle() {
    const e = this.ua;
    if (!e) return;
    const t = e.transport.onDisconnect;
    e.transport.onDisconnect = (s) => {
      try {
        t == null || t(s);
      } finally {
        this.ua === e && this.connectionWanted && !this.destroyed && this.handleTransportLost();
      }
    }, typeof window < "u" && !this.onlineHandler && (this.onlineHandler = () => {
      this.connectionWanted && this.connectionState !== "registered" && this.scheduleReconnect(100);
    }, this.offlineHandler = () => {
      this.connectionWanted && this.handleTransportLost();
    }, window.addEventListener("online", this.onlineHandler), window.addEventListener("offline", this.offlineHandler));
  }
  handleTransportLost() {
    var e, t;
    this.waitForCallRecovery("signaling"), (e = this.cancelRegister) == null || e.call(this), this.clearConnectionTimers(), this.setConnectionState("disconnected"), this.emitter.emit("unregistered", { extension: ((t = this.sip) == null ? void 0 : t.extension) ?? "" }), this.scheduleReconnect();
  }
  scheduleReconnect(e) {
    var r;
    if (!this.connectionWanted || this.destroyed || !this.ua || !((r = this.config) != null && r.autoReconnect) || this.reconnectPromise || this.reconnectTimer && e === void 0) return;
    this.reconnectTimer !== null && (clearTimeout(this.reconnectTimer), this.reconnectTimer = null), this.reconnectAttempt += 1;
    const t = this.reconnectAttempt;
    this.setConnectionState("reconnecting"), this.emitter.emit("connectionLost", { attempt: t });
    const s = e ?? Math.min(1e3 * Math.pow(2, t - 1), 3e4), i = this.lifecycle;
    this.reconnectTimer = setTimeout(() => {
      if (this.reconnectTimer = null, !this.isCurrent(i) || this.reconnectPromise) return;
      if (this.connectPromise) {
        this.scheduleReconnect();
        return;
      }
      if (typeof navigator < "u" && navigator.onLine === !1) {
        this.scheduleReconnect();
        return;
      }
      const n = this.reconnect(i).catch((c) => {
        this.isCurrent(i) && this.handleConnectionFailure(c, !1);
      }).finally(() => {
        this.reconnectPromise === n && (this.reconnectPromise = null, this.isCurrent(i) && this.connectionState !== "registered" && this.connectionState !== "error" && this.scheduleReconnect());
      });
      this.reconnectPromise = n;
    }, s);
  }
  async reconnect(e) {
    var s, i;
    const t = this.ua;
    if (t.state === q.Started ? await t.reconnect() : await t.start(), !this.isCurrent(e))
      throw await t.stop(), new J();
    this.assertCurrent(e), this.ensureRegisterer(t, e), (s = this.config) != null && s.tokenProvider && await this.refreshToken(), this.assertCurrent(e), await this.registerWithRecovery(e), this.assertCurrent(e), this.reconnectAttempt = 0, this.emitter.emit("reconnected", { extension: ((i = this.sip) == null ? void 0 : i.extension) ?? "" });
  }
  handleConnectionFailure(e, t = !0) {
    var r;
    if (e instanceof J && !this.connectionWanted) return;
    const s = (e == null ? void 0 : e.code) === "NETWORK_CONFIG_ERROR", i = e instanceof Ue || s;
    i && (this.connectionWanted = !1, this.clearConnectionTimers()), this.setConnectionState(i || !((r = this.config) != null && r.autoReconnect) || !this.ua ? "error" : "disconnected"), this.emitter.emit("error", {
      code: s ? "NETWORK_CONFIG_ERROR" : i ? "AUTH_FAILED" : "REGISTER_ERROR",
      message: e instanceof Error ? e.message : String(e)
    }), !i && t && this.scheduleReconnect();
  }
  markRegistered() {
    var t, s;
    if (!this.connectionWanted || !((t = this.ua) != null && t.isConnected()) || typeof navigator < "u" && navigator.onLine === !1) return;
    this.clearCallRecovery("signaling"), this.reconnectTimer !== null && clearTimeout(this.reconnectTimer), this.reconnectTimer = null;
    const e = this.connectionState !== "registered";
    this.setConnectionState("registered"), e && this.emitter.emit("registered", { extension: ((s = this.sip) == null ? void 0 : s.extension) ?? "" });
  }
  setConnectionState(e) {
    var t;
    this.connectionState !== e && (this.connectionState = e, this.diagnostic("connection.state", this.callInfo, e), this.emitter.emit("connectionState", { state: e, extension: ((t = this.sip) == null ? void 0 : t.extension) ?? "" }));
  }
  isCurrent(e) {
    return e === this.lifecycle && this.connectionWanted && !this.destroyed;
  }
  assertCurrent(e) {
    if (!this.isCurrent(e)) throw new J();
  }
  clearConnectionTimers() {
    this.tokenTimer !== null && clearTimeout(this.tokenTimer), this.reconnectTimer !== null && clearTimeout(this.reconnectTimer), this.tokenTimer = null, this.reconnectTimer = null;
  }
  removeNetworkListeners() {
    typeof window < "u" && (this.onlineHandler && window.removeEventListener("online", this.onlineHandler), this.offlineHandler && window.removeEventListener("offline", this.offlineHandler)), this.onlineHandler = null, this.offlineHandler = null;
  }
  endLocalSession(e) {
    if (!this.callInfo) {
      this.media.stop();
      return;
    }
    this.locallyEndedCall = this.callSequence;
    const t = { ...this.callInfo, state: "ended" };
    this.cleanupSession(), this.emitter.emit("callEnded", { ...t, ...e ? { reason: e } : {} });
  }
  clearCallRecovery(e) {
    e ? this.callRecoveryReasons.delete(e) : this.callRecoveryReasons.clear(), !this.callRecoveryReasons.size && this.callRecoveryTimer !== null && (clearTimeout(this.callRecoveryTimer), this.callRecoveryTimer = null);
  }
  waitForCallRecovery(e) {
    const t = this.session;
    if (!t || !this.callInfo || (this.callRecoveryReasons.add(e), this.callRecoveryTimer !== null)) return;
    const s = t.state === w.Established ? 3e4 : 1e4;
    this.callRecoveryTimer = setTimeout(() => {
      var i, r;
      if (this.callRecoveryTimer = null, !(this.session !== t || !this.callRecoveryReasons.size)) {
        this.endLocalSession();
        try {
          (r = (i = t.sessionDescriptionHandler) == null ? void 0 : i.close) == null || r.call(i);
        } catch {
        }
        try {
          t.dispose().catch(() => {
          });
        } catch {
        }
        this.emitter.emit("error", {
          code: "CALL_CONNECTION_LOST",
          message: "Cuộc gọi đã kết thúc vì không khôi phục được kết nối. Chờ máy nhánh Online để gọi lại."
        });
      }
    }, s);
  }
  releaseAgent() {
    var s;
    const e = this.ua;
    this.ua = null, this.registerer = null, (s = this.cancelRegister) == null || s.call(this), this.registerPromise = null;
    const t = this.stopPromise;
    return this.stopPromise = t.catch(() => {
    }).then(async () => {
      e && await e.stop();
    }), this.stopPromise;
  }
  getConnectionState() {
    return this.connectionState;
  }
  getState() {
    return this.callInfo ? { ...this.callInfo } : null;
  }
  on(e, t) {
    return this.emitter.on(e, t);
  }
  off(e, t) {
    this.emitter.off(e, t);
  }
  async destroy() {
    this.destroyed = !0, await this.unregister(), this.emitter.clear();
  }
}
class Ue extends Error {
  constructor(e) {
    super(`Register rejected: ${e}`), this.code = e;
  }
}
class J extends Error {
  constructor() {
    super("Thao tác kết nối đã được hủy");
  }
}
export {
  Jt as T,
  rs as V
};
