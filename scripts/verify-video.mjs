#!/usr/bin/env node
// Kiểm tra đường truyền gọi video: hai cửa sổ Chrome vào cùng một phòng LiveKit local bằng token
// tạo tại chỗ, rồi đo hình và tiếng THỰC NHẬN ở mỗi bên (getStats). Dùng camera/micro giả của Chrome.
//   docker compose --profile video up -d --wait livekit
//   node scripts/verify-video.mjs          đường chính UDP 7882
//   node scripts/verify-video.mjs --tcp    tạm chặn UDP 7882 bằng iptables trong container, phải tự đi TCP 7881
// Cần Node 22+, Chrome (hoặc CHROME_PATH) và npm ci trong packages/dashboard.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const tcpOnly = process.argv.includes('--tcp');
const env = Object.fromEntries(fs.readFileSync('.env', 'utf8').split(/\r?\n/)
  .map((line) => line.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const key = env.LIVEKIT_API_KEY || 'kallo';
const secret = env.LIVEKIT_API_SECRET;
assert(secret, 'Thiếu LIVEKIT_API_SECRET trong .env, chạy make secrets');
const api = 'http://127.0.0.1:7880';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function sign(video, sub) {
  const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const input = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ iss: key, sub, nbf: now - 5, exp: now + 600, video })}`;
  return `${input}.${createHmac('sha256', secret).update(input).digest('base64url')}`;
}
async function rooms(method, body, token = sign({ roomCreate: true, roomList: true }, 'verify')) {
  const res = await fetch(`${api}/twirp/livekit.RoomService/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}
const joinToken = (room, who) => sign({
  room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishSources: ['camera', 'microphone'],
}, who);

// Luật nằm trong network namespace của riêng container LiveKit: không đụng tường lửa máy thật, và
// tự mất khi container khởi động lại. Dùng image fail2ban của dự án vì có sẵn iptables.
function udpBlock(action) {
  for (const rule of [['INPUT', '--dport'], ['OUTPUT', '--sport']]) {
    execFileSync('docker', ['run', '--rm', '--network', 'container:kallo-livekit', '--cap-add', 'NET_ADMIN',
      '--entrypoint', 'iptables', 'crazymax/fail2ban:1.1.1', action, rule[0], '-p', 'udp', rule[1], '7882', '-j', 'DROP'],
    { stdio: ['ignore', 'ignore', 'inherit'] });
  }
}

// ------------------------------------------------------------------ Chrome qua DevTools Protocol
const chromePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && fs.existsSync(p));

async function openChrome(profile) {
  const child = spawn(chromePath, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--use-fake-device-for-media-stream=fps=30', '--use-fake-ui-for-media-stream',
    '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', 'about:blank'], { stdio: 'ignore' });
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !(fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').includes('\n')); i++) await sleep(100);
  const [port, wsPath] = fs.readFileSync(portFile, 'utf8').trim().split('\n');
  const ws = new WebSocket(`ws://127.0.0.1:${port}${wsPath}`);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (!msg.id) return;
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
  };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  async function openPage(url) {
    const { targetId } = await send('Target.createTarget', { url, newWindow: true });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    return async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
  }
  async function close() {
    const exited = new Promise((resolve) => child.once('exit', resolve));
    await send('Browser.close').catch(() => {});
    await Promise.race([exited, sleep(5000)]);
    if (child.exitCode === null) child.kill();
  }
  return { openPage, close };
}

// ------------------------------------------------------------------ Mã chạy trong trang
function pageCode() {
  window.join = async (token) => {
    const lk = window.LivekitClient;
    const room = window.room = new lk.Room({
      videoCaptureDefaults: { resolution: lk.VideoPresets.h720.resolution },
      publishDefaults: { videoCodec: 'vp8', simulcast: true, videoEncoding: lk.VideoPresets.h720.encoding },
    });
    room.on(lk.RoomEvent.TrackSubscribed, (track) => document.body.append(track.attach()));
    await room.connect('ws://127.0.0.1:7880', token);
    await room.localParticipant.enableCameraAndMicrophone();
  };
  window.measure = async () => {
    const out = {};
    const peer = [...window.room.remoteParticipants.values()][0];
    for (const pub of peer?.trackPublications.values() ?? []) {
      const report = await pub.track?.getRTCStatsReport();
      if (!report) continue;
      const all = [...report.values()];
      const rtp = all.find((s) => s.type === 'inbound-rtp');
      if (!rtp) continue;
      const pair = all.find((s) => s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded');
      const remote = all.find((s) => s.id === pair?.remoteCandidateId);
      out.path = remote && `${remote.protocol}:${remote.port} (${remote.candidateType})`;
      if (rtp.kind === 'video') {
        Object.assign(out, { width: rtp.frameWidth, height: rtp.frameHeight, frames: rtp.framesDecoded,
          codec: all.find((s) => s.id === rtp.codecId)?.mimeType });
      } else {
        Object.assign(out, { energy: rtp.totalAudioEnergy, packets: rtp.packetsReceived });
      }
    }
    return out;
  };
}

async function main() {
  assert(chromePath, 'Không tìm thấy Chrome, đặt CHROME_PATH');
  const sdk = fs.readFileSync('packages/dashboard/node_modules/livekit-client/dist/livekit-client.umd.js');
  const roomName = `verify_${randomBytes(6).toString('hex')}`;
  const ok = (text) => console.log(`PASS | ${text}`);

  assert.equal((await rooms('ListRooms', {}, `${sign({ roomList: true }, 'x').slice(0, -4)}AAAA`)).status, 401);
  ok('Token sai chữ ký bị từ chối (401)');

  const server = http.createServer((req, res) => {
    const js = req.url === '/sdk.js';
    res.setHeader('Content-Type', js ? 'text/javascript' : 'text/html; charset=utf-8');
    res.end(js ? sdk : `<!doctype html><body><script src="/sdk.js"></script><script>(${pageCode})()</script>`);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'kallo-video-'));
  let chrome;
  try {
    chrome = await openChrome(profile);
    const url = `http://127.0.0.1:${server.address().port}/`;
    const pages = [await chrome.openPage(url), await chrome.openPage(url)];
    for (const run of pages) for (let i = 0; i < 50 && !(await run('!!window.join')); i++) await sleep(100);

    const refused = await pages[0](`join(${JSON.stringify(joinToken(roomName, 'agent'))}).then(() => false, () => true)`);
    assert(refused, 'Vào được phòng chưa do API tạo: auto_create chưa tắt');
    ok('Phòng chưa được tạo thì token hợp lệ cũng không vào được');

    const created = await rooms('CreateRoom', { name: roomName });
    assert.equal(created.status, 200, JSON.stringify(created.body));
    assert.equal(created.body.max_participants ?? created.body.maxParticipants, 2, 'max_participants phải là 2');
    await Promise.all(pages.map((run, i) => run(`join(${JSON.stringify(joinToken(roomName, ['agent', 'guest'][i]))})`)));
    ok('Hai bên vào phòng và bật camera, micro');

    // Đợi cả hai lên 720p (WebRTC tăng dần độ nét), rồi đo 5 giây.
    const ready = (m) => m.height === 720 && m.energy > 0;
    let before;
    for (let i = 0; i < 40; i++) {
      before = await Promise.all(pages.map((run) => run('measure()')));
      if (before.every(ready)) break;
      await sleep(1000);
    }
    const t0 = Date.now();
    await sleep(5000);
    const after = await Promise.all(pages.map((run) => run('measure()')));
    const seconds = (Date.now() - t0) / 1000;
    after.forEach((m, i) => {
      const fps = (m.frames - before[i].frames) / seconds;
      const line = `${['Nhân viên', 'Khách'][i]} nhận ${m.width}x${m.height} ${fps.toFixed(1)} hình/giây ${m.codec}, qua ${m.path}`;
      assert(m.width === 1280 && m.height === 720, line);
      assert(fps >= 24, `${line}: hình quá giật`);
      assert(m.energy > before[i].energy && m.packets > before[i].packets, `${line}: không có tiếng`);
      // prflx: Docker Desktop đổi cổng nguồn UDP của LiveKit nên trình duyệt thấy cổng khác 7882.
      assert.match(m.path ?? '', tcpOnly ? /^tcp:7881 / : /^udp:(7882 |\d+ \(prflx\))/, line);
      ok(`${line}, có tiếng`);
    });

    const third = await chrome.openPage(url);
    for (let i = 0; i < 50 && !(await third('!!window.join')); i++) await sleep(100);
    assert(await third(`join(${JSON.stringify(joinToken(roomName, 'third'))}).then(() => false, () => true)`), 'Người thứ ba vào được phòng');
    ok('Người thứ ba bị từ chối');

    assert.equal((await rooms('DeleteRoom', { room: roomName }, sign({ roomCreate: true }, 'verify'))).status, 200);
    let states;
    for (let i = 0; i < 20; i++) {
      states = await Promise.all(pages.map((run) => run('room.state')));
      if (states.every((s) => s === 'disconnected')) break;
      await sleep(500);
    }
    assert.deepEqual(states, ['disconnected', 'disconnected']);
    ok('Xóa phòng thì cả hai bên bị ngắt');
  } finally {
    await rooms('DeleteRoom', { room: roomName }).catch(() => {});
    await chrome?.close();
    server.close();
    server.closeAllConnections();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  }
}

try {
  if (tcpOnly) udpBlock('-I');
  await main();
  console.log(`KẾT QUẢ VIDEO (${tcpOnly ? 'TCP' : 'UDP'}): TẤT CẢ PASS`);
} catch (error) {
  console.error(`FAIL | ${error.message}`);
  process.exitCode = 1;
} finally {
  if (tcpOnly) udpBlock('-D');
}
