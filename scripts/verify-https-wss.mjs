#!/usr/bin/env node
// Proxy HTTPS/WSS tạm trên loopback; chỉ tiến trình Node con tin CA test.
// Không cài CA vào Windows, không đổi cấu hình backend/URL SIP đang dùng.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const name = `kallo-https-check-${process.pid}`;
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'kallo-https-'));
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
let created = false;
let phase = 'tạo proxy';
try {
  docker('create', '--name', name, '--network', 'kallo-net', '--tmpfs', '/data', '--tmpfs', '/config',
    '-p', '127.0.0.1::443', '-e', 'KALLO_DOMAIN=localhost', '-e', 'ACME_EMAIL=admin@localhost',
    '-v', `${path.resolve('infra/caddy/Caddyfile')}:/etc/caddy/Caddyfile:ro`, 'caddy:2.10-alpine');
  created = true;
  docker('start', name);
  phase = 'đợi chứng chỉ local';
  const root = path.join(temporary, 'root.crt');
  let ready = false;
  for (let i = 0; i < 30; i++) {
    // Không dùng docker cp: lệnh đó không đọc được file trên tmpfs.
    try { fs.writeFileSync(root, docker('exec', name, 'cat', '/data/caddy/pki/authorities/local/root.crt')); ready = true; break; }
    catch {
      assert.equal(docker('inspect', '--format', '{{.State.Status}}', name), 'running', 'Proxy đã dừng trước khi tạo chứng chỉ');
      await delay(1000);
    }
  }
  assert.ok(ready, 'Proxy chưa tạo được chứng chỉ local');
  const published = docker('port', name, '443/tcp');
  const port = /^127\.0\.0\.1:(\d+)$/.exec(published)?.[1];
  assert.ok(port, 'Proxy test phải chỉ bind loopback');
  phase = 'kiểm tra đường gọi video';
  // Tới được LiveKit qua /rtc thì nhận 401 (thiếu token) hoặc 502 (chưa bật); /twirp phải rơi về web tĩnh.
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    const base = 'https://localhost:${port}';
    const on = ${docker('ps', '-q', '--filter', 'name=^kallo-livekit$', '--filter', 'health=healthy') ? 401 : 502};
    const rtc = await fetch(base + '/rtc/validate');
    if (rtc.status !== on) throw new Error('/rtc trả ' + rtc.status + ', cần ' + on);
    for (const p of ['/twirp/livekit.RoomService/ListRooms', '/rtc/..%2ftwirp/livekit.RoomService/ListRooms']) {
      const r = await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', redirect: 'manual' });
      if (r.status === 401 || r.status < 300 || /json/.test(r.headers.get('content-type'))) throw new Error(p + ' tới được LiveKit: ' + r.status);
    }`], { stdio: 'inherit', env: { ...process.env, NODE_EXTRA_CA_CERTS: root }, timeout: 20000 });
  console.log('PASS: báo hiệu video qua /rtc; /twirp không mở ra ngoài.');
  phase = 'kiểm tra API/event WSS/SIP WSS';
  execFileSync(process.execPath, ['scripts/verify-network-live.mjs'], {
    stdio: 'inherit', env: { ...process.env, NODE_EXTRA_CA_CERTS: root,
      NETWORK_TEST_BASE: `https://localhost:${port}`, NETWORK_TEST_SIP_WS: `wss://localhost:${port}/sip` },
    timeout: 45000,
  });
  console.log('PASS: HTTPS API, event WSS và SIP WSS qua Caddy; CA chỉ áp dụng cho tiến trình kiểm thử.');
} catch {
  console.error(`FAIL: HTTPS/WSS dừng ở bước ${phase}. Chưa được tính nghiệm thu thành công.`);
  process.exitCode = 1;
} finally {
  if (created) try { docker('rm', '-f', name); } catch { console.error(`Cần dọn container test ${name}`); process.exitCode = 1; }
  // Chỉ xóa thư mục tạm do chính lượt chạy tạo; không nhận đường dẫn từ .env/người dùng.
  assert.equal(path.dirname(path.resolve(temporary)), path.resolve(os.tmpdir()));
  assert.ok(path.basename(temporary).startsWith('kallo-https-'));
  fs.rmSync(temporary, { recursive: true, force: true });
}
