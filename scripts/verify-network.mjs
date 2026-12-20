#!/usr/bin/env node
// Chỉ đọc cấu hình, không mở firewall/restart dịch vụ, không in secrets.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isIPv4 } from 'node:net';

export function parseEnv(source) {
  return Object.fromEntries(source.split(/\r?\n/).flatMap((line) => {
    const match = /^\s*([A-Z_][A-Z_0-9]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match) return [];
    const value = match[2].replace(/^(['"])(.*)\1$/, '$2');
    return [[match[1], value]];
  }));
}
const loopback = (host) => !host || /^(localhost|.*\.localhost|127(?:\.\d+){3}|\[::1\]|0\.0\.0\.0)$/i.test(host);
const publicIPv4 = (ip) => isIPv4(ip) && !/^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\./.test(ip);

export function checkNetwork(env, { local = false, root = process.cwd(), certificates = true } = {}) {
  const errors = [];
  const need = (ok, message) => { if (!ok) errors.push(message); };
  const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
  const compose = read('docker-compose.yml'), firewall = read('scripts/firewall-setup.sh');
  const rtp = read('infra/asterisk/conf/rtp.conf'), turn = read('infra/coturn/turnserver.conf');
  need(/rtpstart=10000\b/.test(rtp) && /rtpend=10100\b/.test(rtp) && compose.includes('10000-10100:10000-10100/udp') && firewall.includes('10000:10100'), 'Dải RTP phải khớp Asterisk/Compose/firewall');
  need(/min-port=49160\b/.test(turn) && /max-port=49200\b/.test(turn) && compose.includes('49160-49200:49160-49200/udp') && firewall.includes('49160:49200'), 'Dải relay phải khớp Coturn/Compose/firewall');
  for (const port of ['3478', '5349']) need(firewall.includes(port), `Firewall thiếu cổng TURN ${port}`);
  if (local) return errors;
  const webURL = (raw, protocol) => {
    try { const u = new URL(raw); return u.protocol === protocol && !loopback(u.hostname) && !u.username && !u.password; } catch { return false; }
  };
  need(webURL(env.PUBLIC_BASE_URL, 'https:'), 'PUBLIC_BASE_URL cần HTTPS public');
  need(webURL(env.VOICE_WS_URL, 'wss:'), 'VOICE_WS_URL cần WSS public');
  need(env.KALLO_DOMAIN && !loopback(env.KALLO_DOMAIN) && !env.KALLO_DOMAIN.includes('://'), 'KALLO_DOMAIN cần tên miền public');
  need(env.ACME_EMAIL && env.ACME_EMAIL.includes('@') && !env.ACME_EMAIL.endsWith('@localhost'), 'Cần ACME_EMAIL hợp lệ');
  need(env.CORS_ORIGIN && env.CORS_ORIGIN !== '*' && env.CORS_ORIGIN.split(',').includes(env.PUBLIC_BASE_URL), 'CORS_ORIGIN cần chứa origin HTTPS dashboard cụ thể');
  need(publicIPv4(env.ASTERISK_PUBLIC_IP || ''), 'ASTERISK_PUBLIC_IP cần IPv4 public tĩnh');
  need(publicIPv4((env.TURN_EXTERNAL_IP || '').split('/')[0]), 'TURN_EXTERNAL_IP cần IPv4 public, tùy chọn public/private');
  const urls = (env.TURN_URLS || '').split(',').map((v) => v.trim()).filter(Boolean);
  let turnUDP = false, turnTCP = false, turnTLS = false;
  for (const raw of urls) {
    const match = /^(stun|stuns|turn|turns):([^/?#]+)(?:\?transport=(udp|tcp))?$/.exec(raw);
    let valid = false;
    if (match) {
      try { const u = new URL(`https://${match[2]}`); valid = !loopback(u.hostname) && !u.username && !u.password; } catch {}
      turnUDP ||= valid && match[1] === 'turn' && (!match[3] || match[3] === 'udp');
      turnTCP ||= valid && match[1] === 'turn' && match[3] === 'tcp';
      turnTLS ||= valid && match[1] === 'turns' && match[3] === 'tcp';
    }
    need(valid, 'TURN_URLS có URL không hợp lệ hoặc trỏ loopback');
  }
  need(turnUDP && turnTCP && turnTLS, 'Cần TURN/UDP, TURN/TCP và TURNS/TCP để kiểm thử các đường dự phòng');
  need(env.TURN_USER && env.TURN_PASSWORD, 'Thiếu TURN_USER/TURN_PASSWORD');
  if (certificates) for (const name of ['fullchain.pem', 'privkey.pem']) {
    need(env.TURN_TLS_DIR && fs.existsSync(path.resolve(root, env.TURN_TLS_DIR, name)), `TURN_TLS_DIR thiếu ${name}`);
  }
  return errors;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const filename = process.argv.includes('--env') ? process.argv[process.argv.indexOf('--env') + 1] : '.env';
    const errors = checkNetwork(parseEnv(fs.readFileSync(filename, 'utf8')), { local: process.argv.includes('--local') });
    for (const error of errors) console.error(`FAIL: ${error}`);
    console.log(errors.length ? `Chưa sẵn sàng: ${errors.length} mục cần cấu hình.` : 'PASS: cấu hình khớp; vẫn cần kiểm thử kết nối và nghe gọi thực tế.');
    process.exitCode = errors.length ? 1 : 0;
  } catch { console.error('Không đọc được file cấu hình. Chạy từ thư mục gốc dự án.'); process.exitCode = 1; }
}
