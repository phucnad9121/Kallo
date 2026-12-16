import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const distFile = path.resolve(import.meta.dirname, '..', 'dist', 'voice-sdk.iife.js');

test('IIFE bundle tồn tại và xuất KalloVoiceSDK', () => {
  assert.equal(fs.existsSync(distFile), true, 'thiếu dist/voice-sdk.iife.js (hãy chạy npm run build)');
  const code = fs.readFileSync(distFile, 'utf8');
  assert.ok(code.includes('KalloVoiceSDK'), 'bundle phải export KalloVoiceSDK');
  assert.ok(code.includes('voice-widget'), 'bundle phải đăng ký custom element voice-widget');
});

// Nạp bundle IIFE vào một sandbox Node (không có DOM thật) để thử logic voice-token.
async function loadSDK() {
  const vm = await import('node:vm');
  const timers = [];
  const ctx = {
    console,
    URL,
    Date,
    HTMLElement: class {},
    // Ghi lại hẹn giờ thay vì chạy thật, để kiểm tra thời điểm làm mới token.
    setTimeout: (fn, ms) => (timers.push({ fn, ms }), timers.length),
    clearTimeout: () => undefined,
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(distFile, 'utf8'), ctx);
  return { VoiceSDK: ctx.KalloVoiceSDK.VoiceSDK, timers };
}

test('voice-token: lấy token, cập nhật thông tin SIP và hẹn làm mới ở 80% thời hạn', async () => {
  const { VoiceSDK, timers } = await loadSDK();
  let calls = 0;
  const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const sdk = new VoiceSDK({
    tokenProvider: async () => {
      calls++;
      return { server: 'ws://pbx/ws', extension: '101', password: `tok${calls}`, expires_at: expires };
    },
  });
  const creds = await sdk.refreshToken();
  assert.equal(calls, 1);
  assert.deepEqual({ ...creds }, { server: 'ws://pbx/ws', extension: '101', password: 'tok1' });
  assert.equal(timers.length, 1);
  const ms = timers[0].ms;
  assert.ok(ms > 47 * 60_000 && ms <= 48 * 60_000, `làm mới sau ~48 phút, nhận ${ms}ms`);
});

test('voice-token: token sắp hết hạn vẫn hẹn tối thiểu 30 giây, lỗi provider phát sự kiện TOKEN_ERROR', async () => {
  const { VoiceSDK, timers } = await loadSDK();
  const sdk = new VoiceSDK({
    tokenProvider: async () => ({ server: 'ws://pbx/ws', extension: '101', password: 'x', expires_at: new Date().toISOString() }),
  });
  await sdk.refreshToken();
  assert.equal(timers[0].ms, 30_000);

  const failing = new VoiceSDK({ tokenProvider: async () => { throw new Error('HTTP 403'); } });
  const errors = [];
  failing.on('error', (e) => errors.push(e));
  await assert.rejects(() => failing.refreshToken());
  assert.equal(errors[0]?.code, 'TOKEN_ERROR');
  assert.match(errors[0].message, /HTTP 403/);
});

test('mật khẩu cố định: không gọi provider, dùng đúng thông tin đã truyền', async () => {
  const { VoiceSDK } = await loadSDK();
  const sdk = new VoiceSDK({ server: 'ws://pbx/ws', extension: '102', password: 'codinh' });
  assert.deepEqual({ ...sdk.sip }, { server: 'ws://pbx/ws', extension: '102', password: 'codinh' });
  await assert.rejects(() => sdk.refreshToken(), /không dùng voice-token/);
});
