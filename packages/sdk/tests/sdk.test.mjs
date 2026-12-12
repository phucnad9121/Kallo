import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const distFile = path.resolve(import.meta.dirname, '..', 'dist', 'voice-sdk.iife.js');

test('IIFE bundle tồn tại và xuất KalloVoiceSDK', () => {
  assert.equal(fs.existsSync(distFile), true, 'thiếu dist/voice-sdk.iife.js (hãy chạy npm run build)');
  const code = fs.readFileSync(distFile, 'utf8');
  assert.ok(code.includes('KalloVoiceSDK'), 'bundle phải export KalloVoiceSDK');
  assert.ok(code.includes('voice-widget'), 'bundle phải đăng ký custom element voice-widget');
});
