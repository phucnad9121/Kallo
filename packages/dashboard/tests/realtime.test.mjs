import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ts = require('../node_modules/typescript');
const source = ts.transpileModule(fs.readFileSync(new URL('../src/stores/realtime.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
function harness() {
  let id = 0; const timers = new Map(), sockets = [], listeners = new Map();
  class Socket { static OPEN=1; static CONNECTING=0; readyState=0;
    constructor() { sockets.push(this); } send() {}
    open() { this.readyState=1; this.onopen?.(); }
    message(payload) { this.onmessage?.({data:JSON.stringify(payload)}); }
    close() { this.readyState=3; this.onclose?.(); }
  }
  const context = { exports: {}, WebSocket: Socket, navigator: { onLine:true },
    setTimeout(fn,ms) { timers.set(++id,{fn,ms});return id; }, clearTimeout(key) {timers.delete(key);},
    setInterval(fn,ms) {timers.set(++id,{fn,ms});return id;}, clearInterval(key) {timers.delete(key);},
    window: { addEventListener(name,fn){listeners.set(name,fn);}, removeEventListener(name){listeners.delete(name);} },
    require(name) {
      if(name==='vue')return {ref:(value)=>({value})};
      if(name==='pinia')return {defineStore:(_name,setup)=>setup};
      if(name==='../api/client')return {WS_BASE:'ws://localhost/ws',getStoredToken:()=> 'test-token'};
      throw new Error(name);
    } };
  vm.runInNewContext(source,context);
  return {store:context.exports.useRealtimeStore(),timers,sockets,listeners};
}
test('WS mất kết nối bỏ trạng thái cũ và tự kết nối lại; logout không hồi sinh socket',()=>{
  const h=harness();h.store.connect();const first=h.sockets[0];first.open();
  first.message({type:'call.ringing',payload:{linked_id:'lost',caller:'101',callee:'102'}});
  assert.equal(Object.keys(h.store.activeCalls.value).length,1);
  first.close();assert.equal(h.store.connected.value,false);assert.equal(Object.keys(h.store.activeCalls.value).length,0);
  const retry=[...h.timers].find(([,t])=>t.ms===1000);assert.ok(retry);h.timers.delete(retry[0]);retry[1].fn();
  const second=h.sockets[1];second.open();assert.equal(h.store.connected.value,true);
  first.message({type:'call.ringing',payload:{linked_id:'stale'}});assert.equal(Object.keys(h.store.activeCalls.value).length,0);
  h.store.disconnect();assert.equal(h.timers.size,0);assert.equal(h.listeners.size,0);
});
test('thiếu pong đóng socket và dọn dữ liệu thay vì treo gateway Online',()=>{
  const h=harness();h.store.connect();h.sockets[0].open();
  [...h.timers.values()].find((t)=>t.ms===20000).fn();
  [...h.timers.values()].find((t)=>t.ms===10000).fn();
  assert.equal(h.store.connected.value,false);assert.equal(h.sockets[0].readyState,3);h.store.disconnect();
});
test('sự kiện thiết bị không xóa trạng thái nghỉ; người dùng bấm nhận cuộc thì mới hết nghỉ',()=>{
  const h=harness();h.store.connect();const ws=h.sockets[0];ws.open();
  const send=(payload)=>{ws.message({type:'agent.status',payload:{extension:'101',...payload}});return h.store.agents.value['101'].status;};
  assert.equal(send({agent_id:'user-1',status:'break',paused:true}),'break');
  assert.equal(send({agent_id:'101',status:'busy'}),'busy');
  assert.equal(send({agent_id:'101',status:'available'}),'break');
  assert.equal(send({agent_id:'user-1',status:'available'}),'available');
  h.store.disconnect();
});
