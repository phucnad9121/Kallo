#!/usr/bin/env node
// Local-only, có restart dịch vụ: node scripts/verify-outage-recovery.mjs --restart-services
// Thử REGISTER/E2E cuộc gọi mới; không chứng minh giữ được audio khi đổi Wi-Fi/4G.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { parseEnv } from './verify-network.mjs';

assert.ok(process.argv.includes('--restart-services'), 'Cần --restart-services; script sẽ restart backend/Asterisk local.');
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
assert.match(docker('exec', 'kallo-asterisk', 'asterisk', '-rx', 'core show channels count'), /\b0 active channels\b/, 'Hãy kết thúc các cuộc gọi trước khi thử restart.');
const env = { ...parseEnv(fs.readFileSync('.env', 'utf8')), ...process.env };
const api = 'http://127.0.0.1:8081';
async function post(path, body, token) {
  const response = await fetch(`${api}${path}`, { method: 'POST', signal: AbortSignal.timeout(5000),
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`API ${path} HTTP ${response.status}`);
  return response.json();
}
const login = await post('/api/v1/auth/login', { email: env.ADMIN_EMAIL || 'admin@kallo.local', password: env.ADMIN_PASSWORD });
const access = login.token || login.access_token;
assert.ok(access, 'Thiếu access token');
const context = { console: { ...console, log() {}, warn() {}, error() {} }, URL, Date, WebSocket, setTimeout, clearTimeout,
  HTMLElement: class {}, navigator: { onLine: true }, window: { addEventListener() {}, removeEventListener() {} } };
context.globalThis = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync('packages/sdk/dist/voice-sdk.iife.js', 'utf8'), context);
const sdk = new context.KalloVoiceSDK.VoiceSDK({ tokenProvider: () => post('/api/v1/voice-token', { extension: '102' }, access) });
async function waitFor(check, label) {
  for (let i = 0; i < 120; i++) {
    try { if (await check()) return; } catch {}
    await delay(500);
  }
  throw new Error(`Timeout: ${label}`);
}
function amiConnections() {
  return (docker('logs', '--since', '10m', 'kallo-backend').match(/ami connected, requesting channel reconciliation/g) || []).length;
}
function newCall(label) {
  execFileSync(process.execPath, ['scripts/verify-e2e.mjs'], { stdio: 'inherit', timeout: 60000 });
  console.log(`PASS: tạo cuộc gọi mới, ghi âm/CDR sau ${label}.`);
}
try {
  await sdk.register();
  const connected = amiConnections();
  const managers = docker('exec', 'kallo-asterisk', 'asterisk', '-rx', 'manager show connected');
  const row = managers.split('\n').map((line) => line.trim().split(/\s+/)).find((parts) => parts[0] === 'kallo');
  assert.ok(row && /^\d+$/.test(row[4]), 'Không xác định được phiên AMI backend');
  docker('exec', 'kallo-asterisk', 'asterisk', '-rx', `manager kick session ${row[4]}`);
  await waitFor(() => amiConnections() > connected, 'AMI reconnect');
  console.log('PASS: ngắt riêng AMI, backend tự nối lại và yêu cầu snapshot.');
  newCall('AMI reconnect');

  docker('restart', 'kallo-backend');
  await waitFor(async () => (await fetch(`${api}/health`, { signal: AbortSignal.timeout(2000) })).ok, 'backend ready');
  await sdk.unregister(); await sdk.register();
  assert.equal(sdk.getConnectionState(), 'registered');
  console.log('PASS: backend restart, SDK xin token mới và đăng ký lại cùng instance.');
  newCall('backend restart');

  let lost = false;
  const off = sdk.on('connectionState', ({ state }) => { if (state !== 'registered') lost = true; });
  docker('restart', 'kallo-asterisk');
  await waitFor(() => lost && sdk.getConnectionState() === 'registered', 'SDK tự đăng ký lại sau Asterisk restart');
  off();
  console.log('PASS: Asterisk restart, SDK mất Online và tự đăng ký lại.');
  newCall('Asterisk restart');

  // Backend phải hồi phục cả khi lần khởi động đầu không kết nối được AMI.
  let stopped = false;
  try {
    docker('stop', 'kallo-asterisk'); stopped = true;
    docker('restart', 'kallo-backend');
    await waitFor(async () => (await fetch(`${api}/health`, { signal: AbortSignal.timeout(2000) })).ok, 'backend lên khi AMI chưa sẵn sàng');
    docker('start', 'kallo-asterisk'); stopped = false;
    await waitFor(() => sdk.getConnectionState() === 'registered', 'phục hồi sau AMI không có lúc backend khởi động');
    newCall('backend khởi động trước Asterisk');
  } finally { if (stopped) docker('start', 'kallo-asterisk'); }
} finally { await sdk.destroy(); }
