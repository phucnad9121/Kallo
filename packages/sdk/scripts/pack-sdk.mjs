// Đóng gói SDK thành thư mục package npm hoàn chỉnh tại packages/sdk/.pack (đã build, không cần cài gì thêm).
// Chạy: npm run pack  (sau npm run build). scripts/release-sdk.sh đẩy thư mục này lên nhánh sdk-dist.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, '.pack');
const src = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

for (const file of ['dist/voice-sdk.iife.js', 'dist/esm/index.js', 'dist/esm/crm.js']) {
  if (!fs.existsSync(path.join(root, file))) throw new Error(`Thiếu ${file}: chạy npm run build trước`);
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.cpSync(path.join(root, 'dist'), path.join(out, 'dist'), { recursive: true });
fs.cpSync(path.join(root, 'types'), path.join(out, 'types'), { recursive: true });
// Bản trong repo chỉ re-export contracts/; package cần bản sao thật vì không có thư mục contracts/.
fs.copyFileSync(path.join(root, '..', '..', 'contracts', 'sdk.d.ts'), path.join(out, 'types', 'sdk.d.ts'));
fs.copyFileSync(path.join(root, 'README.md'), path.join(out, 'README.md'));

// sip.js và Vue đã nằm trong bundle: package phát hành không có dependency nào.
const pkg = {
  name: src.name,
  version: src.version,
  description: 'Kallo VoiceSDK: webphone SIP/WebRTC, widget <voice-widget> và driver softphone cho CRM',
  license: 'UNLICENSED',
  type: 'module',
  main: './dist/esm/index.js',
  module: './dist/esm/index.js',
  types: './types/index.d.ts',
  exports: {
    '.': { types: './types/index.d.ts', import: './dist/esm/index.js' },
    './crm': { types: './types/crm.d.ts', import: './dist/esm/crm.js' },
    './iife': './dist/voice-sdk.iife.js',
    './package.json': './package.json',
  },
  // Điểm vào "." tự đăng ký <voice-widget>; "./crm" thì không có tác dụng phụ.
  sideEffects: ['./dist/esm/index.js', './dist/voice-sdk.iife.js'],
  files: ['dist', 'types', 'README.md'],
};
fs.writeFileSync(path.join(out, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
console.log(`Đã đóng gói ${pkg.name}@${pkg.version} vào ${path.relative(process.cwd(), out) || '.'}`);
