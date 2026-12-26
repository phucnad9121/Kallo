// Web tích hợp mẫu: giữ khóa API ở máy chủ và chỉ đưa token ngắn hạn cho trình duyệt.
//   KALLO_URL=http://127.0.0.1:8081 KALLO_API_KEY=... npm run demo   rồi mở http://127.0.0.1:4180
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const KALLO = (process.env.KALLO_URL || 'http://127.0.0.1:8081').replace(/\/+$/, '');
const KEY = process.env.KALLO_API_KEY;
const PORT = Number(process.env.PORT || 4180);
if (!KEY) {
  console.error('Cần biến môi trường KALLO_API_KEY');
  process.exit(1);
}

const kallo = (path, init = {}) =>
  fetch(`${KALLO}/api/v1${path}`, { ...init, headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' } });
const calls = async () => (await (await kallo('/ai/analyses?page_size=20')).json()).items;
const send = (res, status, type, body) => res.writeHead(status, { 'Content-Type': type }).end(body);
const sendJSON = (res, status, body) => send(res, status, 'application/json', JSON.stringify(body));

async function page(res, name) {
  const html = await readFile(new URL(name, import.meta.url), 'utf8');
  const first = name === 'blank.html' ? (await calls())[0]?.analysis_id : '';
  send(res, 200, 'text/html; charset=utf-8', html.replaceAll('{{API_BASE}}', `${KALLO}/api/v1`).replaceAll('{{ANALYSIS_ID}}', first || ''));
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/') return await page(res, 'crm.html');
    if (url.pathname === '/blank') return await page(res, 'blank.html');
    if (url.pathname === '/kallo-insight.iife.js') return send(res, 200, 'text/javascript', await readFile(new URL('../dist/kallo-insight.iife.js', import.meta.url)));
    if (url.pathname === '/api/calls') return sendJSON(res, 200, (await calls()).map((a) => ({ id: a.analysis_id, ref: a.external_ref || a.call_id, status: a.status })));
    if (url.pathname === '/api/kallo-token') {
      // Web thật phải kiểm tra ở đây: người đang đăng nhập có được xem cuộc gọi này không.
      const id = encodeURIComponent(url.searchParams.get('analysis_id') || '');
      const r = await kallo(`/ai/analyses/${id}/widget-token`, { method: 'POST', body: JSON.stringify({ can_edit: true, user: 'demo-user', ttl_sec: 900 }) });
      return sendJSON(res, r.status, await r.json());
    }
    if (url.pathname === '/api/notes' && req.method === 'POST') {
      let body = '';
      for await (const part of req) body += part;
      return sendJSON(res, 200, { saved_at: new Date().toISOString(), ...JSON.parse(body) });
    }
    send(res, 404, 'text/plain', 'not found');
  } catch (e) {
    console.error(e.message);
    if (!res.headersSent) sendJSON(res, 502, { error: 'upstream' });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`http://127.0.0.1:${PORT}`));
