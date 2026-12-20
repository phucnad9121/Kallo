#!/usr/bin/env node
// Kiểm tra tách tenant ở tầng Asterisk trên stack đang chạy (node scripts/verify-tenancy.mjs):
// tenant default và tenant thử "acme" cùng có máy 101, đăng ký bằng voice-token qua WebSocket,
// gọi nội bộ không lẫn nhau, CDR ghi đúng tenant. Tự tạo và dọn tenant thử.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { SipWs } from './lib/sipws.mjs';
const env = Object.fromEntries(fs.readFileSync(new URL('../.env', import.meta.url), 'utf8').split(/\r?\n/).filter(l => /^[A-Z_]+=/.test(l)).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const API = 'http://127.0.0.1:8081/api/v1', SIPWS = 'ws://127.0.0.1:8088/ws';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (c) => { const i = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ ...c, exp: Math.floor(Date.now() / 1000) + 600 }); return i + '.' + crypto.createHmac('sha256', env.JWT_SECRET).update(i).digest('base64url'); };
const j = async (p, t, body, method = body ? 'POST' : 'GET') => { const r = await fetch(API + p, { method, body: body && JSON.stringify(body), headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t } }); return { code: r.status, body: await r.json().catch(() => null) }; };
let fails = 0; const row = (k, ok, d) => { console.log(`${k.padEnd(52)} ${ok ? 'PASS' : 'FAIL'}  ${d}`); if (!ok) fails++; };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const webrtcSDP = ['v=0', 'o=- 1 1 IN IP4 127.0.0.1', 's=-', 'c=IN IP4 127.0.0.1', 't=0 0', 'a=group:BUNDLE 0',
  'm=audio 9 UDP/TLS/RTP/SAVPF 0', 'a=mid:0', 'a=rtpmap:0 PCMU/8000', 'a=sendrecv', 'a=rtcp-mux',
  'a=ice-ufrag:abcd', 'a=ice-pwd:abcdefghijklmnopqrstuvwx', 'a=setup:actpass',
  'a=fingerprint:sha-256 ' + Array.from({ length: 32 }, () => 'AB').join(':'), 'a=candidate:1 1 udp 2130706431 127.0.0.1 9 typ host', ''].join('\r\n');
class WebRTCSip extends SipWs { async call(target) { const uri = `sip:${target}@${this.domain}`; const r = await this.request('INVITE', uri, uri, [], webrtcSDP); if (r.msg && r.code >= 300) this.ack(r.msg, uri); return r; } }

const psql = (sql) => execFileSync('docker', ['exec', 'kallo-postgres', 'sh', '-c', `psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -qtc "${sql}"`], { encoding: 'utf8' });
psql("INSERT INTO tenants (id, name) VALUES ('acme', 'ACME (verify-tenancy)') ON CONFLICT DO NOTHING");
const def = jwt({ sub: 'user-admin', tenant_id: 'default', role: 'admin' });
const acme = jwt({ sub: 'acme-admin', tenant_id: 'acme', role: 'admin' });
const made = [];
for (const n of ['101', '102']) { const r = await j('/integration/extensions', acme, { external_user_id: 'acme-' + n, number: n }); made.push(n); row(`acme tạo máy nhánh ${n}`, r.code === 201 || r.code === 200, `${r.code} ${r.body?.number}`); }
await sleep(1500);
const tok = {
  acme101: (await j('/integration/extensions/101/voice-token', acme, {})).body,
  acme102: (await j('/integration/extensions/102/voice-token', acme, {})).body,
  def101: (await j('/voice-token', def, { extension: '101' })).body,
};
row('voice-token trả domain theo tenant', tok.acme101?.domain === 'acme.kallo.local' && tok.def101?.domain === 'default.kallo.local', `${tok.acme101?.domain} / ${tok.def101?.domain}`);
const c = Object.fromEntries(Object.entries(tok).map(([k, t]) => [k, new WebRTCSip(SIPWS, t.extension, t.domain, t.password)]));
for (const [k, s] of Object.entries(c)) { await s.open(); const r = await s.register(); row(`đăng ký ${k} (${s.user}@${s.domain})`, r.code === 200, `SIP ${r.code}`); }
const wrong = new WebRTCSip(SIPWS, '101', 'acme.kallo.local', tok.def101.password); await wrong.open();
const rw = await wrong.register(); row('101@acme dùng token của 101@default bị từ chối', rw.code === 401 || rw.code === 403, `SIP ${rw.code}`);

const r1 = await c.acme102.call('101'); await sleep(800);
row('acme 102 gọi 101 -> 101@acme đổ chuông', c.acme101.invites.length === 1, `acme101=${c.acme101.invites.length} (caller nhận ${r1.code})`);
row('acme 102 gọi 101 -> 101@default KHÔNG đổ chuông', c.def101.invites.length === 0, `def101=${c.def101.invites.length}`);
await c.def101.call('102'); await sleep(800);
row('default 101 gọi 102 -> 102@acme KHÔNG đổ chuông', c.acme102.invites.length === 0, `acme102=${c.acme102.invites.length}`);
await sleep(2000);
const ca = await j('/calls?page_size=5', acme), cd = await j('/calls?page_size=50', def);
const acmeIds = new Set((ca.body?.items || []).map(x => x.linked_id));
row('CDR cuộc gọi acme ghi vào tenant acme', ca.body?.total >= 1, `acme total=${ca.body?.total}`);
row('CDR acme không lộ sang tenant default', !(cd.body?.items || []).some(x => acmeIds.has(x.linked_id)), 'không trùng linked_id');
for (const s of [...Object.values(c), wrong]) s.close();
for (const n of made) await j('/integration/extensions/' + n, acme, undefined, 'DELETE');
psql("DELETE FROM call_logs WHERE tenant_id='acme'; DELETE FROM extensions WHERE tenant_id='acme'; DELETE FROM tenants WHERE id='acme'");
console.log();
console.log(fails ? `KẾT QUẢ TENANCY: ${fails} FAIL` : 'KẾT QUẢ TENANCY: TẤT CẢ PASS'); process.exit(fails ? 1 : 0);
