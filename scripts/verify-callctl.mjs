#!/usr/bin/env node
// Kiểm tra điều khiển cuộc gọi trên stack đang chạy (node scripts/verify-callctl.mjs) với tên kênh
// theo tenant: nghe lén / nhắc bài (ChanSpy) đúng máy và không chéo tenant, chuyển cuộc gọi (REFER).
// Dùng client SIP thô qua WebSocket tự nhấc máy; tự tạo và dọn máy nhánh, tenant thử.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { SipWs } from './lib/sipws.mjs';
const env = Object.fromEntries(fs.readFileSync(new URL('../.env', import.meta.url), 'utf8').split(/\r?\n/).filter(l => /^[A-Z_]+=/.test(l)).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const API = 'http://127.0.0.1:8081/api/v1', SIPWS = 'ws://127.0.0.1:8088/ws';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (c) => { const i = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ ...c, exp: Math.floor(Date.now() / 1000) + 600 }); return i + '.' + crypto.createHmac('sha256', env.JWT_SECRET).update(i).digest('base64url'); };
const j = async (p, t, body, method = body ? 'POST' : 'GET') => { const r = await fetch(API + p, { method, body: body && JSON.stringify(body), headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t } }); return { code: r.status, body: await r.json().catch(() => null) }; };
let fails = 0; const row = (k, ok, d) => { console.log(`${k.padEnd(56)} ${ok ? 'PASS' : 'FAIL'}  ${d}`); if (!ok) fails++; };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const ast = (cmd) => execFileSync('docker', ['exec', 'kallo-asterisk', 'asterisk', '-rx', cmd], { encoding: 'utf8' });
// Kênh đang có: tên!context!exten!prio!state!app!data!...
const channels = () => ast('core show channels concise').split('\n').filter(Boolean).map(l => l.split('!')).map(f => ({ name: f[0], state: f[4], app: f[5], data: f[6] }));
const webrtcSDP = ['v=0', 'o=- 1 1 IN IP4 127.0.0.1', 's=-', 'c=IN IP4 127.0.0.1', 't=0 0', 'a=group:BUNDLE 0',
  'm=audio 9 UDP/TLS/RTP/SAVPF 0', 'a=mid:0', 'a=rtpmap:0 PCMU/8000', 'a=sendrecv', 'a=rtcp-mux',
  'a=ice-ufrag:abcd', 'a=ice-pwd:abcdefghijklmnopqrstuvwx', 'a=setup:actpass',
  'a=fingerprint:sha-256 ' + Array.from({ length: 32 }, () => 'AB').join(':'), 'a=candidate:1 1 udp 2130706431 127.0.0.1 9 typ host', ''].join('\r\n');
class Phone extends SipWs {
  constructor(...a) { super(...a); this.autoAnswer = webrtcSDP; }
  async call(target) { const uri = `sip:${target}@${this.domain}`; const r = await this.request('INVITE', uri, uri, [], webrtcSDP); if (r.msg) r.code >= 300 ? this.ack(r.msg, uri) : this.ack2xx(r.msg, uri); return r; }
}

const def = jwt({ sub: 'user-admin', tenant_id: 'default', role: 'admin' });
const acme = jwt({ sub: 'acme-admin', tenant_id: 'acme', role: 'admin' });
const made = []; // [token, số] để dọn
const created = await j('/tenants', def, { id: 'acme', name: 'ACME (verify-callctl)', admin_email: 'admin@acme.callctl', admin_password: crypto.randomBytes(12).toString('hex') });
for (const [tok, n] of [[def, '103'], [def, '104'], [acme, '101'], [acme, '103']]) {
  const r = await j('/integration/extensions', tok, { external_user_id: 'callctl-' + n, number: n });
  if (r.code === 201) made.push([tok, n]);
}
row('chuẩn bị tenant acme, máy 103/104@default, 101/103@acme', created.code === 201 && made.length === 4, `tenant ${created.code}, máy ${made.length}/4`);
await sleep(1500);
const vt = async (tok, n) => (tok === def ? (await j('/voice-token', def, { extension: n })) : (await j(`/integration/extensions/${n}/voice-token`, tok, {}))).body;
const p = {};
for (const [k, tok, n] of [['d101', def, '101'], ['d102', def, '102'], ['d103', def, '103'], ['d104', def, '104'], ['a101', acme, '101'], ['a103', acme, '103']]) {
  const t = await vt(tok, n); p[k] = new Phone(SIPWS, t.extension, t.domain, t.password); await p[k].open();
  const r = await p[k].register(); if (r.code !== 200) row(`đăng ký ${k}`, false, `SIP ${r.code}`);
}
ast('core set verbose 3');
const mark = new Date().toISOString();
const logs = () => execFileSync('docker', ['logs', '--since', mark, 'kallo-asterisk'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

// 1. Cuộc gọi đã kết nối 101 -> 102 (tenant default).
const c1 = await p.d101.call('102'); await sleep(1500);
const up = channels().filter(c => /^PJSIP\/10[12]@default\.kallo\.local-/.test(c.name) && c.state === 'Up');
row('101 gọi 102 (default) nhấc máy, 2 kênh Up', c1.code === 200 && up.length === 2, `INVITE ${c1.code}, Up=${up.length}`);

// 2. Nghe lén: supervisor 103@default nghe 101.
const s1 = await j('/calls/chanspy', def, { supervisor_ext: '103', target_ext: '101', mode: 'listen' }); await sleep(2000);
const spy1 = channels().find(c => c.name.startsWith('PJSIP/103@default.kallo.local-') && c.app === 'ChanSpy');
row('ChanSpy listen: 103@default nghe PJSIP/101@default', s1.code === 200 && spy1?.data === 'PJSIP/101@default.kallo.local,q' && /Spying on channel PJSIP\/101@default\.kallo\.local-/.test(logs()), `${s1.code} data=${spy1?.data}`);
if (spy1) ast(`channel request hangup ${spy1.name}`);
for (let i = 0; i < 20 && channels().some(c => c.name.startsWith('PJSIP/103@default.kallo.local-')); i++) await sleep(250);

// 3. Nhắc bài: chế độ whisper.
const s2 = await j('/calls/chanspy', def, { supervisor_ext: '103', target_ext: '101', mode: 'whisper' }); await sleep(2000);
const spies2 = channels().filter(c => c.name.startsWith('PJSIP/103@default.kallo.local-') && c.app === 'ChanSpy');
const spy2 = spies2.find(c => c.data.endsWith(',qw'));
if (!spy2) console.log('  kênh ChanSpy hiện có:', JSON.stringify(spies2), JSON.stringify(channels().filter(c => c.name.includes('103@default'))));
row('ChanSpy whisper: tùy chọn w trên đúng kênh', s2.code === 200 && spy2?.data === 'PJSIP/101@default.kallo.local,qw', `${s2.code} data=${spy2?.data}`);
for (const c of spies2) ast(`channel request hangup ${c.name}`);
await sleep(800);

// 4. Không nghe chéo tenant: supervisor acme nhắm "101" chỉ chờ 101@acme (đang rảnh), không bám 101@default.
const before = (logs().match(/Spying on channel PJSIP\/101@default/g) || []).length;
const s3 = await j('/calls/chanspy', acme, { supervisor_ext: '103', target_ext: '101', mode: 'listen' }); await sleep(2000);
const spy3 = channels().find(c => c.name.startsWith('PJSIP/103@acme.kallo.local-') && c.app === 'ChanSpy');
const after = (logs().match(/Spying on channel PJSIP\/101@default/g) || []).length;
row('ChanSpy acme nhắm 101 -> chỉ 101@acme, không bám default', s3.code === 200 && spy3?.data === 'PJSIP/101@acme.kallo.local,q' && after === before, `data=${spy3?.data}, bám default +${after - before}`);
if (spy3) ast(`channel request hangup ${spy3.name}`);
const bad = await j('/calls/chanspy', def, { supervisor_ext: '103', target_ext: '1@acme.kallo.local', mode: 'listen' });
row('ChanSpy từ chối số máy không hợp lệ (chèn domain)', bad.code === 400, `${bad.code}`);
await sleep(800);

// 5. Chuyển cuộc gọi: 102 (đang nghe máy) REFER sang 103 -> người gọi 101 đổ chuông sang 103.
const inv103 = p.d103.invites.length;
const rf = await p.d102.refer('103'); await sleep(2500);
const newInv = p.d103.invites.slice(inv103);
const bridged = channels().some(c => c.name.startsWith('PJSIP/103@default.kallo.local-') && c.state === 'Up');
row('REFER 102 -> 103: Asterisk nhận (202)', rf.code === 202, `SIP ${rf.code}`);
row('sau chuyển: 103@default đổ chuông từ 101 và nhấc máy', newInv.some(i => /101/.test(i.from)) && bridged, `INVITE tới 103: ${newInv.length}, from=${newInv[0]?.from}`);
row('chuyển không lọt sang 103@acme', p.a103.invites.filter(i => !/ChanSpy/.test(i.from)).length === 0, `a103 nhận ${p.a103.invites.length} (chỉ phiên ChanSpy)`);

// 6. Ring group 701 (máy 103, 104 tạo qua API): ringall đổ cùng lúc; hunt khi 103 bận thì chuyển sang 104.
const hangupTest = async () => { for (const c of channels()) if (/^PJSIP\/10[1234]@(default|acme)\.kallo\.local-/.test(c.name)) ast(`channel request hangup ${c.name}`); await sleep(1200); };
await hangupTest();
const cnt = () => [p.d103.invites.length, p.d104.invites.length];
const rg1 = await j('/pbx/ring-groups/701', def, { name: 'verify', members: ['103', '104'] }, 'PUT');
p.d103.autoAnswer = p.d104.autoAnswer = null; // không nhấc máy: chỉ đếm INVITE (trả 486)
let b0 = cnt(); await p.d101.call('701'); await sleep(1500); let b1 = cnt();
row('ring group ringall 701: 103 và 104 cùng đổ chuông', rg1.code === 201 && b1[0] === b0[0] + 1 && b1[1] === b0[1] + 1, `PUT ${rg1.code}, +103=${b1[0] - b0[0]} +104=${b1[1] - b0[1]}`);
await hangupTest();
const rg2 = await j('/pbx/ring-groups/701', def, { name: 'verify', members: ['103', '104'], strategy: 'hunt', ring_timeout: 5 }, 'PUT');
p.d104.autoAnswer = webrtcSDP; // 103 bận (486) -> 104 nghe
b0 = cnt(); await p.d101.call('701'); await sleep(2500); b1 = cnt();
const huntUp = channels().some(c => c.name.startsWith('PJSIP/104@default.kallo.local-') && c.state === 'Up');
row('ring group hunt: 103 bận -> chuyển sang 104 nghe máy', rg2.code === 200 && b1[0] === b0[0] + 1 && b1[1] === b0[1] + 1 && huntUp, `+103=${b1[0] - b0[0]} +104=${b1[1] - b0[1]} up=${huntUp}`);
const rgA = await j('/pbx/ring-groups/701', acme, { members: ['104'] }, 'PUT');
row('acme không dùng được máy 104 của default trong ring group', rgA.code === 400, `${rgA.code}`);
await j('/pbx/ring-groups/701', def, undefined, 'DELETE');

// Dọn: gác các kênh của máy thử, xóa máy nhánh và tenant.
for (const c of channels()) if (/^PJSIP\/10[1234]@(default|acme)\.kallo\.local-/.test(c.name)) ast(`channel request hangup ${c.name}`);
for (const s of Object.values(p)) s.close();
for (const [tok, n] of made) await j('/integration/extensions/' + n, tok, undefined, 'DELETE');
execFileSync('docker', ['exec', 'kallo-postgres', 'sh', '-c', `psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -qtc "DELETE FROM call_logs WHERE tenant_id='acme'; DELETE FROM extensions WHERE tenant_id='acme'; DELETE FROM queues WHERE tenant_id='acme'; DELETE FROM pbx_config WHERE tenant_id='acme'; DELETE FROM users WHERE tenant_id='acme'; DELETE FROM tenants WHERE id='acme'"`]);
console.log();
console.log(fails ? `KẾT QUẢ CALLCTL: ${fails} FAIL` : 'KẾT QUẢ CALLCTL: TẤT CẢ PASS'); process.exit(fails ? 1 : 0);
