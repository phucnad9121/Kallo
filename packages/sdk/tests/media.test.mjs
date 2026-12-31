import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const bundle = fs.readFileSync(new URL('../dist/voice-sdk.iife.js', import.meta.url), 'utf8');
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
const error = (name) => Object.assign(new Error(name), { name });
const deferred = () => { let resolve; const promise = new Promise((done) => { resolve = done; }); return { promise, resolve }; };

class Track extends EventTarget {
  kind = 'audio'; readyState = 'live'; enabled = true; stops = 0;
  stop() { this.readyState = 'ended'; this.stops++; }
  unplug() { this.readyState = 'ended'; this.dispatchEvent(new Event('ended')); }
}
class Stream extends EventTarget {
  constructor(tracks = []) { super(); this.items = [...tracks]; }
  getTracks() { return [...this.items]; }
  getAudioTracks() { return this.items.filter((track) => track.kind === 'audio'); }
  getVideoTracks() { return this.items.filter((track) => track.kind === 'video'); }
  addTrack(track) { if (!this.items.includes(track)) this.items.push(track); }
  removeTrack(track) { this.items = this.items.filter((item) => item !== track); }
}
class Peer extends EventTarget {
  connectionState = 'new'; iceConnectionState = 'new'; receivers = []; senders = []; report = new Map();
  getReceivers() { return this.receivers; }
  getSenders() { return this.senders; }
  getStats() { return Promise.resolve(this.report); }
  addTrack(track) {
    const sender = { track, async replaceTrack(next) { this.track = next; } };
    this.senders.push(sender); return sender;
  }
}
function harness(mediaDevices = { getUserMedia: async () => new Stream([new Track()]) }) {
  const timers = new Map(), elements = [], events = [];
  let id = 0;
  const context = {
    console, URL, Date, HTMLElement: class {}, MediaStream: Stream, RTCPeerConnection: Peer,
    MediaStreamTrackEvent: class extends Event { constructor(name, options) { super(name); this.track = options.track; } },
    navigator: { mediaDevices },
    setTimeout(fn, ms) { timers.set(++id, { fn, ms }); return id; },
    clearTimeout(key) { timers.delete(key); },
    document: {
      createElement() {
        const audio = { style: {}, srcObject: null, plays: 0, paused: 0, removed: 0,
          async play() { this.plays++; }, pause() { this.paused++; }, remove() { this.removed++; } };
        elements.push(audio); return audio;
      },
      body: { appendChild() {} },
    },
  };
  context.globalThis = context;
  vm.createContext(context);
  vm.runInContext(bundle, context);
  elements.length = 0; // Vue tạo phần tử template khi nạp runtime; chỉ đếm audio của cuộc gọi.
  const sdk = new context.KalloVoiceSDK.VoiceSDK({ server: 'ws://localhost/ws', extension: '101', password: 'test' });
  for (const name of ['mediaState', 'mediaStats', 'error', 'callStarted', 'callEnded']) sdk.on(name, (value) => events.push({ name, ...value }));
  return { sdk, media: sdk.media, context, timers, elements, events };
}

for (const [name, code, state] of [
  ['NotAllowedError', 'MIC_PERMISSION_DENIED', 'denied'],
  ['NotFoundError', 'MIC_NOT_FOUND', 'missing'],
  ['NotReadableError', 'MIC_DEVICE_UNAVAILABLE', 'unavailable'],
  ['AbortError', 'MIC_DEVICE_UNAVAILABLE', 'unavailable'],
]) {
  test(`phân biệt lỗi micro ${name}, không đổi trạng thái SIP`, async () => {
    const h = harness({ getUserMedia: async () => { throw error(name); } });
    h.sdk.connectionState = 'registered';
    await assert.rejects(h.sdk.checkMicrophone());
    assert.equal(h.sdk.getMediaStatus().microphone, state);
    assert.equal(h.events.filter((event) => event.name === 'error').at(-1).code, code);
    assert.equal(h.sdk.getConnectionState(), 'registered');
  });
}

test('quyền denied không mở micro; Permissions API không hỗ trợ vẫn dùng getUserMedia', async () => {
  let opened = 0;
  const h = harness({ getUserMedia: async () => { opened++; return new Stream([new Track()]); } });
  h.context.navigator.permissions = { query: async () => ({ state: 'denied' }) };
  await assert.rejects(h.sdk.checkMicrophone());
  assert.equal(opened, 0);
  h.context.navigator.permissions.query = async () => { throw new Error('unsupported'); };
  await h.sdk.checkMicrophone();
  assert.equal(opened, 1);
});

test('getUserMedia không trả lời: quá hạn báo MIC_TIMEOUT, stream đến muộn bị dừng ngay', async () => {
  const late = deferred();
  const track = new Track();
  const h = harness({ getUserMedia: () => late.promise });
  const check = assert.rejects(h.sdk.checkMicrophone(), /Cho phép/);
  await flush();
  const [key, timer] = [...h.timers].find(([, item]) => item.ms === 20000);
  h.timers.delete(key);
  timer.fn();
  await check;
  assert.equal(h.events.filter((event) => event.name === 'error').at(-1).code, 'MIC_TIMEOUT');
  assert.equal(h.sdk.getMediaStatus().microphone, 'unavailable');
  late.resolve(new Stream([track]));
  await flush();
  assert.equal(track.stops, 1);
  // Lần thử sau không bị khóa bởi yêu cầu cũ.
  h.context.navigator.mediaDevices = { getUserMedia: async () => new Stream([new Track()]) };
  await h.sdk.checkMicrophone();
  assert.equal(h.sdk.getMediaStatus().microphone, 'ready');
});

test('cuộc gọi đi chờ micro quá hạn: trả về rảnh, không gửi INVITE', async () => {
  const h = harness({ getUserMedia: () => new Promise(() => {}) });
  let invited = 0;
  h.sdk.connectionState = 'registered';
  h.sdk.ua = { isConnected: () => true };
  h.sdk.createInviter = () => ({ id: 'c1', request: { callId: 'c1' }, state: 'Initial', stateChange: { addListener() {} },
    invite: async () => { invited++; }, dispose: async () => {} });
  h.sdk.bindSession = () => {};
  const call = assert.rejects(h.sdk.call('120'), /Cho phép/);
  await flush();
  const [key, timer] = [...h.timers].find(([, item]) => item.ms === 20000);
  h.timers.delete(key);
  timer.fn();
  await call;
  assert.equal(invited, 0);
  assert.equal(h.sdk.getState(), null);
  assert.ok(h.events.some((event) => event.name === 'callEnded'));
});

test('không có mediaDevices báo hướng dẫn HTTPS/localhost', async () => {
  const h = harness();
  h.context.navigator.mediaDevices = undefined;
  await assert.rejects(h.sdk.checkMicrophone(), /HTTPS/);
  assert.equal(h.sdk.getMediaStatus().microphone, 'unsupported');
});

test('kiểm tra micro thành công dừng thu ngay; từ chối rồi thử lại được', async () => {
  const track = new Track();
  let denied = true;
  const h = harness({ getUserMedia: async () => { if (denied) throw error('NotAllowedError'); return new Stream([track]); } });
  await assert.rejects(h.sdk.checkMicrophone());
  denied = false;
  await h.sdk.checkMicrophone();
  assert.equal(track.readyState, 'ended');
  assert.equal(h.sdk.getMediaStatus().microphone, 'ready');
});

test('preflight và SIP dùng chung một stream; kết thúc giải phóng micro', async () => {
  let captures = 0;
  const track = new Track();
  const h = harness({ getUserMedia: async () => { captures++; return new Stream([track]); } });
  h.media.begin('call-1');
  const first = h.media.acquire({ audio: true }, 'call-1');
  assert.equal(h.media.acquire({ audio: true }, 'call-1'), first);
  const stream = await first;
  assert.equal(await h.media.acquire({ audio: true }, 'call-1'), stream);
  assert.equal(captures, 1);
  h.sdk.cleanupSession();
  assert.equal(track.readyState, 'ended');
  assert.equal(h.sdk.getMediaStatus().callId, null);
  assert.equal(h.timers.size, 0);
});

test('cúp khi đang xin quyền: stream về muộn được dừng, không ảnh hưởng cuộc gọi sau', async () => {
  const response = deferred(), track = new Track();
  const h = harness({ getUserMedia: () => response.promise });
  h.media.begin('old');
  const pending = h.media.acquire({ audio: true }, 'old');
  const rejected = assert.rejects(pending, /đã được hủy/);
  await flush();
  h.media.stop();
  h.media.begin('new');
  response.resolve(new Stream([track]));
  await rejected;
  assert.equal(track.readyState, 'ended');
  assert.equal(h.sdk.getMediaStatus().callId, 'new');
  assert.equal(h.sdk.getMediaStatus().microphone, 'idle');
  h.media.stop();
});

test('track audio đến muộn hoặc bị thay: cập nhật cùng audio element, loại video', async () => {
  const h = harness(), pc = new Peer(), first = new Track(), second = new Track();
  const video = new Track(); video.kind = 'video';
  h.media.begin('call-1');
  h.media.bind(pc, 'call-1', false);
  assert.equal(h.elements.length, 0);
  pc.receivers = [{ track: first }, { track: video }];
  pc.dispatchEvent(new Event('track'));
  await flush();
  const audio = h.elements[0];
  assert.deepEqual(audio.srcObject.getTracks(), [first]);
  pc.receivers = [{ track: second }];
  pc.dispatchEvent(new Event('track'));
  await flush();
  assert.equal(h.elements.length, 1);
  assert.deepEqual(audio.srcObject.getTracks(), [second]);
  h.media.stop();
  await flush();
  assert.equal(audio.srcObject, null);
  assert.equal(audio.removed, 1);
  assert.equal(h.timers.size, 0);
});

test('autoplay bị chặn báo lỗi riêng và thao tác Bật âm thanh phục hồi được', async () => {
  const h = harness(), pc = new Peer();
  h.sdk.connectionState = 'registered';
  const originalCreate = h.context.document.createElement;
  h.context.document.createElement = () => {
    const audio = originalCreate();
    audio.play = async () => { throw error('NotAllowedError'); };
    return audio;
  };
  pc.receivers = [{ track: new Track() }];
  h.media.begin('call-1');
  h.media.bind(pc, 'call-1', false);
  await flush();
  assert.equal(h.sdk.getMediaStatus().playback, 'blocked');
  assert.ok(h.events.some((event) => event.code === 'AUDIO_PLAYBACK_BLOCKED'));
  assert.equal(h.sdk.getConnectionState(), 'registered');
  h.elements[0].play = async () => {};
  await h.sdk.resumeAudio();
  assert.equal(h.sdk.getMediaStatus().playback, 'playing');
  h.media.stop();
});

test('lỗi phát âm thanh không phải autoplay có mã riêng', async () => {
  const h = harness(), pc = new Peer();
  pc.receivers = [{ track: new Track() }];
  h.media.begin('call-1');
  h.media.bind(pc, 'call-1', false);
  await flush();
  h.elements[0].play = async () => { throw error('NotSupportedError'); };
  await assert.rejects(h.sdk.resumeAudio());
  assert.equal(h.sdk.getMediaStatus().playback, 'error');
  assert.equal(h.events.filter((event) => event.name === 'error').at(-1).code, 'AUDIO_PLAYBACK_FAILED');
  h.media.stop();
});

test('media ICE failed không làm đăng ký SIP thành lỗi', async () => {
  const h = harness(), pc = new Peer();
  h.sdk.connectionState = 'registered';
  h.media.begin('call-1'); h.media.bind(pc, 'call-1', false);
  pc.connectionState = 'connected'; pc.dispatchEvent(new Event('connectionstatechange'));
  assert.equal(h.sdk.getMediaStatus().connection, 'connected');
  pc.iceConnectionState = 'failed'; pc.dispatchEvent(new Event('iceconnectionstatechange'));
  assert.equal(h.sdk.getMediaStatus().connection, 'failed');
  assert.equal(h.sdk.getConnectionState(), 'registered');
  h.media.stop();
});

test('chẩn đoán chỉ lấy audio, chuyển giây sang ms và lấy RTT từ cặp ICE được chọn', async () => {
  const h = harness(), pc = new Peer();
  const rows = [
    { id: 'out', type: 'outbound-rtp', kind: 'audio', packetsSent: 100, codecId: 'opus' },
    { id: 'in', type: 'inbound-rtp', kind: 'audio', packetsReceived: 80, packetsLost: 20, jitter: 0.003, codecId: 'pcmu' },
    { id: 'video', type: 'inbound-rtp', kind: 'video', packetsReceived: 999, packetsLost: 999, jitter: 99 },
    { id: 'opus', type: 'codec', mimeType: 'audio/opus', clockRate: 48000 },
    { id: 'pcmu', type: 'codec', mimeType: 'audio/PCMU', clockRate: 8000 },
    { id: 'transport', type: 'transport', selectedCandidatePairId: 'selected' },
    { id: 'wrong', type: 'candidate-pair', state: 'succeeded', nominated: true, currentRoundTripTime: 9 },
    { id: 'selected', type: 'candidate-pair', state: 'succeeded', currentRoundTripTime: 0.04, localCandidateId: 'relay', remoteCandidateId: 'remote' },
    { id: 'relay', type: 'local-candidate', candidateType: 'relay', protocol: 'udp', relayProtocol: 'tls', address: 'private-test-address' },
    { id: 'remote', type: 'remote-candidate', candidateType: 'host', address: 'private-test-address' },
  ];
  pc.report = new Map(rows.map((row) => [row.id, row]));
  h.media.begin('call-1'); h.media.bind(pc, 'call-1', false);
  const stats = await h.sdk.getMediaStats();
  assert.equal(stats.packetsSent, 100); assert.equal(stats.packetsReceived, 80);
  assert.equal(stats.packetsLost, 20); assert.equal(stats.packetLossPercent, 20);
  assert.equal(stats.jitterMs, 3); assert.equal(stats.roundTripTimeMs, 40);
  assert.match(stats.sendCodec, /opus.*48000/); assert.match(stats.receiveCodec, /PCMU.*8000/);
  assert.equal(stats.candidateType, 'relay');
  assert.equal(stats.remoteCandidateType, 'host');
  assert.equal(stats.transportProtocol, 'udp');
  assert.equal(stats.relayProtocol, 'tls');
  assert.equal(JSON.stringify(stats).includes('private-test-address'), false);
  h.media.stop();
});

test('số liệu thiếu là null; số 0 và khoảng lặng không bị kết luận mất tiếng', async () => {
  const h = harness(), pc = new Peer();
  h.media.begin('call-1'); h.media.bind(pc, 'call-1', false);
  const missing = await h.sdk.getMediaStats();
  assert.equal(missing.packetsReceived, null); assert.equal(missing.jitterMs, null);
  pc.report = new Map([['in', { id: 'in', type: 'inbound-rtp', kind: 'audio', packetsReceived: 0, packetsLost: -1, audioLevel: 0 }]]);
  const silence = await h.sdk.getMediaStats();
  assert.equal(silence.packetsReceived, 0); assert.equal(silence.packetsLost, 0);
  assert.equal(silence.packetLossPercent, null);
  assert.equal(h.events.filter((event) => event.name === 'error').length, 0);
  h.media.stop();
});

test('cúp khi getStats còn chờ: không phát số liệu hay lên lịch poll sau khi cúp', async () => {
  const h = harness(), pc = new Peer(), report = deferred();
  pc.getStats = () => report.promise;
  h.media.begin('call-1'); h.media.bind(pc, 'call-1', false);
  const pending = h.sdk.getMediaStats();
  assert.equal(h.sdk.getMediaStats(), pending);
  h.media.stop();
  report.resolve(new Map());
  assert.equal(await pending, null);
  await flush();
  assert.equal(h.events.filter((event) => event.name === 'mediaStats').length, 0);
  assert.equal(h.timers.size, 0);
});

test('rút micro báo ended; thay micro giữ mute và đồng bộ stream của SIP.js', async () => {
  const oldTrack = new Track(), newTrack = new Track();
  let stream = new Stream([oldTrack]);
  const h = harness({ getUserMedia: async () => stream }), pc = new Peer();
  h.media.begin('call-1'); await h.media.acquire({ audio: true }, 'call-1');
  const sender = { track: oldTrack, async replaceTrack(track) { this.track = track; } };
  pc.senders = [sender]; h.media.bind(pc, 'call-1', false);
  oldTrack.unplug();
  assert.equal(h.sdk.getMediaStatus().microphone, 'ended');
  stream = new Stream([newTrack]);
  const sipStream = new Stream([oldTrack]);
  await h.media.replaceMicrophone({ audio: true }, false, sipStream);
  assert.equal(sender.track, newTrack); assert.equal(newTrack.enabled, false);
  assert.deepEqual(sipStream.getTracks(), [newTrack]);
  assert.equal(h.sdk.getMediaStatus().microphone, 'ready');
  h.media.stop(); assert.equal(newTrack.readyState, 'ended');
});

test('thay micro thất bại giải phóng stream mới, không bỏ stream cũ đang dùng', async () => {
  const oldTrack = new Track(), newTrack = new Track();
  let stream = new Stream([oldTrack]);
  const h = harness({ getUserMedia: async () => stream }), pc = new Peer();
  h.media.begin('call-1'); await h.media.acquire({ audio: true }, 'call-1');
  pc.senders = [{ track: oldTrack, replaceTrack: async () => { throw new Error('replace failed'); } }];
  h.media.bind(pc, 'call-1', false); stream = new Stream([newTrack]);
  await assert.rejects(h.media.replaceMicrophone({ audio: true }, true));
  assert.equal(newTrack.readyState, 'ended'); assert.equal(oldTrack.readyState, 'live');
  h.media.stop(); assert.equal(oldTrack.readyState, 'ended');
});

function fakeOutgoing(h) {
  const listeners = [];
  const pc = new Peer();
  const session = { id: 'outgoing', state: 'Initial', invited: 0, disposed: 0,
    stateChange: { addListener(fn) { listeners.push(fn); } },
    sessionDescriptionHandler: { peerConnection: pc },
    async invite() {
      this.invited++;
      const track = h.media.local.getAudioTracks()[0];
      pc.senders = [{ track }]; this.state = 'Established';
      for (const fn of listeners) fn(this.state);
    },
    async bye() { this.state = 'Terminated'; for (const fn of listeners) fn(this.state); },
    async dispose() { this.disposed++; },
  };
  h.sdk.ua = { isConnected: () => true, stop: async () => {} };
  h.sdk.connectionState = 'registered';
  h.sdk.createInviter = () => session;
  return { session, pc };
}

test('cuộc gọi bị từ chối dọn phiên, báo đúng mã SIP và không làm mất đăng ký', async () => {
  for (const statusCode of [403, 404, 480, 486, 488, 503]) {
    const h = harness(); const { session } = fakeOutgoing(h);
    session.invite = async (options) => { await session.bye(); options.requestDelegate.onReject({ message: { statusCode } }); };
    await h.sdk.call('102');
    assert.equal(h.sdk.getState(), null); assert.equal(h.sdk.getConnectionState(), 'registered');
    assert.ok(h.events.some((event) => event.code === 'CALL_REJECTED'));
    assert.equal(h.events.filter((event) => event.name === 'callEnded').length, 1);
    await h.sdk.unregister();
  }
});

test('INVITE lỗi vẫn gọi lại được trên cùng SDK; sự kiện phiên cũ không xóa phiên mới', async () => {
  const h = harness(); const old = fakeOutgoing(h);
  old.session.invite = async () => { throw new Error('transport failed'); };
  await assert.rejects(h.sdk.call('102'), /transport failed/);
  assert.equal(h.sdk.getState(), null);
  const next = fakeOutgoing(h); await h.sdk.call('103');
  await old.session.bye(); assert.equal(h.sdk.session, next.session);
  await h.sdk.hangup();
});

test('cúp máy dọn UI và micro ngay, không chờ BYE trên mạng đã mất', async () => {
  const track = new Track(), h = harness({ getUserMedia: async () => new Stream([track]) });
  const { session } = fakeOutgoing(h); await h.sdk.call('102');
  let complete; session.bye = () => new Promise((resolve) => { complete = resolve; });
  const ending = h.sdk.hangup(); await flush();
  assert.equal(h.sdk.getState(), null); assert.equal(track.readyState, 'ended');
  assert.equal(h.events.filter((event) => event.name === 'callEnded').length, 1);
  complete(); await ending; await h.sdk.unregister();
});

test('hủy khi token còn chờ không gửi INVITE muộn hoặc mở micro', async () => {
  const pending = deferred(); let captures = 0;
  const h = harness({ getUserMedia: async () => { captures++; return new Stream([new Track()]); } });
  const { session } = fakeOutgoing(h); h.sdk.ua.configuration = {};
  h.sdk.config = { tokenProvider: () => pending.promise };
  const calling = h.sdk.call('102'); const canceled = assert.rejects(calling, { code: 'MEDIA_CANCELLED' });
  await h.sdk.hangup(); pending.resolve({ server:'ws://localhost/ws', extension:'101', password:'test', expires_at:new Date(Date.now()+60000).toISOString() });
  await canceled; assert.equal(captures, 0); assert.equal(session.invited, 0); await h.sdk.unregister();
});

test('diagnostic nối sessionId với SIP Call-ID, không xuất số đích/mật khẩu/SDP', async () => {
  const h = harness(); const { session } = fakeOutgoing(h); const diagnostics = [];
  h.sdk.on('diagnostic', (event) => diagnostics.push(event));
  h.sdk.sip.password = 'do-not-export-password';
  session.request = { callId: 'trace-call-id', body: 'do-not-export-sdp' };
  await h.sdk.call('0901234567'); await h.sdk.hangup();
  assert.ok(diagnostics.some((event) => event.event === 'call.created' && event.sipCallId === 'trace-call-id'));
  assert.ok(diagnostics.some((event) => event.event === 'call.ended' && event.state === 'local_hangup'));
  const raw = JSON.stringify(diagnostics);
  for (const secret of ['do-not-export-password', 'do-not-export-sdp', '0901234567']) assert.equal(raw.includes(secret), false);
});

test('hold chờ SIP 200, chống thao tác trùng và giữ mute qua 10 vòng hold/unhold', async () => {
  const h = harness(); const { session, pc } = fakeOutgoing(h); await h.sdk.call('102');
  let request;
  session.invite = async (options) => { request = options; };
  const holding = h.sdk.hold(); await flush();
  assert.equal(h.sdk.getState().held, false);
  await assert.rejects(h.sdk.unhold(), /thao tác trước/);
  request.requestDelegate.onAccept(); await holding;
  assert.equal(h.sdk.getState().held, true);
  h.sdk.unmute(); assert.equal(pc.senders[0].track.enabled, false);
  session.invite = async (options) => { options.requestDelegate.onAccept(); };
  h.sdk.mute(); await h.sdk.unhold(); assert.equal(pc.senders[0].track.enabled, false);
  h.sdk.unmute();
  for (let i = 0; i < 10; i++) {
    h.sdk.mute(); h.sdk.unmute(); await h.sdk.hold(); await h.sdk.unhold();
    assert.equal(pc.senders[0].track.enabled, true); assert.equal(h.sdk.getState().held, false);
  }
  await h.sdk.hangup();
});

test('hold bị từ chối không đổi UI; cúp khi đang hold hủy thao tác và timer', async () => {
  const h = harness(); const { session } = fakeOutgoing(h); await h.sdk.call('102');
  session.invite = async (options) => { options.requestDelegate.onReject({ message: { statusCode: 488 } }); };
  await assert.rejects(h.sdk.hold(), /488/); assert.equal(h.sdk.getState().held, false);
  session.invite = async () => {};
  const pending = h.sdk.hold(); const rejected = assert.rejects(pending, { code: 'CONTROL_CANCELLED' });
  await h.sdk.hangup(); await rejected; assert.equal(h.timers.size, 0);
});

test('DTMF ưu tiên RTP, fallback INFO khi không gửi được và chặn ký tự sai', async () => {
  const h = harness(); const { session } = fakeOutgoing(h); await h.sdk.call('1900');
  const sent = []; session.info = async (options) => { sent.push(options); };
  session.sessionDescriptionHandler.sendDtmf = () => true;
  h.sdk.sendDTMF('1'); assert.equal(sent.length, 0);
  session.sessionDescriptionHandler.sendDtmf = () => false;
  h.sdk.sendDTMF('#'); await flush(); assert.equal(sent[0].requestOptions.body.content, 'Signal=#\r\nDuration=160');
  assert.throws(() => h.sdk.sendDTMF('1\r\nInjected=x'), /DTMF/);
  sent[0].requestDelegate.onReject({ message: { statusCode: 415 } });
  assert.ok(h.events.some((event) => event.code === 'DTMF_FAILED'));
  await h.sdk.hangup();
});

function notify(options, code) {
  return options.onNotify({ accept: async () => {}, request: { body: `SIP/2.0 ${code} Status\r\n`, getHeader: () => 'message/sipfrag;version=2.0' } });
}
test('REFER 202 chưa phải chuyển thành công; chỉ hoàn tất khi NOTIFY 2xx', async () => {
  const h = harness(); const { session } = fakeOutgoing(h); await h.sdk.call('102');
  let options; const states = []; h.sdk.on('transferState', (value) => states.push(value.state));
  session.refer = async (_target, opts) => { options = opts; opts.requestDelegate.onAccept(); };
  let finished = false; const transfer = h.sdk.blindTransfer('103').then(() => { finished = true; });
  await flush(); assert.equal(finished, false); assert.equal(states.at(-1), 'accepted');
  notify(options, 180); assert.equal(states.at(-1), 'ringing');
  notify(options, 200); await transfer; assert.equal(states.at(-1), 'succeeded');
  await h.sdk.hangup();
});
test('chuyển máy bận/không nghe trả lỗi, không tự cúp cuộc gọi gốc', async () => {
  for (const code of [486, 480, 408, 404, 503]) {
    const h = harness(); const { session } = fakeOutgoing(h); await h.sdk.call('102');
    let options; session.refer = async (_target, opts) => { options = opts; };
    const pending = h.sdk.blindTransfer('103'); const rejected = assert.rejects(pending);
    notify(options, code); await rejected;
    assert.equal(h.sdk.getState().state, 'active'); assert.equal(session.state, 'Established');
    await h.sdk.hangup();
  }
});
test('chuyển máy không có NOTIFY kết thúc ở trạng thái chưa xác định sau 45 giây', async () => {
  const h = harness(); const { session } = fakeOutgoing(h); await h.sdk.call('102');
  session.refer = async () => {}; const states = []; h.sdk.on('transferState', (value) => states.push(value.state));
  const pending = h.sdk.blindTransfer('103'); const rejected = assert.rejects(pending, { code: 'CONTROL_TIMEOUT' });
  const timer = [...h.timers].find(([, value]) => value.ms === 45000); h.timers.delete(timer[0]); timer[1].fn();
  await rejected; assert.equal(states.at(-1), 'unknown'); assert.equal(h.sdk.getState().state, 'active');
  await h.sdk.hangup();
});

test('SDK không gửi INVITE nếu micro bị từ chối và vẫn gọi lại được', async () => {
  const h = harness({ getUserMedia: async () => { throw error('NotAllowedError'); } });
  const { session } = fakeOutgoing(h);
  await assert.rejects(h.sdk.call('102'), /quyền micro/);
  assert.equal(session.invited, 0); assert.equal(session.disposed, 1);
  assert.equal(h.sdk.getState(), null); assert.equal(h.sdk.getConnectionState(), 'registered');
  h.context.navigator.mediaDevices.getUserMedia = async () => new Stream([new Track()]);
  await h.sdk.call('102'); assert.equal(session.invited, 1);
  await h.sdk.hangup(); assert.equal(h.sdk.getState(), null);
});

test('SDK mute/unmute hoạt động và cúp cuộc gọi dừng track micro', async () => {
  const track = new Track(), h = harness({ getUserMedia: async () => new Stream([track]) });
  fakeOutgoing(h);
  await h.sdk.call('102');
  h.sdk.mute(); assert.equal(track.enabled, false); assert.equal(h.sdk.getState().muted, true);
  h.sdk.unmute(); assert.equal(track.enabled, true); assert.equal(h.sdk.getState().muted, false);
  await h.sdk.hangup();
  assert.equal(track.readyState, 'ended'); assert.equal(h.timers.size, 0);
});

test('cuộc gọi mới làm mới token sau backend restart trước khi gửi INVITE', async () => {
  const h = harness(); const { session } = fakeOutgoing(h);
  let refreshed = 0;
  h.sdk.config = { tokenProvider: async () => { refreshed++; return { server: 'ws://localhost/ws', extension: '101', password: 'new-token', expires_at: new Date(Date.now()+3600000).toISOString() }; } };
  h.sdk.ua.configuration = {};
  await h.sdk.call('102');
  assert.equal(refreshed, 1); assert.equal(session.invited, 1);
  assert.equal(h.sdk.ua.configuration.authorizationPassword, 'new-token');
  await h.sdk.unregister();
});

test('media mất lâu dọn micro và cho phép gọi mới mà không hủy SDK', async () => {
  const track = new Track(), h = harness({ getUserMedia: async () => new Stream([track]) });
  const { pc } = fakeOutgoing(h); await h.sdk.call('102');
  pc.connectionState = 'disconnected'; pc.dispatchEvent(new Event('connectionstatechange'));
  const recovery = [...h.timers].find(([, timer]) => timer.ms === 30000);
  assert.ok(recovery); h.timers.delete(recovery[0]); recovery[1].fn(); await flush();
  assert.equal(track.readyState, 'ended'); assert.equal(h.sdk.getState(), null);
  assert.ok(h.events.some((event) => event.code === 'CALL_CONNECTION_LOST'));
  h.context.navigator.mediaDevices.getUserMedia = async () => new Stream([new Track()]);
  const next = fakeOutgoing(h); await h.sdk.call('102');
  assert.equal(next.session.invited, 1); await h.sdk.hangup();
});

test('factory SIP.js thật dùng lại stream preflight và gắn đúng audio sender', async () => {
  let captures = 0, options;
  const track = new Track();
  const h = harness({ getUserMedia: async () => { captures++; return new Stream([track]); } });
  h.sdk.createUserAgent = (value) => {
    options = value;
    return { configuration: {}, transport: {}, state: 'Started', start: async () => {}, stop: async () => {}, isConnected: () => true };
  };
  h.sdk.createRegisterer = () => ({ state: 'Initial', stateChange: { addListener() {} }, register(value) {
    Promise.resolve().then(() => value.requestDelegate.onAccept()); return Promise.resolve();
  } });
  await h.sdk.register();
  h.media.begin('call-1');
  await h.media.acquire({ audio: true }, 'call-1');
  const logger = { debug() {}, log() {}, warn() {}, error() {} };
  const handler = options.sessionDescriptionHandlerFactory({ id: 'call-1', userAgent: { getLogger: () => logger } }, options.sessionDescriptionHandlerFactoryOptions);
  await handler.getLocalMediaStream({ constraints: { audio: true, video: false } });
  assert.equal(captures, 1);
  assert.equal(handler.peerConnection.getSenders()[0].track, track);
  assert.equal(handler.localMediaStream.getAudioTracks()[0], track);
  await h.sdk.unregister();
  assert.equal(track.readyState, 'ended');
});

test('thay đổi thiết bị phát cảnh báo trung tính và dọn listener sau khi cúp', async () => {
  const devices = new EventTarget();
  devices.getUserMedia = async () => new Stream([new Track()]);
  const h = harness(devices), pc = new Peer();
  const changes = [];
  h.sdk.on('mediaDevicesChanged', (value) => changes.push(value));
  h.media.begin('call-1'); h.media.bind(pc, 'call-1', false);
  devices.dispatchEvent(new Event('devicechange'));
  assert.equal(changes.length, 1);
  assert.equal(h.events.filter((event) => event.name === 'error').length, 0);
  h.media.stop(); devices.dispatchEvent(new Event('devicechange'));
  assert.equal(changes.length, 1);
});

test('đổi peer connection không để số liệu hoặc sự kiện cũ ghi đè kết nối mới', async () => {
  const h = harness(), first = new Peer(), second = new Peer(), delayed = deferred();
  first.getStats = () => delayed.promise;
  h.media.begin('call-1'); h.media.bind(first, 'call-1', false);
  h.media.bind(second, 'call-1', false);
  delayed.resolve(new Map()); await flush();
  first.connectionState = 'failed'; first.dispatchEvent(new Event('connectionstatechange'));
  assert.equal(h.sdk.getMediaStatus().connection, 'connecting');
  assert.equal(h.timers.size, 1);
  h.media.stop();
});

test('getStats ném lỗi vẫn không làm hỏng cuộc gọi hoặc để poll chạy sau khi cúp', async () => {
  const h = harness(), pc = new Peer();
  pc.getStats = () => { throw new Error('stats not available'); };
  h.media.begin('call-1'); h.media.bind(pc, 'call-1', false);
  assert.equal(await h.sdk.getMediaStats(), null);
  await flush();
  assert.equal(h.events.filter((event) => event.name === 'error').length, 0);
  assert.equal(h.timers.size, 1);
  h.media.stop(); assert.equal(h.timers.size, 0);
});
