import { V as ko } from "./voice-sdk-CjZgRbp0.js";
import { T as Za } from "./voice-sdk-CjZgRbp0.js";
/**
* @vue/shared v3.5.47
* (c) 2018-present Yuxi (Evan) You and Vue contributors
* @license MIT
**/
// @__NO_SIDE_EFFECTS__
function sn(e) {
  const t = /* @__PURE__ */ Object.create(null);
  for (const s of e.split(",")) t[s] = 1;
  return (s) => s in t;
}
const G = {}, ht = [], Be = () => {
}, ai = () => !1, ys = (e) => e.charCodeAt(0) === 111 && e.charCodeAt(1) === 110 && // uppercase letter
(e.charCodeAt(2) > 122 || e.charCodeAt(2) < 97), vs = (e) => e.startsWith("onUpdate:"), te = Object.assign, nn = (e, t) => {
  const s = e.indexOf(t);
  s > -1 && e.splice(s, 1);
}, wo = Object.prototype.hasOwnProperty, V = (e, t) => wo.call(e, t), O = Array.isArray, rt = (e) => St(e) === "[object Map]", us = (e) => St(e) === "[object Set]", Tn = (e) => St(e) === "[object Date]", R = (e) => typeof e == "function", se = (e) => typeof e == "string", We = (e) => typeof e == "symbol", z = (e) => e !== null && typeof e == "object", ci = (e) => (z(e) || R(e)) && R(e.then) && R(e.catch), fi = Object.prototype.toString, St = (e) => fi.call(e), So = (e) => St(e).slice(8, -1), xs = (e) => St(e) === "[object Object]", on = (e) => se(e) && e !== "NaN" && e[0] !== "-" && "" + parseInt(e, 10) === e, Rt = /* @__PURE__ */ sn(
  // the leading comma is intentional so empty string "" is also included
  ",key,ref,ref_for,ref_key,onVnodeBeforeMount,onVnodeMounted,onVnodeBeforeUpdate,onVnodeUpdated,onVnodeBeforeUnmount,onVnodeUnmounted"
), Co = 1e4, ks = (e) => {
  let t = /* @__PURE__ */ Object.create(null), s = 0;
  return ((n) => {
    const i = t[n];
    return i !== void 0 ? i : (++s > Co && (t = /* @__PURE__ */ Object.create(null), s = 1), t[n] = e(n));
  });
}, To = /-\w/g, _e = /* @__PURE__ */ ks((e) => e.replace(To, (t) => t.slice(1).toUpperCase())), Ao = /\B([A-Z])/g, we = /* @__PURE__ */ ks(
  (e) => e.replace(Ao, "-$1").toLowerCase()
), ui = /* @__PURE__ */ ks((e) => e.charAt(0).toUpperCase() + e.slice(1)), Ms = /* @__PURE__ */ ks((e) => e ? `on${ui(e)}` : ""), Ue = (e, t) => !Object.is(e, t), ls = (e, ...t) => {
  for (let s = 0; s < e.length; s++)
    e[s](...t);
}, di = (e, t, s, n = !1) => {
  Object.defineProperty(e, t, {
    configurable: !0,
    enumerable: !1,
    writable: n,
    value: s
  });
}, ln = (e) => {
  const t = parseFloat(e);
  return isNaN(t) ? e : t;
}, An = (e) => {
  const t = se(e) ? Number(e) : NaN;
  return isNaN(t) ? e : t;
};
let En;
const ws = () => En || (En = typeof globalThis < "u" ? globalThis : typeof self < "u" ? self : typeof window < "u" ? window : typeof global < "u" ? global : {});
function rn(e) {
  if (O(e)) {
    const t = {};
    for (let s = 0; s < e.length; s++) {
      const n = e[s], i = se(n) ? Mo(n) : rn(n);
      if (i)
        for (const o in i)
          t[o] = i[o];
    }
    return t;
  } else if (se(e) || z(e))
    return e;
}
const Eo = /;(?![^(]*\))/g, Oo = /:([^]+)/, Po = /"(?:[^"\\]|\\[^])*"|'(?:[^'\\]|\\[^])*'|\\[^]|\/\*[^]*?\*\//g;
function Mo(e) {
  const t = {};
  return e.replace(Po, (s) => s.startsWith("/*") ? "" : s).split(Eo).forEach((s) => {
    if (s) {
      const n = s.split(Oo);
      n.length > 1 && (t[n[0].trim()] = n[1].trim());
    }
  }), t;
}
function xe(e) {
  let t = "";
  if (se(e))
    t = e;
  else if (O(e))
    for (let s = 0; s < e.length; s++) {
      const n = xe(e[s]);
      n && (t += n + " ");
    }
  else if (z(e))
    for (const s in e)
      e[s] && (t += s + " ");
  return t.trim();
}
const Ro = "itemscope,allowfullscreen,disablepictureinpicture,disableremoteplayback,formnovalidate,ismap,nomodule,novalidate,playsinline,readonly", Io = /* @__PURE__ */ sn(Ro);
function pi(e) {
  return !!e || e === "";
}
function No(e, t, s) {
  if (e.length !== t.length) return !1;
  let n = !0;
  for (let i = 0; n && i < e.length; i++)
    n = Ss(e[i], t[i], s);
  return n;
}
function On(e, t, s) {
  if (e.size !== t.size) return !1;
  const n = Array.from(t), i = new Uint8Array(n.length);
  for (const o of e) {
    let l = -1;
    for (let a = 0; a < n.length; a++)
      if (!i[a] && Ss(o, n[a], s)) {
        l = a;
        break;
      }
    if (l < 0) return !1;
    i[l] = 1;
  }
  return !0;
}
function Fo(e, t, s) {
  let n = rt(e), i = rt(t);
  if (n || i || (n = us(e), i = us(t), n || i))
    return n && i ? On(e, t, s) : !1;
  const o = Object.keys(e).length, l = Object.keys(t).length;
  if (o !== l)
    return !1;
  for (const a in e) {
    const f = V(e, a), u = V(t, a);
    if (f && !u || !f && u || !Ss(e[a], t[a], s))
      return !1;
  }
  return Mn(e) === Mn(t);
}
function Pn(e, t, s, n) {
  s || (s = [/* @__PURE__ */ new Map(), /* @__PURE__ */ new Map()]);
  const [i, o] = s;
  if (i.has(e) || o.has(t))
    return i.get(e) === t && o.get(t) === e;
  i.set(e, t), o.set(t, e);
  const l = n(e, t, s);
  return i.delete(e), o.delete(t), l;
}
function Ss(e, t, s) {
  if (e === t) return !0;
  let n = Tn(e), i = Tn(t);
  return n || i ? n && i ? e.getTime() === t.getTime() : !1 : (n = We(e), i = We(t), n || i ? e === t : (n = O(e), i = O(t), n || i ? n && i ? Pn(e, t, s, No) : !1 : (n = z(e), i = z(t), n || i ? !n || !i ? !1 : Pn(e, t, s, Fo) : String(e) === String(t))));
}
function Mn(e) {
  return Object.getPrototypeOf(e) === null && e[Symbol.toPrimitive] == null && typeof e.toString != "function" && typeof e.valueOf != "function" ? St(e) : String(e);
}
const hi = (e) => !!(e && e.__v_isRef === !0), B = (e) => se(e) ? e : e == null ? "" : O(e) || z(e) && (e.toString === fi || !R(e.toString)) ? hi(e) ? B(e.value) : JSON.stringify(e, gi, 2) : String(e), gi = (e, t) => hi(t) ? gi(e, t.value) : rt(t) ? {
  [`Map(${t.size})`]: [...t.entries()].reduce(
    (s, [n, i], o) => (s[Rs(n, o) + " =>"] = i, s),
    {}
  )
} : us(t) ? {
  [`Set(${t.size})`]: [...t.values()].map((s) => Rs(s))
} : We(t) ? Rs(t) : z(t) && !O(t) && !xs(t) ? String(t) : t, Rs = (e, t = "") => {
  var s;
  return (
    // Symbol.description in es2019+ so we need to cast here to pass
    // the lib: es2016 check
    We(e) ? `Symbol(${(s = e.description) != null ? s : t})` : e
  );
};
/**
* @vue/reactivity v3.5.47
* (c) 2018-present Yuxi (Evan) You and Vue contributors
* @license MIT
**/
let le;
class bi {
  // TODO isolatedDeclarations "__v_skip"
  constructor(t = !1) {
    this.detached = t, this._active = !0, this._on = 0, this.effects = [], this.cleanups = [], this._isPaused = !1, this._warnOnRun = !0, this.__v_skip = !0, !t && le && (le.active ? (this.parent = le, this.index = (le.scopes || (le.scopes = [])).push(
      this
    ) - 1) : (this._active = !1, this._warnOnRun = !1));
  }
  get active() {
    return this._active;
  }
  pause() {
    if (this._active) {
      this._isPaused = !0;
      let t, s;
      if (this.scopes) {
        const n = this.scopes.slice();
        for (t = 0, s = n.length; t < s; t++)
          n[t].pause();
      }
      for (t = 0, s = this.effects.length; t < s; t++)
        this.effects[t].pause();
    }
  }
  /**
   * Resumes the effect scope, including all child scopes and effects.
   */
  resume() {
    if (this._active && this._isPaused) {
      this._isPaused = !1;
      let t, s;
      if (this.scopes) {
        const i = this.scopes.slice();
        for (t = 0, s = i.length; t < s; t++)
          i[t].resume();
      }
      const n = this.effects.slice();
      for (t = 0, s = n.length; t < s; t++)
        n[t].resume();
    }
  }
  run(t) {
    if (this._active) {
      const s = le;
      try {
        return le = this, t();
      } finally {
        le = s;
      }
    }
  }
  /**
   * This should only be called on non-detached scopes
   * @internal
   */
  on() {
    ++this._on === 1 && (this.prevScope = le, le = this);
  }
  /**
   * This should only be called on non-detached scopes
   * @internal
   */
  off() {
    if (this._on > 0 && --this._on === 0) {
      if (le === this)
        le = this.prevScope;
      else {
        let t = le;
        for (; t; ) {
          if (t.prevScope === this) {
            t.prevScope = this.prevScope;
            break;
          }
          t = t.prevScope;
        }
      }
      this.prevScope = void 0;
    }
  }
  stop(t) {
    if (this._active) {
      this._active = !1;
      let s, n;
      for (s = 0, n = this.effects.length; s < n; s++)
        this.effects[s].stop();
      for (this.effects.length = 0, s = 0, n = this.cleanups.length; s < n; s++)
        this.cleanups[s]();
      if (this.cleanups.length = 0, this.scopes) {
        const i = this.scopes.slice();
        for (s = 0, n = i.length; s < n; s++)
          i[s].stop(!0);
        this.scopes.length = 0;
      }
      if (!this.detached && this.parent && !t) {
        const i = this.parent.scopes.pop();
        i && i !== this && (this.parent.scopes[this.index] = i, i.index = this.index);
      }
      this.parent = void 0;
    }
  }
}
function mi() {
  return le;
}
function jo(e, t = !1) {
  le && (le.active ? le.cleanups.push(e) : e());
}
let X;
const Is = /* @__PURE__ */ new WeakSet();
class _i {
  constructor(t) {
    this.fn = t, this.deps = void 0, this.depsTail = void 0, this.flags = 5, this.next = void 0, this.cleanup = void 0, this.scheduler = void 0, le && (le.active ? le.effects.push(this) : this.flags &= -2);
  }
  pause() {
    this.flags |= 64;
  }
  resume() {
    this.flags & 64 && (this.flags &= -65, Is.has(this) && (Is.delete(this), this.trigger()));
  }
  /**
   * @internal
   */
  notify() {
    this.flags & 2 && !(this.flags & 32) || this.flags & 8 || vi(this);
  }
  run() {
    if (!(this.flags & 1))
      return this.fn();
    this.flags |= 2, Rn(this), xi(this);
    const t = X, s = Pe;
    X = this, Pe = !0;
    try {
      return this.fn();
    } finally {
      ki(this), X = t, Pe = s, this.flags &= -3;
    }
  }
  stop() {
    if (this.flags & 1) {
      for (let t = this.deps; t; t = t.nextDep)
        fn(t);
      this.deps = this.depsTail = void 0, Rn(this), this.onStop && this.onStop(), this.flags &= -2;
    }
  }
  trigger() {
    this.flags & 64 ? Is.add(this) : this.scheduler ? this.scheduler() : this.runIfDirty();
  }
  /**
   * @internal
   */
  runIfDirty() {
    Ws(this) && this.run();
  }
  get dirty() {
    return Ws(this);
  }
}
let yi = 0, It, Nt;
function vi(e, t = !1) {
  if (e.flags |= 8, t) {
    e.next = Nt, Nt = e;
    return;
  }
  e.next = It, It = e;
}
function an() {
  yi++;
}
function cn() {
  if (--yi > 0)
    return;
  if (Nt) {
    let t = Nt;
    for (Nt = void 0; t; ) {
      const s = t.next;
      t.next = void 0, t.flags &= -9, t = s;
    }
  }
  let e;
  for (; It; ) {
    let t = It;
    for (It = void 0; t; ) {
      const s = t.next;
      if (t.next = void 0, t.flags &= -9, t.flags & 1)
        try {
          t.trigger();
        } catch (n) {
          e || (e = n);
        }
      t = s;
    }
  }
  if (e) throw e;
}
function xi(e) {
  for (let t = e.deps; t; t = t.nextDep)
    t.version = -1, t.prevActiveLink = t.dep.activeLink, t.dep.activeLink = t;
}
function ki(e) {
  let t, s = e.depsTail, n = s;
  for (; n; ) {
    const i = n.prevDep;
    n.version === -1 ? (n === s && (s = i), fn(n), Do(n)) : t = n, n.dep.activeLink = n.prevActiveLink, n.prevActiveLink = void 0, n = i;
  }
  e.deps = t, e.depsTail = s;
}
function Ws(e) {
  for (let t = e.deps; t; t = t.nextDep)
    if (t.dep.version !== t.version || t.dep.computed && (wi(t.dep.computed) || t.dep.version !== t.version))
      return !0;
  return !!e._dirty;
}
function wi(e) {
  if (e.flags & 4 && !(e.flags & 16) || (e.flags &= -17, e.globalVersion === $t) || (e.globalVersion = $t, !e.isSSR && e.flags & 128 && (!e.deps && !e._dirty || !Ws(e))))
    return;
  e.flags |= 2;
  const t = e.dep, s = X, n = Pe;
  X = e, Pe = !0;
  try {
    xi(e);
    const i = e.fn(e._value);
    (t.version === 0 || Ue(i, e._value)) && (e.flags |= 128, e._value = i, t.version++);
  } catch (i) {
    throw t.version++, i;
  } finally {
    X = s, Pe = n, ki(e), e.flags &= -3;
  }
}
function fn(e, t = !1) {
  const { dep: s, prevSub: n, nextSub: i } = e;
  if (n && (n.nextSub = i, e.prevSub = void 0), i && (i.prevSub = n, e.nextSub = void 0), s.subs === e && (s.subs = n, !n && s.computed)) {
    s.computed.flags &= -5;
    for (let o = s.computed.deps; o; o = o.nextDep)
      fn(o, !0);
  }
  !t && !--s.sc && s.map && s.map.delete(s.key);
}
function Do(e) {
  const { prevDep: t, nextDep: s } = e;
  t && (t.nextDep = s, e.prevDep = void 0), s && (s.prevDep = t, e.nextDep = void 0);
}
let Pe = !0;
const Si = [];
function ze() {
  Si.push(Pe), Pe = !1;
}
function qe() {
  const e = Si.pop();
  Pe = e === void 0 ? !0 : e;
}
function Rn(e) {
  const { cleanup: t } = e;
  if (e.cleanup = void 0, t) {
    const s = X;
    X = void 0;
    try {
      t();
    } finally {
      X = s;
    }
  }
}
let $t = 0;
class Vo {
  constructor(t, s) {
    this.sub = t, this.dep = s, this.version = s.version, this.nextDep = this.prevDep = this.nextSub = this.prevSub = this.prevActiveLink = void 0;
  }
}
class un {
  // TODO isolatedDeclarations "__v_skip"
  constructor(t) {
    this.computed = t, this.version = 0, this.activeLink = void 0, this.subs = void 0, this.map = void 0, this.key = void 0, this.sc = 0, this.__v_skip = !0;
  }
  track(t) {
    if (!X || !Pe || X === this.computed)
      return;
    let s = this.activeLink;
    if (s === void 0 || s.sub !== X)
      s = this.activeLink = new Vo(X, this), X.deps ? (s.prevDep = X.depsTail, X.depsTail.nextDep = s, X.depsTail = s) : X.deps = X.depsTail = s, Ci(s);
    else if (s.version === -1 && (s.version = this.version, s.nextDep)) {
      const n = s.nextDep;
      n.prevDep = s.prevDep, s.prevDep && (s.prevDep.nextDep = n), s.prevDep = X.depsTail, s.nextDep = void 0, X.depsTail.nextDep = s, X.depsTail = s, X.deps === s && (X.deps = n);
    }
    return s;
  }
  trigger(t) {
    this.version++, $t++, this.notify(t);
  }
  notify(t) {
    an();
    try {
      for (let s = this.subs; s; s = s.prevSub)
        s.sub.notify() && s.sub.dep.notify();
    } finally {
      cn();
    }
  }
}
function Ci(e) {
  if (e.dep.sc++, e.sub.flags & 4) {
    const t = e.dep.computed;
    if (t && !e.dep.subs) {
      t.flags |= 20;
      for (let n = t.deps; n; n = n.nextDep)
        Ci(n);
    }
    const s = e.dep.subs;
    s !== e && (e.prevSub = s, s && (s.nextSub = e)), e.dep.subs = e;
  }
}
const zs = /* @__PURE__ */ new WeakMap(), gt = /* @__PURE__ */ Symbol(
  ""
), qs = /* @__PURE__ */ Symbol(
  ""
), kt = /* @__PURE__ */ Symbol(
  ""
);
function fe(e, t, s) {
  if (Pe && X) {
    let n = zs.get(e);
    n || zs.set(e, n = /* @__PURE__ */ new Map());
    let i = n.get(s);
    i || (n.set(s, i = new un()), i.map = n, i.key = s), i.track();
  }
}
function tt(e, t, s, n, i, o) {
  const l = zs.get(e);
  if (!l) {
    $t++;
    return;
  }
  const a = (f) => {
    f && f.trigger();
  };
  if (an(), t === "clear")
    l.forEach(a);
  else {
    const f = O(e), u = f && on(s);
    if (f && s === "length") {
      const p = Number(n);
      l.forEach((h, w) => {
        (w === "length" || w === kt || !We(w) && w >= p) && a(h);
      });
    } else
      switch ((s !== void 0 || l.has(void 0)) && a(l.get(s)), u && a(l.get(kt)), t) {
        case "add":
          f ? u && a(l.get("length")) : (a(l.get(gt)), rt(e) && a(l.get(qs)));
          break;
        case "delete":
          f || (a(l.get(gt)), rt(e) && a(l.get(qs)));
          break;
        case "set":
          rt(e) && a(l.get(gt));
          break;
      }
  }
  cn();
}
function _t(e) {
  const t = /* @__PURE__ */ H(e);
  return t === e || (fe(t, "iterate", kt), /* @__PURE__ */ Ce(e)) ? t : /* @__PURE__ */ Re(e) ? /* @__PURE__ */ st(e) ? t.map((s) => at(Te(s))) : t.map(at) : t.map(Te);
}
function Cs(e) {
  return fe(e = /* @__PURE__ */ H(e), "iterate", kt), e;
}
const Lo = (e) => at(Te(e));
function Qe(e) {
  return /* @__PURE__ */ Re(e) ? /* @__PURE__ */ st(e) ? Lo : at : Te;
}
const Ho = {
  __proto__: null,
  [Symbol.iterator]() {
    return Ns(this, Symbol.iterator, Qe(this));
  },
  concat(...e) {
    return _t(this).concat(
      ...e.map((t) => O(t) ? _t(t) : t)
    );
  },
  entries() {
    const e = Qe(this);
    return Ns(this, "entries", (t) => (t[1] = e(t[1]), t));
  },
  every(e, t) {
    return Xe(this, "every", e, t, void 0, arguments);
  },
  filter(e, t) {
    return Xe(
      this,
      "filter",
      e,
      t,
      (s) => s.map(Qe(this)),
      arguments
    );
  },
  find(e, t) {
    return Xe(
      this,
      "find",
      e,
      t,
      // only the found item is wrapped, so read the flags only then
      (s) => Qe(this)(s),
      arguments
    );
  },
  findIndex(e, t) {
    return Xe(this, "findIndex", e, t, void 0, arguments);
  },
  findLast(e, t) {
    return Xe(
      this,
      "findLast",
      e,
      t,
      // only the found item is wrapped, so read the flags only then
      (s) => Qe(this)(s),
      arguments
    );
  },
  findLastIndex(e, t) {
    return Xe(this, "findLastIndex", e, t, void 0, arguments);
  },
  // flat, flatMap could benefit from ARRAY_ITERATE but are not straight-forward to implement
  forEach(e, t) {
    return Xe(this, "forEach", e, t, void 0, arguments);
  },
  includes(...e) {
    return Fs(this, "includes", e);
  },
  indexOf(...e) {
    return Fs(this, "indexOf", e);
  },
  join(e) {
    return _t(this).join(e);
  },
  // keys() iterator only reads `length`, no optimization required
  lastIndexOf(...e) {
    return Fs(this, "lastIndexOf", e);
  },
  map(e, t) {
    return Xe(this, "map", e, t, void 0, arguments);
  },
  pop() {
    return At(this, "pop");
  },
  push(...e) {
    return At(this, "push", e);
  },
  reduce(e, ...t) {
    return Nn(this, "reduce", e, t);
  },
  reduceRight(e, ...t) {
    return Nn(this, "reduceRight", e, t);
  },
  shift() {
    return At(this, "shift");
  },
  // slice could use ARRAY_ITERATE but also seems to beg for range tracking
  some(e, t) {
    return Xe(this, "some", e, t, void 0, arguments);
  },
  splice(...e) {
    return At(this, "splice", e);
  },
  toReversed() {
    return _t(this).toReversed();
  },
  toSorted(e) {
    return _t(this).toSorted(e);
  },
  toSpliced(...e) {
    return _t(this).toSpliced(...e);
  },
  unshift(...e) {
    return At(this, "unshift", e);
  },
  values() {
    return Ns(this, "values", Qe(this));
  }
};
function Ns(e, t, s) {
  const n = Cs(e), i = n[t], o = i.call(n);
  if (n !== e && !/* @__PURE__ */ Ce(e)) {
    if (o[Symbol.toStringTag] === "Array Iterator") {
      const l = Object.create(Object.getPrototypeOf(o));
      return l.next = () => In(o.next(), s), i !== Ti[t] && Object.defineProperties(l, {
        return: {
          get() {
            const a = o.return;
            return typeof a == "function" ? a.bind(o) : a;
          }
        },
        throw: {
          get() {
            const a = o.throw;
            return typeof a == "function" ? a.bind(o) : a;
          }
        }
      }), l;
    }
    o._next = o.next, o.next = () => In(o._next(), s);
  }
  return o;
}
function In(e, t) {
  return e.done || (e.value = t(e.value)), e;
}
const Ti = Array.prototype;
function Xe(e, t, s, n, i, o) {
  const l = Cs(e), a = l !== e && !/* @__PURE__ */ Ce(e), f = l[t];
  if (f !== Ti[t]) {
    const h = f.apply(e, o);
    return a ? Te(h) : h;
  }
  let u = s;
  if (l !== e)
    if (a) {
      const h = Qe(e);
      u = function(w, M) {
        return s.call(this, h(w), M, e);
      };
    } else s.length > 2 && (u = function(h, w) {
      return s.call(this, h, w, e);
    });
  const p = f.call(l, u, n);
  return a && i ? i(p) : p;
}
function Nn(e, t, s, n) {
  const i = Cs(e), o = i !== e && !/* @__PURE__ */ Ce(e);
  let l = s, a = !1;
  if (i !== e)
    if (o) {
      const u = Qe(e);
      a = n.length === 0, l = function(p, h, w) {
        return a && (a = !1, p = u(p)), s.call(this, p, u(h), w, e);
      };
    } else s.length > 3 && (l = function(u, p, h) {
      return s.call(this, u, p, h, e);
    });
  const f = i[t](l, ...n);
  return a ? Qe(e)(f) : f;
}
function Fs(e, t, s) {
  const n = /* @__PURE__ */ H(e);
  fe(n, "iterate", kt);
  const i = n[t](...s);
  return (i === -1 || i === !1) && /* @__PURE__ */ gn(s[0]) ? (s[0] = /* @__PURE__ */ H(s[0]), n[t](...s)) : i;
}
function At(e, t, s = []) {
  ze(), an();
  const n = (/* @__PURE__ */ H(e))[t].apply(e, s);
  return cn(), qe(), n;
}
const $o = /* @__PURE__ */ sn("__proto__,__v_isRef,__isVue"), Ai = /* @__PURE__ */ new Set(
  /* @__PURE__ */ Object.getOwnPropertyNames(Symbol).filter((e) => e !== "arguments" && e !== "caller").map((e) => Symbol[e]).filter(We)
);
function Ko(e) {
  We(e) || (e = String(e));
  const t = /* @__PURE__ */ H(this);
  return fe(t, "has", e), t.hasOwnProperty(e);
}
class Ei {
  constructor(t = !1, s = !1) {
    this._isReadonly = t, this._isShallow = s;
  }
  get(t, s, n) {
    if (s === "__v_skip") return t.__v_skip;
    const i = this._isReadonly, o = this._isShallow;
    if (s === "__v_isReactive")
      return !i;
    if (s === "__v_isReadonly")
      return i;
    if (s === "__v_isShallow")
      return o;
    if (s === "__v_raw")
      return n === (i ? o ? Zo : Ri : o ? Mi : Pi).get(t) || // receiver is not the reactive proxy, but has the same prototype
      // this means the receiver is a user proxy of the reactive proxy
      Object.getPrototypeOf(t) === Object.getPrototypeOf(n) ? t : void 0;
    const l = O(t);
    if (!i) {
      let f;
      if (l && (f = Ho[s]))
        return f;
      if (s === "hasOwnProperty")
        return Ko;
    }
    const a = Reflect.get(
      t,
      s,
      // if this is a proxy wrapping a ref, return methods using the raw ref
      // as receiver so that we don't have to call `toRaw` on the ref in all
      // its class methods
      /* @__PURE__ */ ue(t) ? t : n
    );
    if ((We(s) ? Ai.has(s) : $o(s)) || (i || fe(t, "get", s), o))
      return a;
    if (/* @__PURE__ */ ue(a)) {
      const f = l && on(s) ? a : a.value;
      return i && z(f) ? /* @__PURE__ */ Js(f) : f;
    }
    return z(a) ? i ? /* @__PURE__ */ Js(a) : /* @__PURE__ */ pn(a) : a;
  }
}
class Oi extends Ei {
  constructor(t = !1) {
    super(!1, t);
  }
  set(t, s, n, i) {
    let o = t[s];
    const l = O(t) && on(s);
    if (!this._isShallow) {
      const u = /* @__PURE__ */ Re(o);
      if (!/* @__PURE__ */ Ce(n) && !/* @__PURE__ */ Re(n) && (o = /* @__PURE__ */ H(o), n = /* @__PURE__ */ H(n)), !l && /* @__PURE__ */ ue(o) && !/* @__PURE__ */ ue(n))
        return u || (o.value = n), !0;
    }
    const a = l ? Number(s) < t.length : V(t, s), f = Reflect.set(
      t,
      s,
      n,
      /* @__PURE__ */ ue(t) ? t : i
    );
    return t === /* @__PURE__ */ H(i) && f && (a ? Ue(n, o) && tt(t, "set", s, n) : tt(t, "add", s, n)), f;
  }
  deleteProperty(t, s) {
    const n = V(t, s);
    t[s];
    const i = Reflect.deleteProperty(t, s);
    return i && n && tt(t, "delete", s, void 0), i;
  }
  has(t, s) {
    const n = Reflect.has(t, s);
    return (!We(s) || !Ai.has(s)) && fe(t, "has", s), n;
  }
  ownKeys(t) {
    return fe(
      t,
      "iterate",
      O(t) ? "length" : gt
    ), Reflect.ownKeys(t);
  }
}
class Uo extends Ei {
  constructor(t = !1) {
    super(!0, t);
  }
  set(t, s) {
    return !0;
  }
  deleteProperty(t, s) {
    return !0;
  }
}
const Bo = /* @__PURE__ */ new Oi(), Wo = /* @__PURE__ */ new Uo(), zo = /* @__PURE__ */ new Oi(!0);
const Gs = (e) => e, Zt = (e) => Reflect.getPrototypeOf(e);
function qo(e, t, s) {
  return function(...n) {
    const i = this.__v_raw, o = /* @__PURE__ */ H(i), l = rt(o), a = e === "entries" || e === Symbol.iterator && l, f = e === "keys" && l, u = i[e](...n), p = s ? Gs : t ? at : Te;
    return !t && fe(
      o,
      "iterate",
      f ? qs : gt
    ), te(
      // inheriting all iterator properties
      Object.create(u),
      {
        // iterator protocol
        next() {
          const { value: h, done: w } = u.next();
          return w ? { value: h, done: w } : {
            value: a ? [p(h[0]), p(h[1])] : p(h),
            done: w
          };
        }
      }
    );
  };
}
function Qt(e) {
  return function(...t) {
    return e === "delete" ? !1 : e === "clear" ? void 0 : this;
  };
}
function Go(e, t) {
  const s = {
    get(i) {
      const o = this.__v_raw, l = /* @__PURE__ */ H(o), a = /* @__PURE__ */ H(i);
      e || (Ue(i, a) && fe(l, "get", i), fe(l, "get", a));
      const { has: f } = Zt(l), u = t ? Gs : e ? at : Te;
      if (f.call(l, i))
        return u(o.get(i));
      if (f.call(l, a))
        return u(o.get(a));
      o !== l && o.get(i);
    },
    get size() {
      const i = this.__v_raw;
      return !e && fe(/* @__PURE__ */ H(i), "iterate", gt), i.size;
    },
    has(i) {
      const o = this.__v_raw, l = /* @__PURE__ */ H(o), a = /* @__PURE__ */ H(i);
      return e || (Ue(i, a) && fe(l, "has", i), fe(l, "has", a)), i === a ? o.has(i) : o.has(i) || o.has(a);
    },
    forEach(i, o) {
      const l = this, a = l.__v_raw, f = /* @__PURE__ */ H(a), u = t ? Gs : e ? at : Te;
      return !e && fe(f, "iterate", gt), a.forEach((p, h) => i.call(o, u(p), u(h), l));
    }
  };
  return te(
    s,
    e ? {
      add: Qt("add"),
      set: Qt("set"),
      delete: Qt("delete"),
      clear: Qt("clear")
    } : {
      add(i) {
        const o = /* @__PURE__ */ H(this), l = Zt(o), a = /* @__PURE__ */ H(i), f = !t && !/* @__PURE__ */ Ce(i) && !/* @__PURE__ */ Re(i) ? a : i;
        return l.has.call(o, f) || Ue(i, f) && l.has.call(o, i) || Ue(a, f) && l.has.call(o, a) || (o.add(f), tt(o, "add", f, f)), this;
      },
      set(i, o) {
        !t && !/* @__PURE__ */ Ce(o) && !/* @__PURE__ */ Re(o) && (o = /* @__PURE__ */ H(o));
        const l = /* @__PURE__ */ H(this), { has: a, get: f } = Zt(l);
        let u = a.call(l, i);
        u || (i = /* @__PURE__ */ H(i), u = a.call(l, i));
        const p = f.call(l, i);
        return l.set(i, o), u ? Ue(o, p) && tt(l, "set", i, o) : tt(l, "add", i, o), this;
      },
      delete(i) {
        const o = /* @__PURE__ */ H(this), { has: l, get: a } = Zt(o);
        let f = l.call(o, i);
        f || (i = /* @__PURE__ */ H(i), f = l.call(o, i)), a && a.call(o, i);
        const u = o.delete(i);
        return f && tt(o, "delete", i, void 0), u;
      },
      clear() {
        const i = /* @__PURE__ */ H(this), o = i.size !== 0, l = i.clear();
        return o && tt(
          i,
          "clear",
          void 0,
          void 0
        ), l;
      }
    }
  ), [
    "keys",
    "values",
    "entries",
    Symbol.iterator
  ].forEach((i) => {
    s[i] = qo(i, e, t);
  }), s;
}
function dn(e, t) {
  const s = Go(e, t);
  return (n, i, o) => i === "__v_isReactive" ? !e : i === "__v_isReadonly" ? e : i === "__v_isShallow" ? t : i === "__v_raw" ? n : Reflect.get(
    V(s, i) && i in n ? s : n,
    i,
    o
  );
}
const Jo = {
  get: /* @__PURE__ */ dn(!1, !1)
}, Yo = {
  get: /* @__PURE__ */ dn(!1, !0)
}, Xo = {
  get: /* @__PURE__ */ dn(!0, !1)
};
const Pi = /* @__PURE__ */ new WeakMap(), Mi = /* @__PURE__ */ new WeakMap(), Ri = /* @__PURE__ */ new WeakMap(), Zo = /* @__PURE__ */ new WeakMap();
function Qo(e) {
  switch (e) {
    case "Object":
    case "Array":
      return 1;
    case "Map":
    case "Set":
    case "WeakMap":
    case "WeakSet":
      return 2;
    default:
      return 0;
  }
}
// @__NO_SIDE_EFFECTS__
function pn(e) {
  return /* @__PURE__ */ Re(e) ? e : hn(
    e,
    !1,
    Bo,
    Jo,
    Pi
  );
}
// @__NO_SIDE_EFFECTS__
function el(e) {
  return hn(
    e,
    !1,
    zo,
    Yo,
    Mi
  );
}
// @__NO_SIDE_EFFECTS__
function Js(e) {
  return hn(
    e,
    !0,
    Wo,
    Xo,
    Ri
  );
}
function hn(e, t, s, n, i) {
  if (!z(e) || e.__v_raw && !(t && e.__v_isReactive) || e.__v_skip || !Object.isExtensible(e))
    return e;
  const o = i.get(e);
  if (o)
    return o;
  const l = Qo(So(e));
  if (l === 0)
    return e;
  const a = new Proxy(
    e,
    l === 2 ? n : s
  );
  return i.set(e, a), a;
}
// @__NO_SIDE_EFFECTS__
function st(e) {
  return /* @__PURE__ */ Re(e) ? /* @__PURE__ */ st(e.__v_raw) : !!(e && e.__v_isReactive);
}
// @__NO_SIDE_EFFECTS__
function Re(e) {
  return !!(e && e.__v_isReadonly);
}
// @__NO_SIDE_EFFECTS__
function Ce(e) {
  return !!(e && e.__v_isShallow);
}
// @__NO_SIDE_EFFECTS__
function gn(e) {
  return e ? !!e.__v_raw : !1;
}
// @__NO_SIDE_EFFECTS__
function H(e) {
  const t = e && e.__v_raw;
  return t ? /* @__PURE__ */ H(t) : e;
}
function tl(e) {
  return !V(e, "__v_skip") && Object.isExtensible(e) && di(e, "__v_skip", !0), e;
}
const Te = (e) => z(e) ? /* @__PURE__ */ pn(e) : e, at = (e) => z(e) ? /* @__PURE__ */ Js(e) : e;
// @__NO_SIDE_EFFECTS__
function ue(e) {
  return e ? e.__v_isRef === !0 : !1;
}
// @__NO_SIDE_EFFECTS__
function ae(e) {
  return sl(e, !1);
}
function sl(e, t) {
  return /* @__PURE__ */ ue(e) ? e : new nl(e, t);
}
class nl {
  constructor(t, s) {
    this.dep = new un(), this.__v_isRef = !0, this.__v_isShallow = !1, this._rawValue = s ? t : /* @__PURE__ */ H(t), this._value = s ? t : Te(t), this.__v_isShallow = s;
  }
  get value() {
    return this.dep.track(), this._value;
  }
  set value(t) {
    const s = this._rawValue, n = this.__v_isShallow || /* @__PURE__ */ Ce(t) || /* @__PURE__ */ Re(t);
    t = n ? t : /* @__PURE__ */ H(t), Ue(t, s) && (this._rawValue = t, this._value = n ? t : Te(t), this.dep.trigger());
  }
}
function Ft(e) {
  return /* @__PURE__ */ ue(e) ? e.value : e;
}
const il = {
  get: (e, t, s) => t === "__v_raw" ? e : Ft(Reflect.get(e, t, s)),
  set: (e, t, s, n) => {
    const i = e[t];
    return /* @__PURE__ */ ue(i) && !/* @__PURE__ */ ue(s) ? (i.value = s, !0) : Reflect.set(e, t, s, n);
  }
};
function Ii(e) {
  return /* @__PURE__ */ st(e) ? e : new Proxy(e, il);
}
class ol {
  constructor(t, s, n) {
    this.fn = t, this.setter = s, this._value = void 0, this.dep = new un(this), this.__v_isRef = !0, this.deps = void 0, this.depsTail = void 0, this.flags = 16, this.globalVersion = $t - 1, this.next = void 0, this.effect = this, this.__v_isReadonly = !s, this.isSSR = n;
  }
  /**
   * @internal
   */
  notify() {
    if (this.flags |= 16, !(this.flags & 8) && // avoid infinite self recursion
    X !== this)
      return vi(this, !0), !0;
  }
  get value() {
    const t = this.dep.track();
    return wi(this), t && (t.version = this.dep.version), this._value;
  }
  set value(t) {
    this.setter && this.setter(t);
  }
}
// @__NO_SIDE_EFFECTS__
function ll(e, t, s = !1) {
  let n, i;
  return R(e) ? n = e : (n = e.get, i = e.set), new ol(n, i, s);
}
const es = {}, ds = /* @__PURE__ */ new WeakMap();
let pt;
function rl(e, t = !1, s = pt) {
  if (s) {
    let n = ds.get(s);
    n || ds.set(s, n = []), n.push(e);
  }
}
function al(e, t, s = G) {
  const { immediate: n, deep: i, once: o, scheduler: l, augmentJob: a, call: f, onStop: u } = s, p = (N) => i ? N : /* @__PURE__ */ Ce(N) || i === !1 || i === 0 ? He(N, 1) : He(N);
  let h, w, M, E, T = !1, J = !1;
  if (/* @__PURE__ */ ue(e) ? (w = () => e.value, T = /* @__PURE__ */ Ce(e)) : /* @__PURE__ */ st(e) ? (w = () => p(e), T = !0) : O(e) ? (J = !0, T = e.some((N) => /* @__PURE__ */ st(N) || /* @__PURE__ */ Ce(N)), w = () => e.map((N) => {
    if (/* @__PURE__ */ ue(N))
      return N.value;
    if (/* @__PURE__ */ st(N))
      return p(N);
    if (R(N))
      return f ? f(N, 2) : N();
  })) : R(e) ? t ? w = f ? () => f(e, 2) : e : w = () => {
    if (M) {
      ze();
      try {
        M();
      } finally {
        qe();
      }
    }
    const N = pt;
    pt = h;
    try {
      return f ? f(e, 3, [E]) : e(E);
    } finally {
      pt = N;
    }
  } : w = Be, t && i) {
    const N = w, $ = i === !0 ? 1 / 0 : i;
    w = () => He(N(), J ? $ + 1 : $);
  }
  const K = mi(), j = () => {
    h.stop(), K && K.active && nn(K.effects, h);
  };
  let D = !1;
  if (o && t) {
    const N = t;
    t = (...$) => {
      D = !0;
      try {
        return N(...$);
      } finally {
        j();
      }
    };
  }
  let F = J ? new Array(e.length).fill(es) : es;
  const ne = (N) => {
    if (!(D || !(h.flags & 1) || !h.dirty && !N))
      if (t) {
        const $ = h.run();
        if (N || i || T || (J ? $.some((I, de) => Ue(I, F[de])) : Ue($, F))) {
          const I = pt;
          ze();
          try {
            M && M(), pt = h;
            const de = [
              $,
              // pass undefined as the old value when it's changed for the first time
              F === es ? void 0 : J && F[0] === es ? [] : F,
              E
            ];
            F = $, f ? f(t, 3, de) : (
              // @ts-expect-error
              t(...de)
            );
          } finally {
            pt = I, qe();
          }
        }
      } else
        h.run();
  };
  return a && a(ne), h = new _i(w), h.scheduler = l ? () => l(ne, !1) : ne, E = (N) => rl(N, !1, h), M = h.onStop = () => {
    const N = ds.get(h);
    if (N) {
      if (f)
        f(N, 4);
      else
        for (const $ of N) $();
      ds.delete(h);
    }
  }, u && (h.onStop = () => {
    M(), u();
  }), t ? n ? ne(!0) : F = h.run() : l ? l(ne.bind(null, !0), !0) : h.run(), j.pause = h.pause.bind(h), j.resume = h.resume.bind(h), j.stop = j, j;
}
function He(e, t = 1 / 0, s) {
  if (t <= 0 || !z(e) || e.__v_skip || (s = s || /* @__PURE__ */ new Map(), (s.get(e) || 0) >= t))
    return e;
  if (s.set(e, t), t--, /* @__PURE__ */ ue(e))
    He(e.value, t, s);
  else if (O(e))
    if (/* @__PURE__ */ st(e) && !/* @__PURE__ */ Re(e) && !/* @__PURE__ */ Ce(e)) {
      const n = /* @__PURE__ */ H(e);
      fe(n, "iterate", kt);
      for (let i = 0; i < n.length; i++) {
        const o = n[i];
        He(/* @__PURE__ */ ue(o) ? o : Te(o), t, s);
      }
    } else
      for (let n = 0; n < e.length; n++)
        He(e[n], t, s);
  else if (us(e) || rt(e))
    e.forEach((n) => {
      He(n, t, s);
    });
  else if (xs(e)) {
    for (const i in e)
      He(e[i], t, s);
    const n = /* @__PURE__ */ H(e);
    for (const i of Object.getOwnPropertySymbols(n))
      Object.prototype.propertyIsEnumerable.call(n, i) && He(e[i], t, s);
  }
  return e;
}
/**
* @vue/runtime-core v3.5.47
* (c) 2018-present Yuxi (Evan) You and Vue contributors
* @license MIT
**/
function qt(e, t, s, n) {
  try {
    return n ? e(...n) : e();
  } catch (i) {
    Ts(i, t, s);
  }
}
function Ie(e, t, s, n) {
  if (R(e)) {
    const i = qt(e, t, s, n);
    return i && ci(i) && i.catch((o) => {
      Ts(o, t, s, void 0, !0);
    }), i;
  }
  if (O(e)) {
    const i = [];
    for (let o = 0; o < e.length; o++)
      i.push(Ie(e[o], t, s, n));
    return i;
  }
}
function Ts(e, t, s, n = !0, i = !1) {
  const o = t ? t.vnode : null, { errorHandler: l, throwUnhandledErrorInProduction: a } = t && t.appContext.config || G;
  if (t) {
    let f = t.parent;
    const u = t.proxy, p = `https://vuejs.org/error-reference/#runtime-${s}`;
    for (; f; ) {
      const h = f.ec;
      if (h && !f.isUnmounted && // Async failures may outlive stopped scopes whose unmount effects
      // are deferred or discarded by Suspense.
      (!i || f.scope.active)) {
        for (let w = 0; w < h.length; w++)
          if (h[w](e, u, p) === !1)
            return;
      }
      f = f.parent;
    }
    if (l) {
      ze(), qt(l, null, 10, [
        e,
        u,
        p
      ]), qe();
      return;
    }
  }
  cl(e, s, o, n, a);
}
function cl(e, t, s, n = !0, i = !1) {
  if (i)
    throw e;
  console.error(e);
}
const ge = [];
let Oe = -1;
const $e = [];
let lt = null, yt = 0;
const Ni = /* @__PURE__ */ Promise.resolve();
let ps = null;
function Fi(e) {
  const t = ps || Ni;
  return e ? t.then(this ? e.bind(this) : e) : t;
}
function fl(e) {
  let t = Oe + 1, s = ge.length;
  for (; t < s; ) {
    const n = t + s >>> 1, i = ge[n], o = Kt(i);
    o < e || o === e && i.flags & 2 ? t = n + 1 : s = n;
  }
  return t;
}
function bn(e) {
  if (!(e.flags & 1)) {
    const t = Kt(e), s = ge[ge.length - 1];
    !s || // fast path when the job id is larger than the tail
    !(e.flags & 2) && t >= Kt(s) ? ge.push(e) : ge.splice(fl(t), 0, e), e.flags |= 1, ji();
  }
}
function ji() {
  ps || (ps = Ni.then(Li));
}
function ul(e) {
  if (!O(e))
    lt && e.id === -1 ? lt.splice(yt + 1, 0, e) : e.flags & 1 || ($e.push(e), e.flags |= 1);
  else
    for (let t = 0; t < e.length; t++)
      $e.push(e[t]);
  ji();
}
function Di(e, t, s, n = Oe + 1) {
  for (; n < ge.length; n++) {
    const i = ge[n];
    if (i && i.flags & 2) {
      if (e && i.id !== e.uid || t !== void 0 && !(i.id >= t))
        continue;
      ge.splice(n, 1), n = e ? n - 1 : Oe, i.flags & 4 && (i.flags &= -2), i(), i.flags & 4 || (i.flags &= -2);
    }
  }
}
function Vi(e, t, s = 0) {
  if ($e.length) {
    let n = $e, i = 0;
    if (t) {
      n = [];
      for (let l = 0; l < $e.length; l++) {
        const a = $e[l];
        (a.i !== void 0 ? !a.i || a.i.uid < s : t.has(a)) ? $e[i++] = a : n.push(a);
      }
    }
    const o = [...new Set(n)].sort((l, a) => Kt(l) - Kt(a));
    if ($e.length = i, lt) {
      for (let l = 0; l < o.length; l++)
        lt.push(o[l]);
      return;
    }
    for (lt = o, yt = 0; yt < lt.length; yt++) {
      const l = lt[yt];
      l.flags & 4 && (l.flags &= -2), l.flags & 8 || l(), l.flags &= -2;
    }
    lt = null, yt = 0;
  }
}
let js = !1;
function dl(e, t) {
  if (js) {
    e();
    return;
  }
  const s = t === void 0 ? void 0 : new Set($e);
  e(), js = !0;
  try {
    Di(void 0, t), Vi(void 0, s, t);
  } finally {
    js = !1;
  }
}
const Kt = (e) => e.id == null ? e.flags & 2 ? -1 : 1 / 0 : e.id;
function Li(e) {
  try {
    for (Oe = 0; Oe < ge.length; Oe++) {
      const t = ge[Oe];
      t && !(t.flags & 8) && (t.flags & 4 && (t.flags &= -2), qt(
        t,
        t.i,
        t.i ? 15 : 14
      ), t.flags & 4 || (t.flags &= -2));
    }
  } finally {
    for (; Oe < ge.length; Oe++) {
      const t = ge[Oe];
      t && (t.flags &= -2);
    }
    Oe = -1, ge.length = 0, Vi(), ps = null, (ge.length || $e.length) && Li();
  }
}
let Ae = null, Hi = null;
function hs(e) {
  const t = Ae;
  return Ae = e, Hi = e && e.type.__scopeId || null, t;
}
function pl(e, t = Ae, s) {
  if (!t || e._n)
    return e;
  const n = (...i) => {
    n._d && Wn(-1);
    const o = hs(t), l = bt.length;
    let a;
    try {
      a = e(...i);
    } finally {
      for (let f = bt.length; f > l; f--) po();
      hs(o), n._d && Wn(1);
    }
    return a;
  };
  return n._n = !0, n._c = !0, n._d = !0, n;
}
function ts(e, t) {
  if (Ae === null)
    return e;
  const s = Ps(Ae), n = e.dirs || (e.dirs = []);
  for (let i = 0; i < t.length; i++) {
    let [o, l, a, f = G] = t[i];
    o && (R(o) && (o = {
      mounted: o,
      updated: o
    }), o.deep && He(l), n.push({
      dir: o,
      instance: s,
      value: l,
      oldValue: void 0,
      arg: a,
      modifiers: f
    }));
  }
  return e;
}
function ut(e, t, s, n) {
  let i = e;
  if (n === "beforeMount")
    e._mount = e;
  else if (n === "beforeUpdate") {
    const a = t && t._mount;
    a && (a._latest = e, e._mount = a);
  } else if (n === "mounted") {
    const a = e._latest;
    e._mount = e._latest = void 0, a && (i = a, a._mount = void 0);
  }
  const o = i.dirs, l = t && t.dirs;
  for (let a = 0; a < o.length; a++) {
    let f = o[a];
    l ? f.oldValue = l[a].value : n === "mounted" && f.oldValue !== void 0 && (f = te({}, f, { oldValue: void 0 }));
    let u = f.dir[n];
    u && (ze(), Ie(u, s, 8, [
      e.el,
      f,
      i,
      t
    ]), qe());
  }
}
function hl(e, t) {
  if (be) {
    let s = be.provides;
    const n = be.parent && be.parent.provides;
    n === s && (s = be.provides = Object.create(n)), s[e] = t;
  }
}
function rs(e, t, s = !1) {
  const n = hr();
  if (n || xt) {
    let i = xt ? xt._context.provides : n ? n.parent == null || n.ce ? n.vnode.appContext && n.vnode.appContext.provides : n.parent.provides : void 0;
    if (i && e in i)
      return i[e];
    if (arguments.length > 1)
      return s && R(t) ? t.call(n && n.proxy) : t;
  }
}
const gl = /* @__PURE__ */ Symbol.for("v-scx"), bl = () => rs(gl);
function Ds(e, t, s) {
  return $i(e, t, s);
}
function $i(e, t, s = G) {
  const { immediate: n, deep: i, flush: o, once: l } = s, a = te({}, s), f = t && n || !t && o !== "post";
  let u;
  if (zt) {
    if (o === "sync") {
      const E = bl();
      u = E.__watcherHandles || (E.__watcherHandles = []);
    } else if (!f) {
      const E = () => {
      };
      return E.stop = Be, E.resume = Be, E.pause = Be, E;
    }
  }
  let p = be, h;
  if (p && mi() !== p.scope)
    if (p.scope.active) {
      const E = p.scope.run(() => new bi());
      E.run(
        () => jo(
          () => (
            // deferred: the watchers this unmount stops still report to the owner
            Promise.resolve().then(() => {
              p = null, h && (h.i = null);
            })
          )
        )
      ), a.onStop = () => E.stop();
    } else
      p = null;
  a.call = (E, T, J) => Ie(E, p, T, J);
  let w = !1;
  o === "post" ? a.scheduler = (E) => {
    E.i = p, he(E, p && p.suspense);
  } : o !== "sync" && (w = !0, a.scheduler = (E, T) => {
    T ? E() : bn(E);
  }), a.augmentJob = (E) => {
    h = E, t && (E.flags |= 4), w && (E.flags |= 2, p && (E.id = p.uid, E.i = p));
  };
  const M = al(e, t, a);
  return zt && (u ? u.push(M) : f && M()), M;
}
function ml(e, t, s) {
  const n = this.proxy, i = se(e) ? e.includes(".") ? Ki(n, e) : () => n[e] : e.bind(n, n);
  let o;
  R(t) ? o = t : (o = t.handler, s = t);
  const l = Gt(this), a = $i(i, o.bind(n), s);
  return l(), a;
}
function Ki(e, t) {
  const s = t.split(".");
  return () => {
    let n = e;
    for (let i = 0; i < s.length && n; i++)
      n = n[s[i]];
    return n;
  };
}
const _l = /* @__PURE__ */ Symbol("_vte"), As = (e) => e.__isTeleport, Vs = /* @__PURE__ */ Symbol("_leaveCb");
function yl(e) {
  let t = e[0];
  if (e.length > 1) {
    for (const s of e)
      if (s.type !== Ne) {
        t = s;
        break;
      }
  }
  return t;
}
function Ui(e) {
  if (!mn(e))
    return As(e.type) && e.children ? yl(e.children) : e;
  if (e.component)
    return e.component.subTree;
  const { shapeFlag: t, children: s } = e;
  if (s) {
    if (t & 16)
      return s[0];
    if (t & 32 && R(s.default))
      return s.default();
  }
}
function jt(e, t) {
  if (e.shapeFlag & 6 && e.component) {
    e.transition = t;
    const s = e.component.subTree;
    jt(
      As(s.type) && Ui(s) || s,
      t
    );
  } else if (e.shapeFlag & 128) {
    const s = e.suspense;
    if (s) {
      const n = s.isHydrating ? s.pendingBranch : s.activeBranch;
      n && jt(n, t.clone(n));
    } else
      e.ssContent.transition = t.clone(e.ssContent), e.ssFallback.transition = t.clone(e.ssFallback);
  } else if (e.transition = t, e.type === ke && O(e.children)) {
    const s = Qi(e.children, !1);
    s && jt(s, t);
  }
}
function Ys(e) {
  if (e.component)
    return Ys(e.component.subTree);
  if (e.type === ke) {
    const t = O(e.children) && Qi(e.children, !1);
    return t ? Ys(t) : void 0;
  }
  if (e.type !== Ne)
    return e;
}
// @__NO_SIDE_EFFECTS__
function Bi(e, t) {
  return R(e) ? (
    // #8236: extend call and options.name access are considered side-effects
    // by Rollup, so we have to wrap it in a pure-annotated IIFE.
    te({ name: e.name }, t, { setup: e })
  ) : e;
}
function Wi(e) {
  e.ids = [e.ids[0] + e.ids[2]++ + "-", 0, 0];
}
function Fn(e, t) {
  let s;
  return !!((s = Object.getOwnPropertyDescriptor(e, t)) && !s.configurable);
}
const gs = /* @__PURE__ */ new WeakMap();
function Dt(e, t, s, n, i = !1) {
  if (O(e)) {
    e.forEach(
      (T, J) => Dt(
        T,
        t && (O(t) ? t[J] : t),
        s,
        n,
        i
      )
    );
    return;
  }
  if (Vt(n) && !i) {
    n.shapeFlag & 512 && n.type.__asyncResolved && n.component.subTree.component && Dt(e, t, s, n.component.subTree);
    return;
  }
  const o = n.shapeFlag & 4 ? Ps(n.component) : n.el, l = i ? null : o, { i: a, r: f } = e, u = t && t.r, p = a.refs === G ? a.refs = {} : a.refs, h = a.setupState, w = /* @__PURE__ */ H(h), M = h === G ? ai : (T) => Fn(p, T) ? !1 : V(w, T), E = (T, J) => !(J && Fn(p, J));
  if (u != null && u !== f) {
    if (jn(t), se(u))
      p[u] = null, M(u) && (h[u] = null);
    else if (/* @__PURE__ */ ue(u)) {
      const T = t;
      E(u, T.k) && (u.value = null), T.k && (p[T.k] = null);
    }
  }
  if (R(f))
    qt(f, a, 12, [l, p]);
  else {
    const T = se(f), J = /* @__PURE__ */ ue(f);
    if (T || J) {
      const K = () => {
        if (e.f) {
          const j = T ? M(f) ? h[f] : p[f] : E() || !e.k ? f.value : p[e.k];
          if (i)
            O(j) && nn(j, o);
          else if (O(j))
            j.includes(o) || j.push(o);
          else if (T)
            p[f] = [o], M(f) && (h[f] = p[f]);
          else {
            const D = [o];
            E(f, e.k) && (f.value = D), e.k && (p[e.k] = D);
          }
        } else T ? (p[f] = l, M(f) && (h[f] = l)) : J && (E(f, e.k) && (f.value = l), e.k && (p[e.k] = l));
      };
      if (l) {
        const j = () => {
          K(), gs.delete(e);
        };
        j.id = -1, gs.set(e, j), he(j, s);
      } else
        jn(e), K();
    }
  }
}
function jn(e) {
  const t = gs.get(e);
  t && (t.flags |= 8, gs.delete(e));
}
ws().requestIdleCallback;
ws().cancelIdleCallback;
const Vt = (e) => !!e.type.__asyncLoader, mn = (e) => e.type.__isKeepAlive;
function vl(e, t) {
  zi(e, "a", t);
}
function xl(e, t) {
  zi(e, "da", t);
}
function zi(e, t, s = be) {
  const n = e.__wdc || (e.__wdc = () => {
    let i = s;
    for (; i; ) {
      if (i.isDeactivated)
        return;
      i = i.parent;
    }
    return e();
  });
  if (Ut(t, n, s), s) {
    let i = s.parent;
    for (; i && i.parent; )
      mn(i.parent.vnode) && kl(n, t, s, i), i = i.parent;
  }
}
function kl(e, t, s, n) {
  const i = Ut(
    t,
    e,
    n,
    !0
    /* prepend */
  ), o = Ut(
    "um",
    () => nn(n[t], i),
    s
  );
  o.flags = 16;
}
function Ut(e, t, s = be, n = !1) {
  if (s) {
    const i = s[e] || (s[e] = []), o = t.__weh || (t.__weh = (...l) => {
      ze();
      const a = Gt(s), f = Ie(t, s, e, l);
      return a(), qe(), f;
    });
    return n ? i.unshift(o) : i.push(o), o;
  }
}
const nt = (e) => (t, s = be) => {
  (!zt || e === "sp") && Ut(e, (...n) => t(...n), s);
}, wl = nt("bm"), qi = nt("m"), Sl = nt(
  "bu"
), Cl = nt("u"), Tl = nt(
  "bum"
), Gi = nt("um"), Al = nt(
  "sp"
), El = nt("rtg"), Ol = nt("rtc");
function Pl(e, t = be) {
  Ut("ec", e, t);
}
const Ml = /* @__PURE__ */ Symbol.for("v-ndc");
function Rl(e, t, s, n) {
  let i;
  const o = s, l = O(e);
  if (l || se(e)) {
    const a = l && /* @__PURE__ */ st(e);
    let f = !1, u = !1;
    a && (f = !/* @__PURE__ */ Ce(e), u = /* @__PURE__ */ Re(e), e = Cs(e)), i = new Array(e.length);
    for (let p = 0, h = e.length; p < h; p++)
      i[p] = t(
        f ? u ? at(Te(e[p])) : Te(e[p]) : e[p],
        p,
        void 0,
        o
      );
  } else if (typeof e == "number")
    if (!Number.isInteger(e) || e < 0)
      i = [];
    else {
      i = new Array(e);
      for (let a = 0; a < e; a++)
        i[a] = t(a + 1, a, void 0, o);
    }
  else if (z(e))
    if (e[Symbol.iterator])
      i = Array.from(
        e,
        (a, f) => t(a, f, void 0, o)
      );
    else {
      const a = Object.keys(e);
      i = new Array(a.length);
      for (let f = 0, u = a.length; f < u; f++) {
        const p = a[f];
        i[f] = t(e[p], p, f, o);
      }
    }
  else
    i = [];
  return i;
}
const Xs = (e) => e ? mo(e) ? Ps(e) : Xs(e.parent) : null, Lt = (
  // Move PURE marker to new line to workaround compiler discarding it
  // due to type annotation
  /* @__PURE__ */ te(/* @__PURE__ */ Object.create(null), {
    $: (e) => e,
    $el: (e) => e.vnode.el,
    $data: (e) => e.data,
    $props: (e) => e.props,
    $attrs: (e) => e.attrs,
    $slots: (e) => e.slots,
    $refs: (e) => e.refs,
    $parent: (e) => Xs(e.parent),
    $root: (e) => Xs(e.root),
    $host: (e) => e.ce,
    $emit: (e) => e.emit,
    $options: (e) => Yi(e),
    $forceUpdate: (e) => e.f || (e.f = () => {
      bn(e.update);
    }),
    $nextTick: (e) => e.n || (e.n = Fi.bind(e.proxy)),
    $watch: (e) => ml.bind(e)
  })
), Ls = (e, t) => e !== G && !e.__isScriptSetup && V(e, t), Il = {
  get({ _: e }, t) {
    if (t === "__v_skip")
      return !0;
    const { ctx: s, setupState: n, data: i, props: o, accessCache: l, type: a, appContext: f } = e;
    if (t[0] !== "$") {
      const w = l[t];
      if (w !== void 0)
        switch (w) {
          case 1:
            return n[t];
          case 2:
            return i[t];
          case 4:
            return s[t];
          case 3:
            return o[t];
        }
      else {
        if (Ls(n, t))
          return l[t] = 1, n[t];
        if (i !== G && V(i, t))
          return l[t] = 2, i[t];
        if (V(o, t))
          return l[t] = 3, o[t];
        if (s !== G && V(s, t))
          return l[t] = 4, s[t];
        Zs && (l[t] = 0);
      }
    }
    const u = Lt[t];
    let p, h;
    if (u)
      return t === "$attrs" && fe(e.attrs, "get", ""), u(e);
    if (
      // css module (injected by vue-loader)
      (p = a.__cssModules) && (p = p[t])
    )
      return p;
    if (s !== G && V(s, t))
      return l[t] = 4, s[t];
    if (
      // global properties
      h = f.config.globalProperties, V(h, t)
    )
      return h[t];
  },
  set({ _: e }, t, s) {
    const { data: n, setupState: i, ctx: o } = e;
    return Ls(i, t) ? (i[t] = s, !0) : n !== G && V(n, t) ? (n[t] = s, !0) : V(e.props, t) || t[0] === "$" && t.slice(1) in e ? !1 : (o[t] = s, !0);
  },
  has({
    _: { data: e, setupState: t, accessCache: s, ctx: n, appContext: i, props: o, type: l }
  }, a) {
    let f;
    return !!(s[a] || e !== G && a[0] !== "$" && V(e, a) || Ls(t, a) || V(o, a) || V(n, a) || V(Lt, a) || V(i.config.globalProperties, a) || (f = l.__cssModules) && f[a]);
  },
  defineProperty(e, t, s) {
    return s.get != null ? e._.accessCache[t] = 0 : V(s, "value") && this.set(e, t, s.value, null), Reflect.defineProperty(e, t, s);
  }
};
function Dn(e) {
  return O(e) ? e.reduce(
    (t, s) => (t[s] = null, t),
    {}
  ) : e;
}
let Zs = !0;
function Nl(e) {
  const t = Yi(e), s = e.proxy, n = e.ctx;
  Zs = !1, t.beforeCreate && Vn(t.beforeCreate, e, "bc");
  const {
    // state
    data: i,
    computed: o,
    methods: l,
    watch: a,
    provide: f,
    inject: u,
    // lifecycle
    created: p,
    beforeMount: h,
    mounted: w,
    beforeUpdate: M,
    updated: E,
    activated: T,
    deactivated: J,
    beforeDestroy: K,
    beforeUnmount: j,
    destroyed: D,
    unmounted: F,
    render: ne,
    renderTracked: N,
    renderTriggered: $,
    errorCaptured: I,
    serverPrefetch: de,
    // public API
    expose: ye,
    inheritAttrs: ee,
    // assets
    components: Fe,
    directives: je,
    filters: it
  } = t;
  if (u && Fl(u, n, null), l)
    for (const Z in l) {
      const U = l[Z];
      R(U) && (n[Z] = U.bind(s));
    }
  if (i) {
    const Z = i.call(s, s);
    z(Z) && (e.data = /* @__PURE__ */ pn(Z));
  }
  if (Zs = !0, o)
    for (const Z in o) {
      const U = o[Z], Ge = R(U) ? U.bind(s, s) : R(U.get) ? U.get.bind(s, s) : Be, ot = !R(U) && R(U.set) ? U.set.bind(s) : Be, Je = Pt({
        get: Ge,
        set: ot
      });
      Object.defineProperty(n, Z, {
        enumerable: !0,
        configurable: !0,
        get: () => Je.value,
        set: (me) => Je.value = me
      });
    }
  if (a)
    for (const Z in a)
      Ji(a[Z], n, s, Z);
  if (f) {
    const Z = R(f) ? f.call(s) : f;
    Reflect.ownKeys(Z).forEach((U) => {
      hl(U, Z[U]);
    });
  }
  p && Vn(p, e, "c");
  function re(Z, U) {
    O(U) ? U.forEach((Ge) => Z(Ge.bind(s))) : U && Z(U.bind(s));
  }
  if (re(wl, h), re(qi, w), re(Sl, M), re(Cl, E), re(vl, T), re(xl, J), re(Pl, I), re(Ol, N), re(El, $), re(Tl, j), re(Gi, F), re(Al, de), O(ye))
    if (ye.length) {
      const Z = e.exposed || (e.exposed = {});
      ye.forEach((U) => {
        Object.defineProperty(Z, U, {
          get: () => s[U],
          set: (Ge) => s[U] = Ge,
          enumerable: !0
        });
      });
    } else e.exposed || (e.exposed = {});
  ne && e.render === Be && (e.render = ne), ee != null && (e.inheritAttrs = ee), Fe && (e.components = Fe), je && (e.directives = je), de && Wi(e);
}
function Fl(e, t, s = Be) {
  O(e) && (e = Qs(e));
  for (const n in e) {
    const i = e[n];
    let o;
    z(i) ? "default" in i ? o = rs(
      i.from || n,
      i.default,
      !0
    ) : o = rs(i.from || n) : o = rs(i), /* @__PURE__ */ ue(o) ? Object.defineProperty(t, n, {
      enumerable: !0,
      configurable: !0,
      get: () => o.value,
      set: (l) => o.value = l
    }) : t[n] = o;
  }
}
function Vn(e, t, s) {
  Ie(
    O(e) ? e.map((n) => n.bind(t.proxy)) : e.bind(t.proxy),
    t,
    s
  );
}
function Ji(e, t, s, n) {
  let i = n.includes(".") ? Ki(s, n) : () => s[n];
  if (se(e)) {
    const o = t[e];
    R(o) && Ds(i, o);
  } else if (R(e))
    Ds(i, e.bind(s));
  else if (z(e))
    if (O(e))
      e.forEach((o) => Ji(o, t, s, n));
    else {
      const o = R(e.handler) ? e.handler.bind(s) : t[e.handler];
      R(o) && Ds(i, o, e);
    }
}
function Yi(e) {
  const t = e.type, { mixins: s, extends: n } = t, {
    mixins: i,
    optionsCache: o,
    config: { optionMergeStrategies: l }
  } = e.appContext, a = o.get(t);
  let f;
  return a ? f = a : !i.length && !s && !n ? f = t : (f = {}, i.length && i.forEach(
    (u) => bs(f, u, l, !0)
  ), bs(f, t, l)), z(t) && o.set(t, f), f;
}
function bs(e, t, s, n = !1) {
  const { mixins: i, extends: o } = t;
  o && bs(e, o, s, !0), i && i.forEach(
    (l) => bs(e, l, s, !0)
  );
  for (const l in t)
    if (!(n && l === "expose")) {
      const a = jl[l] || s && s[l];
      e[l] = a ? a(e[l], t[l]) : t[l];
    }
  return e;
}
const jl = {
  data: Ln,
  props: Hn,
  emits: Hn,
  // objects
  methods: Ot,
  computed: Ot,
  // lifecycle
  beforeCreate: pe,
  created: pe,
  beforeMount: pe,
  mounted: pe,
  beforeUpdate: pe,
  updated: pe,
  beforeDestroy: pe,
  beforeUnmount: pe,
  destroyed: pe,
  unmounted: pe,
  activated: pe,
  deactivated: pe,
  errorCaptured: pe,
  serverPrefetch: pe,
  // assets
  components: Ot,
  directives: Ot,
  // watch
  watch: Vl,
  // provide / inject
  provide: Ln,
  inject: Dl
};
function Ln(e, t) {
  return t ? e ? function() {
    return te(
      R(e) ? e.call(this, this) : e,
      R(t) ? t.call(this, this) : t
    );
  } : t : e;
}
function Dl(e, t) {
  return Ot(Qs(e), Qs(t));
}
function Qs(e) {
  if (O(e)) {
    const t = {};
    for (let s = 0; s < e.length; s++)
      t[e[s]] = e[s];
    return t;
  }
  return e;
}
function pe(e, t) {
  return e ? [...new Set([].concat(e, t))] : t;
}
function Ot(e, t) {
  return e ? te(/* @__PURE__ */ Object.create(null), e, t) : t;
}
function Hn(e, t) {
  return e ? O(e) && O(t) ? [.../* @__PURE__ */ new Set([...e, ...t])] : te(
    /* @__PURE__ */ Object.create(null),
    Dn(e),
    Dn(t ?? {})
  ) : t;
}
function Vl(e, t) {
  if (!e) return t;
  if (!t) return e;
  const s = te(/* @__PURE__ */ Object.create(null), e);
  for (const n in t)
    s[n] = pe(e[n], t[n]);
  return s;
}
function Xi() {
  return {
    app: null,
    config: {
      isNativeTag: ai,
      performance: !1,
      globalProperties: {},
      optionMergeStrategies: {},
      errorHandler: void 0,
      warnHandler: void 0,
      compilerOptions: {}
    },
    mixins: [],
    components: {},
    directives: {},
    provides: /* @__PURE__ */ Object.create(null),
    optionsCache: /* @__PURE__ */ new WeakMap(),
    propsCache: /* @__PURE__ */ new WeakMap(),
    emitsCache: /* @__PURE__ */ new WeakMap()
  };
}
let Ll = 0;
function Hl(e, t) {
  return function(n, i = null) {
    R(n) || (n = te({}, n)), i != null && !z(i) && (i = null);
    const o = Xi(), l = /* @__PURE__ */ new WeakSet(), a = [];
    let f = !1;
    const u = o.app = {
      _uid: Ll++,
      _component: n,
      _props: i,
      _container: null,
      _context: o,
      _instance: null,
      version: vr,
      get config() {
        return o.config;
      },
      set config(p) {
      },
      use(p, ...h) {
        return l.has(p) || (p && R(p.install) ? (l.add(p), p.install(u, ...h)) : R(p) && (l.add(p), p(u, ...h))), u;
      },
      mixin(p) {
        return o.mixins.includes(p) || o.mixins.push(p), u;
      },
      component(p, h) {
        return h ? (o.components[p] = h, u) : o.components[p];
      },
      directive(p, h) {
        return h ? (o.directives[p] = h, u) : o.directives[p];
      },
      mount(p, h, w) {
        if (!f) {
          const M = u._ceVNode || Me(n, i);
          return M.appContext = o, w === !0 ? w = "svg" : w === !1 && (w = void 0), e(M, p, w), f = !0, u._container = p, p.__vue_app__ = u, Ps(M.component);
        }
      },
      onUnmount(p) {
        a.push(p);
      },
      unmount() {
        f && (Ie(
          a,
          u._instance,
          16
        ), e(null, u._container), delete u._container.__vue_app__);
      },
      provide(p, h) {
        return o.provides[p] = h, u;
      },
      runWithContext(p) {
        const h = xt;
        xt = u;
        try {
          return p();
        } finally {
          xt = h;
        }
      }
    };
    return u;
  };
}
let xt = null;
const $l = (e, t) => t === "modelValue" || t === "model-value" ? e.modelModifiers : e[`${t}Modifiers`] || e[`${_e(t)}Modifiers`] || e[`${we(t)}Modifiers`];
function Kl(e, t, ...s) {
  if (e.isUnmounted) return;
  const n = e.vnode.props || G;
  let i = s;
  const o = t.startsWith("update:"), l = o && $l(n, t.slice(7));
  l && (l.trim && (i = s.map((p) => se(p) ? p.trim() : p)), l.number && (i = i.map(ln)));
  let a, f = n[a = Ms(t)] || // also try camelCase event handler (#2249)
  n[a = Ms(_e(t))];
  !f && o && (f = n[a = Ms(we(t))]), f && Ie(
    f,
    e,
    6,
    i
  );
  const u = n[a + "Once"];
  if (u) {
    if (!e.emitted)
      e.emitted = {};
    else if (e.emitted[a])
      return;
    e.emitted[a] = !0, Ie(
      u,
      e,
      6,
      i
    );
  }
}
const Ul = /* @__PURE__ */ new WeakMap();
function Zi(e, t, s = !1) {
  const n = s ? Ul : t.emitsCache, i = n.get(e);
  if (i !== void 0)
    return i;
  const o = e.emits;
  let l = {}, a = !1;
  if (!R(e)) {
    const f = (u) => {
      const p = Zi(u, t, !0);
      p && (a = !0, te(l, p));
    };
    !s && t.mixins.length && t.mixins.forEach(f), e.extends && f(e.extends), e.mixins && e.mixins.forEach(f);
  }
  return !o && !a ? (z(e) && n.set(e, null), null) : (O(o) ? o.forEach((f) => l[f] = null) : te(l, o), z(e) && n.set(e, l), l);
}
function Es(e, t) {
  return !e || !ys(t) ? !1 : (t = t.slice(2), t = t === "Once" ? t : t.replace(/Once$/, ""), V(e, t[0].toLowerCase() + t.slice(1)) || V(e, we(t)) || V(e, t));
}
function $n(e) {
  const {
    type: t,
    vnode: s,
    proxy: n,
    withProxy: i,
    propsOptions: [o],
    slots: l,
    attrs: a,
    emit: f,
    render: u,
    renderCache: p,
    props: h,
    data: w,
    setupState: M,
    ctx: E,
    inheritAttrs: T
  } = e, J = hs(e);
  let K, j;
  try {
    if (s.shapeFlag & 4) {
      const F = i || n, ne = F;
      K = Ke(
        u.call(
          ne,
          F,
          p,
          h,
          M,
          w,
          E
        )
      ), j = a;
    } else {
      const F = t;
      K = Ke(
        F.length > 1 ? F(
          h,
          { attrs: a, slots: l, emit: f }
        ) : F(
          h,
          null
        )
      ), j = t.props ? a : Bl(a);
    }
  } catch (F) {
    bt.length = 0, Ts(F, e, 1), K = Me(Ne);
  }
  let D = K;
  if (j && T !== !1) {
    const F = Object.keys(j), { shapeFlag: ne } = D;
    F.length && ne & 7 && (o && F.some(vs) && (j = Wl(
      j,
      o
    )), D = wt(D, j, !1, !0));
  }
  if (s.dirs && (D = wt(D, null, !1, !0), D.dirs = D.dirs ? D.dirs.concat(s.dirs) : s.dirs), s.transition) {
    const F = As(D.type) && Ui(D) || D;
    jt(F, s.transition);
  }
  return K = D, hs(J), K;
}
function Qi(e, t = !0) {
  let s;
  for (let n = 0; n < e.length; n++) {
    const i = e[n];
    if (vn(i)) {
      if (i.type !== Ne || i.children === "v-if") {
        if (s)
          return;
        s = i;
      }
    } else
      return;
  }
  return s;
}
const Bl = (e) => {
  let t;
  for (const s in e)
    (s === "class" || s === "style" || ys(s)) && ((t || (t = {}))[s] = e[s]);
  return t;
}, Wl = (e, t) => {
  const s = {};
  for (const n in e)
    (!vs(n) || !(n.slice(9) in t)) && (s[n] = e[n]);
  return s;
};
function zl(e, t, s) {
  const { props: n, children: i, component: o } = e, { props: l, children: a, patchFlag: f } = t, u = o.emitsOptions;
  if (t.dirs || t.transition)
    return !0;
  if (s && f >= 0) {
    if (f & 1024)
      return !0;
    if (f & 16)
      return n ? Kn(n, l, u) : !!l;
    if (f & 8) {
      const p = t.dynamicProps;
      for (let h = 0; h < p.length; h++) {
        const w = p[h];
        if (eo(l, n, w) && !Es(u, w))
          return !0;
      }
    }
  } else
    return (i || a) && (!a || !a.$stable) ? !0 : n === l ? !1 : n ? l ? Kn(n, l, u) : !0 : !!l;
  return !1;
}
function Kn(e, t, s) {
  const n = Object.keys(t);
  if (n.length !== Object.keys(e).length)
    return !0;
  for (let i = 0; i < n.length; i++) {
    const o = n[i];
    if (!V(e, o) || eo(t, e, o) && !Es(s, o))
      return !0;
  }
  return !1;
}
function eo(e, t, s) {
  const n = e[s], i = t[s];
  return s === "style" && z(n) && z(i) ? !Ss(n, i) : n !== i;
}
function ql({ vnode: e, parent: t, suspense: s }, n) {
  for (; t; ) {
    const i = t.subTree;
    if (i.suspense && i.suspense.activeBranch === e && (i.suspense.vnode.el = i.el = n, e = i), i === e)
      (e = t.vnode).el = n, t = t.parent;
    else
      break;
  }
  s && s.activeBranch === e && (s.vnode.el = n);
}
const to = {}, so = () => Object.create(to), no = (e) => Object.getPrototypeOf(e) === to;
function Gl(e, t, s, n = !1) {
  const i = {}, o = so();
  e.propsDefaults = /* @__PURE__ */ Object.create(null), io(e, t, i, o);
  for (const l in e.propsOptions[0])
    l in i || (i[l] = void 0);
  s ? e.props = n ? i : /* @__PURE__ */ el(i) : e.type.props ? e.props = i : e.props = o, e.attrs = o;
}
function Jl(e, t, s, n) {
  const {
    props: i,
    attrs: o,
    vnode: { patchFlag: l }
  } = e, a = /* @__PURE__ */ H(i), [f] = e.propsOptions;
  let u = !1;
  if (
    // always force full diff in dev
    // - #1942 if hmr is enabled with sfc component
    // - vite#872 non-sfc component used by sfc component
    (n || l > 0) && !(l & 16)
  ) {
    if (l & 8) {
      const p = e.vnode.dynamicProps;
      for (let h = 0; h < p.length; h++) {
        let w = p[h];
        if (Es(e.emitsOptions, w))
          continue;
        const M = t[w];
        if (f)
          if (V(o, w))
            M !== o[w] && (o[w] = M, u = !0);
          else {
            const E = _e(w);
            i[E] = en(
              f,
              a,
              E,
              M,
              e,
              !1
            );
          }
        else
          M !== o[w] && (o[w] = M, u = !0);
      }
    }
  } else {
    io(e, t, i, o) && (u = !0);
    let p;
    for (const h in a)
      (!t || // for camelCase
      !V(t, h) && // it's possible the original props was passed in as kebab-case
      // and converted to camelCase (#955)
      ((p = we(h)) === h || !V(t, p))) && (f ? s && // for camelCase
      (s[h] !== void 0 || // for kebab-case
      s[p] !== void 0) && (i[h] = en(
        f,
        a,
        h,
        void 0,
        e,
        !0
      )) : delete i[h]);
    if (o !== a)
      for (const h in o)
        (!t || !V(t, h)) && (delete o[h], u = !0);
  }
  u && tt(e.attrs, "set", "");
}
function io(e, t, s, n) {
  const [i, o] = e.propsOptions;
  let l = !1, a;
  if (t)
    for (let f in t) {
      if (Rt(f))
        continue;
      const u = t[f];
      let p;
      i && V(i, p = _e(f)) ? !o || !o.includes(p) ? s[p] = u : (a || (a = {}))[p] = u : Es(e.emitsOptions, f) || (!(f in n) || u !== n[f]) && (n[f] = u, l = !0);
    }
  if (o) {
    const f = /* @__PURE__ */ H(s), u = a || G;
    for (let p = 0; p < o.length; p++) {
      const h = o[p];
      s[h] = en(
        i,
        f,
        h,
        u[h],
        e,
        !V(u, h)
      );
    }
  }
  return l;
}
function en(e, t, s, n, i, o) {
  const l = e[s];
  if (l != null) {
    const a = V(l, "default");
    if (a && n === void 0) {
      const f = l.default;
      if (l.type !== Function && !l.skipFactory && R(f)) {
        const { propsDefaults: u } = i;
        if (s in u)
          n = u[s];
        else {
          const p = Gt(i);
          n = u[s] = f.call(
            null,
            t
          ), p();
        }
      } else
        n = f;
      i.ce && i.ce._setProp(s, n);
    }
    l[
      0
      /* shouldCast */
    ] && (o && !a ? n = !1 : l[
      1
      /* shouldCastTrue */
    ] && (n === "" || n === we(s)) && (n = !0));
  }
  return n;
}
const Yl = /* @__PURE__ */ new WeakMap();
function oo(e, t, s = !1) {
  const n = s ? Yl : t.propsCache, i = n.get(e);
  if (i)
    return i;
  const o = e.props, l = {}, a = [];
  let f = !1;
  if (!R(e)) {
    const p = (h) => {
      f = !0;
      const [w, M] = oo(h, t, !0);
      te(l, w), M && a.push(...M);
    };
    !s && t.mixins.length && t.mixins.forEach(p), e.extends && p(e.extends), e.mixins && e.mixins.forEach(p);
  }
  if (!o && !f)
    return z(e) && n.set(e, ht), ht;
  if (O(o))
    for (let p = 0; p < o.length; p++) {
      const h = _e(o[p]);
      Un(h) && (l[h] = G);
    }
  else if (o)
    for (const p in o) {
      const h = _e(p);
      if (Un(h)) {
        const w = o[p], M = l[h] = O(w) || R(w) ? { type: w } : te({}, w), E = M.type;
        let T = !1, J = !0;
        if (O(E))
          for (let K = 0; K < E.length; ++K) {
            const j = E[K], D = R(j) && j.name;
            if (D === "Boolean") {
              T = !0;
              break;
            } else D === "String" && (J = !1);
          }
        else
          T = R(E) && E.name === "Boolean";
        M[
          0
          /* shouldCast */
        ] = T, M[
          1
          /* shouldCastTrue */
        ] = J, (T || V(M, "default")) && a.push(h);
      }
    }
  const u = [l, a];
  return z(e) && n.set(e, u), u;
}
function Un(e) {
  return e[0] !== "$" && !Rt(e);
}
const _n = (e) => e === "_" || e === "_ctx" || e === "$stable", yn = (e) => O(e) ? e.map(Ke) : [Ke(e)], Xl = (e, t, s) => {
  if (t._n)
    return t;
  const n = pl((...i) => yn(t(...i)), s);
  return n._c = !1, n;
}, lo = (e, t, s) => {
  const n = e._ctx;
  for (const i in e) {
    if (_n(i)) continue;
    const o = e[i];
    if (R(o))
      t[i] = Xl(i, o, n);
    else if (o != null) {
      const l = yn(o);
      t[i] = () => l;
    }
  }
}, ro = (e, t) => {
  const s = yn(t);
  e.slots.default = () => s;
}, ao = (e, t, s) => {
  for (const n in t)
    (s || !_n(n)) && (e[n] = t[n]);
}, Zl = (e, t, s) => {
  const n = e.slots = so();
  if (e.vnode.shapeFlag & 32) {
    const i = t._;
    i ? (ao(n, t, s), s && di(n, "_", i, !0)) : lo(t, n);
  } else t && ro(e, t);
}, Ql = (e, t, s) => {
  const { vnode: n, slots: i } = e;
  let o = !0, l = G;
  if (n.shapeFlag & 32) {
    const a = t._;
    a ? s && a === 1 ? o = !1 : ao(i, t, s) : (o = !t.$stable, lo(t, i)), l = t;
  } else t && (ro(e, t), l = { default: 1 });
  if (o)
    for (const a in i)
      !_n(a) && l[a] == null && delete i[a];
}, he = or;
function er(e) {
  return tr(e);
}
function tr(e, t) {
  const s = ws();
  s.__VUE__ = !0;
  const {
    insert: n,
    remove: i,
    patchProp: o,
    createElement: l,
    createText: a,
    createComment: f,
    setText: u,
    setElementText: p,
    parentNode: h,
    nextSibling: w,
    setScopeId: M = Be,
    insertStaticContent: E
  } = e, T = (r, c, d, _ = null, g = null, m = null, k = void 0, x = null, v = !!c.dynamicChildren) => {
    if (r === c)
      return;
    r && !Et(r, c) && (_ = mt(r), me(r, g, m, !0), r = null), c.patchFlag === -2 && (v = !1, c.dynamicChildren = null), c.dynamicChildren && r && r.dynamicChildren && r.dynamicChildren.hasOnce && (c.dynamicChildren === ht && (c.dynamicChildren = []), c.dynamicChildren.hasOnce = !0);
    const { type: b, ref: C, shapeFlag: S } = c;
    switch (b) {
      case Os:
        J(r, c, d, _);
        break;
      case Ne:
        K(r, c, d, _);
        break;
      case as:
        r == null && j(c, d, _, k);
        break;
      case ke:
        Fe(
          r,
          c,
          d,
          _,
          g,
          m,
          k,
          x,
          v
        );
        break;
      default:
        S & 1 ? ne(
          r,
          c,
          d,
          _,
          g,
          m,
          k,
          x,
          v
        ) : S & 6 ? je(
          r,
          c,
          d,
          _,
          g,
          m,
          k,
          x,
          v
        ) : (S & 64 || S & 128) && b.process(
          r,
          c,
          d,
          _,
          g,
          m,
          k,
          x,
          v,
          ft
        );
    }
    C != null && g ? Dt(C, r && r.ref, m, c || r, !c) : C == null && r && r.ref != null && Dt(r.ref, null, m, r, !0);
  }, J = (r, c, d, _) => {
    if (r == null)
      n(
        c.el = a(c.children),
        d,
        _
      );
    else {
      const g = c.el = r.el;
      c.children !== r.children && u(g, c.children);
    }
  }, K = (r, c, d, _) => {
    r == null ? n(
      c.el = f(c.children || ""),
      d,
      _
    ) : c.el = r.el;
  }, j = (r, c, d, _) => {
    [r.el, r.anchor] = E(
      r.children,
      c,
      d,
      _,
      r.el,
      r.anchor
    );
  }, D = ({ el: r, anchor: c }, d, _) => {
    let g;
    for (; r && r !== c; )
      g = w(r), n(r, d, _), r = g;
    n(c, d, _);
  }, F = ({ el: r, anchor: c }) => {
    let d;
    for (; r && r !== c; )
      d = w(r), i(r), r = d;
    i(c);
  }, ne = (r, c, d, _, g, m, k, x, v) => {
    if (c.type === "svg" ? k = "svg" : c.type === "math" && (k = "mathml"), r == null)
      N(
        c,
        d,
        _,
        g,
        m,
        k,
        x,
        v
      );
    else {
      const b = r.el && r.el._isVueCE ? r.el : null;
      try {
        b && b._beginPatch(), de(
          r,
          c,
          g,
          m,
          k,
          x,
          v
        );
      } finally {
        b && b._endPatch();
      }
    }
  }, N = (r, c, d, _, g, m, k, x) => {
    let v, b;
    const { props: C, shapeFlag: S, transition: A, dirs: P } = r;
    if (v = r.el = l(
      r.type,
      m,
      C && C.is,
      C
    ), S & 8 ? p(v, r.children) : S & 16 && I(
      r.children,
      v,
      null,
      _,
      g,
      Hs(r, m),
      k,
      x
    ), P && ut(r, null, _, "created"), $(v, r, r.scopeId, k, _), C) {
      for (const q in C)
        q !== "value" && !Rt(q) && o(v, q, null, C[q], m, _);
      "value" in C && o(v, "value", null, C.value, m), (b = C.onVnodeBeforeMount) && Le(b, _, r);
    }
    P && ut(r, null, _, "beforeMount");
    const L = sr(g, A);
    L ? A.beforeEnter(v) : A && !A.persisted && (v[ir] = !0), n(v, c, d), ((b = C && C.onVnodeMounted) || L || P) && he(() => {
      try {
        b && Le(b, _, r), L && A.enter(v), P && ut(r, null, _, "mounted");
      } finally {
      }
    }, g);
  }, $ = (r, c, d, _, g) => {
    if (d && M(r, d), _)
      for (let m = 0; m < _.length; m++)
        M(r, _[m]);
    if (g) {
      let m = g.subTree;
      if (c === m || uo(m.type) && (m.ssContent === c || m.ssFallback === c)) {
        const k = g.vnode;
        $(
          r,
          k,
          k.scopeId,
          k.slotScopeIds,
          g.parent
        );
      }
    }
  }, I = (r, c, d, _, g, m, k, x, v = 0) => {
    for (let b = v; b < r.length; b++) {
      const C = r[b] = x ? et(r[b]) : Ke(r[b]);
      T(
        null,
        C,
        c,
        d,
        _,
        g,
        m,
        k,
        x
      );
    }
  }, de = (r, c, d, _, g, m, k) => {
    const x = c.el = r.el;
    let { patchFlag: v, dynamicChildren: b, dirs: C } = c;
    v |= r.patchFlag & 16;
    const S = r.props || G, A = c.props || G;
    let P;
    if (d && dt(d, !1), (P = A.onVnodeBeforeUpdate) && Le(P, d, c, r), C && ut(c, r, d, "beforeUpdate"), d && dt(d, !0), // #6385 the old vnode may be a user-wrapped non-isomorphic block
    // Force full diff when block metadata is unstable.
    b && (!r.dynamicChildren || r.dynamicChildren.length !== b.length) && (v = 0, k = !1, b = null), (S.innerHTML && A.innerHTML == null || S.textContent && A.textContent == null) && p(x, ""), b ? ye(
      r.dynamicChildren,
      b,
      x,
      d,
      _,
      Hs(c, g),
      m
    ) : k || U(
      r,
      c,
      x,
      null,
      d,
      _,
      Hs(c, g),
      m,
      !1
    ), v > 0) {
      if (v & 16)
        ee(x, S, A, d, g);
      else if (v & 2 && S.class !== A.class && o(x, "class", null, A.class, g), v & 4 && o(x, "style", S.style, A.style, g), v & 8) {
        const L = c.dynamicProps;
        for (let q = 0; q < L.length; q++) {
          const W = L[q], ie = S[W], ce = A[W];
          (ce !== ie || W === "value") && o(x, W, ie, ce, g, d);
        }
      }
      v & 1 && r.children !== c.children && p(x, c.children);
    } else !k && b == null && ee(x, S, A, d, g);
    ((P = A.onVnodeUpdated) || C) && he(() => {
      P && Le(P, d, c, r), C && ut(c, r, d, "updated");
    }, _);
  }, ye = (r, c, d, _, g, m, k) => {
    for (let x = 0; x < c.length; x++) {
      const v = r[x], b = c[x], C = v.el || Ht(v), S = (
        // oldVNode may be an errored async setup() component inside Suspense
        // which will not have a mounted element
        C && // - In the case of a Fragment, we need to provide the actual parent
        // of the Fragment itself so it can move its children.
        (v.type === ke || // - In the case of different nodes, there is going to be a replacement
        // which also requires the correct parent container
        !Et(v, b) || // - In the case of a component, it could contain anything.
        v.shapeFlag & 198) ? h(C) : (
          // In other cases, the parent container is not actually used so we
          // just pass the block element here to avoid a DOM parentNode call.
          d
        )
      );
      T(
        v,
        b,
        S,
        null,
        _,
        g,
        m,
        k,
        !0
      );
    }
  }, ee = (r, c, d, _, g) => {
    if (c !== d) {
      if (c !== G)
        for (const m in c)
          !Rt(m) && !(m in d) && o(
            r,
            m,
            c[m],
            null,
            g,
            _
          );
      for (const m in d) {
        if (Rt(m)) continue;
        const k = d[m], x = c[m];
        k !== x && m !== "value" && o(r, m, x, k, g, _);
      }
      "value" in d && o(r, "value", c.value, d.value, g);
    }
  }, Fe = (r, c, d, _, g, m, k, x, v) => {
    const b = c.el = r ? r.el : a(""), C = c.anchor = r ? r.anchor : a("");
    let { patchFlag: S, dynamicChildren: A, slotScopeIds: P } = c;
    P && (x = x ? x.concat(P) : P), r == null ? (n(b, d, _), n(C, d, _), I(
      // #10007
      // such fragment like `<></>` will be compiled into
      // a fragment which doesn't have a children.
      // In this case fallback to an empty array
      c.children || [],
      d,
      C,
      g,
      m,
      k,
      x,
      v
    )) : S > 0 && S & 64 && A && // #2715 the previous fragment could've been a BAILed one as a result
    // of renderSlot() with no valid children
    r.dynamicChildren && r.dynamicChildren.length === A.length ? (ye(
      r.dynamicChildren,
      A,
      d,
      g,
      m,
      k,
      x
    ), // #2080 if the stable fragment has a key, it's a <template v-for> that may
    //  get moved around. Make sure all root level vnodes inherit el.
    // #2134 or if it's a component root, it may also get moved around
    // as the component is being moved.
    (c.key != null || g && c === g.subTree) && co(
      r,
      c,
      !0
      /* shallow */
    )) : U(
      r,
      c,
      d,
      C,
      g,
      m,
      k,
      x,
      v
    );
  }, je = (r, c, d, _, g, m, k, x, v) => {
    c.slotScopeIds = x, r == null ? c.shapeFlag & 512 ? g.ctx.activate(
      c,
      d,
      _,
      k,
      v
    ) : it(
      c,
      d,
      _,
      g,
      m,
      k,
      v
    ) : Jt(r, c, v);
  }, it = (r, c, d, _, g, m, k) => {
    const x = r.component = pr(
      r,
      _,
      g
    );
    if (mn(r) && (x.ctx.renderer = ft), gr(x, !1, k), x.asyncDep) {
      if (g && g.registerDep(
        x,
        re,
        k,
        m
      ), !r.el) {
        const v = x.subTree = Me(Ne);
        K(null, v, c, d), r.placeholder = v.el;
      }
    } else
      re(
        x,
        r,
        c,
        d,
        g,
        m,
        k
      );
  }, Jt = (r, c, d) => {
    const _ = c.component = r.component;
    if (zl(r, c, d))
      if (_.asyncDep && !_.asyncResolved) {
        c.el = r.el, c.placeholder = r.placeholder, Z(_, c, d);
        return;
      } else
        _.next = c, _.update();
    else
      c.el = r.el, c.placeholder = r.placeholder, _.vnode = c;
  }, re = (r, c, d, _, g, m, k) => {
    const x = () => {
      if (r.isMounted) {
        let { next: S, bu: A, u: P, parent: L, vnode: q } = r;
        {
          const De = fo(r);
          if (De) {
            S && (S.el = q.el, Z(r, S, k)), De.asyncDep.then(() => {
              const Ye = () => {
                r.job.flags & 8 || (g && g.pendingBranch ? he(Ye, g) : b());
              };
              Ye.flags = 48, he(Ye, g);
            });
            return;
          }
        }
        let W = S, ie;
        dt(r, !1), S ? (S.el = q.el, Z(r, S, k)) : S = q, A && ls(A), (ie = S.props && S.props.onVnodeBeforeUpdate) && Le(ie, L, S, q), dt(r, !0);
        const ce = $n(r), Ee = r.subTree;
        r.subTree = ce, T(
          Ee,
          ce,
          // parent may have changed if it's in a teleport. a root that is a
          // pending async component only has its placeholder comment
          h(
            Ee.el || Ht(Ee)
          ),
          // anchor may have changed if it's in a fragment
          mt(Ee),
          r,
          g,
          m
        ), S.el = ce.el, W === null && ql(r, ce.el), P && he(P, g), (ie = S.props && S.props.onVnodeUpdated) && he(
          () => Le(ie, L, S, q),
          g
        );
      } else {
        let S;
        const { el: A, props: P } = c, { bm: L, m: q, parent: W, root: ie, type: ce } = r, Ee = Vt(c);
        dt(r, !1), L && ls(L), !Ee && (S = P && P.onVnodeBeforeMount) && Le(S, W, c), dt(r, !0);
        {
          ie.ce && ie.ce._hasShadowRoot() && ie.ce._injectChildStyle(
            ce,
            r.parent ? r.parent.type : void 0
          );
          const De = r.subTree = $n(r);
          T(
            null,
            De,
            d,
            _,
            r,
            g,
            m
          ), c.el = De.el;
        }
        if (q && he(q, g), !Ee && (S = P && P.onVnodeMounted)) {
          const De = c;
          he(
            () => Le(S, W, De),
            g
          );
        }
        (c.shapeFlag & 256 || W && Vt(W.vnode) && W.vnode.shapeFlag & 256) && r.a && he(r.a, g), r.isMounted = !0, c = d = _ = null;
      }
    };
    r.scope.on();
    const v = r.effect = new _i(x);
    r.scope.off();
    const b = r.update = v.run.bind(v), C = r.job = v.runIfDirty.bind(v);
    C.i = r, C.id = r.uid, v.scheduler = () => bn(C), dt(r, !0), b();
  }, Z = (r, c, d) => {
    c.component = r;
    const _ = r.vnode.props;
    r.vnode = c, r.next = null, Jl(r, c.props, _, d), Ql(r, c.children, d), ze(), Di(r), qe();
  }, U = (r, c, d, _, g, m, k, x, v = !1) => {
    const b = r && r.children, C = r ? r.shapeFlag : 0, S = c.children, { patchFlag: A, shapeFlag: P } = c;
    if (A > 0) {
      if (A & 128) {
        ot(
          b,
          S,
          d,
          _,
          g,
          m,
          k,
          x,
          v
        );
        return;
      } else if (A & 256) {
        Ge(
          b,
          S,
          d,
          _,
          g,
          m,
          k,
          x,
          v
        );
        return;
      }
    }
    P & 8 ? (C & 16 && ct(b, g, m), S !== b && p(d, S)) : C & 16 ? P & 16 ? ot(
      b,
      S,
      d,
      _,
      g,
      m,
      k,
      x,
      v
    ) : ct(b, g, m, !0) : (C & 8 && p(d, ""), P & 16 && I(
      S,
      d,
      _,
      g,
      m,
      k,
      x,
      v
    ));
  }, Ge = (r, c, d, _, g, m, k, x, v) => {
    r = r || ht, c = c || ht;
    const b = r.length, C = c.length, S = Math.min(b, C);
    let A;
    for (A = 0; A < S; A++) {
      const P = c[A] = v ? et(c[A]) : Ke(c[A]);
      T(
        r[A],
        P,
        d,
        null,
        g,
        m,
        k,
        x,
        v
      );
    }
    b > C ? ct(
      r,
      g,
      m,
      !0,
      !1,
      S
    ) : I(
      c,
      d,
      _,
      g,
      m,
      k,
      x,
      v,
      S
    );
  }, ot = (r, c, d, _, g, m, k, x, v) => {
    let b = 0;
    const C = c.length;
    let S = r.length - 1, A = C - 1;
    for (; b <= S && b <= A; ) {
      const P = r[b], L = c[b] = v ? et(c[b]) : Ke(c[b]);
      if (Et(P, L))
        T(
          P,
          L,
          d,
          null,
          g,
          m,
          k,
          x,
          v
        );
      else
        break;
      b++;
    }
    for (; b <= S && b <= A; ) {
      const P = r[S], L = c[A] = v ? et(c[A]) : Ke(c[A]);
      if (Et(P, L))
        T(
          P,
          L,
          d,
          null,
          g,
          m,
          k,
          x,
          v
        );
      else
        break;
      S--, A--;
    }
    if (b > S) {
      if (b <= A) {
        const P = A + 1, L = P < C ? c[P].el : _;
        for (; b <= A; )
          T(
            null,
            c[b] = v ? et(c[b]) : Ke(c[b]),
            d,
            L,
            g,
            m,
            k,
            x,
            v
          ), b++;
      }
    } else if (b > A)
      for (; b <= S; )
        me(r[b], g, m, !0), b++;
    else {
      const P = b, L = b, q = /* @__PURE__ */ new Map();
      for (b = L; b <= A; b++) {
        const ve = c[b] = v ? et(c[b]) : Ke(c[b]);
        ve.key != null && q.set(ve.key, b);
      }
      let W, ie = 0;
      const ce = A - L + 1;
      let Ee = !1, De = 0;
      const Ye = new Array(ce);
      for (b = 0; b < ce; b++) Ye[b] = 0;
      for (b = P; b <= S; b++) {
        const ve = r[b];
        if (ie >= ce) {
          me(ve, g, m, !0);
          continue;
        }
        let Ve;
        if (ve.key != null)
          Ve = q.get(ve.key);
        else
          for (W = L; W <= A; W++)
            if (Ye[W - L] === 0 && Et(ve, c[W])) {
              Ve = W;
              break;
            }
        Ve === void 0 ? me(ve, g, m, !0) : (Ye[Ve - L] = b + 1, Ve >= De ? De = Ve : Ee = !0, T(
          ve,
          c[Ve],
          d,
          null,
          g,
          m,
          k,
          x,
          v
        ), ie++);
      }
      const wn = Ee ? nr(Ye) : ht;
      for (W = wn.length - 1, b = ce - 1; b >= 0; b--) {
        const ve = L + b, Ve = c[ve], Sn = c[ve + 1], Cn = ve + 1 < C ? (
          // #13559, #14173 fallback to el placeholder for unresolved async component
          Sn.el || Ht(Sn)
        ) : _;
        Ye[b] === 0 ? T(
          null,
          Ve,
          d,
          Cn,
          g,
          m,
          k,
          x,
          v
        ) : Ee && (W < 0 || b !== wn[W] ? Je(Ve, d, Cn, 2) : W--);
      }
    }
  }, Je = (r, c, d, _, g = null) => {
    const { el: m, type: k, transition: x, children: v, shapeFlag: b } = r;
    if (b & 6) {
      Je(r.component.subTree, c, d, _);
      return;
    }
    if (b & 128) {
      r.suspense.move(c, d, _);
      return;
    }
    if (b & 64) {
      k.move(r, c, d, ft);
      return;
    }
    if (k === ke) {
      n(m, c, d);
      for (let S = 0; S < v.length; S++)
        Je(v[S], c, d, _);
      n(r.anchor, c, d);
      return;
    }
    if (k === as) {
      D(r, c, d);
      return;
    }
    if (_ !== 2 && b & 1 && x)
      if (_ === 0)
        x.persisted && !m[Vs] ? n(m, c, d) : (x.beforeEnter(m), n(m, c, d), he(() => x.enter(m), g));
      else {
        const { leave: S, delayLeave: A, afterLeave: P } = x, L = () => {
          r.ctx.isUnmounted ? i(m) : n(m, c, d);
        }, q = () => {
          const W = m._isLeaving || !!m[Vs];
          m._isLeaving && m[Vs](
            !0
            /* cancelled */
          ), x.persisted && !W ? L() : S(m, () => {
            L(), P && P();
          });
        };
        A ? A(m, L, q) : q();
      }
    else
      n(m, c, d);
  }, me = (r, c, d, _ = !1, g = !1) => {
    const {
      type: m,
      props: k,
      ref: x,
      children: v,
      dynamicChildren: b,
      shapeFlag: C,
      patchFlag: S,
      dirs: A,
      cacheIndex: P,
      memo: L
    } = r;
    if ((S === -2 || b && b.hasOnce) && (g = !1), x != null && (ze(), Dt(x, null, d, r, !0), qe()), P != null && (!r.ctx || r.ctx === c) && (c.renderCache[P] = void 0), C & 256 && c.ctx.deactivate(r))
      return;
    const q = C & 1 && A, W = !Vt(r);
    let ie;
    if (W && (ie = k && k.onVnodeBeforeUnmount) && Le(ie, c, r), C & 6)
      Xt(r.component, d, _);
    else {
      if (C & 128) {
        r.suspense.unmount(d, _);
        return;
      }
      q && ut(r, null, c, "beforeUnmount"), C & 64 ? r.type.remove(
        r,
        c,
        d,
        ft,
        _
      ) : b && // #5154
      // when v-once is used inside a block, setBlockTracking(-1) marks the
      // parent block with hasOnce: true
      // so that it doesn't take the fast path during unmount - otherwise
      // components nested in v-once are never unmounted.
      !b.hasOnce && // #1153: fast path should not be taken for non-stable (v-for) fragments
      (m !== ke || S > 0 && S & 64) ? ct(
        b,
        c,
        d,
        !1,
        !0
      ) : (m === ke && S & 384 || !g && C & 16) && ct(v, c, d), _ && Ct(r);
    }
    const ce = L != null && P == null;
    (W && (ie = k && k.onVnodeUnmounted) || q || ce) && he(() => {
      ie && Le(ie, c, r), q && ut(r, null, c, "unmounted"), ce && (r.el = null);
    }, d);
  }, Ct = (r) => {
    const { type: c, el: d, anchor: _, transition: g } = r, m = c === ke;
    if (m && !g) {
      Yt(d, _);
      return;
    }
    if (c === as) {
      F(r), g && !g.persisted && g.afterLeave && g.afterLeave();
      return;
    }
    const k = m ? Ys(r) : r, x = () => {
      m ? h(d) && Yt(d, _) : i(d), g && !g.persisted && g.afterLeave && g.afterLeave();
    };
    if (k && k.shapeFlag & 1 && g && !g.persisted) {
      const { leave: v, delayLeave: b } = g, C = k.el, S = () => v(C, x);
      b ? b(C, x, S) : S();
    } else
      x();
  }, Yt = (r, c) => {
    let d;
    for (; r !== c; )
      d = w(r), i(r), r = d;
    i(c);
  }, Xt = (r, c, d) => {
    const { bum: _, scope: g, job: m, subTree: k, um: x, m: v, a: b } = r;
    Bn(v), Bn(b), _ && ls(_), g.stop(), m ? (m.flags |= 8, me(k, r, c, d)) : k && (k.transition = r.vnode.transition, me(k, r, c, d)), x && he(x, c);
    const C = () => {
      r.isUnmounted = !0;
    };
    C.flags = 16, he(C, c);
  }, ct = (r, c, d, _ = !1, g = !1, m = 0) => {
    for (let k = m; k < r.length; k++)
      me(r[k], c, d, _, g);
  }, mt = (r) => {
    if (r.shapeFlag & 6)
      return mt(r.component.subTree);
    if (r.shapeFlag & 128)
      return r.suspense.next();
    const c = w(r.anchor || r.el), d = c && c[_l];
    return d ? w(d) : c;
  }, Tt = (r, c, d) => {
    const _ = r && c._vnode ? void 0 : r && r.component ? r.component.uid : dr();
    dl(() => {
      r == null ? c._vnode && me(c._vnode, null, null, !0) : T(
        c._vnode || null,
        r,
        c,
        null,
        null,
        null,
        d
      ), c._vnode = r;
    }, _);
  }, ft = {
    p: T,
    um: me,
    m: Je,
    r: Ct,
    mt: it,
    mc: I,
    pc: U,
    pbc: ye,
    n: mt,
    o: e
  };
  return {
    render: Tt,
    hydrate: void 0,
    createApp: Hl(Tt)
  };
}
function Hs({ type: e, props: t }, s) {
  return s === "svg" && e === "foreignObject" || s === "mathml" && e === "annotation-xml" && t && t.encoding && t.encoding.includes("html") ? void 0 : s;
}
function dt({ effect: e, job: t }, s) {
  s ? (e.flags |= 32, t.flags |= 4) : (e.flags &= -33, t.flags &= -5);
}
function sr(e, t) {
  return (!e || e && !e.pendingBranch) && t && !t.persisted;
}
function co(e, t, s = !1) {
  const n = e.children, i = t.children;
  if (O(n) && O(i))
    for (let o = 0; o < n.length; o++) {
      const l = n[o];
      let a = i[o];
      a.shapeFlag & 1 && !a.dynamicChildren && ((a.patchFlag <= 0 || a.patchFlag === 32) && (a = i[o] = et(i[o]), a.el = l.el), !s && a.patchFlag !== -2 && co(l, a)), a.type === Os && (a.patchFlag === -1 && (a = i[o] = et(a)), a.el = l.el), a.type === Ne && !a.el && (a.el = l.el);
    }
}
function nr(e) {
  const t = e.slice(), s = [0];
  let n, i, o, l, a;
  const f = e.length;
  for (n = 0; n < f; n++) {
    const u = e[n];
    if (u !== 0) {
      if (i = s[s.length - 1], e[i] < u) {
        t[n] = i, s.push(n);
        continue;
      }
      for (o = 0, l = s.length - 1; o < l; )
        a = o + l >> 1, e[s[a]] < u ? o = a + 1 : l = a;
      u < e[s[o]] && (o > 0 && (t[n] = s[o - 1]), s[o] = n);
    }
  }
  for (o = s.length, l = s[o - 1]; o-- > 0; )
    s[o] = l, l = t[l];
  return s;
}
function fo(e) {
  const t = e.subTree.component;
  if (t)
    return t.asyncDep && !t.asyncResolved ? t : fo(t);
}
function Bn(e) {
  if (e)
    for (let t = 0; t < e.length; t++)
      e[t].flags |= 8;
}
function Ht(e) {
  if (e.placeholder)
    return e.placeholder;
  const t = e.component;
  if (t)
    return Ht(t.subTree);
  const s = e.suspense;
  return s && s.activeBranch ? Ht(s.activeBranch) : null;
}
const uo = (e) => e.__isSuspense, ir = /* @__PURE__ */ Symbol("_deferredEnter");
function or(e, t) {
  t && t.pendingBranch ? O(e) ? t.effects.push(...e) : t.effects.push(e) : ul(e);
}
const ke = /* @__PURE__ */ Symbol.for("v-fgt"), Os = /* @__PURE__ */ Symbol.for("v-txt"), Ne = /* @__PURE__ */ Symbol.for("v-cmt"), as = /* @__PURE__ */ Symbol.for("v-stc"), bt = [];
let Se = null;
function Y(e = !1) {
  bt.push(Se = e ? null : []);
}
function po() {
  bt.pop(), Se = bt[bt.length - 1] || null;
}
let Bt = 1;
function Wn(e, t = !1) {
  Bt += e, e < 0 && Se && t && (Se.hasOnce = !0);
}
function ho(e) {
  return e.dynamicChildren = Bt > 0 ? Se || ht : null, po(), Bt > 0 && Se && Se.push(e), e;
}
function Q(e, t, s, n, i, o) {
  return ho(
    y(
      e,
      t,
      s,
      n,
      i,
      o,
      !0
    )
  );
}
function lr(e, t, s, n, i) {
  return ho(
    Me(
      e,
      t,
      s,
      n,
      i,
      !0
    )
  );
}
function vn(e) {
  return e ? e.__v_isVNode === !0 : !1;
}
function Et(e, t) {
  return e.type === t.type && e.key === t.key;
}
const go = ({ key: e }) => e ?? null, cs = ({
  ref: e,
  ref_key: t,
  ref_for: s
}) => (typeof e == "number" && (e = "" + e), e != null ? se(e) || /* @__PURE__ */ ue(e) || R(e) ? { i: Ae, r: e, k: t, f: !!s } : e : null);
function y(e, t = null, s = null, n = 0, i = null, o = e === ke ? 0 : 1, l = !1, a = !1) {
  const f = {
    __v_isVNode: !0,
    __v_skip: !0,
    type: e,
    props: t,
    key: t && go(t),
    ref: t && cs(t),
    scopeId: Hi,
    slotScopeIds: null,
    children: s,
    component: null,
    suspense: null,
    ssContent: null,
    ssFallback: null,
    dirs: null,
    transition: null,
    el: null,
    anchor: null,
    target: null,
    targetStart: null,
    targetAnchor: null,
    staticCount: 0,
    shapeFlag: o,
    patchFlag: n,
    dynamicProps: i,
    dynamicChildren: null,
    appContext: null,
    ctx: Ae
  };
  return a ? (ms(f, s), o & 128 && e.normalize(f)) : s && (f.shapeFlag |= se(s) ? 8 : 16), Bt > 0 && // avoid a block node from tracking itself
  !l && // has current parent block
  Se && // presence of a patch flag indicates this node needs patching on updates.
  // component nodes also should always be patched, because even if the
  // component doesn't need to update, it needs to persist the instance on to
  // the next vnode so that it can be properly unmounted later.
  (f.patchFlag > 0 || o & 6) && // the EVENTS flag is only for hydration and if it is the only flag, the
  // vnode should not be considered dynamic due to handler caching.
  f.patchFlag !== 32 && Se.push(f), f;
}
const Me = rr;
function rr(e, t = null, s = null, n = 0, i = null, o = !1) {
  if ((!e || e === Ml) && (e = Ne), vn(e)) {
    const a = wt(
      e,
      t,
      !0
      /* mergeRef: true */
    );
    return s && ms(a, s), Bt > 0 && !o && Se && (a.shapeFlag & 6 ? Se[Se.indexOf(e)] = a : Se.push(a)), a.patchFlag = -2, a;
  }
  if (yr(e) && (e = e.__vccOpts), t) {
    t = ar(t);
    let { class: a, style: f } = t;
    a && !se(a) && (t.class = xe(a)), z(f) && (/* @__PURE__ */ gn(f) && !O(f) && (f = te({}, f)), t.style = rn(f));
  }
  const l = se(e) ? 1 : uo(e) ? 128 : As(e) ? 64 : z(e) ? 4 : R(e) ? 2 : 0;
  return y(
    e,
    t,
    s,
    n,
    i,
    l,
    o,
    !0
  );
}
function ar(e) {
  return e ? /* @__PURE__ */ gn(e) ? te({}, e) : no(e) ? te({}, e[yo] || e) : e : null;
}
function wt(e, t, s = !1, n = !1) {
  const { props: i, ref: o, patchFlag: l, children: a, transition: f } = e, u = t ? fr(i || {}, t) : i, p = {
    __v_isVNode: !0,
    __v_skip: !0,
    type: e.type,
    props: u,
    key: u && go(u),
    ref: t && t.ref ? (
      // #2078 in the case of <component :is="vnode" ref="extra"/>
      // if the vnode itself already has a ref, cloneVNode will need to merge
      // the refs so the single vnode can be set on multiple refs
      s && o ? O(o) ? o.concat(cs(t)) : [o, cs(t)] : cs(t)
    ) : o,
    scopeId: e.scopeId,
    slotScopeIds: e.slotScopeIds,
    children: a,
    target: e.target,
    targetStart: e.targetStart,
    targetAnchor: e.targetAnchor,
    staticCount: e.staticCount,
    shapeFlag: e.shapeFlag,
    // if the vnode is cloned with extra props, we can no longer assume its
    // existing patch flag to be reliable and need to add the FULL_PROPS flag.
    // note: preserve flag for fragments since they use the flag for children
    // fast paths only.
    patchFlag: t && e.type !== ke ? l === -1 ? 16 : l | 16 : l,
    dynamicProps: e.dynamicProps,
    dynamicChildren: e.dynamicChildren,
    appContext: e.appContext,
    dirs: e.dirs,
    transition: f,
    // These should technically only be non-null on mounted VNodes. However,
    // they *should* be copied for kept-alive vnodes. So we just always copy
    // them since them being non-null during a mount doesn't affect the logic as
    // they will simply be overwritten.
    component: e.component,
    suspense: e.suspense,
    ssContent: e.ssContent && wt(e.ssContent),
    ssFallback: e.ssFallback && wt(e.ssFallback),
    placeholder: e.placeholder,
    el: e.el,
    anchor: e.anchor,
    ctx: e.ctx,
    ce: e.ce,
    cacheIndex: e.cacheIndex
  };
  return f && n && jt(
    p,
    f.clone(p)
  ), p;
}
function fs(e = " ", t = 0) {
  return Me(Os, null, e, t);
}
function cr(e, t) {
  const s = Me(as, null, e);
  return s.staticCount = t, s;
}
function oe(e = "", t = !1) {
  return t ? (Y(), lr(Ne, null, e)) : Me(Ne, null, e);
}
function Ke(e) {
  return e == null || typeof e == "boolean" ? Me(Ne) : O(e) ? Me(
    ke,
    null,
    // #3666, avoid reference pollution when reusing vnode
    e.slice()
  ) : vn(e) ? et(e) : Me(Os, null, String(e));
}
function et(e) {
  return e.el === null && e.patchFlag !== -1 || e.memo ? e : wt(e);
}
function ms(e, t) {
  let s = 0;
  const { shapeFlag: n } = e;
  if (t == null)
    t = null;
  else if (O(t))
    s = 16;
  else if (typeof t == "object")
    if (n & 65) {
      const i = t.default;
      i && (i._c && (i._d = !1), ms(e, i()), i._c && (i._d = !0));
      return;
    } else {
      s = 32;
      const i = t._;
      !i && !no(t) ? t._ctx = Ae : i === 3 && Ae && (Ae.slots._ === 1 ? t._ = 1 : (t._ = 2, e.patchFlag |= 1024));
    }
  else if (R(t)) {
    if (n & 65) {
      ms(e, { default: t });
      return;
    }
    t = { default: t, _ctx: Ae }, s = 32;
  } else
    t = String(t), n & 64 ? (s = 16, t = [fs(t)]) : s = 8;
  e.children = t, e.shapeFlag |= s;
}
function fr(...e) {
  const t = {};
  for (let s = 0; s < e.length; s++) {
    const n = e[s];
    for (const i in n)
      if (i === "class")
        t.class !== n.class && (t.class = xe([t.class, n.class]));
      else if (i === "style")
        t.style = rn([t.style, n.style]);
      else if (ys(i)) {
        const o = t[i], l = n[i];
        l && o !== l && !(O(o) && o.includes(l)) ? t[i] = o ? [].concat(o, l) : l : l == null && o == null && // mergeProps({ 'onUpdate:modelValue': undefined }) should not retain
        // the model listener.
        !vs(i) && (t[i] = l);
      } else i !== "" && (t[i] = n[i]);
  }
  return t;
}
function Le(e, t, s, n = null) {
  Ie(e, t, 7, [
    s,
    n
  ]);
}
const ur = /* @__PURE__ */ Xi();
let bo = 0;
function dr() {
  return bo;
}
function pr(e, t, s) {
  const n = e.type, i = (t ? t.appContext : e.appContext) || ur, o = {
    uid: bo++,
    vnode: e,
    type: n,
    parent: t,
    appContext: i,
    root: null,
    // to be immediately set
    next: null,
    subTree: null,
    // will be set synchronously right after creation
    effect: null,
    update: null,
    // will be set synchronously right after creation
    job: null,
    scope: new bi(
      !0
      /* detached */
    ),
    render: null,
    proxy: null,
    exposed: null,
    exposeProxy: null,
    withProxy: null,
    provides: t ? t.provides : Object.create(i.provides),
    ids: t ? t.ids : ["", 0, 0],
    accessCache: null,
    renderCache: [],
    // local resolved assets
    components: null,
    directives: null,
    // resolved props and emits options
    propsOptions: oo(n, i),
    emitsOptions: Zi(n, i),
    // emit
    emit: null,
    // to be set immediately
    emitted: null,
    // props default value
    propsDefaults: G,
    // inheritAttrs
    inheritAttrs: n.inheritAttrs,
    // state
    ctx: G,
    data: G,
    props: G,
    attrs: G,
    slots: G,
    refs: G,
    setupState: G,
    setupContext: null,
    // suspense related
    suspense: s,
    suspenseId: s ? s.pendingId : 0,
    asyncDep: null,
    asyncResolved: !1,
    // lifecycle hooks
    // not using enums here because it results in computed properties
    isMounted: !1,
    isUnmounted: !1,
    isDeactivated: !1,
    bc: null,
    c: null,
    bm: null,
    m: null,
    bu: null,
    u: null,
    um: null,
    bum: null,
    da: null,
    a: null,
    rtg: null,
    rtc: null,
    ec: null,
    sp: null
  };
  return o.ctx = { _: o }, o.root = t ? t.root : o, o.emit = Kl.bind(null, o), e.ce && e.ce(o), o;
}
let be = null;
const hr = () => be || Ae;
let _s, Wt;
{
  const e = ws(), t = (s, n) => {
    let i;
    return (i = e[s]) || (i = e[s] = []), i.push(n), (o) => {
      i.length > 1 ? i.forEach((l) => l(o)) : i[0](o);
    };
  };
  _s = t(
    "__VUE_INSTANCE_SETTERS__",
    (s) => be = s
  ), Wt = t(
    "__VUE_SSR_SETTERS__",
    (s) => zt = s
  );
}
const Gt = (e) => {
  const t = be;
  return _s(e), e.scope.on(), () => {
    e.scope.off(), _s(t);
  };
}, zn = () => {
  be && be.scope.off(), _s(null);
};
function mo(e) {
  return e.vnode.shapeFlag & 4;
}
let zt = !1;
function gr(e, t = !1, s = !1) {
  t && Wt(t);
  const { props: n, children: i } = e.vnode, o = mo(e);
  Gl(e, n, o, t), Zl(e, i, s || t);
  const l = o ? br(e, t) : void 0;
  return t && Wt(!1), l;
}
function br(e, t) {
  const s = e.type;
  e.accessCache = /* @__PURE__ */ Object.create(null), e.proxy = new Proxy(e.ctx, Il);
  const { setup: n } = s;
  if (n) {
    ze();
    const i = e.setupContext = n.length > 1 ? _r(e) : null, o = Gt(e), l = qt(
      n,
      e,
      0,
      [
        e.props,
        i
      ]
    ), a = ci(l);
    if (qe(), o(), (a || e.sp) && !Vt(e) && Wi(e), a) {
      if (l.then(zn, zn), t)
        return l.then((f) => {
          Wt(!0);
          try {
            qn(e, f, t);
          } finally {
            Wt(!1);
          }
        }).catch((f) => {
          Ts(f, e, 0, void 0, !0), e.ssrRender = (u, p) => p("<!---->");
        });
      e.asyncDep = l;
    } else
      qn(e, l);
  } else
    _o(e);
}
function qn(e, t, s) {
  R(t) ? e.type.__ssrInlineRender ? e.ssrRender = t : e.render = t : z(t) && (e.setupState = Ii(t)), _o(e);
}
function _o(e, t, s) {
  const n = e.type;
  e.render || (e.render = n.render || Be);
  {
    const i = Gt(e);
    ze();
    try {
      Nl(e);
    } finally {
      qe(), i();
    }
  }
}
const yo = /* @__PURE__ */ Symbol(), mr = {
  get(e, t) {
    return fe(e, "get", ""), t === yo ? e : e[t];
  }
};
function _r(e) {
  const t = (s) => {
    e.exposed = s || {};
  };
  return {
    attrs: new Proxy(e.attrs, mr),
    slots: e.slots,
    emit: e.emit,
    expose: t
  };
}
function Ps(e) {
  return e.exposed ? e.exposeProxy || (e.exposeProxy = new Proxy(Ii(tl(e.exposed)), {
    get(t, s) {
      if (s in t)
        return t[s];
      if (s in Lt)
        return Lt[s](e);
    },
    has(t, s) {
      return s in t || s in Lt;
    }
  })) : e.proxy;
}
function yr(e) {
  return R(e) && "__vccOpts" in e;
}
const Pt = (e, t) => /* @__PURE__ */ ll(e, t, zt), vr = "3.5.47";
/**
* @vue/runtime-dom v3.5.47
* (c) 2018-present Yuxi (Evan) You and Vue contributors
* @license MIT
**/
let tn;
const Gn = typeof window < "u" && window.trustedTypes;
if (Gn)
  try {
    tn = /* @__PURE__ */ Gn.createPolicy("vue", {
      createHTML: (e) => e
    });
  } catch {
  }
const vo = tn ? (e) => tn.createHTML(e) : (e) => e, xr = "http://www.w3.org/2000/svg", kr = "http://www.w3.org/1998/Math/MathML", Ze = typeof document < "u" ? document : null, Jn = Ze && /* @__PURE__ */ Ze.createElement("template"), wr = {
  insert: (e, t, s) => {
    t.insertBefore(e, s || null);
  },
  remove: (e) => {
    const t = e.parentNode;
    t && t.removeChild(e);
  },
  createElement: (e, t, s, n) => {
    const i = t === "svg" ? Ze.createElementNS(xr, e) : t === "mathml" ? Ze.createElementNS(kr, e) : s ? Ze.createElement(e, { is: s }) : Ze.createElement(e);
    return e === "select" && n && n.multiple != null && i.setAttribute("multiple", n.multiple), i;
  },
  createText: (e) => Ze.createTextNode(e),
  createComment: (e) => Ze.createComment(e),
  setText: (e, t) => {
    e.nodeValue = t;
  },
  setElementText: (e, t) => {
    e.textContent = t;
  },
  parentNode: (e) => e.parentNode,
  nextSibling: (e) => e.nextSibling,
  querySelector: (e) => Ze.querySelector(e),
  setScopeId(e, t) {
    e.setAttribute(t, "");
  },
  // __UNSAFE__
  // Reason: innerHTML.
  // Static content here can only come from compiled templates.
  // As long as the user only uses trusted templates, this is safe.
  insertStaticContent(e, t, s, n, i, o) {
    const l = s ? s.previousSibling : t.lastChild;
    if (i && (i === o || i.nextSibling))
      for (; t.insertBefore(i.cloneNode(!0), s), !(i === o || !(i = i.nextSibling)); )
        ;
    else {
      Jn.innerHTML = vo(
        n === "svg" ? `<svg>${e}</svg>` : n === "mathml" ? `<math>${e}</math>` : e
      );
      const a = Jn.content;
      if (n === "svg" || n === "mathml") {
        const f = a.firstChild;
        for (; f.firstChild; )
          a.appendChild(f.firstChild);
        a.removeChild(f);
      }
      t.insertBefore(a, s);
    }
    return [
      // first
      l ? l.nextSibling : t.firstChild,
      // last
      s ? s.previousSibling : t.lastChild
    ];
  }
}, Sr = /* @__PURE__ */ Symbol("_vtc");
function Cr(e, t, s) {
  const n = e[Sr];
  n && (t = (t ? [t, ...n] : [...n]).join(" ")), t == null ? e.removeAttribute("class") : s ? e.setAttribute("class", t) : e.className = t;
}
const Yn = /* @__PURE__ */ Symbol("_vod"), Tr = /* @__PURE__ */ Symbol("_vsh"), Ar = /* @__PURE__ */ Symbol(""), Er = /(?:^|;)\s*display\s*:/;
function Or(e, t, s) {
  const n = e.style, i = se(s);
  let o = !1;
  if (s && !i) {
    if (t)
      if (se(t))
        for (const l of t.split(";")) {
          const a = l.slice(0, l.indexOf(":")).trim();
          s[a] == null && Mt(n, a, "");
        }
      else
        for (const l in t)
          s[l] == null && Mt(n, l, "");
    for (const l in s) {
      l === "display" && (o = !0);
      const a = s[l];
      a != null ? Mr(
        e,
        l,
        !se(t) && t ? t[l] : void 0,
        a
      ) || Mt(n, l, a) : Mt(n, l, "");
    }
  } else if (i) {
    if (t !== s) {
      const l = n[Ar];
      l && (s += ";" + l), n.cssText = s, o = Er.test(s);
    }
  } else t && e.removeAttribute("style");
  Yn in e && ((!i || t !== s) && (e[Yn] = o ? n.display : ""), e[Tr] && (n.display = "none"));
}
const ss = /\s*!important$/;
function Mt(e, t, s) {
  if (O(s))
    s.forEach((n) => Mt(e, t, n));
  else if (s == null && (s = ""), t.startsWith("--"))
    ss.test(s) ? e.setProperty(t, s.replace(ss, ""), "important") : e.setProperty(t, s);
  else {
    const n = Pr(e, t);
    ss.test(s) ? e.setProperty(
      we(n),
      s.replace(ss, ""),
      "important"
    ) : e[n] = s;
  }
}
const Xn = ["Webkit", "Moz", "ms"], $s = {};
function Pr(e, t) {
  const s = $s[t];
  if (s)
    return s;
  let n = _e(t);
  if (n !== "filter" && n in e)
    return $s[t] = n;
  n = ui(n);
  for (let i = 0; i < Xn.length; i++) {
    const o = Xn[i] + n;
    if (o in e)
      return $s[t] = o;
  }
  return t;
}
function Mr(e, t, s, n) {
  return e.tagName === "TEXTAREA" && (t === "width" || t === "height") && se(n) && s === n;
}
const Zn = "http://www.w3.org/1999/xlink";
function Qn(e, t, s, n, i, o = Io(t)) {
  n && t.startsWith("xlink:") ? s == null ? e.removeAttributeNS(Zn, t.slice(6, t.length)) : e.setAttributeNS(Zn, t, s) : s == null || o && !pi(s) ? e.removeAttribute(t) : e.setAttribute(
    t,
    o ? "" : We(s) ? String(s) : s
  );
}
function ei(e, t, s, n, i) {
  if (t === "innerHTML" || t === "textContent") {
    s != null && (e[t] = t === "innerHTML" ? vo(s) : s);
    return;
  }
  const o = e.tagName;
  if (t === "value" && o !== "PROGRESS" && // custom elements may use _value internally
  !o.includes("-")) {
    const a = o === "OPTION" ? e.getAttribute("value") || "" : e.value, f = s == null ? (
      // #11647: value should be set as empty string for null and undefined,
      // but <input type="checkbox"> should be set as 'on'.
      e.type === "checkbox" ? "on" : ""
    ) : String(s);
    (a !== f || !("_value" in e)) && (e.value = f), s == null && e.removeAttribute(t), e._value = s;
    return;
  }
  let l = !1;
  if (s === "" || s == null) {
    const a = typeof e[t];
    a === "boolean" ? s = pi(s) : s == null && a === "string" ? (s = "", l = !0) : a === "number" && (s = 0, l = !0);
  }
  try {
    e[t] = s;
  } catch {
  }
  l && e.removeAttribute(i || t);
}
function vt(e, t, s, n) {
  e.addEventListener(t, s, n);
}
function Rr(e, t, s, n) {
  e.removeEventListener(t, s, n);
}
const ti = /* @__PURE__ */ Symbol("_vei");
function Ir(e, t, s, n, i = null) {
  const o = e[ti] || (e[ti] = {}), l = o[t];
  if (n && l)
    l.value = n;
  else {
    const [a, f] = jr(t);
    if (n) {
      const u = o[t] = Lr(
        n,
        i
      );
      vt(e, a, u, f);
    } else l && (Rr(e, a, l, f), o[t] = void 0);
  }
}
const Nr = /(Once|Passive|Capture)$/, Fr = /^on:?(?:Once|Passive|Capture)$/;
function jr(e) {
  let t, s;
  for (; (s = e.match(Nr)) && !Fr.test(e); )
    t || (t = {}), e = e.slice(0, e.length - s[1].length), t[s[1].toLowerCase()] = !0;
  return [e[2] === ":" ? e.slice(3) : we(e.slice(2)), t];
}
let Ks = 0;
const Dr = /* @__PURE__ */ Promise.resolve(), Vr = () => Ks || (Dr.then(() => Ks = 0), Ks = Date.now());
function Lr(e, t) {
  const s = (n) => {
    if (!n._vts)
      n._vts = Date.now();
    else if (n._vts <= s.attached)
      return;
    const i = s.value;
    if (O(i)) {
      const o = n.stopImmediatePropagation;
      n.stopImmediatePropagation = () => {
        o.call(n), n._stopped = !0;
      };
      const l = i.slice(), a = [n];
      for (let f = 0; f < l.length && !n._stopped; f++) {
        const u = l[f];
        u && Ie(
          u,
          t,
          5,
          a
        );
      }
    } else
      Ie(
        i,
        t,
        5,
        [n]
      );
  };
  return s.value = e, s.attached = Vr(), s;
}
const si = (e) => e.charCodeAt(0) === 111 && e.charCodeAt(1) === 110 && // lowercase letter
e.charCodeAt(2) > 96 && e.charCodeAt(2) < 123, Hr = (e, t, s, n, i, o) => {
  const l = i === "svg";
  t === "class" ? Cr(e, n, l) : t === "style" ? Or(e, s, n) : ys(t) ? vs(t) || Ir(e, t, s, n, o) : (t[0] === "." ? (t = t.slice(1), !0) : t[0] === "^" ? (t = t.slice(1), !1) : $r(e, t, n, l)) ? (ei(e, t, n), !e.tagName.includes("-") && (t === "value" || t === "checked" || t === "selected") && Qn(e, t, n, l, o, t !== "value")) : /* #11081 force set props for possible async custom element */ e._isVueCE && // #12408 check if it's declared prop or it's async custom element
  (Kr(e, t) || // @ts-expect-error _def is private
  e._def.__asyncLoader && (/[A-Z]/.test(t) || !se(n))) ? ei(e, _e(t), n, o, t) : (t === "true-value" ? e._trueValue = n : t === "false-value" && (e._falseValue = n), Qn(e, t, n, l));
};
function $r(e, t, s, n) {
  if (n)
    return !!(t === "innerHTML" || t === "textContent" || t in e && si(t) && R(s));
  if (t === "spellcheck" || t === "draggable" || t === "translate" || t === "autocorrect" || t === "sandbox" && e.tagName === "IFRAME" || t === "form" || t === "list" && e.tagName === "INPUT" || t === "type" && e.tagName === "TEXTAREA")
    return !1;
  if (t === "width" || t === "height") {
    const i = e.tagName;
    if (i === "IMG" || i === "VIDEO" || i === "CANVAS" || i === "SOURCE")
      return !1;
  }
  return si(t) && se(s) ? !1 : t in e;
}
function Kr(e, t) {
  const s = (
    // @ts-expect-error _def is private
    e._def.props
  );
  if (!s)
    return !1;
  const n = _e(t);
  return Array.isArray(s) ? s.some((i) => _e(i) === n) : Object.keys(s).some((i) => _e(i) === n);
}
const ni = {};
// @__NO_SIDE_EFFECTS__
function Ur(e, t, s) {
  let n = /* @__PURE__ */ Bi(e, t);
  xs(n) && (n = te({}, n, t));
  class i extends xn {
    constructor(l) {
      super(n, l, s);
    }
  }
  return i.def = n, i;
}
const Br = typeof HTMLElement < "u" ? HTMLElement : class {
};
class xn extends Br {
  constructor(t, s = {}, n = ri) {
    super(), this._def = t, this._props = s, this._createApp = n, this._isVueCE = !0, this._instance = null, this._app = null, this._nonce = this._def.nonce, this._connected = !1, this._resolved = !1, this._patching = !1, this._dirty = !1, this._numberProps = null, this._styleChildren = /* @__PURE__ */ new WeakSet(), this._styleAnchors = /* @__PURE__ */ new WeakMap(), this._ob = null, this.shadowRoot && n !== ri ? this._root = this.shadowRoot : t.shadowRoot !== !1 ? (this.attachShadow(
      te({}, t.shadowRootOptions, {
        mode: "open"
      })
    ), this._root = this.shadowRoot) : this._root = this;
  }
  connectedCallback() {
    if (!this.isConnected) return;
    !this.shadowRoot && !this._resolved && this._parseSlots(), this._connected = !0;
    let t = this;
    for (; t = t && // #12479 should check assignedSlot first to get correct parent
    (t.assignedSlot || t.parentNode || t.host); )
      if (t instanceof xn) {
        this._parent = t;
        break;
      }
    this._instance || (this._resolved ? this._mount(this._def) : t && t._pendingResolve ? this._pendingResolve = t._pendingResolve.then(() => {
      if (this._pendingResolve = void 0, this.isConnected)
        return this._resolveDef();
    }) : this._resolveDef());
  }
  _setParent(t = this._parent) {
    t && (this._instance.parent = t._instance, this._inheritParentContext(t));
  }
  _inheritParentContext(t = this._parent) {
    t && this._app && Object.setPrototypeOf(
      this._app._context.provides,
      t._instance.provides
    );
  }
  disconnectedCallback() {
    this._connected = !1, Fi(() => {
      this._connected || (this._ob && (this._ob.disconnect(), this._ob = null), this._app && this._app.unmount(), this._instance && (this._instance.ce = void 0), this._app = this._instance = null, this._teleportTargets && (this._teleportTargets.clear(), this._teleportTargets = void 0));
    });
  }
  _processMutations(t) {
    for (const s of t)
      this._setAttr(s.attributeName);
  }
  /**
   * resolve inner component definition (handle possible async component)
   */
  _resolveDef() {
    if (this._pendingResolve)
      return this._pendingResolve;
    for (let n = 0; n < this.attributes.length; n++)
      this._setAttr(this.attributes[n].name);
    this._ob = new MutationObserver(this._processMutations.bind(this)), this._ob.observe(this, { attributes: !0 });
    const t = (n, i = !1) => {
      this._resolved = !0, this._pendingResolve = void 0;
      const { props: o, styles: l } = n;
      let a;
      if (o && !O(o))
        for (const f in o) {
          const u = o[f];
          (u === Number || u && u.type === Number) && (f in this._props && (this._props[f] = An(this._props[f])), (a || (a = /* @__PURE__ */ Object.create(null)))[_e(f)] = !0);
        }
      this._numberProps = a, this._resolveProps(n), this.shadowRoot && this._applyStyles(l), this._connected && this._mount(n);
    }, s = this._def.__asyncLoader;
    if (s)
      return this._pendingResolve = s().then((n) => {
        n.configureApp = this._def.configureApp, t(this._def = n, !0);
      }), this._pendingResolve;
    t(this._def);
  }
  _mount(t) {
    this._app = this._createApp(t), this._inheritParentContext(), t.configureApp && t.configureApp(this._app), this._app._ceVNode = this._createVNode(), this._app.mount(this._root);
    const s = this._instance && this._instance.exposed;
    if (s)
      for (const n in s)
        V(this, n) || Object.defineProperty(this, n, {
          // unwrap ref to be consistent with public instance behavior
          get: () => Ft(s[n])
        });
  }
  _resolveProps(t) {
    const { props: s } = t, n = O(s) ? s : Object.keys(s || {});
    for (const i of Object.keys(this))
      i[0] !== "_" && n.includes(i) && this._setProp(i, this[i]);
    for (const i of n.map(_e))
      Object.defineProperty(this, i, {
        get() {
          return this._getProp(i);
        },
        set(o) {
          this._setProp(i, o, !0, !this._patching);
        }
      });
  }
  _setAttr(t) {
    if (t.startsWith("data-v-")) return;
    const s = this.hasAttribute(t);
    let n = s ? this.getAttribute(t) : ni;
    const i = _e(t);
    s && this._numberProps && this._numberProps[i] && (n = An(n)), this._setProp(i, n, !1, !0);
  }
  /**
   * @internal
   */
  _getProp(t) {
    return this._props[t];
  }
  /**
   * @internal
   */
  _setProp(t, s, n = !0, i = !1) {
    if (s !== this._props[t] && (this._dirty = !0, s === ni ? delete this._props[t] : (this._props[t] = s, t === "key" && this._app && (this._app._ceVNode.key = s)), i && this._instance && this._update(), n)) {
      const o = this._ob;
      o && (this._processMutations(o.takeRecords()), o.disconnect()), s === !0 ? this.setAttribute(we(t), "") : typeof s == "string" || typeof s == "number" ? this.setAttribute(we(t), s + "") : s || this.removeAttribute(we(t)), o && o.observe(this, { attributes: !0 });
    }
  }
  _update() {
    const t = this._createVNode();
    this._app && (t.appContext = this._app._context), Gr(t, this._root);
  }
  _createVNode() {
    const t = {};
    this.shadowRoot || (t.onVnodeMounted = t.onVnodeUpdated = this._renderSlots.bind(this));
    const s = Me(this._def, te(t, this._props));
    return this._instance || (s.ce = (n) => {
      this._instance = n, n.ce = this, n.isCE = !0;
      const i = (o, l) => {
        this.dispatchEvent(
          new CustomEvent(
            o,
            xs(l[0]) ? te({ detail: l }, l[0]) : { detail: l }
          )
        );
      };
      n.emit = (o, ...l) => {
        i(o, l), we(o) !== o && i(we(o), l);
      }, this._setParent();
    }), s;
  }
  _applyStyles(t, s, n) {
    if (!t) return;
    if (s) {
      if (s === this._def || this._styleChildren.has(s))
        return;
      this._styleChildren.add(s);
    }
    const i = this._nonce, o = this.shadowRoot, l = n ? this._getStyleAnchor(n) || this._getStyleAnchor(this._def) : this._getRootStyleInsertionAnchor(o);
    let a = null;
    for (let f = t.length - 1; f >= 0; f--) {
      const u = document.createElement("style");
      i && u.setAttribute("nonce", i), u.textContent = t[f], o.insertBefore(u, a || l), a = u, f === 0 && (n || this._styleAnchors.set(this._def, u), s && this._styleAnchors.set(s, u));
    }
  }
  _getStyleAnchor(t) {
    if (!t)
      return null;
    const s = this._styleAnchors.get(t);
    return s && s.parentNode === this.shadowRoot ? s : (s && this._styleAnchors.delete(t), null);
  }
  _getRootStyleInsertionAnchor(t) {
    for (let s = 0; s < t.childNodes.length; s++) {
      const n = t.childNodes[s];
      if (!(n instanceof HTMLStyleElement))
        return n;
    }
    return null;
  }
  /**
   * Only called when shadowRoot is false
   */
  _parseSlots() {
    const t = this._slots = {};
    let s;
    for (; s = this.firstChild; ) {
      const n = s.nodeType === 1 && s.getAttribute("slot") || "default";
      (t[n] || (t[n] = [])).push(s), this.removeChild(s);
    }
  }
  /**
   * Only called when shadowRoot is false
   */
  _renderSlots() {
    const t = this._getSlots(), s = this._instance.type.__scopeId;
    for (let n = 0; n < t.length; n++) {
      const i = t[n], o = i.getAttribute("name") || "default", l = this._slots[o], a = i.parentNode;
      if (l)
        for (const f of l) {
          if (s && f.nodeType === 1) {
            const u = s + "-s", p = document.createTreeWalker(f, 1);
            f.setAttribute(u, "");
            let h;
            for (; h = p.nextNode(); )
              h.setAttribute(u, "");
          }
          a.insertBefore(f, i);
        }
      else
        for (; i.firstChild; ) a.insertBefore(i.firstChild, i);
      a.removeChild(i);
    }
  }
  /**
   * @internal
   */
  _getSlots() {
    const t = [this];
    this._teleportTargets && t.push(...this._teleportTargets);
    const s = /* @__PURE__ */ new Set();
    for (const n of t) {
      const i = n.querySelectorAll("slot");
      for (let o = 0; o < i.length; o++)
        s.add(i[o]);
    }
    return Array.from(s);
  }
  /**
   * @internal
   */
  _injectChildStyle(t, s) {
    this._applyStyles(t.styles, t, s);
  }
  /**
   * @internal
   */
  _beginPatch() {
    this._patching = !0, this._dirty = !1;
  }
  /**
   * @internal
   */
  _endPatch() {
    this._patching = !1, this._dirty && this._instance && this._update();
  }
  /**
   * @internal
   */
  _hasShadowRoot() {
    return this._def.shadowRoot !== !1;
  }
  /**
   * @internal
   */
  _removeChildStyle(t) {
  }
}
const ii = (e) => {
  const t = e.props["onUpdate:modelValue"] || !1;
  return O(t) ? (s) => ls(t, s) : t;
};
function Wr(e) {
  e.target.composing = !0;
}
function oi(e) {
  const t = e.target;
  t.composing && (t.composing = !1, t.dispatchEvent(new Event("input")));
}
const ns = /* @__PURE__ */ Symbol("_assign"), is = /* @__PURE__ */ Symbol("_initialValue");
function Us(e, t, s) {
  return t && (e = e.trim()), s && (e = ln(e)), e;
}
const os = {
  created(e, { modifiers: { lazy: t, trim: s, number: n } }, i) {
    e.parentNode && (e.type === "text" ? e[is] = e.defaultValue.replace(/[\r\n]/g, "") : e.type === "textarea" && (e[is] = e.defaultValue.replace(/\r\n?/g, `
`))), e[ns] = ii(i);
    const o = n || i.props && i.props.type === "number";
    vt(e, t ? "change" : "input", (l) => {
      l.target.composing || e[ns](Us(e.value, s, o));
    }), (s || o) && vt(e, "change", () => {
      e.value = Us(e.value, s, o);
    }), t || (vt(e, "compositionstart", Wr), vt(e, "compositionend", oi), vt(e, "change", oi));
  },
  // set value on mounted so it's after min/max for type="range"
  mounted(e, { value: t, modifiers: { trim: s, number: n } }) {
    const i = t ?? "", o = e[is];
    delete e[is], o !== void 0 && (e.type === "text" || e.type === "textarea") && e.value !== o ? e[ns](Us(e.value, s, n)) : e.value = i;
  },
  beforeUpdate(e, { value: t, oldValue: s, modifiers: { lazy: n, trim: i, number: o } }, l) {
    if (e[ns] = ii(l), e.composing) return;
    const a = (o || e.type === "number") && !/^0\d/.test(e.value) ? ln(e.value) : e.value, f = t ?? "";
    if (a === f)
      return;
    const u = e.getRootNode();
    (u instanceof Document || u instanceof ShadowRoot) && u.activeElement === e && e.type !== "range" && (n && t === s || i && e.value.trim() === f) || (e.value = f);
  }
}, zr = {
  esc: "escape",
  space: " ",
  up: "arrow-up",
  left: "arrow-left",
  right: "arrow-right",
  down: "arrow-down",
  delete: "backspace"
}, Bs = (e, t) => {
  const s = e._withKeys || (e._withKeys = {}), n = t.join("."), i = s[n];
  if (i) return i;
  const o = t.some((l) => l === "left" || l === "right");
  return s[n] = ((l) => {
    if (!("key" in l))
      return o ? e(l) : void 0;
    const a = we(l.key);
    if (t.some(
      (f) => f === a || zr[f] === a
    ))
      return e(l);
  });
}, qr = /* @__PURE__ */ te({ patchProp: Hr }, wr);
let li;
function xo() {
  return li || (li = er(qr));
}
const Gr = ((...e) => {
  xo().render(...e);
}), ri = ((...e) => {
  const t = xo().createApp(...e), { mount: s } = t;
  return t.mount = (n) => {
    const i = Yr(n);
    if (!i) return;
    const o = t._component;
    !R(o) && !o.render && !o.template && (o.template = i.innerHTML), i.nodeType === 1 && (i.textContent = "");
    const l = s(i, !1, Jr(i));
    return i instanceof Element && (i.removeAttribute("v-cloak"), i.setAttribute("data-v-app", "")), l;
  }, t;
});
function Jr(e) {
  if (e instanceof SVGElement)
    return "svg";
  if (typeof MathMLElement == "function" && e instanceof MathMLElement)
    return "mathml";
}
function Yr(e) {
  return se(e) ? document.querySelector(e) : e;
}
const Xr = { class: "kallo-fab-icon" }, Zr = { class: "kallo-fab-text" }, Qr = { class: "kallo-fab-title" }, ea = { class: "kallo-fab-sub" }, ta = {
  key: 1,
  class: "kallo-wrap"
}, sa = { class: "kallo-header" }, na = { class: "kallo-header-right" }, ia = {
  key: 0,
  class: "kallo-popup"
}, oa = { class: "kallo-popup-top" }, la = { class: "kallo-meta" }, ra = { class: "kallo-popup-title" }, aa = {
  key: 1,
  class: "kallo-section"
}, ca = { class: "kallo-row" }, fa = { class: "kallo-field" }, ua = { class: "kallo-input-wrap" }, da = ["disabled"], pa = {
  key: 0,
  class: "kallo-field"
}, ha = { class: "kallo-input-wrap" }, ga = ["disabled"], ba = ["disabled"], ma = {
  key: 2,
  class: "kallo-section"
}, _a = {
  key: 0,
  class: "kallo-active-card"
}, ya = { class: "kallo-active-top" }, va = { class: "kallo-meta" }, xa = { class: "kallo-active-num" }, ka = { class: "kallo-active-state" }, wa = {
  key: 0,
  class: "kallo-timer"
}, Sa = { class: "kallo-controls" }, Ca = {
  key: 0,
  class: "kallo-transfer-box"
}, Ta = {
  key: 1,
  class: "kallo-dial-wrap"
}, Aa = { class: "kallo-keypad" }, Ea = ["onClick"], Oa = { class: "kallo-key-digit" }, Pa = {
  key: 0,
  class: "kallo-key-sub"
}, Ma = {
  key: 2,
  class: "kallo-row"
}, Ra = {
  class: "kallo-section kallo-audio-status",
  "aria-live": "polite"
}, Ia = { key: 0 }, Na = { key: 1 }, Fa = ["disabled"], ja = ["disabled"], Da = ["disabled"], Va = { key: 5 }, La = {
  key: 6,
  "aria-live": "off"
}, Ha = {
  key: 3,
  class: "kallo-note",
  role: "status",
  "aria-live": "polite"
}, $a = {
  key: 4,
  class: "kallo-error",
  role: "alert"
}, Ka = "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css", Ua = /* @__PURE__ */ Bi({
  __name: "VoiceWidget.ce",
  props: {
    server: { type: String },
    extension: { type: String },
    password: { type: String },
    tokenUrl: { type: String },
    token: { type: String }
  },
  emits: ["registered", "unregistered", "incomingCall", "callStarted", "callEnded", "error"],
  setup(e, { expose: t, emit: s }) {
    const n = e, i = s, o = new ko(), l = /* @__PURE__ */ ae(o.getMediaStatus()), a = /* @__PURE__ */ ae(null), f = /* @__PURE__ */ ae(!1), u = /* @__PURE__ */ ae(""), p = Pt(() => ({
      idle: "Chưa có luồng",
      connecting: "Đang thiết lập",
      connected: "Đã kết nối đường truyền",
      disconnected: "Đường truyền bị gián đoạn",
      failed: "Không kết nối được",
      closed: "Đã đóng"
    })[l.value.connection]), h = (r) => r === null ? "—" : r.toFixed(1);
    o.on("mediaState", (r) => {
      r.callId !== l.value.callId && (a.value = null, u.value = ""), r.microphone === "requesting" && (u.value = ""), l.value = r;
    }), o.on("mediaStats", (r) => {
      a.value = r;
    }), o.on("mediaDevicesChanged", () => {
      u.value = "Thiết bị âm thanh vừa thay đổi. Kiểm tra loa/tai nghe và micro.";
    });
    async function w(r, c = "") {
      if (!f.value) {
        f.value = !0, u.value = "", ee.value = "";
        try {
          await r(), u.value = c;
        } catch (d) {
          ee.value = d instanceof Error ? d.message : String(d);
        } finally {
          f.value = !1;
        }
      }
    }
    const M = [
      { digit: "1", sub: "" },
      { digit: "2", sub: "ABC" },
      { digit: "3", sub: "DEF" },
      { digit: "4", sub: "GHI" },
      { digit: "5", sub: "JKL" },
      { digit: "6", sub: "MNO" },
      { digit: "7", sub: "PQRS" },
      { digit: "8", sub: "TUV" },
      { digit: "9", sub: "WXYZ" },
      { digit: "*", sub: "" },
      { digit: "0", sub: "+" },
      { digit: "#", sub: "" }
    ], E = /* @__PURE__ */ ae(!1), T = /* @__PURE__ */ ae(!1), J = /* @__PURE__ */ ae(n.server || "ws://localhost:8088/ws"), K = /* @__PURE__ */ ae(n.extension || ""), j = /* @__PURE__ */ ae(n.password || ""), D = /* @__PURE__ */ ae(""), F = /* @__PURE__ */ ae("idle");
    let ne = null, N = 0;
    const $ = /* @__PURE__ */ ae(null), I = /* @__PURE__ */ ae(null), de = /* @__PURE__ */ ae(!1), ye = /* @__PURE__ */ ae(""), ee = /* @__PURE__ */ ae(""), Fe = /* @__PURE__ */ ae("");
    o.on("transferState", (r) => {
      Fe.value = r.message;
    });
    const je = /* @__PURE__ */ ae(0);
    let it = null;
    function Jt() {
      re(), je.value = 0, it = setInterval(() => {
        je.value += 1;
      }, 1e3);
    }
    function re() {
      it && (clearInterval(it), it = null), je.value = 0;
    }
    const Z = Pt(() => {
      const r = Math.floor(je.value / 60), c = je.value % 60;
      return `${String(r).padStart(2, "0")}:${String(c).padStart(2, "0")}`;
    }), U = Pt(() => F.value === "registered" ? `Online (${K.value})` : F.value === "error" ? "Lỗi" : F.value === "connecting" ? "Đang kết nối" : F.value === "reconnecting" ? "Đang kết nối lại" : F.value === "disconnected" ? "Mất kết nối" : "Offline"), Ge = Pt(() => I.value ? I.value.held ? "Đang giữ máy" : I.value.state === "active" ? "Đang nói chuyện" : I.value.state === "ringing" ? "Đang đổ chuông" : "Đang kết nối..." : "");
    o.on("connectionState", ({ state: r }) => {
      F.value = r, T.value = r === "connecting" || r === "reconnecting", (r === "registered" || r === "idle") && (ee.value = "");
    }), o.on("connectionLost", ({ attempt: r }) => {
      ee.value = `Mất kết nối tổng đài. Đang thử lại lần ${r}…`;
    }), o.on("reconnected", () => {
      ee.value = "";
    }), o.on("registered", (r) => {
      K.value = r.extension, F.value = "registered", T.value = !1, ee.value = "", i("registered", r);
    }), o.on("unregistered", (r) => {
      i("unregistered", r);
    }), o.on("incomingCall", (r) => {
      Fe.value = "", $.value = r, E.value = !1, i("incomingCall", r);
    }), o.on("callStarted", (r) => {
      Fe.value = "", $.value = null, I.value = r, Jt(), i("callStarted", r);
    }), o.on("callEnded", (r) => {
      $.value = null, I.value = null, de.value = !1, ye.value = "", re(), i("callEnded", r);
    }), o.on("error", (r) => {
      F.value = o.getConnectionState(), ee.value = r.message, i("error", r);
    });
    function ot() {
      if (ne) return ne;
      ee.value = "", T.value = !0;
      const r = ++N, d = (async () => {
        const _ = o.unregister();
        T.value = !0, await _, r === N && (n.tokenUrl ? o.init({ tokenProvider: Je }) : o.init({ server: J.value, extension: K.value, password: j.value }), await o.register());
      })().catch((_) => {
        r === N && (ee.value = _ instanceof Error ? _.message : String(_));
      }).finally(() => {
        ne === d && (ne = null);
      });
      return ne = d, d;
    }
    async function Je() {
      const r = { "Content-Type": "application/json" };
      n.token && (r.Authorization = `Bearer ${n.token}`);
      const c = await fetch(n.tokenUrl, {
        method: "POST",
        headers: r,
        // Để trống máy nhánh thì backend dùng máy nhánh được gán cho người dùng.
        body: JSON.stringify(K.value ? { extension: K.value } : {}),
        cache: "no-store"
      });
      if (!c.ok) throw new Error(`HTTP ${c.status}`);
      return await c.json();
    }
    async function me() {
      N++, ne = null, await o.unregister();
    }
    async function Ct() {
      if (D.value.trim()) {
        ee.value = "";
        try {
          const r = o.call(D.value.trim());
          I.value = o.getState(), await r;
        } catch (r) {
          ee.value = r instanceof Error ? r.message : String(r);
        }
      }
    }
    async function Yt() {
      ee.value = "";
      try {
        await o.answer();
      } catch (r) {
        ee.value = r instanceof Error ? r.message : String(r);
      }
    }
    async function Xt() {
      await o.hangup();
    }
    function ct() {
      I.value && (I.value.muted ? o.unmute() : o.mute(), I.value = o.getState());
    }
    async function mt() {
      if (I.value)
        try {
          I.value.held ? await o.unhold() : await o.hold(), I.value = o.getState();
        } catch (r) {
          ee.value = r instanceof Error ? r.message : String(r);
        }
    }
    async function Tt() {
      const r = ye.value.trim();
      if (r) {
        ee.value = "";
        try {
          await o.blindTransfer(r), de.value = !1, ye.value = "";
        } catch (c) {
          ee.value = c instanceof Error ? c.message : String(c);
        }
      }
    }
    function ft(r) {
      I.value && I.value.state === "active" ? o.sendDTMF(r) : D.value += r;
    }
    function kn() {
      if (typeof document > "u" || document.querySelector('link[data-kallo-fa="1"]')) return;
      const r = document.createElement("link");
      r.rel = "stylesheet", r.href = Ka, r.setAttribute("data-kallo-fa", "1"), document.head.appendChild(r);
    }
    return qi(() => {
      kn(), (n.tokenUrl || n.server && n.extension && n.password) && ot();
    }), Gi(() => {
      re(), o.destroy();
    }), t({ sdk: o }), (r, c) => (Y(), Q(ke, null, [
      c[31] || (c[31] = y("link", {
        rel: "stylesheet",
        href: "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css"
      }, null, -1)),
      E.value ? (Y(), Q("button", {
        key: 0,
        type: "button",
        class: xe(["kallo-fab", { "is-ringing": !!$.value }]),
        onClick: c[0] || (c[0] = (d) => E.value = !1),
        title: "Mở Kallo Webphone"
      }, [
        y("span", Xr, [
          y("i", {
            class: xe($.value ? "fa-solid fa-phone-volume" : "fa-solid fa-headset")
          }, null, 2)
        ]),
        y("span", Zr, [
          y("span", Qr, B($.value ? "Cuộc gọi đến!" : "Kallo Phone"), 1),
          y("span", ea, B(U.value), 1)
        ]),
        y("span", {
          class: xe(["kallo-dot", "dot-" + F.value])
        }, null, 2)
      ], 2)) : (Y(), Q("div", ta, [
        y("div", sa, [
          c[13] || (c[13] = cr('<div class="kallo-brand"><span class="kallo-logo"><i class="fa-solid fa-headset"></i></span><div><div class="kallo-title">Kallo Webphone</div><div class="kallo-sub">Điện thoại web</div></div></div>', 1)),
          y("div", na, [
            y("span", {
              class: xe(["kallo-badge", "st-" + F.value])
            }, [
              c[11] || (c[11] = y("i", { class: "fa-solid fa-circle kallo-badge-dot" }, null, -1)),
              fs(" " + B(U.value), 1)
            ], 2),
            y("button", {
              type: "button",
              class: "kallo-icon-btn",
              onClick: c[1] || (c[1] = (d) => E.value = !0),
              title: "Thu gọn"
            }, [...c[12] || (c[12] = [
              y("i", { class: "fa-solid fa-minus" }, null, -1)
            ])])
          ])
        ]),
        $.value ? (Y(), Q("div", ia, [
          y("div", oa, [
            c[15] || (c[15] = y("span", { class: "kallo-ring-circle" }, [
              y("i", { class: "fa-solid fa-phone-volume" })
            ], -1)),
            y("div", la, [
              c[14] || (c[14] = y("div", { class: "kallo-popup-label" }, "Cuộc gọi đến", -1)),
              y("div", ra, B($.value.remoteName || $.value.remoteNumber), 1)
            ])
          ]),
          y("div", { class: "kallo-row" }, [
            y("button", {
              type: "button",
              class: "kallo-btn primary",
              onClick: Yt
            }, [...c[16] || (c[16] = [
              y("i", { class: "fa-solid fa-phone" }, null, -1),
              fs(" Nghe máy ", -1)
            ])]),
            y("button", {
              type: "button",
              class: "kallo-btn danger",
              onClick: Xt
            }, [...c[17] || (c[17] = [
              y("i", { class: "fa-solid fa-phone-slash" }, null, -1),
              fs(" Từ chối ", -1)
            ])])
          ])
        ])) : oe("", !0),
        F.value !== "registered" && !I.value && !$.value ? (Y(), Q("div", aa, [
          y("div", ca, [
            y("label", fa, [
              c[19] || (c[19] = y("span", { class: "kallo-label" }, "Máy nhánh", -1)),
              y("div", ua, [
                c[18] || (c[18] = y("i", { class: "fa-solid fa-phone kallo-input-ico" }, null, -1)),
                ts(y("input", {
                  "onUpdate:modelValue": c[2] || (c[2] = (d) => K.value = d),
                  disabled: T.value,
                  class: "kallo-input has-ico",
                  placeholder: "101",
                  autocomplete: "off",
                  name: "kallo-ext"
                }, null, 8, da), [
                  [os, K.value]
                ])
              ])
            ]),
            e.tokenUrl ? oe("", !0) : (Y(), Q("label", pa, [
              c[21] || (c[21] = y("span", { class: "kallo-label" }, "Mật khẩu", -1)),
              y("div", ha, [
                c[20] || (c[20] = y("i", { class: "fa-solid fa-lock kallo-input-ico" }, null, -1)),
                ts(y("input", {
                  "onUpdate:modelValue": c[3] || (c[3] = (d) => j.value = d),
                  disabled: T.value,
                  type: "password",
                  class: "kallo-input has-ico",
                  placeholder: "••••••",
                  autocomplete: "new-password",
                  name: "kallo-pass",
                  onKeyup: Bs(ot, ["enter"])
                }, null, 40, ga), [
                  [os, j.value]
                ])
              ])
            ]))
          ]),
          y("button", {
            type: "button",
            class: "kallo-btn primary kallo-btn-lg",
            disabled: T.value,
            onClick: ot
          }, [
            y("i", {
              class: xe(T.value ? "fa-solid fa-spinner fa-spin" : "fa-solid fa-plug")
            }, null, 2),
            y("span", null, B(T.value ? "Đang kết nối..." : "Kết nối máy nhánh"), 1)
          ], 8, ba),
          T.value ? (Y(), Q("button", {
            key: 0,
            type: "button",
            class: "kallo-btn secondary",
            onClick: me
          }, "Hủy kết nối")) : oe("", !0)
        ])) : $.value ? oe("", !0) : (Y(), Q("div", ma, [
          I.value ? (Y(), Q("div", _a, [
            y("div", ya, [
              c[22] || (c[22] = y("span", { class: "kallo-active-avatar" }, [
                y("i", { class: "fa-solid fa-user" })
              ], -1)),
              y("div", va, [
                y("div", xa, B(I.value.remoteNumber), 1),
                y("div", ka, [
                  y("span", null, B(Ge.value), 1),
                  I.value.state === "active" ? (Y(), Q("span", wa, B(Z.value), 1)) : oe("", !0)
                ])
              ])
            ]),
            y("div", Sa, [
              y("button", {
                type: "button",
                class: xe(["kallo-ctrl", { active: I.value.muted }]),
                onClick: ct
              }, [
                y("i", {
                  class: xe(I.value.muted ? "fa-solid fa-microphone-slash" : "fa-solid fa-microphone")
                }, null, 2),
                y("span", null, B(I.value.muted ? "Bật mic" : "Tắt mic"), 1)
              ], 2),
              y("button", {
                type: "button",
                class: xe(["kallo-ctrl", { active: I.value.held }]),
                onClick: mt
              }, [
                y("i", {
                  class: xe(I.value.held ? "fa-solid fa-play" : "fa-solid fa-pause")
                }, null, 2),
                y("span", null, B(I.value.held ? "Tiếp tục" : "Giữ máy"), 1)
              ], 2),
              y("button", {
                type: "button",
                class: xe(["kallo-ctrl", { active: de.value }]),
                onClick: c[4] || (c[4] = (d) => de.value = !de.value)
              }, [...c[23] || (c[23] = [
                y("i", { class: "fa-solid fa-share" }, null, -1),
                y("span", null, "Chuyển", -1)
              ])], 2)
            ]),
            de.value ? (Y(), Q("div", Ca, [
              ts(y("input", {
                "onUpdate:modelValue": c[5] || (c[5] = (d) => ye.value = d),
                class: "kallo-input",
                placeholder: "Chuyển tới số máy",
                onKeyup: Bs(Tt, ["enter"])
              }, null, 544), [
                [os, ye.value]
              ]),
              y("button", {
                type: "button",
                class: "kallo-btn primary",
                title: "Chuyển cuộc gọi",
                "aria-label": "Chuyển cuộc gọi",
                onClick: Tt
              }, [...c[24] || (c[24] = [
                y("i", { class: "fa-solid fa-paper-plane" }, null, -1)
              ])])
            ])) : oe("", !0),
            y("button", {
              type: "button",
              class: "kallo-btn danger kallo-btn-lg",
              onClick: Xt
            }, [...c[25] || (c[25] = [
              y("i", { class: "fa-solid fa-phone-slash" }, null, -1),
              y("span", null, "Kết thúc cuộc gọi", -1)
            ])])
          ])) : oe("", !0),
          I.value ? oe("", !0) : (Y(), Q("div", Ta, [
            ts(y("input", {
              "onUpdate:modelValue": c[6] || (c[6] = (d) => D.value = d),
              class: "kallo-input dial-display",
              placeholder: "Nhập số cần gọi...",
              onKeyup: Bs(Ct, ["enter"])
            }, null, 544), [
              [os, D.value]
            ]),
            D.value ? (Y(), Q("button", {
              key: 0,
              type: "button",
              class: "kallo-clear-btn",
              onClick: c[7] || (c[7] = (d) => D.value = D.value.slice(0, -1)),
              title: "Xóa 1 ký tự"
            }, [...c[26] || (c[26] = [
              y("i", { class: "fa-solid fa-delete-left" }, null, -1)
            ])])) : oe("", !0)
          ])),
          y("div", Aa, [
            (Y(), Q(ke, null, Rl(M, (d) => y("button", {
              key: d.digit,
              type: "button",
              class: "kallo-key",
              onClick: (_) => ft(d.digit)
            }, [
              y("span", Oa, B(d.digit), 1),
              d.sub ? (Y(), Q("span", Pa, B(d.sub), 1)) : oe("", !0)
            ], 8, Ea)), 64))
          ]),
          I.value ? oe("", !0) : (Y(), Q("div", Ma, [
            y("button", {
              type: "button",
              class: "kallo-btn primary kallo-btn-lg",
              onClick: Ct
            }, [...c[27] || (c[27] = [
              y("i", { class: "fa-solid fa-phone" }, null, -1),
              y("span", null, "Gọi ngay", -1)
            ])]),
            y("button", {
              type: "button",
              class: "kallo-btn ghost-danger",
              onClick: me,
              title: "Ngắt kết nối máy nhánh"
            }, [...c[28] || (c[28] = [
              y("i", { class: "fa-solid fa-right-from-bracket" }, null, -1)
            ])])
          ]))
        ])),
        y("div", Ra, [
          l.value.callId ? (Y(), Q("p", Ia, "Âm thanh: " + B(p.value), 1)) : oe("", !0),
          l.value.microphone === "requesting" ? (Y(), Q("p", Na, "Đang chờ cấp quyền micro…")) : oe("", !0),
          ["blocked", "error"].includes(l.value.playback) ? (Y(), Q("button", {
            key: 2,
            type: "button",
            class: "kallo-btn primary",
            disabled: f.value,
            onClick: c[8] || (c[8] = (d) => w(() => Ft(o).resumeAudio()))
          }, "Bật âm thanh", 8, Fa)) : oe("", !0),
          I.value && ["ended", "denied", "missing", "unavailable"].includes(l.value.microphone) ? (Y(), Q("button", {
            key: 3,
            type: "button",
            class: "kallo-btn secondary",
            disabled: f.value,
            onClick: c[9] || (c[9] = (d) => w(() => Ft(o).retryMicrophone()))
          }, "Thử lại micro", 8, ja)) : oe("", !0),
          !I.value && !$.value ? (Y(), Q("button", {
            key: 4,
            type: "button",
            class: "kallo-btn secondary",
            disabled: f.value,
            onClick: c[10] || (c[10] = (d) => w(() => Ft(o).checkMicrophone(), "Micro dùng được, đã dừng thu âm thử."))
          }, "Kiểm tra micro", 8, Da)) : oe("", !0),
          u.value ? (Y(), Q("p", Va, B(u.value), 1)) : oe("", !0),
          a.value ? (Y(), Q("details", La, [
            c[29] || (c[29] = y("summary", null, "Chẩn đoán âm thanh", -1)),
            y("p", null, "Gói gửi / nhận: " + B(a.value.packetsSent ?? "—") + " / " + B(a.value.packetsReceived ?? "—"), 1),
            y("p", null, "Mất gói nhận: " + B(h(a.value.packetLossPercent)) + "% · Jitter: " + B(h(a.value.jitterMs)) + " ms", 1),
            y("p", null, "RTT mạng: " + B(h(a.value.roundTripTimeMs)) + " ms", 1),
            y("p", null, "Codec gửi: " + B(a.value.sendCodec || "Chưa có"), 1),
            y("p", null, "Codec nhận: " + B(a.value.receiveCodec || "Chưa có"), 1),
            y("p", null, "Đường kết nối: " + B(a.value.candidateType || "Chưa có"), 1),
            y("p", null, "Phía tổng đài: " + B(a.value.remoteCandidateType || "Chưa có") + "; giao thức: " + B(a.value.transportProtocol || "Chưa có") + "; tới TURN: " + B(a.value.relayProtocol || "Chưa có"), 1),
            y("p", null, "Mẫu gần nhất: " + B(new Date(a.value.sampledAt).toLocaleTimeString("vi-VN")), 1)
          ])) : oe("", !0)
        ]),
        Fe.value ? (Y(), Q("p", Ha, B(Fe.value), 1)) : oe("", !0),
        ee.value ? (Y(), Q("div", $a, [
          c[30] || (c[30] = y("i", { class: "fa-solid fa-circle-exclamation" }, null, -1)),
          y("span", null, B(ee.value), 1)
        ])) : oe("", !0)
      ]))
    ], 64));
  }
}), Ba = ".kallo-audio-status{font-size:12px;color:#57534e;display:grid;gap:8px}.kallo-audio-status p{margin:0;line-height:1.5}.kallo-audio-status details{border:1px solid #e7e5e4;padding:10px;border-radius:12px}.kallo-audio-status summary{cursor:pointer}:host{all:initial;position:fixed;right:20px;bottom:20px;z-index:9999;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}:host([inline]){position:relative;right:auto;bottom:auto;z-index:auto;display:block}:host([inline]) .kallo-wrap{max-height:none;width:100%;max-width:340px;margin:0 auto}*{box-sizing:border-box}button,input{font-family:inherit}.kallo-fab{display:inline-flex;align-items:center;gap:10px;padding:10px 16px 10px 10px;border-radius:999px;border:1px solid #bbf7d0;background:#fff;color:#1c1917;box-shadow:0 12px 30px #1c191724;cursor:pointer;transition:transform .15s ease,box-shadow .15s ease}.kallo-fab:hover{transform:translateY(-2px);box-shadow:0 16px 36px #16a34a2e}.kallo-fab.is-ringing{border-color:#16a34a;background:#f0fdf4;animation:kallo-pulse 1.2s infinite}.kallo-fab-icon{width:38px;height:38px;border-radius:999px;background:#16a34a;color:#fff;display:flex;align-items:center;justify-content:center;font-size:16px}.kallo-fab-text{display:flex;flex-direction:column;text-align:left;line-height:1.2}.kallo-fab-title{font-size:13px;font-weight:700;color:#1c1917}.kallo-fab-sub{font-size:11px;color:#78716c}.kallo-dot{width:9px;height:9px;border-radius:999px;background:#d6d3d1}.dot-registered{background:#16a34a;box-shadow:0 0 0 3px #dcfce7}.dot-error{background:#dc2626}@keyframes kallo-pulse{0%,to{box-shadow:0 0 #16a34a59}50%{box-shadow:0 0 0 10px #16a34a00}}.kallo-wrap{width:min(312px,calc(100vw - 24px));max-height:calc(100vh - 40px);max-height:calc(100dvh - 40px);background:#fff;color:#1c1917;border-radius:24px;box-shadow:0 18px 44px #1c191726;overflow:hidden auto;scrollbar-width:thin;border:1px solid #e7e5e4}.kallo-header{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;background:#fff;border-bottom:1px solid #f5f5f4}.kallo-brand{display:flex;align-items:center;gap:10px}.kallo-logo{width:34px;height:34px;border-radius:12px;background:#16a34a;color:#fff;display:flex;align-items:center;justify-content:center;font-size:15px}.kallo-title{font-size:13px;font-weight:800;color:#1c1917;line-height:1.2}.kallo-sub{font-size:11px;color:#78716c}.kallo-badge,.kallo-btn{white-space:nowrap}.kallo-meta{min-width:0;overflow-wrap:anywhere}.kallo-note{margin:0;padding:0 16px 14px;font-size:12px;line-height:1.5;color:#57534e}.kallo-header-right{display:flex;align-items:center;gap:6px}.kallo-badge{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;background:#f5f5f4;color:#57534e}.kallo-badge-dot{font-size:6px}.st-registered{background:#f0fdf4;color:#15803d;border:1px solid #bbf7d0}.st-error{background:#fef2f2;color:#dc2626;border:1px solid #fecaca}.kallo-icon-btn{width:28px;height:28px;border-radius:999px;border:1px solid #e7e5e4;background:#fafaf9;color:#78716c;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:11px;transition:all .15s}.kallo-icon-btn:hover{background:#f0fdf4;border-color:#bbf7d0;color:#16a34a}.kallo-section{padding:14px 16px;display:flex;flex-direction:column;gap:10px}.kallo-row{display:flex;gap:8px}.kallo-field{flex:1;display:flex;flex-direction:column;gap:4px}.kallo-label{font-size:11px;font-weight:600;color:#57534e}.kallo-input-wrap{position:relative}.kallo-input-ico{position:absolute;left:11px;top:50%;transform:translateY(-50%);font-size:12px;color:#a8a29e}.kallo-input{width:100%;padding:9px 12px;border-radius:12px;border:1px solid #e7e5e4;background:#fafaf9;color:#1c1917;font-size:13px;transition:border-color .15s,background .15s}.kallo-input.has-ico{padding-left:32px}.kallo-input:focus{outline:none;background:#fff;border-color:#16a34a;box-shadow:0 0 0 3px #16a34a1f}.kallo-dial-wrap{position:relative}.dial-display{text-align:center;font-size:18px;font-weight:700;font-family:ui-monospace,SFMono-Regular,monospace;letter-spacing:1.5px;padding:11px 36px 11px 14px;border-radius:14px}.dial-display::placeholder{font-family:system-ui,sans-serif;font-size:13px;font-weight:400;letter-spacing:0}.kallo-clear-btn{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:28px;height:28px;border-radius:999px;border:none;background:transparent;color:#a8a29e;cursor:pointer;display:flex;align-items:center;justify-content:center}.kallo-clear-btn:hover{color:#16a34a;background:#f0fdf4}.kallo-keypad{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.kallo-key{padding:9px 4px;border:1px solid #f5f5f4;border-radius:14px;background:#fafaf9;color:#1c1917;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:46px;transition:all .12s}.kallo-key:hover{background:#f0fdf4;border-color:#bbf7d0;color:#15803d}.kallo-key:active{transform:scale(.96)}.kallo-key-digit{font-size:16px;font-weight:700;line-height:1.1}.kallo-key-sub{font-size:9px;font-weight:600;color:#a8a29e;letter-spacing:.6px;margin-top:1px}.kallo-btn{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:10px 14px;border-radius:999px;border:1px solid #e7e5e4;background:#fafaf9;color:#44403c;font-size:13px;font-weight:700;cursor:pointer;transition:all .15s}.kallo-btn:active{transform:scale(.98)}.kallo-btn:disabled{opacity:.6;cursor:not-allowed}.kallo-btn-lg{padding:11px 16px}.kallo-btn.primary{background:#16a34a;border-color:#16a34a;color:#fff;box-shadow:0 4px 14px #16a34a40}.kallo-btn.primary:hover{filter:brightness(1.05)}.kallo-btn.danger{background:#dc2626;border-color:#dc2626;color:#fff}.kallo-btn.danger:hover{background:#b91c1c}.kallo-btn.ghost-danger{flex:0 0 42px;padding:0;background:#fff;border-color:#e7e5e4;color:#78716c}.kallo-btn.ghost-danger:hover{background:#fef2f2;border-color:#fecaca;color:#dc2626}.kallo-popup{padding:14px 16px;background:#f0fdf4;border-bottom:1px solid #bbf7d0;display:flex;flex-direction:column;gap:12px}.kallo-popup-top{display:flex;align-items:center;gap:12px}.kallo-ring-circle{width:42px;height:42px;border-radius:999px;background:#16a34a;color:#fff;display:flex;align-items:center;justify-content:center;font-size:16px;animation:kallo-pulse 1.2s infinite;flex-shrink:0}.kallo-popup-label{font-size:11px;font-weight:600;color:#16a34a;text-transform:uppercase}.kallo-popup-title{font-size:15px;font-weight:800;color:#1c1917}.kallo-active-card{padding:12px;border-radius:18px;background:#f0fdf4;border:1px solid #bbf7d0;display:flex;flex-direction:column;gap:10px}.kallo-active-top{display:flex;align-items:center;gap:10px}.kallo-active-avatar{flex-shrink:0;width:36px;height:36px;border-radius:999px;background:#fff;color:#16a34a;border:1px solid #bbf7d0;display:flex;align-items:center;justify-content:center;font-size:14px}.kallo-active-num{font-size:15px;font-weight:800;font-family:ui-monospace,monospace;color:#1c1917}.kallo-active-state{display:flex;gap:8px;font-size:11px;font-weight:600;color:#15803d}.kallo-timer{font-family:ui-monospace,monospace}.kallo-controls{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.kallo-ctrl{padding:8px 4px;border-radius:12px;border:1px solid #dcfce7;background:#fff;color:#44403c;font-size:11px;font-weight:600;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;transition:all .15s}.kallo-ctrl:hover{border-color:#86efac;color:#15803d}.kallo-ctrl.active{background:#16a34a;border-color:#16a34a;color:#fff}.kallo-transfer-box{display:flex;gap:6px}.kallo-transfer-box .kallo-btn{flex:0 0 42px;padding:0}.kallo-error{padding:10px 14px;background:#fef2f2;color:#b91c1c;border-top:1px solid #fecaca;font-size:12px;display:flex;align-items:center;gap:7px}", Wa = (e, t) => {
  const s = e.__vccOpts || e;
  for (const [n, i] of t)
    s[n] = i;
  return s;
}, za = /* @__PURE__ */ Wa(Ua, [["styles", [Ba]]]), qa = /* @__PURE__ */ Ur(za);
function Ga(e = "voice-widget") {
  typeof customElements < "u" && !customElements.get(e) && customElements.define(e, qa);
}
Ga();
export {
  Za as TypedEventEmitter,
  ko as VoiceSDK,
  qa as VoiceWidgetElementCtor,
  Ga as registerVoiceWidget
};
