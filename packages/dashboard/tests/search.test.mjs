import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const ts = createRequire(import.meta.url)('../node_modules/typescript');
const source = ts.transpileModule(fs.readFileSync(new URL('../src/components/search.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const box = { exports: {} };
vm.runInNewContext(source, box);
const { matches, localPhone, phoneForms } = box.exports;

test('tìm tên không phân biệt dấu và hoa thường', () => {
  for (const q of ['nguyen', 'NGUYỄN', 'dat', 'văn đạt']) assert.ok(matches(q, ['Nguyễn Văn Đạt']), q);
  assert.ok(!matches('tran', ['Nguyễn Văn Đạt']));
});

test('mọi cách ghi số đều ra cùng một khách', () => {
  for (const q of ['0912000001', '84912000001', '+84 912 000 001', '0912.000.001', '+84912', '000001']) assert.ok(matches(q, [], ['0912000001']), q);
  assert.ok(matches('0912', [], ['+84912000001']));
  assert.ok(!matches('0913', [], ['0912000001']));
});

test('số máy nhánh và đầu số ngắn giữ nguyên', () => {
  assert.equal(localPhone('198'), '198');
  assert.equal(localPhone('8412'), '8412');
  assert.deepEqual([...phoneForms('19001234')], ['19001234']);
  assert.deepEqual([...phoneForms('+84912000001')], ['0912000001', '84912000001', '+84912000001']);
});
