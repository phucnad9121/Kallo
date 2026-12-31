import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmDriver, tokenFromCredentials, registerCrmDriver } from '../dist/esm/crm.js';

// SDK giả theo API công khai: ghi lại lời gọi, phát sự kiện bằng tay.
function fakeSdk() {
  const listeners = {};
  const calls = [];
  let state = null;
  const sdk = {
    calls,
    config: null,
    init(config) { this.config = config; },
    async register() { calls.push('register'); await this.config.tokenProvider(); },
    on(event, fn) { (listeners[event] ||= []).push(fn); return () => {}; },
    emit(event, payload) { (listeners[event] || []).forEach((fn) => fn(payload)); },
    setState(next) { state = next; },
    getState: () => state,
    call(number) {
      calls.push('call:' + number);
      state = { id: 's1', sipCallId: 'abc@host', remoteNumber: number, direction: 'outbound', state: 'connecting', muted: false, held: false };
      return Promise.resolve();
    },
    answer: async () => calls.push('answer'),
    hangup: async () => calls.push('hangup'),
    hold: async () => { calls.push('hold'); state = { ...state, held: true }; },
    unhold: async () => { calls.push('unhold'); state = { ...state, held: false }; },
    mute() { calls.push('mute'); state = { ...state, muted: true }; },
    unmute() { calls.push('unmute'); state = { ...state, muted: false }; },
    sendDTMF: (tone) => calls.push('dtmf:' + tone),
    blindTransfer: async (target) => calls.push('transfer:' + target),
  };
  return sdk;
}

const creds = (over = {}) => ({
  enabled: true, sipUser: '121', sipPassword: 'p1', sipRealm: 'acme.kallo.local', sipServer: 'wss://pbx.example.com/ws',
  expiresAt: '2026-12-24T10:00:00Z', iceServers: [{ urls: 'turn:pbx.example.com:3478' }], refresh: async () => creds({ sipPassword: 'p2' }), ...over,
});

const events = () => {
  const log = [];
  const on = Object.fromEntries(['status', 'dialing', 'ringing', 'accepted', 'ended', 'consult']
    .map((name) => [name, (arg) => log.push([name, arg])]));
  return { log, on };
};

test('chuyển credentials của CRM thành voice-token', () => {
  assert.deepEqual(tokenFromCredentials(creds()), {
    server: 'wss://pbx.example.com/ws', extension: '121', password: 'p1', expires_at: '2026-12-24T10:00:00Z',
    domain: 'acme.kallo.local', ice_servers: [{ urls: 'turn:pbx.example.com:3478' }],
  });
  assert.throws(() => tokenFromCredentials(creds({ sipServer: undefined })), /softphone_credentials_incomplete/);
});

test('token đầu lấy từ credentials, các lần sau gọi refresh()', async () => {
  const sdk = fakeSdk();
  const driver = createCrmDriver(() => sdk);
  assert.equal(await driver.start(creds(), events().on), true);
  assert.equal((await sdk.config.tokenProvider()).password, 'p2');
});

test('refresh trả enabled=false thì báo lỗi kèm lý do', async () => {
  const sdk = fakeSdk();
  const driver = createCrmDriver(() => sdk);
  await driver.start(creds({ refresh: async () => ({ enabled: false, reason: 'no_extension' }) }), events().on);
  await assert.rejects(sdk.config.tokenProvider(), /softphone_no_extension/);
});

test('gọi ra: dialing ngay, accepted khi nghe máy, ended khi cúp; mô tả dùng SIP Call-ID', async () => {
  const sdk = fakeSdk();
  const driver = createCrmDriver(() => sdk);
  const { log, on } = events();
  await driver.start(creds(), on);

  driver.dial('0901234567');
  const [, handle] = log.find(([name]) => name === 'dialing');
  assert.deepEqual(driver.describe(handle), {
    key: 's1', id: 'abc@host', direction: 'outbound', phone: '0901234567', line: '', muted: false, held: false, connected: false,
  });

  sdk.emit('callStarted', { ...sdk.getState(), state: 'active' });
  const [, accepted] = log.find(([name]) => name === 'accepted');
  assert.equal(accepted, handle, 'engine dùng handle làm khóa nên phải giữ nguyên đối tượng');
  assert.equal(driver.describe(accepted).connected, true);

  await driver.toggleMute(handle);
  await driver.toggleHold(handle);
  assert.equal(driver.describe(handle).muted, true);
  assert.equal(driver.describe(handle).held, true);

  sdk.emit('callEnded', { ...sdk.getState(), state: 'ended' });
  assert.equal(log.at(-1)[0], 'ended');
});

test('cuộc gọi đến, trạng thái đăng ký và chuyển máy', async () => {
  const sdk = fakeSdk();
  const driver = createCrmDriver(() => sdk);
  const { log, on } = events();
  await driver.start(creds(), on);

  sdk.emit('connectionState', { state: 'reconnecting', extension: '121' });
  sdk.emit('connectionState', { state: 'registered', extension: '121' });
  sdk.emit('connectionState', { state: 'error', extension: '121' });
  assert.deepEqual(log.filter(([n]) => n === 'status').map(([, s]) => s), ['connecting', 'ready', 'offline']);

  sdk.emit('incomingCall', { id: 'in1', remoteNumber: '0281', direction: 'inbound', state: 'ringing', muted: false, held: false });
  const [, handle] = log.find(([name]) => name === 'ringing');
  assert.equal(driver.describe(handle).direction, 'inbound');
  await driver.answer(handle);
  driver.dtmf(handle, 5);
  // Chuyển có hỏi ý chưa hỗ trợ: thực hiện như chuyển thẳng.
  await driver.transfer(handle, '122', true);
  assert.deepEqual(sdk.calls.slice(-3), ['answer', 'dtmf:5', 'transfer:122']);
});

test('đăng ký driver vào window.CrmSoftphoneDrivers', () => {
  globalThis.window = {};
  const driver = registerCrmDriver('kallo', createCrmDriver(() => fakeSdk()));
  assert.equal(globalThis.window.CrmSoftphoneDrivers.kallo, driver);
  delete globalThis.window;
});

test('chuyển lỗi SDK sang CRM, bỏ qua nếu CRM không nghe', async () => {
  const sdk = fakeSdk();
  const { log, on } = events();
  await createCrmDriver(() => sdk).start(creds(), { ...on, error: (m) => log.push(['error', m]) });
  sdk.emit('error', { code: 'MIC_TIMEOUT', message: 'Trình duyệt chưa cấp micro.' });
  assert.deepEqual(log.filter(([n]) => n === 'error'), [['error', 'Trình duyệt chưa cấp micro.']]);

  const quiet = fakeSdk();
  await createCrmDriver(() => quiet).start(creds(), events().on);
  assert.doesNotThrow(() => quiet.emit('error', { code: 'X', message: 'x' }));
});
