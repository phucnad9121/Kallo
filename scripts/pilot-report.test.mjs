import test from 'node:test';
import assert from 'node:assert/strict';
import { assessPilot } from './pilot-report.mjs';
const passing = () => ({ version: 1, status:'completed', targetConcurrentCalls: 2, targetAgents: 3, verifiedMediaConcurrency: 2, verifiedRegisteredAgents: 3, loadEnvironment:'test-fixture',loadDurationMinutes:10,
  devices: [1,2].map((id) => ({device:`test-device-${id}`,browser:'test-browser',network:'test-network',audio:'test-headset'})),
  evidence: Object.fromEntries(['backendTests','sdkTests','frontendChecks','audioAcceptance','recoveryAcceptance','traceCorrelation','dependencyReadiness'].map((key) => [key,true])),
  pilotDays: ['2026-12-14','2026-12-15','2026-12-16'].map((date) => ({date,calls:10,activeUsers:2,incidentsReviewed:true})), incidents: [] });
test('báo cáo đầy đủ có thể đạt, thiếu audio hoặc chỉ test báo hiệu không được tính đạt', () => {
  assert.equal(assessPilot(passing()).ready,true);
  const report=passing(); report.verifiedMediaConcurrency=0; report.signalingConcurrency=50;
  assert.equal(assessPilot(report).ready,false);
  const audio=passing();audio.evidence.audioAcceptance=false;assert.equal(assessPilot(audio).ready,false);
});
test('không tính lặp ngày hoặc cuối tuần thành đủ thời gian pilot', () => {
  const report=passing();report.pilotDays=[report.pilotDays[0],report.pilotDays[0],{date:'2026-12-20',calls:100,activeUsers:2,incidentsReviewed:true}];
  assert.equal(assessPilot(report).ready,false);assert.equal(assessPilot(report).reviewedBusinessDays,1);
});
test('không dùng ngày tương lai hoặc thiếu số agent đã thử để thông qua', () => {
  const report=passing();report.pilotDays=report.pilotDays.map((day)=>({...day,date:day.date.replace('2026','2099')}));
  assert.equal(assessPilot(report).ready,false);
  const agents=passing();agents.verifiedRegisteredAgents=1;assert.equal(assessPilot(agents).ready,false);
});
test('lỗi mất tiếng/reload chưa giải thích và retest phải chặn nghiệm thu', () => {
  const report=passing();report.incidents=[{id:'sample',at:'2026-12-15T09:00:00Z',symptom:'no_audio',linkedId:'test-linked',resolved:true}];
  assert.equal(assessPilot(report).ready,false);
  Object.assign(report.incidents[0],{explanation:'test explanation',retestPassed:true});assert.equal(assessPilot(report).ready,true);
});
test('báo cáo mẫu chưa chạy không được cam kết sức chứa', () => assert.equal(assessPilot({version:1,targetConcurrentCalls:null,targetAgents:null,verifiedMediaConcurrency:0,pilotDays:[],incidents:[]}).ready,false));
