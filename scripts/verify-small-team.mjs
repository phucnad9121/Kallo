#!/usr/bin/env node
// Đo 5 REGISTER thật + 5 cuộc Local đồng thời; KHÔNG phải phép đo sức chứa WebRTC/audio.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import os from 'node:os';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { parseEnv } from './verify-network.mjs';
const execute = promisify(execFile);
const docker = (...args) => execFileSync('docker', args, { encoding:'utf8',stdio:['ignore','pipe','pipe'] }).trim();
assert.match(docker('exec','kallo-asterisk','asterisk','-rx','core show channels count'),/\b0 active channels\b/,'Cần kết thúc cuộc gọi trước phép đo local');
const env=parseEnv(fs.readFileSync('.env','utf8'));
let access;
async function api(path, method='GET', body) {
  const response=await fetch(`http://127.0.0.1:8081/api/v1${path}`,{method,signal:AbortSignal.timeout(8000),headers:{'Content-Type':'application/json',...(access?{Authorization:`Bearer ${access}`}:{})},...(body?{body:JSON.stringify(body)}:{})});
  assert.ok(response.ok,`API ${path} HTTP ${response.status}`);
  return response.status===204?null:response.json();
}
const auth=await api('/auth/login','POST',{email:env.ADMIN_EMAIL||'admin@kallo.local',password:env.ADMIN_PASSWORD});access=auth.access_token||auth.token;
const existing=await api('/extensions');
const numbers=Array.from({length:20},(_,i)=>String(180+i)).filter((number)=>!existing.some((item)=>item.number===number)).slice(0,5);
assert.equal(numbers.length,5,'Thiếu 5 số máy nhánh trống để thử, không ghi đè máy đang dùng');
const label=`phase7-smoke-${process.pid}-${Date.now()}`;
const context={console:{...console,log(){},warn(){},error(){}},URL,Date,WebSocket,setTimeout,clearTimeout,setInterval,clearInterval,HTMLElement:class{},navigator:{onLine:true},window:{addEventListener(){},removeEventListener(){}}};
context.globalThis=context;vm.createContext(context);vm.runInContext(fs.readFileSync('packages/sdk/dist/voice-sdk.iife.js','utf8'),context);
const clients=[];
const report={version:1,scope:'signaling_and_local_channels_only',targetAgents:5,targetCalls:5,registeredAgents:0,peakLocalCalls:0,verifiedMediaConcurrency:0,host:{platform:os.platform(),arch:os.arch(),logicalCPUs:os.cpus().length,memoryMiB:Math.round(os.totalmem()/1048576)},samples:[]};
try {
  for(const number of numbers) await api('/extensions','POST',{number,display_name:label});
  for(const number of numbers) clients.push(new context.KalloVoiceSDK.VoiceSDK({tokenProvider:()=>api('/voice-token','POST',{extension:number})}));
  const start=Date.now();await Promise.all(clients.map((sdk)=>sdk.register()));
  assert.ok(clients.every((sdk)=>sdk.getConnectionState()==='registered'));
  report.registeredAgents=clients.length;report.registrationBatchMs=Date.now()-start;
  console.log('PASS: 5 SDK đăng ký SIP đồng thời, mỗi máy nhận REGISTER thành công.');
  await Promise.all(Array.from({length:5},()=>execute('docker',['exec','kallo-asterisk','asterisk','-rx','channel originate Local/600@from-internal application Wait 10'])));
  for(let i=0;i<12;i++){
    const channels=docker('exec','kallo-asterisk','asterisk','-rx','core show channels concise');
    const count=channels.split('\n').filter((line)=>/^Local\/600@from-internal-\S+;1!/.test(line)).length;
    report.samples.push({at:new Date().toISOString(),localCalls:count});report.peakLocalCalls=Math.max(report.peakLocalCalls,count);
    await delay(500);
  }
  assert.equal(report.peakLocalCalls,5,'Chưa quan sát đủ 5 cuộc Local đồng thời');
  console.log('PASS: quan sát được 5 cuộc Local đồng thời. Chưa kiểm chứng 5 luồng WebRTC/audio.');
  report.completedAt=new Date().toISOString();
  fs.mkdirSync('backups',{recursive:true});fs.writeFileSync('backups/phase7-signaling-smoke.json',JSON.stringify(report,null,2));
  console.log('Đã ghi kết quả giới hạn tại backups/phase7-signaling-smoke.json.');
} finally {
  await Promise.allSettled(clients.map((sdk)=>sdk.destroy()));
  const cleanup=await api('/extensions');
  for(const extension of cleanup.filter((item)=>item.display_name===label && numbers.includes(item.number))) await api(`/extensions/${encodeURIComponent(extension.id)}`,'DELETE');
  await delay(10000); // Wait 10 tự kết thúc cuộc Local, không hangup kênh của người dùng khác.
}
