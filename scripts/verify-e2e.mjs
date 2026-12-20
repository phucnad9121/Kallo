#!/usr/bin/env node
// Bài kiểm tra xuyên suốt (E2E): đăng nhập API, kết nối WebSocket, thực hiện cuộc gọi thật
// trên Asterisk, xác nhận có file ghi âm, có sự kiện WebSocket và có CDR trong Postgres.
import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

function loadEnv() {
  const env = { ...process.env };
  if (existsSync('.env')) {
    for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && !(m[1] in env)) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
  return env;
}

const env = loadEnv();
const API_BASE = env.API_BASE || 'http://127.0.0.1:8081';
const WS_BASE = API_BASE.replace(/^http/, 'ws');
const ADMIN_EMAIL = env.ADMIN_EMAIL || 'admin@kallo.local';
const ADMIN_PASSWORD = env.ADMIN_PASSWORD; // bắt buộc có trong .env (make secrets)
if (!ADMIN_PASSWORD) { console.error('Thiếu ADMIN_PASSWORD trong .env, chạy make secrets'); process.exit(2); }

let fails = 0;
function row(id, status, detail) {
  console.log(`${id.padEnd(10)} | ${status.padEnd(4)} | ${detail}`);
  if (status !== 'PASS') fails++;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function dockerExec(container, cmd) {
  return execSync(`docker exec ${container} ${cmd}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

async function main() {
  console.log('\nKiểm tra   | KQ   | Chi tiết');
  console.log('-----------+------+---------------------------------------------------------');

  // 1. Health API
  const healthRes = await fetch(`${API_BASE}/health`);
  row('E2E-1', healthRes.ok ? 'PASS' : 'FAIL', `GET /health -> HTTP ${healthRes.status}`);

  // 2. Đăng nhập lấy JWT
  const loginRes = await fetch(`${API_BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  const loginBody = await loginRes.json().catch(() => ({}));
  const token = loginBody.token || loginBody.access_token || '';
  row('E2E-2', loginRes.ok && token ? 'PASS' : 'FAIL', token ? `Đăng nhập ${ADMIN_EMAIL} nhận JWT` : `HTTP ${loginRes.status}`);
  if (!token) process.exit(1);

  const authHeaders = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  // 3. Kết nối WebSocket Realtime Gateway
  const wsEvents = [];
  const ws = new WebSocket(`${WS_BASE}/ws?token=${encodeURIComponent(token)}`);
  const wsOpened = await new Promise((resolve) => {
    const t = setTimeout(() => resolve(false), 4000);
    ws.addEventListener('open', () => { clearTimeout(t); resolve(true); });
    ws.addEventListener('error', () => { clearTimeout(t); resolve(false); });
    ws.addEventListener('message', (ev) => {
      try { wsEvents.push(JSON.parse(String(ev.data))); } catch { wsEvents.push({ raw: String(ev.data) }); }
    });
  });
  row('E2E-3', wsOpened ? 'PASS' : 'FAIL', wsOpened ? 'Kết nối WebSocket /ws thành công' : 'Không mở được WebSocket /ws');

  // 4. Đếm file ghi âm trước cuộc gọi và kích hoạt cuộc gọi thật qua Asterisk (600 echo + Playback có âm thanh thật)
  const beforeWav = dockerExec('kallo-asterisk', 'sh -c "ls -1 /var/spool/asterisk/recordings/*.wav 2>/dev/null | wc -l"');
  dockerExec('kallo-asterisk', 'asterisk -rx "channel originate Local/600@from-internal application Playback custom/ivr-greeting"');

  // Đồng thời gửi đổi trạng thái agent để kiểm chứng sự kiện realtime trên WebSocket
  await fetch(`${API_BASE}/api/v1/agents/self/status`, {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({ status: 'available' }),
  }).catch(() => {});

  // Chờ cuộc gọi phát lời chào, MixMonitor đóng file và backend lưu CDR
  await sleep(6000);

  const wavList = dockerExec('kallo-asterisk', 'sh -c "ls -t /var/spool/asterisk/recordings/*.wav 2>/dev/null"').split(/\r?\n/).filter(Boolean);
  const afterWav = String(wavList.length);
  const newestWav = wavList.find((f) => !/-(in|out)\.wav$/.test(f)) || '';
  const backendReadable = newestWav
    ? dockerExec('kallo-backend', `sh -c "test -r '${newestWav}' && wc -c < '${newestWav}'"`).trim()
    : '0';

  const wavCreated = Number(afterWav) > Number(beforeWav) && Number(backendReadable) > 44;
  row('E2E-4', wavCreated ? 'PASS' : 'FAIL', `file ghi âm: ${beforeWav} -> ${afterWav} (${newestWav}, ${backendReadable} bytes, backend đọc được)`);

  // 5. Kiểm tra CDR qua API
  const cdrRes = await fetch(`${API_BASE}/api/v1/calls?limit=10`, { headers: authHeaders });
  const cdrBody = await cdrRes.json().catch(() => ({}));
  const items = Array.isArray(cdrBody) ? cdrBody : (cdrBody.items || cdrBody.calls || []);
  row('E2E-5', cdrRes.ok && items.length > 0 ? 'PASS' : 'FAIL', `GET /api/v1/calls -> ${items.length} bản ghi CDR`);
  // Đối chiếu đúng Linkedid vừa kết thúc; danh sách có CDR cũ không đủ chứng minh.
  const ended = wsEvents.filter((event) => event.type === 'call.ended').at(-1)?.payload;
  if (ended?.linked_id) {
    const lookup = await fetch(`${API_BASE}/api/v1/calls/lookup?linked_id=${encodeURIComponent(ended.linked_id)}`, { headers: authHeaders });
    const call = await lookup.json().catch(() => ({}));
    row('E2E-5a', lookup.ok && call.linked_id === ended.linked_id ? 'PASS' : 'FAIL', 'CDR khớp Linkedid của sự kiện call.ended vừa nhận');
    if (lookup.ok && call.id) {
      const recording = await fetch(`${API_BASE}/api/v1/calls/${encodeURIComponent(call.id)}/recording`, { headers: { ...authHeaders, Range: 'bytes=0-43' } });
      const bytes = Buffer.from(await recording.arrayBuffer());
      const valid = recording.ok && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WAVE';
      row('E2E-5b', valid ? 'PASS' : 'FAIL', 'File WAV tải qua API thuộc đúng CDR vừa đối chiếu');
    } else row('E2E-5b', 'FAIL', 'Không xác định được CDR để đối chiếu ghi âm');
  } else row('E2E-5a', 'FAIL', 'Không có Linkedid cuộc gọi vừa kết thúc để đối chiếu CDR');

  // 6. Kiểm tra sự kiện WebSocket nhận được
  const eventTypes = [...new Set(wsEvents.map((e) => e.type || e.event || 'unknown'))];
  row('E2E-6', wsEvents.length > 0 ? 'PASS' : 'FAIL', `WebSocket nhận ${wsEvents.length} sự kiện: ${eventTypes.join(', ') || '(không có)'}`);

  ws.close();
  console.log('');
  if (fails === 0) {
    console.log('KẾT QUẢ E2E: TẤT CẢ PASS');
    process.exit(0);
  }
  console.log(`KẾT QUẢ E2E: ${fails} mục FAIL`);
  process.exit(1);
}

main().catch((err) => {
  console.error('Lỗi E2E:', err);
  process.exit(1);
});
