import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEnv, checkNetwork } from './verify-network.mjs';
const env = { PUBLIC_BASE_URL: 'https://pbx.example.org', VOICE_WS_URL: 'wss://pbx.example.org/sip',
  KALLO_DOMAIN: 'pbx.example.org', ACME_EMAIL: 'ops@example.org', CORS_ORIGIN: 'https://pbx.example.org',
  ASTERISK_PUBLIC_IP: '203.0.113.10', TURN_EXTERNAL_IP: '203.0.113.10/172.18.0.3',
  TURN_URLS: 'turn:turn.example.org:3478?transport=udp,turn:turn.example.org:3478?transport=tcp,turns:turn.example.org:5349?transport=tcp',
  TURN_USER: 'test-user', TURN_PASSWORD: 'test-password' };
const check = (value) => checkNetwork(value, { certificates: false });
test('đối chiếu cổng và cấu hình public hợp lệ', () => assert.deepEqual(check(env), []));
test('từ chối loopback, HTTPS thiếu WSS và thiếu fallback TURN', () => {
  for (const change of [{ VOICE_WS_URL: 'ws://pbx.example.org/sip' }, { VOICE_WS_URL: 'wss://127.0.0.1/sip' },
    { ASTERISK_PUBLIC_IP: '192.168.1.2' }, { TURN_EXTERNAL_IP: '127.0.0.1' },
    { TURN_URLS: 'turn:localhost:3478' }, { TURN_PASSWORD: '' }, { TURN_URLS: 'turn:turn.example.org:3478?transport=udp' }]) {
    assert.ok(check({ ...env, ...change }).length > 0, JSON.stringify(Object.keys(change)));
  }
});
test('local chỉ đối chiếu cổng, không giả định có IP public', () => assert.deepEqual(checkNetwork({}, { local: true }), []));
test('đọc dotenv không thực thi nội dung', () => assert.deepEqual(parseEnv('#comment\nTURN_USER="user"\nTURN_PASSWORD=literal$(cmd)\n'), { TURN_USER: 'user', TURN_PASSWORD: 'literal$(cmd)' }));
