// Client SIP tối giản qua WebSocket (REGISTER/INVITE có digest), chỉ dùng cho script kiểm tra;
// không phát media. Request đến được ghi nhận rồi trả 486 để kết thúc nhanh.
import crypto from 'node:crypto';

const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');
const rnd = () => crypto.randomBytes(6).toString('hex');

export class SipWs {
  constructor(url, user, domain, password, label) {
    Object.assign(this, { url, user, domain, password, label });
    this.invites = [];
    this.pending = new Map(); // call-id -> resolve
    this.cseq = 1;
    this.contact = `<sip:${user}@${rnd()}.invalid;transport=ws>`;
  }

  open() {
    return new Promise((res, rej) => {
      this.ws = new WebSocket(this.url, 'sip');
      this.ws.onopen = () => res();
      this.ws.onerror = (e) => rej(new Error('ws error ' + (e.message || '')));
      this.ws.onmessage = (ev) => this.onMessage(String(ev.data));
    });
  }

  close() { this.ws?.close(); }

  parse(raw) {
    const [head] = raw.split('\r\n\r\n');
    const lines = head.split('\r\n');
    const h = {};
    for (const l of lines.slice(1)) {
      const i = l.indexOf(':');
      if (i > 0) h[l.slice(0, i).trim().toLowerCase()] ??= l.slice(i + 1).trim();
    }
    return { start: lines[0], h, raw };
  }

  onMessage(raw) {
    const m = this.parse(raw);
    if (m.start.startsWith('SIP/2.0')) {
      const code = Number(m.start.split(' ')[1]);
      if (code >= 100 && code < 200 && code !== 180) return;
      const cb = this.pending.get(m.h['call-id']);
      if (cb) cb({ code, msg: m });
      return;
    }
    // Request đến (INVITE từ Asterisk): ghi nhận rồi trả 486 Busy để kết thúc nhanh,
    // hoặc nhấc máy (200 OK kèm answerSDP) khi bật autoAnswer để thử cuộc gọi đã kết nối.
    const method = m.start.split(' ')[0];
    if (method === 'INVITE') this.invites.push({ from: m.h['from'], to: m.h['to'] });
    if (method === 'INVITE' && this.autoAnswer && !/tag=/.test(m.h['to'])) {
      const to = `${m.h['to']};tag=${rnd()}`;
      const contact = (/<([^>]+)>/.exec(m.h['contact'] || '') || [])[1];
      this.dialog = { callId: m.h['call-id'], local: to, remote: m.h['from'], target: contact };
      this.ws.send([`SIP/2.0 200 OK`, `Via: ${m.h['via']}`, `From: ${m.h['from']}`, `To: ${to}`,
        `Call-ID: ${m.h['call-id']}`, `CSeq: ${m.h['cseq']}`, `Contact: ${this.contact}`,
        'Content-Type: application/sdp', `Content-Length: ${Buffer.byteLength(this.autoAnswer)}`, '', this.autoAnswer].join('\r\n'));
      return;
    }
    const resp = (code, reason) => [
      `SIP/2.0 ${code} ${reason}`, `Via: ${m.h['via']}`, `From: ${m.h['from']}`,
      `To: ${m.h['to']}${method === 'INVITE' && !/tag=/.test(m.h['to']) ? ';tag=' + rnd() : ''}`,
      `Call-ID: ${m.h['call-id']}`, `CSeq: ${m.h['cseq']}`, 'Content-Length: 0', '', ''].join('\r\n');
    if (method === 'INVITE') this.ws.send(resp(486, 'Busy Here'));
    else if (method !== 'ACK') this.ws.send(resp(200, 'OK'));
  }

  send(method, uri, toUri, extra = [], body = '', callId = rnd(), auth) {
    const cseq = this.cseq++;
    const lines = [
      `${method} ${uri} SIP/2.0`,
      `Via: SIP/2.0/WS ${rnd()}.invalid;branch=z9hG4bK${rnd()}`,
      'Max-Forwards: 70',
      `From: <sip:${this.user}@${this.domain}>;tag=${this.tag ||= rnd()}`,
      `To: <${toUri}>`,
      `Call-ID: ${callId}`,
      `CSeq: ${cseq} ${method}`,
      `Contact: ${this.contact}`,
      ...(auth ? [auth] : []),
      ...extra,
      ...(body ? ['Content-Type: application/sdp'] : []),
      `Content-Length: ${Buffer.byteLength(body)}`,
      '', body,
    ];
    return new Promise((res) => {
      const t = setTimeout(() => { this.pending.delete(callId); res({ code: 0 }); }, 8000);
      this.pending.set(callId, (r) => { clearTimeout(t); this.pending.delete(callId); res(r); });
      this.ws.send(lines.join('\r\n'));
    }).then((r) => ({ ...r, callId }));
  }

  digest(challenge, method, uri) {
    const get = (k) => (new RegExp(`${k}="?([^",]+)"?`).exec(challenge) || [])[1];
    const realm = get('realm'), nonce = get('nonce'), opaque = get('opaque'), qop = get('qop');
    const ha1 = md5(`${this.user}:${realm}:${this.password}`);
    const ha2 = md5(`${method}:${uri}`);
    const nc = '00000001', cnonce = rnd();
    const response = qop ? md5(`${ha1}:${nonce}:${nc}:${cnonce}:auth:${ha2}`) : md5(`${ha1}:${nonce}:${ha2}`);
    return `Authorization: Digest username="${this.user}", realm="${realm}", nonce="${nonce}", uri="${uri}", response="${response}", algorithm=MD5` +
      (qop ? `, qop=auth, nc=${nc}, cnonce="${cnonce}"` : '') + (opaque ? `, opaque="${opaque}"` : '');
  }

  // Gửi request; nếu bị 401 thì gửi lại kèm Authorization trên cùng Call-ID.
  async request(method, uri, toUri, extra = [], body = '') {
    let r = await this.send(method, uri, toUri, extra, body);
    if (r.code === 401 || r.code === 407) {
      const ch = r.msg.h['www-authenticate'] || r.msg.h['proxy-authenticate'];
      if (method === 'INVITE') this.ack(r.msg, uri);
      r = await this.send(method, uri, toUri, extra, body, r.callId, this.digest(ch, method, uri));
    }
    return r;
  }

  ack(msg, uri) {
    this.ws.send([`ACK ${uri} SIP/2.0`, `Via: ${msg.h['via']}`, 'Max-Forwards: 70', `From: ${msg.h['from']}`,
      `To: ${msg.h['to']}`, `Call-ID: ${msg.h['call-id']}`, `CSeq: ${msg.h['cseq'].split(' ')[0]} ACK`, 'Content-Length: 0', '', ''].join('\r\n'));
  }

  // ACK cho 200 OK của INVITE mình gửi (giao dịch mới, branch mới) và ghi nhận dialog.
  ack2xx(msg, uri) {
    const target = (/<([^>]+)>/.exec(msg.h['contact'] || '') || [])[1] || uri;
    this.dialog = { callId: msg.h['call-id'], local: msg.h['from'], remote: msg.h['to'], target };
    this.ws.send([`ACK ${target} SIP/2.0`, `Via: SIP/2.0/WS ${rnd()}.invalid;branch=z9hG4bK${rnd()}`, 'Max-Forwards: 70',
      `From: ${msg.h['from']}`, `To: ${msg.h['to']}`, `Call-ID: ${msg.h['call-id']}`,
      `CSeq: ${msg.h['cseq'].split(' ')[0]} ACK`, 'Content-Length: 0', '', ''].join('\r\n'));
  }

  // Gửi request trong dialog hiện tại (REFER để chuyển cuộc gọi, BYE để gác máy).
  inDialog(method, extra = []) {
    const d = this.dialog, cseq = this.cseq++ + 1000;
    return new Promise((res) => {
      const t = setTimeout(() => { this.pending.delete(d.callId); res({ code: 0 }); }, 8000);
      this.pending.set(d.callId, (r) => { clearTimeout(t); this.pending.delete(d.callId); res(r); });
      this.ws.send([`${method} ${d.target} SIP/2.0`, `Via: SIP/2.0/WS ${rnd()}.invalid;branch=z9hG4bK${rnd()}`, 'Max-Forwards: 70',
        `From: ${d.local}`, `To: ${d.remote}`, `Call-ID: ${d.callId}`, `CSeq: ${cseq} ${method}`, `Contact: ${this.contact}`,
        ...extra, 'Content-Length: 0', '', ''].join('\r\n'));
    });
  }

  refer(target) { return this.inDialog('REFER', [`Refer-To: <sip:${target}@${this.domain}>`, `Referred-By: <sip:${this.user}@${this.domain}>`]); }
  bye() { return this.dialog ? this.inDialog('BYE') : Promise.resolve({ code: 0 }); }

  register() {
    const aor = `sip:${this.user}@${this.domain}`;
    return this.request('REGISTER', `sip:${this.domain}`, aor, ['Expires: 120']);
  }

  async call(target) {
    const sdp = ['v=0', `o=- 1 1 IN IP4 127.0.0.1`, 's=-', 'c=IN IP4 127.0.0.1', 't=0 0',
      'm=audio 40000 RTP/AVP 0', 'a=rtpmap:0 PCMU/8000', 'a=sendrecv', ''].join('\r\n');
    const uri = `sip:${target}@${this.domain}`;
    const r = await this.request('INVITE', uri, uri, [], sdp);
    if (r.msg && r.code >= 300) this.ack(r.msg, uri);
    return r;
  }
}
