#!/usr/bin/env node
// Kiểm tra xuyên suốt gọi video trên hệ thống đang chạy: nhân viên tạo cuộc, khách mở link, cả hai thao
// tác trên giao diện thật; đo hình và tiếng THỰC NHẬN (getStats), rồi kết thúc và xem lịch sử.
//   docker compose --profile video up -d --build --wait
//   node scripts/verify-video.mjs          đường chính UDP 7882
//   node scripts/verify-video.mjs --tcp    tạm chặn UDP 7882 bằng iptables trong container, phải tự đi TCP 7881
//   node scripts/verify-video.mjs --turn   trình duyệt không tới được LiveKit, phải đi vòng Coturn TURN/TLS 5349
//                                          (khởi động lại Coturn nên ngắt cuộc thoại đang đi qua TURN)
//   node scripts/verify-video.mjs --outage tắt đột ngột LiveKit giữa cuộc, cuộc phải được đóng trong 2 phút
// Tự tạo một nhân viên có máy nhánh trong queue để kiểm tra tạm dừng nhận cuộc, xong thì xóa.
//   Thêm --shots=<thư mục> để lưu ảnh màn hình từng bước.
// Cần Node 22+ và Chrome (hoặc CHROME_PATH). Camera/micro là thiết bị giả của Chrome.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes, randomInt } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const tcpOnly = process.argv.includes('--tcp');
const turnOnly = process.argv.includes('--turn');
const outage = process.argv.includes('--outage');
const env = Object.fromEntries(fs.readFileSync('.env', 'utf8').split(/\r?\n/)
  .map((line) => line.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const web = env.WEB_BASE || 'http://localhost:5173';
const shots = process.argv.find((a) => a.startsWith('--shots='))?.slice(8);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Docker Desktop trên Windows: wslrelay đứng trước localhost thỉnh thoảng giữ request cả phút không đưa
// tới nginx. Trang vẫn là localhost (để được dùng camera), nhưng kết nối đi thẳng qua IP của máy.
const { hostname, port } = new URL(web);
const lanIp = process.platform === 'win32' && hostname === 'localhost' && port
  && Object.values(os.networkInterfaces()).flat().find((a) => a.family === 'IPv4' && !a.internal)?.address;
const direct = lanIp ? `http://${lanIp}:${port}` : web;
const bypassRelay = lanIp ? [`--host-resolver-rules=MAP localhost:${port} ${lanIp}:${port}`] : [];

let token = '';
async function api(method, url, body, auth = true) {
  const request = () => fetch(`${direct}/api/v1${url}`, {
    method, headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${token}` } : {}) },
    body: body && JSON.stringify(body),
  });
  let res;
  // Kết nối hay bị ngắt ngay sau khi container được tạo lại; chỉ thử lại lỗi mạng.
  for (let i = 0; !res; i++) res = await request().catch(async (e) => { if (i >= 5) throw e; await sleep(2000); });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

// Luật nằm trong network namespace của riêng container LiveKit: không đụng tường lửa máy thật, và
// tự mất khi container khởi động lại. Dùng image fail2ban của dự án vì có sẵn iptables.
const netRules = (script) => execFileSync('docker', ['run', '--rm', '--network', 'container:kallo-livekit', '--cap-add', 'NET_ADMIN',
  '--entrypoint', 'sh', 'crazymax/fail2ban:1.1.1', '-c', script], { stdio: ['ignore', 'ignore', 'inherit'] });
function udpBlock(on) {
  const rules = [['INPUT', '--dport'], ['OUTPUT', '--sport']].map(([chain, port]) => `${chain} -p udp ${port} 7882 -j DROP`);
  // Luôn gỡ hết luật cũ trước, kể cả luật sót lại do lần chạy trước bị ngắt giữa chừng.
  const script = rules.map((r) => `while iptables -D ${r} 2>/dev/null; do :; done; ${on ? `iptables -I ${r};` : ''}`).join(' ');
  netRules(script);
}

// wslrelay cũng đứng trước 127.0.0.1:7881 và có lúc nhận kết nối rồi nuốt luôn, nhất là sau khi container
// khởi động lại. Khi thử TCP trên Windows, tạm cho LiveKit quảng bá IP của máy, xong trả lại theo .env.
function startLiveKit(nodeIp) {
  execFileSync('docker', ['compose', '--profile', 'video', 'up', '-d', '--wait', '--no-deps', 'livekit'],
    { stdio: 'ignore', env: { ...process.env, ...(nodeIp ? { LIVEKIT_NODE_IP: nodeIp } : {}) } });
}

// Bật thật docker-compose.network.yml với chứng chỉ tự ký, rồi chặn 7882/udp và 7881/tcp với mọi máy
// trừ Coturn: trình duyệt chỉ còn đường TURN/TLS. Luật mất khi stopTurn tạo lại container LiveKit.
let turnTls = '';
function startTurn() {
  const host = lanIp || '127.0.0.1';
  turnTls = fs.mkdtempSync(path.join(os.tmpdir(), 'kallo-turn-'));
  execFileSync('docker', ['run', '--rm', '-v', `${turnTls}:/tls`, '--user', '0', '--entrypoint', 'sh', 'coturn/coturn:4.19.2-r0', '-c',
    // Coturn chạy bằng user 65534: khóa quyền 0600 của root thì nó tắt TLS mà vẫn báo healthy.
    `openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj /CN=kallo-turn-test -addext subjectAltName=IP:${host} \
      -keyout /tls/privkey.pem -out /tls/fullchain.pem && chmod 644 /tls/privkey.pem`], { stdio: 'ignore' });
  const ipOf = (name) => execFileSync('docker', ['inspect', '-f', '{{(index .NetworkSettings.Networks "kallo-net").IPAddress}}', name], { encoding: 'utf8' }).trim();
  execFileSync('docker', ['compose', '-f', 'docker-compose.yml', '-f', 'docker-compose.network.yml', '--profile', 'video',
    'up', '-d', '--wait', '--no-deps', 'coturn', 'livekit'],
  { stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, TURN_TLS_DIR: turnTls, LIVEKIT_TURN_HOST: host, LIVEKIT_NODE_IP: ipOf('kallo-livekit') } });
  const coturn = ipOf('kallo-coturn');
  netRules(['udp 7882', 'tcp 7881'].flatMap((rule) => {
    const [proto, port] = rule.split(' ');
    return [`-I INPUT -p ${proto} --dport ${port} ! -s ${coturn} -j DROP`, `-I OUTPUT -p ${proto} --sport ${port} ! -d ${coturn} -j DROP`];
  }).map((r) => `iptables ${r}`).join(' && '));
}
function stopTurn() {
  execFileSync('docker', ['compose', '--profile', 'video', 'up', '-d', '--wait', '--no-deps', 'coturn', 'livekit'], { stdio: 'ignore' });
  if (turnTls) fs.rmSync(turnTls, { recursive: true, force: true });
}

// ------------------------------------------------------------------ Chrome qua DevTools Protocol
const chromePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && fs.existsSync(p));

let cameraCrashed = false;
const checkCamera = () => { if (cameraCrashed) throw new Error('Camera giả của Chrome bị sập'); };

async function openChrome(profile) {
  cameraCrashed = false;
  const child = spawn(chromePath, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    ...bypassRelay, ...(turnOnly ? ['--ignore-certificate-errors'] : []), '--disable-gpu', '--no-first-run', '--mute-audio', '--enable-logging=stderr', '--use-fake-device-for-media-stream=fps=30',
    '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] });
  child.stderr.on('data', (d) => { cameraCrashed ||= String(d).includes('Detected crash of video capture service'); });
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !(fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').includes('\n')); i++) await sleep(100);
  const [port, wsPath] = fs.readFileSync(portFile, 'utf8').trim().split('\n');
  const ws = new WebSocket(`ws://127.0.0.1:${port}${wsPath}`);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  const loading = new Map(); // request chưa xong của từng trang, để báo lỗi nói được trang kẹt ở đâu
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (!msg.id) {
      const requests = loading.get(msg.sessionId);
      if (msg.method === 'Network.requestWillBeSent') requests?.set(msg.params.requestId, msg.params.request.url);
      if (/^Network\.loadingF/.test(msg.method)) requests?.delete(msg.params.requestId);
      return;
    }
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
  };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  async function openPage(url, { width = 1500, height = 950, mobile = false, denyCamera = false, session } = {}) {
    // Mỗi người một hồ sơ riêng như hai máy khác nhau.
    const { browserContextId } = await send('Target.createBrowserContext');
    for (const [name, setting] of [['microphone', 'granted'], ['camera', denyCamera ? 'denied' : 'granted']]) {
      await send('Browser.setPermission', { permission: { name }, setting, origin: new URL(url).origin, browserContextId });
    }
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const cmd = (method, params) => send(method, params, sessionId);
    const requests = new Map();
    loading.set(sessionId, requests);
    await cmd('Page.enable');
    await cmd('Network.enable');
    await cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `(${pageCode})(${JSON.stringify(session || null)})` });
    const run = async (expression) => {
      const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    const until = async (what, expression, seconds = 20) => {
      for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(200)) {
        checkCamera();
        const value = await run(expression).catch(() => false);
        if (value) return value;
      }
      throw new Error(`Chờ quá lâu: ${what}. Trang đang hiện: ${(await run(`(document.querySelector('main') || document.body).innerText`)).slice(0, 800)}`
        + `\nRequest chưa xong: ${[...requests.values()].join(', ') || 'không có'}`);
    };
    // Trang tải không xong thì mở lại và in ra request bị kẹt.
    for (let i = 1; ; i++) {
      requests.clear();
      await cmd('Page.navigate', { url: 'about:blank' });
      cmd('Page.navigate', { url }).catch(() => {});
      try {
        await until('tải trang', `location.href !== 'about:blank' && document.readyState === 'complete'`, 8);
        break;
      } catch (e) {
        if (cameraCrashed || i >= 3) throw e;
        console.log(`LƯU Ý | Trang tải không xong, mở lại lần ${i}. ${e.message.split('\n').pop()}`);
      }
    }
    return {
      run, until,
      sees: (text, seconds) => until(`thấy "${text}"`, `document.body.innerText.includes(${JSON.stringify(text)})`, seconds),
      click: (label) => until(`nút "${label}"`, `(() => { const b = [...document.querySelectorAll('button')].find((b) =>
        !b.disabled && (b.innerText.trim() === ${JSON.stringify(label)} || b.ariaLabel === ${JSON.stringify(label)})); b?.click(); return !!b; })()`),
      type: (selector, value) => until(selector, `(() => { const i = document.querySelector(${JSON.stringify(selector)});
        if (!i) return false; i.value = ${JSON.stringify(value)}; i.dispatchEvent(new Event('input')); return true; })()`),
      shot: async (name) => {
        if (!shots) return;
        fs.mkdirSync(shots, { recursive: true });
        fs.writeFileSync(path.join(shots, `${name}.png`), Buffer.from((await cmd('Page.captureScreenshot')).data, 'base64'));
      },
      close: () => send('Target.closeTarget', { targetId }),
    };
  }
  async function close() {
    const exited = new Promise((resolve) => child.once('exit', resolve));
    await send('Browser.close').catch(() => {});
    await Promise.race([exited, sleep(5000)]);
    if (child.exitCode === null) { child.kill(); await Promise.race([exited, sleep(5000)]); }
  }
  return { openPage, close };
}

// ------------------------------------------------------------------ Mã chạy trong trang
function pageCode(session) {
  if (session && location.origin !== 'null') for (const [k, v] of Object.entries(session)) localStorage.setItem(k, v);
  const pcs = [];
  window.RTCPeerConnection = class extends window.RTCPeerConnection {
    constructor(...args) { super(...args); pcs.push(this); }
  };
  window.measure = async () => {
    const out = {};
    for (const pc of pcs) {
      if (pc.connectionState !== 'connected') continue;
      const all = [...(await pc.getStats()).values()];
      const pair = all.find((s) => s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded');
      const remote = all.find((s) => s.id === pair?.remoteCandidateId);
      const local = all.find((s) => s.id === pair?.localCandidateId);
      for (const rtp of all.filter((s) => s.type === 'inbound-rtp' && s.packetsReceived)) {
        out.path = local?.candidateType === 'relay' ? `TURN/${local.relayProtocol} ${local.url}` : remote && `${remote.protocol}:${remote.port} (${remote.candidateType})`;
        if (rtp.kind === 'video') {
          Object.assign(out, { width: rtp.frameWidth, height: rtp.frameHeight, frames: rtp.framesDecoded, codec: all.find((s) => s.id === rtp.codecId)?.mimeType });
        } else Object.assign(out, { energy: rtp.totalAudioEnergy, packets: rtp.packetsReceived });
      }
    }
    return out;
  };
}

async function measureBoth(pages) {
  // Đợi cả hai lên 720p (WebRTC tăng dần độ nét), rồi đo 5 giây.
  let before;
  for (let i = 0; i < 40; i++) {
    checkCamera();
    before = await Promise.all(pages.map((p) => p.run('measure()')));
    if (before.every((m) => m.height === 720 && m.energy > 0)) break;
    await sleep(1000);
  }
  const t0 = Date.now();
  await sleep(5000);
  const after = await Promise.all(pages.map((p) => p.run('measure()')));
  const seconds = (Date.now() - t0) / 1000;
  return after.map((m, i) => {
    const fps = (m.frames - before[i].frames) / seconds;
    const line = `${['Nhân viên', 'Khách'][i]} nhận ${m.width}x${m.height} ${fps.toFixed(1)} hình/giây ${m.codec}, qua ${m.path}`;
    assert(m.width === 1280 && m.height === 720, line);
    assert(fps >= 24, `${line}: hình quá giật`);
    assert(m.energy > before[i].energy && m.packets > before[i].packets, `${line}: không có tiếng`);
    // prflx: Docker Desktop đổi cổng nguồn UDP của LiveKit nên trình duyệt thấy cổng khác 7882.
    assert.match(m.path ?? '', turnOnly ? /^TURN\/tls turns:/ : tcpOnly ? /^tcp:7881 / : /^udp:(7882 |\d+ \(prflx\))/, line);
    return `${line}, có tiếng`;
  });
}

async function main() {
  assert(chromePath, 'Không tìm thấy Chrome, đặt CHROME_PATH');
  assert(env.ADMIN_PASSWORD, 'Thiếu ADMIN_PASSWORD trong .env, chạy make secrets');
  const ok = (text) => console.log(`PASS | ${text}`);
  const email = env.ADMIN_EMAIL || 'admin@kallo.local';
  const login = await api('POST', '/auth/login', { email, password: env.ADMIN_PASSWORD }, false);
  assert.equal(login.status, 200, 'Đăng nhập thất bại');
  const adminToken = token = login.body.access_token;

  assert.equal((await api('POST', '/video/webhook', {}, false)).status, 401);
  assert.equal((await api('GET', '/video/calls', undefined, false)).status, 401);
  assert.equal((await api('POST', '/video/guest/join', { invite: '0'.repeat(64), name: 'x' }, false)).status, 404);
  ok('Webhook giả, người chưa đăng nhập và mã mời sai đều bị từ chối');

  // Nhân viên thử: máy nhánh riêng, nằm trong queue sales.
  const agent = { extension: String(randomInt(970000, 979999)), name: 'Nhân viên kiểm tra video',
    email: `video-${randomBytes(4).toString('hex')}@kallo.local`, password: randomBytes(12).toString('hex') };
  let member = '';
  const undo = [];
  const setup = async (method, url, body) => {
    const r = await api(method, url, body);
    assert(r.status < 300, `${method} ${url}: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const asterisk = (cmd) => execFileSync('docker', ['exec', 'kallo-asterisk', 'asterisk', '-rx', cmd], { encoding: 'utf8' });
  const queuePaused = async (want, seconds) => {
    let line;
    for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(500)) {
      line = asterisk('queue show sales').replace(/\x1b\[[\d;]*m/g, '').split('\n').find((l) => l.includes(member));
      if (line && line.includes('(paused') === want) return;
    }
    throw new Error(`Queue phải ${want ? 'tạm dừng' : 'mở lại'}, Asterisk đang báo: ${line || 'không thấy máy nhánh'}`);
  };

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'kallo-video-'));
  let chrome;
  let id = '';
  const get = async () => (await api('GET', `/video/calls/${id}`)).body;
  const waitCall = async (what, test) => {
    let c;
    for (let i = 0; i < 50; i++) { c = await get(); if (test(c)) return c; await sleep(200); }
    throw new Error(`Chờ quá lâu: ${what}: ${JSON.stringify(c)}`);
  };
  try {
    const ext = await setup('POST', '/extensions', { number: agent.extension, display_name: agent.name });
    undo.push(['DELETE', `/extensions/${ext.id}`]);
    member = `PJSIP/${agent.extension}@${ext.tenant_id}.${env.SIP_DOMAIN_SUFFIX || 'kallo.local'}`;
    undo.push(['DELETE', `/agents/${(await setup('POST', '/agents', agent)).id}`]);
    asterisk(`queue add member ${member} to sales`);
    await queuePaused(false, 5);
    const signIn = await setup('POST', '/auth/login', { email: agent.email, password: agent.password });
    token = signIn.access_token;
    const session = { kallo_token: token, kallo_role: signIn.role, kallo_email: agent.email };

    chrome = await openChrome(profile);
    const staff = await chrome.openPage(`${web}/app/video`, { session });
    await staff.click('Tạo cuộc gọi');
    const link = await staff.until('link mời', `[...document.querySelectorAll('input')].map((i) => i.value).find((v) => v.includes('/v#'))`);
    id = (await staff.run('location.pathname')).split('/').pop();
    assert.equal((await get()).status, 'waiting');
    await staff.until('xem trước camera', 'document.querySelector("video")?.videoWidth > 0');
    await staff.shot('1-nhan-vien-chuan-bi');
    ok('Nhân viên tạo cuộc gọi trên Dashboard và nhận link mời');
    const local = new URL(link);
    const guestUrl = `${web}${local.pathname}${local.hash}`;

    const guest = await chrome.openPage(guestUrl);
    await guest.type('input', 'Khách kiểm tra');
    await guest.shot('2-khach-chuan-bi');
    await guest.click('Vào cuộc gọi');
    await guest.sees('Nhân viên sẽ vào trong giây lát');
    const waiting = await waitCall('khách có mặt', (c) => c.guest_present);
    assert.equal(waiting.status, 'waiting');
    assert.equal(waiting.guest_name, 'Khách kiểm tra');
    await staff.sees('Khách đang chờ bạn trong phòng');
    ok('Khách vào chỉ bằng link, nhân viên được báo ngay');

    await staff.click('Vào cuộc gọi');
    await staff.sees('Khách kiểm tra,');
    await waitCall('chuyển active', (c) => c.status === 'active');
    for (const line of await measureBoth([staff, guest])) ok(line);
    await queuePaused(true, 5);
    ok('Nhân viên vào phòng thì queue tạm dừng chia cuộc');

    if (outage) {
      execFileSync('docker', ['kill', 'kallo-livekit'], { stdio: 'ignore' });
      const t0 = Date.now();
      while ((await get()).status === 'active' && Date.now() - t0 < 120_000) await sleep(1000);
      const lost = await get();
      assert(lost.status === 'ended' && lost.end_reason === 'server_lost', JSON.stringify(lost));
      const seconds = Math.round((Date.now() - t0) / 1000);
      await queuePaused(false, 5);
      assert.equal((await fetch(`${direct}/api/v1/video/calls`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } })).status, 503);
      await staff.sees('Mất kết nối', 60);
      await guest.sees('Mất kết nối', 60);
      ok(`Máy chủ video chết: sau ${seconds} giây cuộc được đóng, queue mở lại, API trả 503, hai bên được báo`);
      return;
    }
    await staff.shot('3-nhan-vien-trong-phong');
    await guest.shot('4-khach-trong-phong');

    await guest.click('Tắt camera');
    await staff.sees('đang tắt camera');
    await guest.click('Bật camera');
    await staff.until('hình trở lại', 'document.querySelector("[data-testid=remote-video]")?.videoWidth > 0');
    await guest.click('Tắt micro');
    await staff.sees('Bên kia đang tắt micro');
    await guest.click('Bật micro');
    ok('Tắt, bật camera và micro: bên kia thấy đúng');

    // Khách mở link lần nữa trên điện thoại, không cho dùng camera: thay tab cũ, vẫn gọi được bằng tiếng.
    const phone = await chrome.openPage(guestUrl, { width: 390, height: 844, mobile: true, denyCamera: true });
    await phone.sees('Chưa có quyền dùng camera');
    await phone.type('input', 'Khách kiểm tra');
    await phone.shot('5-dien-thoai-chuan-bi');
    await phone.click('Vào cuộc gọi');
    await guest.sees('Cuộc gọi đang mở ở nơi khác');
    await phone.until('nhận hình nhân viên', 'document.querySelector("[data-testid=remote-video]")?.videoWidth > 0');
    await staff.sees('đang tắt camera');
    await sleep(1000);
    const heard = (await staff.run('measure()')).packets;
    await sleep(1500);
    assert((await staff.run('measure()')).packets > heard, 'Nhân viên không nhận được tiếng từ điện thoại');
    const still = await get();
    assert(still.status === 'active' && still.guest_present, `Tab cũ rời làm sai hiện diện: ${JSON.stringify(still)}`);
    await phone.shot('6-dien-thoai-trong-phong');
    ok('Mở link ở thiết bị thứ hai thay tab cũ; từ chối camera vẫn gọi được bằng tiếng');

    await staff.click('Kết thúc');
    await staff.sees('Cuộc gọi đã kết thúc');
    await phone.sees('Cuộc gọi đã kết thúc');
    const done = await get();
    assert(done.status === 'ended' && done.end_reason === 'hangup' && done.duration > 0 && !done.agent_present, JSON.stringify(done));
    await queuePaused(false, 5);
    ok(`Kết thúc: cả hai bên bị ngắt, queue mở lại, lịch sử ghi ${done.duration} giây`);

    const late = await chrome.openPage(guestUrl);
    await late.type('input', 'Đến muộn');
    await late.click('Vào cuộc gọi');
    await late.sees('Cuộc gọi đã kết thúc hoặc link đã hết hạn');
    await staff.click('Về danh sách');
    await staff.sees('Bấm kết thúc');
    await staff.shot('7-lich-su');
    ok('Link cũ không dùng lại được; lịch sử hiện trên Dashboard');
  } finally {
    if (id) await api('POST', `/video/calls/${id}/end`).catch(() => {});
    await chrome?.close();
    if (member) asterisk(`queue remove member ${member} from sales`);
    token = adminToken;
    for (const [method, url] of undo.reverse()) {
      const r = await api(method, url).catch((e) => ({ status: e.message }));
      if (r.status !== 204) console.log(`LƯU Ý | Chưa dọn được ${method} ${url}: ${r.status}`);
    }
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch (e) {
      console.log(`LƯU Ý | Chưa xóa được thư mục tạm ${profile}: ${e.code}`); // Windows còn khóa file
    }
  }
}

try {
  assert([outage, tcpOnly, turnOnly].filter(Boolean).length <= 1, 'Chạy --tcp, --turn và --outage riêng từng lượt');
  if (turnOnly) startTurn();
  if (tcpOnly && lanIp) startLiveKit(lanIp);
  udpBlock(tcpOnly);
  for (let i = 1; ; i++) {
    try { await main(); break; } catch (e) {
      // Tiến trình camera giả của Chrome đôi khi tự sập (Chrome ghi log rõ); lỗi khác vẫn là hỏng.
      if (!cameraCrashed || i >= 4) throw e;
      console.log(`LƯU Ý | Camera giả của Chrome bị sập, chạy lại từ đầu lần ${i}`);
    }
  }
  console.log(`KẾT QUẢ VIDEO (${turnOnly ? 'TURN/TLS' : tcpOnly ? 'TCP' : outage ? 'MẤT MÁY CHỦ' : 'UDP'}): TẤT CẢ PASS`);
} catch (error) {
  console.error(`FAIL | ${error.message}`);
  process.exitCode = 1;
} finally {
  if (turnOnly) stopTurn();
  if (tcpOnly) udpBlock(false);
  if (outage || (tcpOnly && lanIp)) startLiveKit();
}
