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

test('local không dùng STUN ngoài; server từ xa và TURN cấu hình riêng giữ nguyên', async () => {
  const { VoiceSDK } = await loadSDK();
  for (const host of ['localhost', '127.0.0.1', '[::1]']) {
    const sdk = new VoiceSDK({ server: `ws://${host}:8088/ws`, extension: '101', password: 'test' });
    const config = sdk.getPeerConfig();
    assert.ok(Array.isArray(config.iceServers));
    assert.equal(config.iceServers.length, 0);
  }
  const remote = new VoiceSDK({ server: 'wss://pbx.example/ws', extension: '101', password: 'test' });
  assert.equal(remote.getPeerConfig().iceServers, undefined);
  const servers = [{ urls: 'turn:turn.example:3478', username: 'test', credential: 'test' }];
  const relay = new VoiceSDK({ server: 'ws://localhost/ws', extension: '101', password: 'test',
    iceServers: servers, iceTransportPolicy: 'relay' });
  assert.equal(relay.getPeerConfig().iceServers, servers);
  assert.equal(relay.getPeerConfig().iceTransportPolicy, 'relay');
  const noStun = new VoiceSDK({ server: 'wss://pbx.example/ws', extension: '101', password: 'test', iceServers: [] });
  assert.equal(noStun.getPeerConfig().iceServers.length, 0);
});

// Nạp bundle IIFE vào một sandbox Node (không có DOM thật) để thử logic voice-token.
test('voice-token: TURN từ token được dùng cả trên local, config ứng dụng được ưu tiên', async () => {
  const { VoiceSDK } = await loadSDK();
  const tokenServers = [{ urls: 'turn:token.example:3478', username: 'test', credential: 'test' }];
  const appServers = [{ urls: 'stun:app.example:3478' }];
  const tokenProvider = async () => ({ server: 'ws://localhost:8088/ws', extension: '101',
    password: 'test', domain: 'acme.kallo.local', expires_at: new Date(Date.now() + 3600000).toISOString(),
    ice_servers: tokenServers });
  for (const configured of [undefined, appServers, []]) {
    const sdk = new VoiceSDK({ tokenProvider, ...(configured !== undefined ? { iceServers: configured } : {}) });
    await sdk.refreshToken();
    assert.equal(sdk.getPeerConfig().iceServers, configured ?? tokenServers);
    assert.equal(sdk.sip.domain, 'acme.kallo.local');
  }
});

test('voice-token: làm mới hoặc init lại không giữ TURN cũ khi token mới bỏ cấu hình', async () => {
  const { VoiceSDK } = await loadSDK();
  const token = { server: 'ws://localhost:8088/ws', extension: '101', password: 'test',
    expires_at: new Date(Date.now() + 3600000).toISOString() };
  let ice = [{ urls: 'turn:old.example:3478', username: 'test', credential: 'test' }];
  const sdk = new VoiceSDK({ tokenProvider: async () => ({ ...token, ice_servers: ice }) });
  await sdk.refreshToken();
  assert.equal(sdk.getPeerConfig().iceServers, ice);
  ice = [];
  await sdk.refreshToken();
  assert.equal(sdk.getPeerConfig().iceServers, ice);
  ice = undefined;
  await sdk.refreshToken();
  assert.equal(sdk.getPeerConfig().iceServers.length, 0);
  ice = [{ urls: 'turn:old.example:3478', username: 'test', credential: 'test' }];
  await sdk.refreshToken();
  sdk.init({ server: 'wss://remote.example/ws', extension: '102', password: 'test' });
  assert.equal(sdk.getPeerConfig().iceServers, undefined);
});

async function loadSDK(browserGlobals = {}) {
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
    ...browserGlobals,
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(distFile, 'utf8'), ctx);
  return { VoiceSDK: ctx.KalloVoiceSDK.VoiceSDK, timers };
}

test('chọn TURN UDP/TCP/TLS chỉ giữ URL phù hợp và không sửa token gốc', async () => {
  const { VoiceSDK } = await loadSDK();
  const urls = ['stun:turn.example:3478', 'turn:turn.example:3478', 'turn:turn.example:3478?transport=udp',
    'turn:turn.example:3478?transport=tcp', 'turns:turn.example:5349?transport=tcp'];
  const iceServers = [{ urls, username: 'test', credential: 'test' }];
  const expected = { udp: urls.slice(1, 3), tcp: [urls[3]], tls: [urls[4]] };
  for (const turnTransport of ['udp', 'tcp', 'tls']) {
    const sdk = new VoiceSDK({ server: 'ws://localhost/ws', extension: '102', password: 'test', iceServers,
      iceTransportPolicy: 'relay', turnTransport });
    assert.deepEqual(Array.from(sdk.getPeerConfig().iceServers[0].urls), expected[turnTransport]);
    assert.equal(sdk.getPeerConfig().iceTransportPolicy, 'relay');
  }
  assert.equal(iceServers[0].urls, urls);
  assert.equal(urls.length, 5);
});

test('chọn TURN/TLS khi máy chủ chỉ có TURN/UDP báo lỗi rõ ràng', async () => {
  const { VoiceSDK } = await loadSDK();
  const sdk = new VoiceSDK({ server: 'ws://localhost/ws', extension: '102', password: 'test', turnTransport: 'tls',
    iceTransportPolicy: 'relay', iceServers: [{ urls: 'turn:turn.example:3478?transport=udp', username: 'test', credential: 'test' }] });
  assert.throws(() => sdk.getPeerConfig(), (error) => error.code === 'NETWORK_CONFIG_ERROR' && /TURN\/TLS/.test(error.message));
});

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

test('voice-token trước cuộc gọi: dùng lại token vừa lấy, token cũ thì hỏi lại provider', async () => {
  const { VoiceSDK } = await loadSDK();
  let calls = 0;
  const sdk = new VoiceSDK({
    tokenProvider: async () => {
      calls++;
      return { server: 'ws://pbx/ws', extension: '101', password: `tok${calls}`, expires_at: new Date(Date.now() + 3600_000).toISOString() };
    },
  });
  await sdk.refreshToken();
  await sdk.prepareCallToken();
  assert.equal(calls, 1, 'token vừa lấy dưới 60 giây: không gọi provider');
  sdk.tokenIssuedAt = Date.now() - 120_000;
  await sdk.prepareCallToken();
  assert.equal(calls, 2, 'token đã lấy lâu: hỏi lại vì mật khẩu có thể đã đổi');
  assert.equal(sdk.sip.password, 'tok2');
});

test('voice-token trước cuộc gọi: provider lỗi nhưng token còn hạn thì vẫn gọi, không báo lỗi lên UI', async () => {
  const { VoiceSDK } = await loadSDK();
  let fail = false;
  const sdk = new VoiceSDK({
    tokenProvider: async () => {
      if (fail) throw new Error('HTTP 502');
      return { server: 'ws://pbx/ws', extension: '101', password: 'tok', expires_at: new Date(Date.now() + 3600_000).toISOString() };
    },
  });
  await sdk.refreshToken();
  const errors = [], diagnostics = [];
  sdk.on('error', (e) => errors.push(e));
  sdk.on('diagnostic', (d) => diagnostics.push(d.event));
  fail = true;
  sdk.tokenIssuedAt = Date.now() - 120_000;
  await sdk.prepareCallToken();
  assert.equal(errors.length, 0);
  assert.ok(diagnostics.includes('token.refresh_failed_reused'));
  assert.equal(sdk.sip.password, 'tok');
});

test('voice-token trước cuộc gọi: token sắp hết hạn mà provider lỗi thì cuộc gọi hỏng và báo TOKEN_ERROR', async () => {
  const { VoiceSDK } = await loadSDK();
  let fail = false;
  const sdk = new VoiceSDK({
    tokenProvider: async () => {
      if (fail) throw new Error('HTTP 502');
      return { server: 'ws://pbx/ws', extension: '101', password: 'tok', expires_at: new Date(Date.now() + 30_000).toISOString() };
    },
  });
  await sdk.refreshToken();
  const errors = [];
  sdk.on('error', (e) => errors.push(e.code));
  fail = true;
  await assert.rejects(() => sdk.prepareCallToken(), /HTTP 502/);
  assert.deepEqual(errors, ['TOKEN_ERROR']);
});

test('mật khẩu cố định: chuẩn bị cuộc gọi không đụng tới provider', async () => {
  const { VoiceSDK } = await loadSDK();
  const sdk = new VoiceSDK({ server: 'ws://pbx/ws', extension: '101', password: 'x' });
  await sdk.prepareCallToken();
});

test('thu thoại giữ chống vọng và không ép độ trễ của thiết bị', async () => {
  const { VoiceSDK } = await loadSDK();
  const { constraints } = new VoiceSDK().getSDHOptions();
  assert.equal(constraints.video, false);
  assert.equal(constraints.audio.channelCount.ideal, 1);
  assert.equal('latency' in constraints.audio, false);
  assert.equal(constraints.audio.echoCancellation.ideal, true);
  for (const constraint of Object.values(constraints.audio)) {
    assert.equal('exact' in constraint, false);
    assert.equal('min' in constraint, false);
    assert.equal('max' in constraint, false);
  }
});

test('echo 600 không tự khuếch đại mic, cuộc gọi thường giữ AGC', async () => {
  const { VoiceSDK } = await loadSDK();
  const sdk = new VoiceSDK();
  assert.equal(sdk.getSDHOptions('600').constraints.audio.autoGainControl.ideal, false);
  assert.equal(sdk.getSDHOptions('102').constraints.audio.autoGainControl.ideal, true);
  sdk.callInfo = { direction: 'outbound', remoteNumber: '600' };
  assert.equal(sdk.getSDHOptions().constraints.audio.autoGainControl.ideal, false);
  sdk.callInfo = { direction: 'inbound', remoteNumber: '600' };
  assert.equal(sdk.getSDHOptions().constraints.audio.autoGainControl.ideal, true);
});

test('echo giảm âm lượng, giữ đệm tự thích nghi và khôi phục âm lượng cho cuộc gọi sau', async () => {
  const tracks = [];
  const audio = { autoplay: false, style: {}, play: async () => {}, pause() {}, remove() {} };
  const { VoiceSDK } = await loadSDK({
    MediaStream: class {
      items = [];
      addTrack(track) { tracks.push(track); this.items.push(track); }
      getTracks() { return this.items; }
      removeTrack(track) { this.items = this.items.filter((item) => item !== track); }
    },
    document: { createElement: () => audio, body: { appendChild() {} } },
  });
  const sdk = new VoiceSDK();
  const voice = { track: { kind: 'audio' }, jitterBufferTarget: null };
  const video = { track: { kind: 'video' }, jitterBufferTarget: null };
  const session = { id: 'call-audio', sessionDescriptionHandler: { peerConnection: {
    getReceivers: () => [voice, video],
  } } };
  sdk.media.begin(session.id);
  sdk.callInfo = { direction: 'outbound', remoteNumber: '102' };
  sdk.attachRemoteAudio(session);
  assert.equal(voice.jitterBufferTarget, null);
  assert.equal(audio.volume, 1);
  sdk.callInfo.remoteNumber = '600';
  sdk.attachRemoteAudio(session);
  assert.equal(voice.jitterBufferTarget, null);
  assert.equal(audio.volume, 0.35);
  sdk.callInfo.remoteNumber = '102';
  sdk.attachRemoteAudio(session);
  assert.equal(audio.volume, 1);
  assert.equal(video.jitterBufferTarget, null);
  assert.ok(tracks.every((track) => track.kind === 'audio'));
  assert.ok(audio.srcObject);
  sdk.cleanupSession();
  assert.equal(audio.srcObject, null);
});

test('vẫn phát echo khi trình duyệt thiếu hoặc không cho ghi bộ đệm', async () => {
  let played = 0;
  const tracks = [];
  const { VoiceSDK } = await loadSDK({
    MediaStream: class {
      items = [];
      addTrack(track) { tracks.push(track); this.items.push(track); }
      getTracks() { return this.items; }
      removeTrack(track) { this.items = this.items.filter((item) => item !== track); }
    },
    document: {
      createElement: () => ({ style: {}, play: async () => { played++; } }),
      body: { appendChild() {} },
    },
  });
  const sdk = new VoiceSDK();
  sdk.callInfo = { direction: 'outbound', remoteNumber: '600' };
  const unsupported = { track: { kind: 'audio' } };
  const readonly = { track: { kind: 'audio' },
    get jitterBufferTarget() { return null; },
    set jitterBufferTarget(_) { throw new Error('unsupported'); },
  };
  sdk.media.begin('call-audio');
  sdk.attachRemoteAudio({ id: 'call-audio', sessionDescriptionHandler: { peerConnection: {
    getReceivers: () => [unsupported, readonly],
  } } });
  assert.equal(tracks.length, 2);
  assert.equal(played, 1);
  assert.equal('jitterBufferTarget' in unsupported, false);
});

test('voice-token: token đã hết hạn chờ 30 giây để tránh lặp gấp, lỗi provider phát TOKEN_ERROR', async () => {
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
