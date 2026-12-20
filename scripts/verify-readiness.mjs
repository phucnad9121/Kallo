#!/usr/bin/env node
// --fault redis|asterisk có dừng dependency local; không dùng trên hệ thống đang có cuộc gọi.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
const base = 'http://127.0.0.1:8081';
async function check(path) { const response = await fetch(`${base}${path}`, { signal: AbortSignal.timeout(4000) }); return { code: response.status, body: await response.json() }; }
const docker = (...args) => execFileSync('docker', args, { encoding:'utf8', stdio:['ignore','pipe','pipe'] }).trim();
async function ready() {
  for(let i=0;i<60;i++){try{if((await check('/ready')).code===200)return;}catch{} await delay(500);}
  throw new Error('Readiness không trở lại 200');
}
await ready();
console.log('PASS: readiness 200 khi các dependency bắt buộc hoạt động.');
const index = process.argv.indexOf('--fault');
if(index>=0){
  const service=process.argv[index+1]; assert.ok(['redis','asterisk'].includes(service),'Chỉ thử redis hoặc asterisk local');
  assert.match(docker('exec','kallo-asterisk','asterisk','-rx','core show channels count'),/\b0 active channels\b/,'Cần kết thúc cuộc gọi trước phép thử sự cố');
  let stopped=false;
  try{
    docker('stop',`kallo-${service}`);stopped=true;
    const readiness=await check('/ready');assert.equal(readiness.code,503);
    assert.equal((await check('/health')).code,200);
    console.log(`PASS: ${service} dừng -> readiness 503; liveness vẫn 200.`);
  }finally{if(stopped)docker('start',`kallo-${service}`);}
  await ready();console.log('PASS: dependency khôi phục -> readiness tự trở lại 200, không restart backend.');
}
