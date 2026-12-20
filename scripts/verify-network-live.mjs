#!/usr/bin/env node
// Kiểm tra đường dashboard -> API/event WS và voice-token -> SIP thật trên local.
// Không mở micro, không tạo cuộc gọi; không thay thế nghiệm thu media hai thiết bị.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { parseEnv } from './verify-network.mjs';

const env = { ...parseEnv(fs.readFileSync('.env', 'utf8')), ...process.env };
const base = new URL(env.NETWORK_TEST_BASE || 'http://localhost:5173');
if (!['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)) throw new Error('Script này chỉ kiểm tra dashboard local.');
assert.ok(env.ADMIN_PASSWORD, 'Thiếu ADMIN_PASSWORD trong .env');

async function request(path, body, token) {
  const response = await fetch(new URL(path, base), {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  assert.ok(response.ok, `Dashboard proxy ${path} trả HTTP ${response.status}`);
  return { response, data: await response.json() };
}

const login = await request('/api/v1/auth/login', { email: env.ADMIN_EMAIL || 'admin@kallo.local', password: env.ADMIN_PASSWORD });
const access = login.data.token || login.data.access_token;
assert.ok(access, 'Đăng nhập không trả access token');
console.log('PASS: đăng nhập API qua cùng origin dashboard.');

const eventsURL = new URL('/ws', base);
eventsURL.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:';
eventsURL.searchParams.set('token', access);
await new Promise((resolve, reject) => {
  const socket = new WebSocket(eventsURL);
  let opened = false;
  const timeout = setTimeout(() => { socket.close(); reject(new Error('Event WS qua dashboard bị timeout')); }, 5000);
  socket.onopen = () => { opened = true; socket.close(); };
  socket.onclose = () => { clearTimeout(timeout); opened ? resolve() : reject(new Error('Event WS đóng trước khi kết nối')); };
  socket.onerror = () => { clearTimeout(timeout); socket.close(); reject(new Error('Không kết nối được event WS qua dashboard')); };
});
console.log('PASS: event WebSocket đi qua proxy dashboard.');

const issued = await request('/api/v1/voice-token', { extension: env.SDK_TEST_EXTENSION || '102' }, access);
assert.equal(issued.response.headers.get('cache-control'), 'no-store');
const ice = issued.data.ice_servers || [];
const urls = ice.flatMap((server) => typeof server.urls === 'string' ? [server.urls] : server.urls);
assert.ok(urls.some((url) => /^turn:.*\?transport=tcp$/i.test(url)), 'Token chưa có TURN/TCP để kiểm tra dự phòng');
console.log('PASS: voice-token không cache và có cấu hình TURN/TCP.');
const sipToken = { ...issued.data };
if (env.NETWORK_TEST_SIP_WS) {
  const proxy = new URL(env.NETWORK_TEST_SIP_WS);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(proxy.hostname) && ['ws:', 'wss:'].includes(proxy.protocol), 'SIP proxy test phải là WebSocket local');
  sipToken.server = proxy.href;
  console.log('INFO: kiểm tra SIP qua địa chỉ proxy local chỉ định riêng cho lượt thử.');
}

const context = { console, URL, Date, WebSocket, setTimeout, clearTimeout, HTMLElement: class {},
  navigator: { onLine: true }, location: base,
  window: { addEventListener() {}, removeEventListener() {} } };
context.globalThis = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync('packages/sdk/dist/voice-sdk.iife.js', 'utf8'), context);
const sdk = new context.KalloVoiceSDK.VoiceSDK({ tokenProvider: async () => sipToken,
  iceTransportPolicy: 'relay', turnTransport: 'tcp', autoReconnect: false });
try {
  await sdk.register();
  assert.equal(sdk.getConnectionState(), 'registered');
  const config = sdk.getPeerConfig();
  assert.equal(config.iceTransportPolicy, 'relay');
  assert.ok(config.iceServers.every((server) => server.urls.every((url) => /^turn:.*\?transport=tcp$/i.test(url))));
  console.log('PASS: token đăng ký SIP thật; cấu hình media ép relay chỉ có TURN/TCP.');
} finally { await sdk.destroy(); }
console.log('Lưu ý: chưa mở media; kiểm tra nghe hai chiều và candidate relay cần trình duyệt/thiết bị thật.');
