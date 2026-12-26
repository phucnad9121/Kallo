import test from 'node:test';
import assert from 'node:assert/strict';
import { InsightClient } from '../src/api.ts';
import { clock, dateText, valueText } from '../src/format.ts';

globalThis.document = { baseURI: 'https://crm.example.com/orders/1' };

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

// Ghi lại mọi lời gọi và trả lần lượt các phản hồi đã định.
function fakeFetch(...replies) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    return replies.shift();
  };
  return calls;
}
const client = () => new InsightClient('ana_1', '/api/kallo-token', 'https://pbx.example.com/api/v1');

test('lấy token từ web chủ rồi mới gọi API, giữ quyền sửa', async () => {
  const calls = fakeFetch(json({ token: 'kallo_wt_a', can_edit: true }), json({ status: 'done' }), json({ status: 'done' }));
  const c = client();
  await c.get();
  await c.review({ entities: [{ id: 'e1' }] });
  assert.equal(calls[0].url, 'https://crm.example.com/api/kallo-token?analysis_id=ana_1');
  assert.equal(calls[1].url, 'https://pbx.example.com/api/v1/ai/analyses/ana_1');
  assert.equal(calls[1].init.headers.Authorization, 'Bearer kallo_wt_a');
  assert.equal(calls[2].init.method, 'PATCH');
  assert.equal(calls.length, 3, 'token được dùng lại');
  assert.equal(c.canEdit, true);
});

test('token hết hạn thì xin lại đúng một lần', async () => {
  const calls = fakeFetch(json({ token: 'kallo_wt_a' }), json({}), json({}, 401), json({ token: 'kallo_wt_b' }), json({ status: 'done' }));
  const c = client();
  await c.get();
  await c.get();
  assert.equal(calls.at(-1).init.headers.Authorization, 'Bearer kallo_wt_b');
  assert.equal(c.canEdit, false);
  fakeFetch(json({}, 401), json({ token: 'kallo_wt_c' }), json({}, 401));
  await assert.rejects(c.get(), /không có quyền/);
});

test('web chủ từ chối hoặc trả sai dạng thì báo lỗi, không gọi API', async () => {
  let calls = fakeFetch(json({}, 403));
  await assert.rejects(client().get(), /không có quyền/);
  assert.equal(calls.length, 1);
  calls = fakeFetch(json({ error: 'x' }));
  await assert.rejects(client().get(), /Không lấy được quyền/);
  assert.equal(calls.length, 1);
});

test('định dạng giờ, ngày và số tiền', () => {
  assert.equal(clock(65.4), '01:05');
  assert.equal(dateText('2027-01-09T10:00'), '10:00 09/01/2027');
  assert.equal(valueText('money', '6500000', 'VND'), '6.500.000 đ');
  assert.equal(valueText('phone', '*******281'), '*******281');
});
