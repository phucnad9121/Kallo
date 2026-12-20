#!/usr/bin/env node
// SIP thật, không mở media: kiểm tra máy chưa đăng ký và máy trả Busy.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { Inviter, UserAgent } from '../packages/sdk/node_modules/sip.js/lib/index.js';
import { parseEnv } from './verify-network.mjs';
const env = parseEnv(fs.readFileSync('.env', 'utf8'));
const aor = execFileSync('docker', ['exec', 'kallo-asterisk', 'asterisk', '-rx', `pjsip show aor 103@default.${env.SIP_DOMAIN_SUFFIX || 'kallo.local'}`], { encoding: 'utf8' });
assert.ok(!/^\s*Contact:\s+\S+\/sip:/m.test(aor), 'Máy 103 đang được sử dụng; không chạy test.');
async function post(path, body, token) {
  const response = await fetch(`http://127.0.0.1:8081/api/v1${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(5000) });
  assert.ok(response.ok, `API ${path} HTTP ${response.status}`); return response.json();
}
const auth = await post('/auth/login', { email: env.ADMIN_EMAIL || 'admin@kallo.local', password: env.ADMIN_PASSWORD });
const access = auth.token || auth.access_token;
const context = { console: { ...console, log() {}, warn() {}, error() {} }, URL, Date, WebSocket, setTimeout, clearTimeout, setInterval, clearInterval, HTMLElement: class {}, navigator: { onLine: true }, window: { addEventListener() {}, removeEventListener() {} } };
context.globalThis = context; vm.createContext(context);
vm.runInContext(fs.readFileSync('packages/sdk/dist/voice-sdk.iife.js', 'utf8'), context);
const create = (extension) => new context.KalloVoiceSDK.VoiceSDK({ tokenProvider: () => post('/voice-token', { extension }, access) });
const caller = create('102'), receiver = create('103');
async function rejectedCall(timeout = 10000) {
  const target = UserAgent.makeURI(`sip:103@${caller.sip.domain}`);
  const session = new Inviter(caller.ua, target, { inviteWithoutSdp: true });
  try {
    return await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Không nhận được kết quả SIP trong giới hạn test')), timeout);
      void session.invite({ requestDelegate: {
        onReject: (response) => { clearTimeout(timer); resolve(response.message.statusCode); },
        onAccept: () => { clearTimeout(timer); reject(new Error('Cuộc gọi test âm tính được nhấc máy ngoài dự kiến')); },
      } }).catch((error) => { clearTimeout(timer); reject(error); });
    });
  } finally { await session.dispose(); }
}
try {
  await caller.register();
  assert.equal(await rejectedCall(), 480);
  console.log('PASS: gọi máy 103 chưa đăng ký nhận SIP 480.');
  const offBusy = receiver.on('incomingCall', () => { void receiver.session.reject({ statusCode: 486 }).catch(() => undefined); });
  await receiver.register();
  assert.equal(await rejectedCall(), 486);
  console.log('PASS: máy 103 từ chối Busy, bên gọi nhận SIP 486.');
  offBusy();
  const ring = execFileSync('docker', ['exec', 'kallo-asterisk', 'asterisk', '-rx', 'database get kallo/ring/default 103'], { encoding: 'utf8' });
  const seconds = Number(/Value:\s*(\d+)/.exec(ring)?.[1] || 30);
  if (seconds <= 30) {
    assert.equal(await rejectedCall(40000), 480);
    console.log('PASS: máy 103 có đăng ký nhưng không nghe, bên gọi nhận SIP 480 sau timeout.');
  } else console.log('SKIP: ring timeout 103 vượt 30 giây; kiểm tra không nghe theo cấu hình thực tế.');
} finally { await caller.destroy(); await receiver.destroy(); }
console.log('Chưa kiểm tra hold/audio/REFER giữa ba thiết bị; cần nghiệm thu riêng.');
