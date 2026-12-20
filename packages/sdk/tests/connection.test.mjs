import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const bundle = fs.readFileSync(new URL('../dist/voice-sdk.iife.js', import.meta.url), 'utf8');
const credentials = { server: 'ws://localhost:8088/ws', extension: '101', password: 'test' };
const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};

test('cấu hình relay thiếu TURN dừng trước SIP và không lặp reconnect', async () => {
  const h = harness({ ...credentials, iceTransportPolicy: 'relay' });
  await assert.rejects(h.sdk.register(), { code: 'NETWORK_CONFIG_ERROR' });
  assert.equal(h.agents.length, 0);
  assert.equal(h.sdk.getConnectionState(), 'error');
  assert.equal(h.timers.size, 0);
  assert.ok(h.events.some((event) => event.code === 'NETWORK_CONFIG_ERROR'));
});

test('trang ở xa từ chối SIP/TURN loopback và WS không an toàn', async () => {
  for (const config of [credentials, { ...credentials, server: 'ws://pbx.example.org/sip' },
    { ...credentials, server: 'wss://pbx.example.org/sip', iceServers: [{ urls: 'turn:localhost:3478', username: 'test', credential: 'test' }] }]) {
    const h = harness(config);
    h.context.location = { protocol: 'https:', hostname: 'pbx.example.org' };
    await assert.rejects(h.sdk.register(), { code: 'NETWORK_CONFIG_ERROR' });
    assert.equal(h.agents.length, 0);
  }
});

test('token public hợp lệ truyền TURN và chính sách relay tới SIP.js', async () => {
  const servers = [{ urls: ['turn:turn.example.org:3478?transport=tcp', 'turns:turn.example.org:5349?transport=tcp'], username: 'test', credential: 'test' }];
  const h = harness({ tokenProvider: async () => ({ ...credentials, server: 'wss://pbx.example.org/sip', ice_servers: servers, expires_at: new Date(Date.now() + 3600000).toISOString() }), iceTransportPolicy: 'relay' });
  h.context.location = { protocol: 'https:', hostname: 'pbx.example.org' };
  await h.sdk.register();
  const config = h.agents[0].options.sessionDescriptionHandlerFactoryOptions.peerConnectionConfiguration;
  assert.equal(config.iceServers, servers);
  assert.equal(config.iceTransportPolicy, 'relay');
  await h.sdk.unregister();
});

// Chạy SDK thật từ bundle; chỉ thay biên SIP/network và đồng hồ để tái hiện race có kiểm soát.
function harness(config = credentials) {
  const timers = new Map();
  const listeners = new Map();
  let timerId = 0;
  const context = {
    console, URL, Date, HTMLElement: class {}, navigator: { onLine: true },
    window: {
      addEventListener(name, fn) { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(fn); },
      removeEventListener(name, fn) { listeners.get(name)?.delete(fn); },
    },
    setTimeout(fn, ms) { const id = ++timerId; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
  };
  context.globalThis = context;
  vm.createContext(context);
  vm.runInContext(bundle, context);
  const sdk = new context.KalloVoiceSDK.VoiceSDK(config);
  const agents = [], registerers = [], requests = [];
  const behavior = { register: 'accept', reconnect: undefined, start: undefined };
  const events = [];
  for (const name of ['connectionState', 'registered', 'unregistered', 'connectionLost', 'reconnected', 'error']) {
    sdk.on(name, (payload) => events.push({ name, ...payload }));
  }
  sdk.createUserAgent = (options) => {
    const ua = {
      options, state: 'Stopped', connected: false, reconnects: 0, stops: 0, internalDisconnects: 0,
      configuration: { authorizationPassword: options.authorizationPassword },
      transport: {},
      isConnected() { return this.connected; },
      async start() { if (behavior.start) await behavior.start(); this.connected = true; this.state = 'Started'; },
      async reconnect() { this.reconnects++; if (behavior.reconnect) await behavior.reconnect(); this.connected = true; },
      async stop() {
        this.stops++; this.connected = false; this.state = 'Stopped';
        for (const registerer of registerers.filter((r) => r.ua === this)) registerer.transition('Terminated');
        this.transport.onDisconnect?.();
      },
    };
    ua.transport.onDisconnect = () => { ua.internalDisconnects++; };
    agents.push(ua);
    return ua;
  };
  sdk.createRegisterer = (ua) => {
    const stateListeners = [];
    const registerer = {
      ua, state: 'Initial', stateChange: { addListener(fn) { stateListeners.push(fn); } },
      transition(state) { this.state = state; for (const fn of stateListeners) fn(state); },
      register(options) {
        const request = {
          accept: () => { this.transition('Registered'); options.requestDelegate.onAccept(); },
          reject: (code) => { this.transition('Unregistered'); options.requestDelegate.onReject({ message: { statusCode: code } }); },
        };
        requests.push(request);
        Promise.resolve().then(() => {
          if (behavior.register === 'accept') request.accept();
          else if (typeof behavior.register === 'number') request.reject(behavior.register);
          else if (typeof behavior.register === 'function') behavior.register(request);
        });
        return Promise.resolve();
      },
    };
    registerers.push(registerer);
    return registerer;
  };
  return {
    sdk, timers, listeners, agents, registerers, requests, behavior, events, context,
    async timer(ms) {
      const entry = [...timers].find(([, timer]) => timer.ms === ms);
      assert.ok(entry, `không tìm thấy timer ${ms}ms; đang có ${[...timers.values()].map((t) => t.ms)}`);
      timers.delete(entry[0]);
      await entry[1].fn();
      await flush();
    },
    lose(error = undefined) { const ua = agents.at(-1); ua.connected = false; ua.transport.onDisconnect(error); },
    network(name) { context.navigator.onLine = name !== 'offline'; for (const fn of listeners.get(name) || []) fn(); },
  };
}

function fakeActive(h, state = 'Established') {
  const listeners = [];
  const session = { id: 'outage-call', state, disposed: 0,
    stateChange: { addListener(fn) { listeners.push(fn); } },
    async dispose() { this.disposed++; }, sessionDescriptionHandler: { close() {} } };
  h.sdk.session = session;
  h.sdk.callInfo = { id: session.id, remoteNumber: '102', direction: 'outbound', state: state === 'Established' ? 'active' : 'ringing', muted: false, held: false };
  h.sdk.bindSession(session);
  h.sdk.on('callEnded', (info) => h.events.push({ name: 'callEnded', ...info }));
  return session;
}

test('mất SIP ngắn giữ phiên; chỉ phục hồi Online sau REGISTER 200', async () => {
  const h = harness(); await h.sdk.register();
  const session = fakeActive(h);
  h.lose(); assert.notEqual(h.sdk.getConnectionState(), 'registered');
  assert.ok([...h.timers.values()].some((timer) => timer.ms === 30000));
  h.behavior.register = 'manual';
  const recovery = h.timer(1000); await flush();
  assert.notEqual(h.sdk.getConnectionState(), 'registered');
  h.requests.at(-1).accept(); await recovery;
  assert.equal(h.sdk.getState().id, session.id);
  assert.equal(h.events.filter((e) => e.name === 'callEnded').length, 0);
  assert.equal(h.sdk.callRecoveryTimer, null);
  await h.sdk.unregister();
});

test('mất kết nối dài kết thúc một lần, không kéo dài deadline khi lặp offline', async () => {
  const h = harness(); await h.sdk.register(); const session = fakeActive(h);
  h.network('offline'); const timer = h.sdk.callRecoveryTimer;
  h.network('offline'); assert.equal(h.sdk.callRecoveryTimer, timer);
  await h.timer(30000);
  assert.equal(h.sdk.getState(), null); assert.equal(session.disposed, 1);
  assert.equal(h.events.filter((e) => e.name === 'callEnded').length, 1);
  assert.ok(h.events.some((e) => e.code === 'CALL_CONNECTION_LOST'));
  assert.notEqual(h.sdk.getConnectionState(), 'registered');
  h.network('online'); await h.timer(100);
  assert.equal(h.sdk.getConnectionState(), 'registered');
  assert.equal(h.sdk.getState(), null);
  await h.sdk.unregister();
});

test('mất mạng khi đổ chuông có giới hạn 10 giây; cúp chủ động hủy recovery', async () => {
  const h = harness(); await h.sdk.register(); fakeActive(h, 'Establishing');
  h.lose(); await h.timer(10000); assert.equal(h.sdk.getState(), null);
  await h.sdk.unregister();
  assert.equal(h.timers.size, 0);
});

test('SIP phục hồi không xóa lỗi media; không kết thúc phiên mới bằng timer cũ', async () => {
  const h = harness(); await h.sdk.register(); const session = fakeActive(h);
  h.sdk.emitter.emit('mediaState', { callId: session.id, connection: 'disconnected' });
  h.lose(); await h.timer(1000);
  assert.equal(h.sdk.getConnectionState(), 'registered');
  assert.notEqual(h.sdk.callRecoveryTimer, null);
  h.sdk.emitter.emit('mediaState', { callId: session.id, connection: 'connected' });
  assert.equal(h.sdk.callRecoveryTimer, null);
  assert.equal(h.sdk.getState().id, session.id);
  await h.sdk.unregister(); assert.equal(h.timers.size, 0);
});

test('đăng ký đồng thời dùng cùng một phiên và chỉ online sau SIP 200', async () => {
  const h = harness();
  h.behavior.register = 'manual';
  const first = h.sdk.register();
  assert.equal(h.sdk.register(), first);
  await flush();
  assert.equal(h.agents.length, 1);
  assert.equal(h.requests.length, 1);
  assert.equal(h.sdk.getConnectionState(), 'connecting');
  await assert.rejects(h.sdk.call('102'), /chưa sẵn sàng/);
  h.requests[0].accept();
  await first;
  assert.equal(h.sdk.getConnectionState(), 'registered');
  await h.sdk.register();
  assert.equal(h.agents.length, 1);
  assert.equal(h.events.filter((e) => e.name === 'registered').length, 1);
  await h.sdk.unregister();
});

test('20 vòng kết nối/ngắt dọn UA, timer và listener; đổi máy nhánh không để phiên cũ', async () => {
  const h = harness();
  for (let i = 0; i < 20; i++) {
    h.sdk.init({ ...credentials, extension: i % 2 ? '102' : '101' });
    await h.sdk.register();
    assert.equal(h.sdk.getConnectionState(), 'registered');
    assert.equal(h.listeners.get('online').size, 1);
    await h.sdk.unregister();
    assert.equal(h.sdk.getConnectionState(), 'idle');
    assert.equal(h.timers.size, 0);
    assert.equal(h.listeners.get('online').size, 0);
    assert.equal(h.listeners.get('offline').size, 0);
  }
  assert.equal(h.agents.length, 20);
  assert.ok(h.agents.every((ua) => ua.stops === 1));
});

test('socket đóng không kèm Error vẫn offline, giữ callback SIP.js và không báo nối lại trước SIP 200', async () => {
  const h = harness();
  await h.sdk.register();
  h.lose();
  assert.equal(h.agents[0].internalDisconnects, 1);
  assert.equal(h.sdk.getConnectionState(), 'reconnecting');
  h.behavior.register = 'manual';
  await h.timer(1000);
  assert.equal(h.agents[0].reconnects, 1);
  assert.equal(h.events.some((e) => e.name === 'reconnected'), false);
  h.requests.at(-1).accept();
  await flush();
  assert.equal(h.sdk.getConnectionState(), 'registered');
  assert.equal(h.events.filter((e) => e.name === 'reconnected').length, 1);
  await h.sdk.unregister();
});

test('ngắt chủ động hủy backoff, online event không được đăng ký lại', async () => {
  const h = harness();
  await h.sdk.register();
  h.lose();
  assert.equal(h.timers.size, 1);
  await h.sdk.unregister();
  h.network('online');
  await flush();
  assert.equal(h.timers.size, 0);
  assert.equal(h.agents[0].reconnects, 0);
  assert.equal(h.sdk.getConnectionState(), 'idle');
});

test('hủy trong lúc chờ token bỏ phản hồi muộn và không tạo UA', async () => {
  const token = deferred();
  const h = harness({ tokenProvider: () => token.promise });
  const pending = h.sdk.register();
  const rejected = assert.rejects(pending, /đã được hủy/);
  await flush();
  await h.sdk.unregister();
  await rejected;
  token.resolve({ ...credentials, expires_at: new Date(Date.now() + 3600000).toISOString() });
  await flush();
  assert.equal(h.agents.length, 0);
  assert.equal(h.timers.size, 0);
  assert.equal(h.sdk.getConnectionState(), 'idle');
  assert.equal(h.events.some((e) => e.name === 'registered'), false);
});

test('REGISTER 200 của phiên cũ không làm online lại sau khi đã ngắt', async () => {
  const h = harness();
  h.behavior.register = 'manual';
  const pending = h.sdk.register();
  const rejected = assert.rejects(pending, /đã được hủy/);
  await flush();
  await h.sdk.unregister();
  h.requests[0].accept();
  await rejected;
  assert.equal(h.sdk.getConnectionState(), 'idle');
  assert.equal(h.events.some((e) => e.name === 'registered'), false);
  assert.equal(h.timers.size, 0);
});

test('mật khẩu sai dừng retry và hiện AUTH_FAILED', async () => {
  const h = harness();
  h.behavior.register = 403;
  await assert.rejects(h.sdk.register(), /403/);
  assert.equal(h.sdk.getConnectionState(), 'error');
  assert.equal(h.events.filter((e) => e.name === 'error').at(-1).code, 'AUTH_FAILED');
  assert.equal(h.timers.size, 0);
  await h.sdk.unregister();
});

test('token bị thay bởi tab khác: xin lại một lần rồi đăng ký thành công', async () => {
  let tokens = 0, attempts = 0;
  const h = harness({ tokenProvider: async () => ({ ...credentials, password: `token-${++tokens}`,
    expires_at: new Date(Date.now() + 3600000).toISOString() }) });
  h.behavior.register = (request) => { if (++attempts === 1) request.reject(403); else request.accept(); };
  await h.sdk.register();
  assert.equal(tokens, 2);
  assert.equal(attempts, 2);
  assert.equal(h.agents[0].configuration.authorizationPassword, 'token-2');
  assert.equal(h.sdk.getConnectionState(), 'registered');
  await h.sdk.unregister();
});

test('token vẫn bị từ chối ở lần thứ hai: không lặp vô hạn', async () => {
  let tokens = 0;
  const h = harness({ tokenProvider: async () => ({ ...credentials, password: `token-${++tokens}`,
    expires_at: new Date(Date.now() + 3600000).toISOString() }) });
  h.behavior.register = 401;
  await assert.rejects(h.sdk.register(), /401/);
  assert.equal(tokens, 2);
  assert.equal(h.requests.length, 2);
  assert.equal(h.timers.size, 0);
  assert.equal(h.sdk.getConnectionState(), 'error');
  await h.sdk.unregister();
});

test('autoReconnect=false vẫn báo mất kết nối và chặn gọi', async () => {
  const h = harness({ ...credentials, autoReconnect: false });
  await h.sdk.register();
  h.lose();
  assert.equal(h.sdk.getConnectionState(), 'disconnected');
  assert.equal(h.timers.size, 0);
  await assert.rejects(h.sdk.call('102'), /chưa sẵn sàng/);
  await h.sdk.unregister();
});

test('offline không thử kết nối mạng; online rút ngắn backoff và không tạo UA mới', async () => {
  const h = harness();
  await h.sdk.register();
  h.network('offline');
  await h.timer(1000);
  assert.equal(h.agents[0].reconnects, 0);
  h.network('online');
  await h.timer(100);
  assert.equal(h.sdk.getConnectionState(), 'registered');
  assert.equal(h.agents.length, 1);
  await h.sdk.unregister();
});

test('đăng ký tự động hết hạn chuyển offline và khôi phục', async () => {
  const h = harness();
  await h.sdk.register();
  h.registerers[0].transition('Unregistered');
  assert.equal(h.sdk.getConnectionState(), 'reconnecting');
  await h.timer(1000);
  assert.equal(h.sdk.getConnectionState(), 'registered');
  await h.sdk.unregister();
});

test('REGISTER không phản hồi có timeout, không treo mãi ở connecting', async () => {
  const h = harness({ ...credentials, autoReconnect: false });
  h.behavior.register = 'manual';
  const pending = h.sdk.register();
  const rejected = assert.rejects(pending, /30 giây/);
  await flush();
  await h.timer(30000);
  await rejected;
  assert.equal(h.sdk.getConnectionState(), 'error');
  await h.sdk.unregister();
});

test('destroy hủy tài nguyên và không cho dùng lại SDK đã hủy', async () => {
  const h = harness();
  await h.sdk.register();
  assert.throws(() => h.sdk.init(credentials), /ngắt kết nối/);
  await h.sdk.destroy();
  assert.equal(h.timers.size, 0);
  assert.equal(h.listeners.get('online').size, 0);
  await assert.rejects(h.sdk.register(), /đã bị hủy/);
  assert.throws(() => h.sdk.init(credentials), /đã bị hủy/);
});

test('ngắt lúc đang reconnect: phản hồi muộn không đăng ký hoặc báo online lại', async () => {
  const h = harness();
  await h.sdk.register();
  const reconnecting = deferred();
  h.behavior.reconnect = () => reconnecting.promise;
  h.lose();
  await h.timer(1000);
  await h.sdk.unregister();
  reconnecting.resolve();
  await flush();
  assert.equal(h.sdk.getConnectionState(), 'idle');
  assert.equal(h.requests.length, 1);
  assert.equal(h.agents[0].connected, false);
  assert.equal(h.events.some((e) => e.name === 'reconnected'), false);
  assert.equal(h.timers.size, 0);
});

test('reconnect lỗi dùng backoff, các online event không tạo yêu cầu đồng thời', async () => {
  const h = harness();
  await h.sdk.register();
  let failures = 0;
  h.behavior.reconnect = async () => { if (++failures === 1) throw new Error('network unavailable'); };
  h.lose();
  await h.timer(1000);
  assert.equal(h.sdk.getConnectionState(), 'reconnecting');
  assert.ok([...h.timers.values()].some((t) => t.ms === 2000));
  h.network('online');
  h.network('online');
  await h.timer(100);
  assert.equal(h.agents[0].reconnects, 2);
  assert.equal(h.sdk.getConnectionState(), 'registered');
  assert.equal(h.timers.size, 0);
  await h.sdk.unregister();
});

test('làm mới token chờ phản hồi SIP; unregister dọn cả timer làm mới', async () => {
  let tokens = 0;
  const h = harness({ tokenProvider: async () => ({ ...credentials, password: `token-${++tokens}`,
    expires_at: new Date(Date.now() + 10000).toISOString() }) });
  await h.sdk.register();
  const connected = deferred();
  h.behavior.register = (request) => { request.accept(); connected.resolve(); };
  const refreshDelay = [...h.timers.values()][0].ms;
  assert.ok(refreshDelay > 7000 && refreshDelay <= 8000);
  await h.timer(refreshDelay);
  await connected.promise;
  assert.equal(tokens, 2);
  assert.equal(h.requests.length, 2);
  assert.equal(h.sdk.getConnectionState(), 'registered');
  await h.sdk.unregister();
  assert.equal(h.timers.size, 0);
});

test('token dùng chung còn dưới 30 giây vẫn được làm mới trước khi hết hạn', async () => {
  const h = harness({ tokenProvider: async () => ({ ...credentials,
    expires_at: new Date(Date.now() + 20000).toISOString() }) });
  await h.sdk.register();
  const delay = [...h.timers.values()][0].ms;
  assert.ok(delay > 15000 && delay <= 16000, `không được chờ tới sau hạn token: ${delay}ms`);
  await h.sdk.unregister();
});

test('reconnect xin lại token hiện tại sau khi backend thu hồi token cũ', async () => {
  let tokens = 0;
  const h = harness({ tokenProvider: async () => ({ ...credentials, password: `token-${++tokens}`,
    expires_at: new Date(Date.now() + 3600000).toISOString() }) });
  await h.sdk.register();
  h.lose();
  await h.timer(1000);
  assert.equal(tokens, 2);
  assert.equal(h.agents[0].configuration.authorizationPassword, 'token-2');
  assert.equal(h.sdk.getConnectionState(), 'registered');
  await h.sdk.unregister();
});
