#!/usr/bin/env node
// Đo tải gọi video kèm thoại: 10 phòng (mỗi phòng 2 người gửi 720p + tiếng, 2 người nhận cả hai, nặng
// hơn một cuộc 1-1 thật khoảng 1,5 lần)
// cùng 5 cuộc thoại SIPp. So tiếng thoại lúc không có video và lúc đủ tải video.
//   docker compose --profile video up -d --wait
//   node scripts/load-test-video.mjs            ROOMS=10 CALLS=5 DURATION=60 đổi được bằng biến môi trường
// Bộ tạo tải chạy chung máy nên CPU còn trống ít hơn thực tế. Chạy lúc không có cuộc gọi thật.
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const rooms = Number(process.env.ROOMS || 10), calls = Number(process.env.CALLS || 5), duration = Number(process.env.DURATION || 60);
const env = Object.fromEntries(fs.readFileSync('.env', 'utf8').split(/\r?\n/)
  .map((line) => line.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const key = env.LIVEKIT_API_KEY || 'kallo', secret = env.LIVEKIT_API_SECRET;
assert(secret, 'Thiếu LIVEKIT_API_SECRET trong .env, chạy make secrets');
const run = promisify(execFile);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const LK = 'livekit/livekit-cli:v3.0.2', PY = 'python:3.13-alpine';

async function roomService(method, body) {
  const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const head = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ iss: key, nbf: now - 5, exp: now + 60, video: { roomCreate: true, roomList: true } })}`;
  const jwt = `${head}.${createHmac('sha256', secret).update(head).digest('base64url')}`;
  const res = await fetch(`http://127.0.0.1:7880/twirp/livekit.RoomService/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` }, body: JSON.stringify(body) });
  const text = await res.text();
  assert(res.ok, `${method}: HTTP ${res.status} ${text}`);
  return JSON.parse(text);
}

// Nghe RTP Asterisk gửi ra (cổng 10000-10100) ngay trong network của nó; đếm gói thiếu, gói trễ và khoảng lặng dài nhất.
const SNIFF = `
import socket,struct,sys,time
s=socket.socket(socket.AF_PACKET,socket.SOCK_RAW,socket.ntohs(3));s.setsockopt(socket.SOL_SOCKET,socket.SO_RCVBUF,8<<20);s.settimeout(1)
end=time.time()+int(sys.argv[1]);st={}
while time.time()<end:
    try:p,a=s.recvfrom(2048)
    except TimeoutError:continue
    if a[2]!=4 or len(p)<54 or p[12:14]!=b'\\x08\\x00' or p[23]!=17:continue
    o=14+(p[14]&15)*4;sp=struct.unpack('!H',p[o:o+2])[0];r=p[o+8:]
    if not 10000<=sp<=10100 or sp%2 or len(r)<12 or r[0]>>6!=2:continue
    q=struct.unpack('!H',r[2:4])[0];t=time.time();x=st.get(r[8:12])
    if x is None:st[r[8:12]]=[1,0,t,0.0,q,0];continue
    x[1]+=max(0,((q-x[4])&65535)-1);x[0]+=1;x[3]=max(x[3],t-x[2]);x[5]+=t-x[2]>.1;x[2]=t;x[4]=q
v=[x for x in st.values() if x[0]>50]
print(len(v),sum(x[0] for x in v),sum(x[1] for x in v),sum(x[5] for x in v),round(max([x[3] for x in v] or [0])*1000))`;

async function voice(label) {
  const sip = run('bash', ['scripts/load-test.sh'], { env: { ...process.env, STEPS: String(calls), DURATION: String(duration - 15), MSYS_NO_PATHCONV: '1' } })
    .then((r) => r.stdout, (e) => { throw new Error(`load-test.sh hỏng: ${e.stdout}${e.stderr}`); });
  const sniff = run('docker', ['run', '--rm', '--network', 'container:kallo-asterisk', '--cap-add', 'NET_RAW', PY, 'python', '-c', SNIFF, String(duration)]);
  const [out, rtp] = await Promise.all([sip, sniff]);
  const [streams, packets, missing, late, gap] = rtp.stdout.trim().split(' ').map(Number);
  const loss = 100 * (missing + late) / (packets + missing);
  console.log(`Thoại ${label}: ${out.match(/\| (\d+\/\d+)/)?.[1]} cuộc thành công, ${streams} luồng, ${packets} gói, thiếu ${missing}, trễ trên 100 ms ${late} (${loss.toFixed(2)}%), khoảng lặng dài nhất ${gap} ms`);
  return { streams, loss };
}

const stats = () => docker('stats', '--no-stream', '--format', '{{.Name}} {{.CPUPerc}} {{.MemUsage}}', 'kallo-livekit', 'kallo-asterisk')
  .split('\n').map((l) => ({ name: l.split(' ')[0], cpu: parseFloat(l.split(' ')[1]), mem: l.split(' ')[2] }));

const names = Array.from({ length: rooms }, (_, i) => `loadtest_${process.pid}_${i}`);
const load = names.map((n) => `kallo-${n}`);
for (const image of [LK, PY]) docker('pull', '-q', image);
assert.deepEqual((await roomService('ListRooms', {})).rooms || [], [], 'Đang có phòng video thật, hãy chờ kết thúc');
console.log(`${docker('exec', 'kallo-livekit', 'nproc')} vCPU | ${rooms} phòng video, ${calls} cuộc thoại, ${duration} giây`);
try {
  const quiet = await voice('khi chưa có video');
  for (const name of names) await roomService('CreateRoom', { name, max_participants: 4, empty_timeout: 60, departure_timeout: 10 });
  // Chung network với LiveKit để tới được NODE_IP 127.0.0.1 trên máy dev.
  names.forEach((name, i) => docker('run', '-d', '--name', load[i], '--network', 'container:kallo-livekit',
    '-e', `LIVEKIT_API_KEY=${key}`, '-e', `LIVEKIT_API_SECRET=${secret}`, '-e', 'LIVEKIT_LEGACY_AUTH=1', LK, '--url', 'http://127.0.0.1:7880', '--yes',
    'perf', 'load-test', '--room', name, '--video-publishers', '2', '--audio-publishers', '2', '--subscribers', '2',
    '--video-codec', 'vp8', '--duration', `${duration + 40}s`));
  await sleep(12000);
  const samples = [];
  let sampling = true;
  const sampler = (async () => { while (sampling) { samples.push(stats()); await sleep(1500); } })();
  const busy = await voice(`cùng ${rooms} phòng video`);
  sampling = false; await sampler;
  const live = (await roomService('ListRooms', {})).rooms || [];
  for (const name of ['kallo-livekit', 'kallo-asterisk']) {
    const s = samples.flat().filter((x) => x.name === name), cpu = s.map((x) => x.cpu);
    console.log(`${name}: CPU trung bình ${(cpu.reduce((a, b) => a + b, 0) / cpu.length).toFixed(0)}%, đỉnh ${Math.max(...cpu).toFixed(0)}% của một lõi, RAM ${s.at(-1).mem}`);
  }
  for (const c of load) execFileSync('docker', ['wait', c], { stdio: 'ignore', timeout: 90000 });
  const report = load.map((c) => execFileSync('sh', ['-c', `docker logs ${c} 2>&1`], { encoding: 'utf8' }));
  if (process.env.VERBOSE) console.log(report[0]);
  console.log(`Phòng còn mở khi đo xong: ${live.filter((r) => names.includes(r.name)).length}/${rooms}`);
  const totals = report.map((r) => r.match(/│ Total\s+│ (\d+)\/(\d+)\s+│ ([\d.]+)mbps.*?│ \d+ \(([\d.]+)%\)/)?.slice(1).map(Number));
  const bad = totals.findIndex((x) => !x);
  assert(bad < 0, `Không đọc được kết quả lk:\n${report[bad]?.slice(-600)}`);
  const lost = Math.max(...totals.map((x) => x[3]));
  console.log(`Video: LiveKit gửi ra ${totals.reduce((a, x) => a + x[2], 0).toFixed(0)} Mbps, mất gói cao nhất một phòng ${lost}%`);
  assert(busy.streams === calls && quiet.streams === calls, 'Số luồng thoại đo được không khớp số cuộc');
  // Gói tới trễ trên 100 ms coi như mất. Khoảng lặng dài nhất chỉ in để tham khảo: Docker Desktop dao động
  // 90-300 ms ngay cả khi không có video.
  assert(busy.loss < 1, 'Thoại bị ảnh hưởng khi chạy cùng video');
  assert(totals.every((x) => x[0] === x[1]) && lost < 1, 'Video thiếu luồng hoặc mất gói từ 1%');
  assert.equal(live.length, rooms, 'Có phòng video bị đóng giữa chừng');
  console.log('KẾT QUẢ TẢI VIDEO: ĐẠT');
} catch (e) {
  console.error(`FAIL | ${e.message}`);
  process.exitCode = 1;
} finally {
  execFileSync('docker', ['rm', '-f', ...load], { stdio: 'ignore' });
  for (const room of names) await roomService('DeleteRoom', { room }).catch(() => {});
}
