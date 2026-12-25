#!/usr/bin/env node
// Kiểm tra chiến dịch gọi ra trên stack đang chạy (node scripts/verify-campaign.mjs, khoảng 40 giây):
// nhân viên được gọi trước, khách nghe/bận/không nghe được ghi đúng, nhân viên không nhấc thì không tính lần gọi.
// Dùng client SIP thô; tự tạo và dọn máy nhánh 113-117, chiến dịch và CDR của chính nó.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { SipWs } from './lib/sipws.mjs';
const env = Object.fromEntries(fs.readFileSync(new URL('../.env', import.meta.url), 'utf8').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const API = 'http://127.0.0.1:8081/api/v1', SIPWS = 'ws://127.0.0.1:8088/ws';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const head = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: 'user-admin', tenant_id: 'default', role: 'admin', exp: Math.floor(Date.now() / 1000) + 600 });
const token = head + '.' + crypto.createHmac('sha256', env.JWT_SECRET).update(head).digest('base64url');
const j = async (path, body, method = body ? 'POST' : 'GET') => {
  const r = await fetch(API + path, { method, body: body && JSON.stringify(body), headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token } });
  return { code: r.status, body: await r.json().catch(() => null) };
};
let fails = 0;
const row = (k, ok, d = '') => { console.log(`${k.padEnd(60)} ${ok ? 'PASS' : 'FAIL'}  ${d}`); if (!ok) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(300)) { const v = await fn(); if (v) return v; } return null; };
const ast = (cmd) => execFileSync('docker', ['exec', 'kallo-asterisk', 'asterisk', '-rx', cmd], { encoding: 'utf8' });
const sdp = ['v=0', 'o=- 1 1 IN IP4 127.0.0.1', 's=-', 'c=IN IP4 127.0.0.1', 't=0 0', 'a=group:BUNDLE 0',
  'm=audio 9 UDP/TLS/RTP/SAVPF 0', 'a=mid:0', 'a=rtpmap:0 PCMU/8000', 'a=sendrecv', 'a=rtcp-mux',
  'a=ice-ufrag:abcd', 'a=ice-pwd:abcdefghijklmnopqrstuvwx', 'a=setup:actpass',
  'a=fingerprint:sha-256 ' + Array.from({ length: 32 }, () => 'AB').join(':'), 'a=candidate:1 1 udp 2130706431 127.0.0.1 9 typ host', ''].join('\r\n');
class Phone extends SipWs {
  onMessage(raw) { // silent: nhận INVITE nhưng để đổ chuông mãi
    if (this.silent && raw.startsWith('INVITE')) { this.invites.push({ from: this.parse(raw).h.from }); return; }
    super.onMessage(raw);
  }
}
const phones = {}, made = [], campaigns = [], linked = new Set();
const contacts = async (id) => { const l = (await j(`/campaigns/${id}/contacts`)).body.items; l.forEach((c) => c.linked_id && linked.add(c.linked_id)); return l; };
const cdr = (id) => j(`/calls/lookup?linked_id=${id}`).then((r) => r.body);
async function campaign(agent, numbers) {
  const c = (await j('/campaigns', { name: 'verify-campaign', agents: [agent], weekdays: [0, 1, 2, 3, 4, 5, 6], start_time: '00:00', end_time: '23:59', wrap_up_seconds: 0 })).body;
  campaigns.push(c.id);
  await j(`/campaigns/${c.id}/contacts`, { contacts: numbers.map((phone) => ({ phone, name: 'KH ' + phone })) });
  const s = await j(`/campaigns/${c.id}/status`, { status: 'running' });
  row(`tạo và chạy chiến dịch của máy ${agent}`, s.code === 200 && s.body.stats.total === numbers.length, `${s.code}`);
  return c.id;
}
try {
  for (const n of ['113', '114', '115', '116', '117']) {
    const r = await j('/integration/extensions', { external_user_id: 'verify-campaign-' + n, number: n, ...(n === '116' ? { ring_timeout: 18 } : {}) });
    if (r.code !== 201) throw new Error(`không tạo được máy ${n} (${r.code}), có thể số đã được dùng`);
    made.push(n);
  }
  await sleep(1500);
  for (const n of made) {
    const t = (await j(`/integration/extensions/${n}/voice-token`, {})).body;
    phones[n] = new Phone(SIPWS, t.extension, t.domain, t.password);
    await phones[n].open();
    const r = await phones[n].register();
    if (r.code !== 200) throw new Error(`đăng ký ${n}: SIP ${r.code}`);
  }
  phones[113].autoAnswer = phones[114].autoAnswer = sdp; // nhân viên và khách nghe máy
  phones[116].silent = true; // 115: khách bận (486), 116: khách không nghe, 117: nhân viên từ chối (486)
  const main = await campaign('113', ['114', '115', '116']);
  const miss = await campaign('117', ['114']);

  const talking = await until(() => phones[114].invites.length && phones[113].invites.length, 20000);
  row('nhân viên đổ chuông trước, màn hình hiện số khách', !!talking && /sip:114@/.test(phones[113].invites[0].from), phones[113].invites[0]?.from);
  row('khách thấy máy nhân viên gọi tới', /sip:113@/.test(phones[114].invites[0]?.from), phones[114].invites[0]?.from);
  await sleep(2500);
  row('đang nói chuyện: trạng thái dialing, chưa gọi khách kế', (await contacts(main))[0].status === 'dialing' && phones[115].invites.length === 0);
  for (const l of ast('core show channels concise').split('\n')) if (l.startsWith('PJSIP/114@')) ast(`channel request hangup ${l.split('!')[0]}`);

  const a = await until(async () => (await contacts(main)).find((c) => c.phone === '114' && c.status === 'answered'), 8000);
  row('khách nghe máy: answered, có số giây đàm thoại', !!a && a.last_result === 'ANSWERED' && a.billsec >= 2, `${a?.last_result} ${a?.billsec}s`);
  const b = await until(async () => (await contacts(main)).find((c) => c.phone === '115' && c.last_result), 12000);
  row('khách bận: chờ gọi lại, tính 1 lần', b?.status === 'pending' && b.last_result === 'BUSY' && b.attempts === 1, `${b?.status} ${b?.last_result}`);
  const c = await until(async () => (await contacts(main)).find((x) => x.phone === '116' && x.last_result), 30000);
  row('khách không nghe 18 giây: không bị ghi nhầm là đã nghe', c?.status === 'pending' && c.last_result === 'NO_ANSWER', `${c?.status} ${c?.last_result}`);
  await sleep(800);
  for (const [name, x, disp] of [['nghe máy', a, 'ANSWERED'], ['bận', b, 'BUSY'], ['không nghe', c, 'NO_ANSWER']]) {
    const d = x && await cdr(x.linked_id);
    row(`CDR khách ${name}`, d?.disposition === disp && d.direction === 'outbound' && d.caller === '113' && d.callee === x.phone && (disp === 'ANSWERED') === (d.billsec > 0),
      `${d?.direction} ${d?.caller}->${d?.callee} ${d?.disposition} ${d?.billsec}s`);
  }
  const m = (await contacts(miss))[0];
  row('nhân viên không nhấc máy: khách không bị gọi, không tính lần', phones[117].invites.length === 1 && m.status === 'pending' && m.dials === 0 && phones[114].invites.length === 1, `${m.last_result}, dials=${m.dials}`);
  const at = new Date(Date.now() + 3600e3).toISOString();
  const o = await j(`/campaign-contacts/${a?.id}/outcome`, { outcome: 'callback', note: 'gọi lại chiều', callback_at: at });
  row('ghi kết quả hẹn gọi lại, giữ đúng nhân viên', o.code === 200 && o.body.status === 'callback' && o.body.prefer_agent === '113', `${o.code}`);
} catch (e) { row('chạy kịch bản', false, e.message); }

// Dọn: chỉ xóa những gì script này tạo ra.
for (const id of campaigns) await j(`/campaigns/${id}/status`, { status: 'paused' });
for (const l of ast('core show channels concise').split('\n')) if (/^PJSIP\/11[3-7]@/.test(l)) ast(`channel request hangup ${l.split('!')[0]}`);
await sleep(1500);
for (const id of campaigns) { const r = await j('/campaigns/' + id, undefined, 'DELETE'); if (r.code !== 204) row('dọn chiến dịch', false, `${r.code}`); }
for (const p of Object.values(phones)) p.close();
for (const n of made) await j('/integration/extensions/' + n, undefined, 'DELETE');
const ids = [...linked].filter((x) => /^kc-[0-9a-f]+$/.test(x)).map((x) => `'${x}'`).join(',');
if (ids) execFileSync('docker', ['exec', 'kallo-postgres', 'sh', '-c', `psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -qtc "DELETE FROM call_logs WHERE linked_id IN (${ids})"`]);
console.log(fails ? `\nKẾT QUẢ CAMPAIGN: ${fails} FAIL` : '\nKẾT QUẢ CAMPAIGN: TẤT CẢ PASS');
process.exit(fails ? 1 : 0);
