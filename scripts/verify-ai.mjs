#!/usr/bin/env node
/**
 * Kiểm tra trọn vòng Kallo AI như một web bên ngoài: gửi ghi âm bằng khóa API, nhận webhook có chữ ký, đọc
 * kết quả, xin token widget, sửa, rồi xóa. Cần ai-worker đang chạy và GROQ_API_KEY.
 *
 *   KALLO_URL=http://127.0.0.1:8081 KALLO_API_KEY=kallo_sk_... node scripts/verify-ai.mjs [file.wav]
 *
 * file.wav kèm file-in.wav và file-out.wav thì gửi hai kênh riêng. Không có file thì gửi một bản chữ mẫu.
 * WEBHOOK_HOST là tên máy này nhìn từ backend (mặc định host.docker.internal); "off" = bỏ qua webhook.
 */
import { createHmac, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';

const base = (process.env.KALLO_URL || 'http://127.0.0.1:8081') + '/api/v1';
const key = process.env.KALLO_API_KEY;
const file = process.argv[2];
const webhookHost = process.env.WEBHOOK_HOST || 'host.docker.internal';
if (!key) {
  console.error('Thiếu KALLO_API_KEY (tạo ở Dashboard > Cài đặt > Tích hợp)');
  process.exit(2);
}

let failed = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? ` (${detail})` : ''}`);
  if (!ok) failed++;
}

async function call(method, path, body, token = key) {
  const form = body instanceof FormData;
  const res = await fetch(base + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body && !form ? { 'Content-Type': 'application/json' } : {}) },
    body: body && !form ? JSON.stringify(body) : body,
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    /* phản hồi rỗng hoặc âm thanh */
  }
  return { status: res.status, data };
}

const ref = `verify-${randomBytes(4).toString('hex')}`;
const received = [];
const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => (raw += c));
  req.on('end', () => {
    received.push({ raw, signature: String(req.headers['x-kallo-signature'] || '') });
    res.end('ok');
  });
});

let hook = null;
let id = '';
try {
  if (webhookHost !== 'off') {
    await new Promise((r) => server.listen(0, r));
    const url = `http://${webhookHost}:${server.address().port}/hook`;
    const made = await call('POST', '/integration/webhooks', { url, events: ['call.ai_done'] });
    hook = made.data;
    check('Đăng ký webhook call.ai_done', made.status === 201 && !!hook?.secret, `HTTP ${made.status}`);
  }

  let sent;
  if (file) {
    const form = new FormData();
    form.set('external_ref', ref);
    form.set('direction', process.env.DIRECTION || 'inbound');
    form.set('occurred_at', process.env.OCCURRED_AT || new Date().toISOString());
    if (process.env.KNOWN_PHONES) form.set('known_phones', process.env.KNOWN_PHONES);
    const sides = [file.replace(/\.wav$/, '-in.wav'), file.replace(/\.wav$/, '-out.wav')];
    if (sides.every((f) => f !== file && fs.existsSync(f))) {
      form.set('audio_caller', new Blob([fs.readFileSync(sides[0])]), 'caller.wav');
      form.set('audio_callee', new Blob([fs.readFileSync(sides[1])]), 'callee.wav');
    } else {
      form.set('audio', new Blob([fs.readFileSync(file)]), 'audio');
    }
    sent = await call('POST', '/ai/analyses', form);
  } else {
    sent = await call('POST', '/ai/analyses', {
      external_ref: ref,
      direction: 'inbound',
      transcript: [
        { speaker: 'agent', start: 0, end: 3, text: 'Dạ em chào chị, em có thể giúp gì ạ?' },
        { speaker: 'customer', start: 3, end: 8, text: 'Đơn hàng của chị trễ ba ngày rồi, chị rất bực. Gọi lại số 0912345678 nhé.' },
        { speaker: 'agent', start: 8, end: 13, text: 'Em xin lỗi chị, em kiểm tra và gọi lại trong chiều nay ạ. Phí giao 30.000 đồng em hoàn lại.' },
      ],
    });
  }
  id = sent.data?.analysis_id || '';
  check('Gửi để phân tích', sent.status === 202 && !!id, `HTTP ${sent.status} ${JSON.stringify(sent.data)}`);
  if (!id) throw new Error('không có analysis_id');

  let r = null;
  const deadline = Date.now() + 180_000;
  while (Date.now() < deadline) {
    r = (await call('GET', `/ai/analyses/${id}`)).data;
    if (r?.status === 'done' || r?.status === 'failed') break;
    await new Promise((ok) => setTimeout(ok, 1500));
  }
  check('Phân tích hoàn tất', r?.status === 'done', `${r?.status} ${r?.error_code || ''} ${r?.error || ''}`);
  check('Kết quả giữ external_ref và schema_version', r?.external_ref === ref && r?.schema_version === 1);
  check('Có bản chữ và tóm tắt', r?.segments?.length > 0 && r?.summary?.length > 0);
  const ids = new Set((r?.segments || []).map((s) => s.id));
  const cited = [...(r?.summary || []), ...(r?.alerts || []), ...(r?.entities || [])];
  check('Mọi kết luận đều trích câu có thật', cited.every((x) => x.evidence.length > 0 && x.evidence.every((e) => ids.has(e))));
  check('Số cá nhân bị che trong bản chữ', !/\b0\d{9}\b/.test(JSON.stringify(r)));

  if (hook) {
    for (let i = 0; i < 20 && !received.length; i++) await new Promise((ok) => setTimeout(ok, 500));
    const got = received.find((x) => x.raw.includes(id));
    const sig = Object.fromEntries((got?.signature || '').split(',').map((p) => p.split('=')));
    const mac = got ? createHmac('sha256', hook.secret).update(`${sig.t}.${got.raw}`).digest('hex') : '';
    check('Webhook tới, đúng chữ ký', !!got && mac === sig.v1);
    const data = got ? JSON.parse(got.raw).data : {};
    check('Webhook có schema_version và kết quả', data.schema_version === 1 && data.external_ref === ref && !!data.insight);
  }

  const token = (await call('POST', `/ai/analyses/${id}/widget-token`, { can_edit: true, user: 'verify' })).data?.token;
  check('Token widget đọc được đúng phân tích này', (await call('GET', `/ai/analyses/${id}`, null, token)).status === 200);
  check('Token widget không đọc được danh sách', (await call('GET', '/ai/analyses', null, token)).status === 401);
  const edited = await call('PATCH', `/ai/analyses/${id}/review`, { summary: ['Đã sửa bằng tay'] }, token);
  check('Sửa giữ lại bản gốc', edited.data?.summary?.[0]?.text === 'Đã sửa bằng tay' && edited.data?.review?.original_summary?.length > 0);
} catch (err) {
  check('Chạy hết các bước', false, err.message);
} finally {
  if (id) {
    const del = await call('DELETE', `/ai/analyses/${id}`);
    check('Xóa sạch', del.status === 204 && (await call('GET', `/ai/analyses/${id}`)).status === 404);
  }
  if (hook) await call('DELETE', `/integration/webhooks/${hook.id}`);
  server.close();
}
process.exit(failed ? 1 : 0);
