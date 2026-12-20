#!/usr/bin/env node
// Kiểm tra SDK thật với SIP WebSocket/Asterisk local; không gọi điện hoặc mở micro.
// Chạy từ gốc repo sau npm run build trong packages/sdk.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const env = { ...process.env };
if (fs.existsSync('.env')) {
  for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const match = line.match(/^([A-Z_]+)=(.*)$/);
    if (match && env[match[1]] === undefined) env[match[1]] = match[2];
  }
}
const extension = env.SDK_TEST_EXTENSION || '102';
const server = env.SDK_TEST_WS || 'ws://localhost:8088/ws';
if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(server).hostname)) {
  throw new Error('Bài kiểm tra này chỉ dùng cho SIP WebSocket local');
}
const configFile = fs.readFileSync('infra/asterisk/conf/pjsip_dev_extensions.conf', 'utf8');
const sections = configFile.split(/(?=^\[)/m);
// Cấu hình mới đặt auth theo tenant (default-102), cấu hình cũ đặt tên 102.
const auth = sections.find((section) => !/^\[tok-/.test(section) && /^type=auth\s*$/m.test(section) &&
  section.match(/^username=(.+)$/m)?.[1].trim() === extension);
const password = auth?.match(/^password=(.+)$/m)?.[1].trim();
if (!password) throw new Error('Không tìm thấy mật khẩu máy nhánh thử trong file dev bị git ignore');
const endpoint = sections.find((section) => section.startsWith(`[${extension}@`) && /^type=endpoint\s*$/m.test(section));
const domain = env.SDK_TEST_DOMAIN || endpoint?.match(/^\[[^@\]]+@([^\]]+)\]/)?.[1];

const listeners = new Map();
const context = {
  console, URL, Date, WebSocket, setTimeout, clearTimeout, HTMLElement: class {},
  navigator: { onLine: true },
  window: {
    addEventListener(name, fn) { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(fn); },
    removeEventListener(name, fn) { listeners.get(name)?.delete(fn); },
  },
};
context.globalThis = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync('packages/sdk/dist/voice-sdk.iife.js', 'utf8'), context);
const sdk = new context.KalloVoiceSDK.VoiceSDK({ server, extension, password, ...(domain ? { domain } : {}) });
let created = 0;
const createAgent = sdk.createUserAgent.bind(sdk);
sdk.createUserAgent = (options) => { created++; return createAgent(options); };

try {
  for (let i = 0; i < 20; i++) {
    const first = sdk.register();
    assert.equal(sdk.register(), first);
    await first;
    assert.equal(sdk.getConnectionState(), 'registered');
    await sdk.unregister();
    assert.equal(sdk.getConnectionState(), 'idle');
  }
  assert.equal(created, 20);
  console.log('PASS: 20 vòng REGISTER/UNREGISTER thật, bấm kết nối lặp không tạo UA trùng.');

  await sdk.register();
  const recovered = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { off(); reject(new Error('Không khôi phục trong 15 giây')); }, 15000);
    const off = sdk.on('reconnected', () => {
      clearTimeout(timeout);
      off();
      try { assert.equal(sdk.getConnectionState(), 'registered'); resolve(); }
      catch (error) { reject(error); }
    });
  });
  // Đóng có chủ đích ở biên transport để kiểm tra callback không kèm Error.
  await sdk.ua.transport.disconnect();
  assert.notEqual(sdk.getConnectionState(), 'registered');
  await recovered;
  assert.equal(created, 21);
  console.log('PASS: Đóng socket rồi SDK kết nối lại và được Asterisk chấp nhận REGISTER.');

  await sdk.unregister();
  for (const fn of listeners.get('online') || []) fn();
  await new Promise((resolve) => setTimeout(resolve, 1500));
  assert.equal(created, 21);
  assert.equal(sdk.getConnectionState(), 'idle');
  assert.equal(listeners.get('online')?.size, 0);
  assert.equal(listeners.get('offline')?.size, 0);
  console.log('PASS: Ngắt chủ động không tự nối lại; listener mạng đã được dọn.');
} finally {
  await sdk.destroy();
}
