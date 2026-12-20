#!/usr/bin/env node
// Đánh giá dữ liệu nghiệm thu do người vận hành ghi; không tự chứng nhận thiết bị/audio.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function assessPilot(report) {
  const missing = [];
  const need = (condition, message) => { if (!condition) missing.push(message); };
  const integer = (value) => Number.isInteger(value) && value > 0;
  need(report?.version === 1, 'Phiên bản báo cáo không hợp lệ');
  need(report?.status === 'completed', 'Pilot chưa được xác nhận hoàn thành');
  need(integer(report?.targetConcurrentCalls), 'Chưa chốt số cuộc gọi đồng thời cần dùng');
  need(integer(report?.targetAgents), 'Chưa chốt số agent ban đầu');
  need(integer(report?.verifiedRegisteredAgents) && report.verifiedRegisteredAgents >= report.targetAgents, 'Chưa kiểm chứng số agent đăng ký đồng thời theo mục tiêu');
  need(integer(report?.verifiedMediaConcurrency) && report.verifiedMediaConcurrency >= report.targetConcurrentCalls,
    'Chưa có kết quả tải media đạt mục tiêu; test báo hiệu không được tính thay');
  need(typeof report?.loadEnvironment === 'string' && report.loadEnvironment.trim() && typeof report.loadDurationMinutes === 'number' && report.loadDurationMinutes > 0,
    'Thiếu môi trường và thời lượng đo tải để công bố phạm vi đã thử');
  need(Array.isArray(report?.devices) && report.devices.length >= 2 && report.devices.every((d) =>
    ['device', 'browser', 'network', 'audio'].every((key) => typeof d[key] === 'string' && d[key].trim())), 'Thiếu ma trận thiết bị/trình duyệt/mạng/tai nghe đã thử');
  for (const key of ['backendTests', 'sdkTests', 'frontendChecks', 'audioAcceptance', 'recoveryAcceptance', 'traceCorrelation', 'dependencyReadiness']) {
    need(report?.evidence?.[key] === true, `Thiếu nghiệm thu: ${key}`);
  }
  const days = new Set();
  for (const day of report?.pilotDays || []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day.date || '')) continue;
    const date = new Date(`${day.date}T00:00:00Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day.date) continue;
    if (day.date > new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10)) continue; // Ngày làm việc Việt Nam, không tính tương lai.
    if (date.getUTCDay() > 0 && date.getUTCDay() < 6 && integer(day.calls) && day.activeUsers >= 2 && day.incidentsReviewed === true) days.add(day.date);
  }
  need(days.size >= 3, 'Chưa đủ ít nhất 3 ngày làm việc pilot có cuộc gọi, nhóm người dùng và rà soát sự cố');
  need(Array.isArray(report?.incidents), 'Thiếu sổ sự cố (có thể là mảng rỗng nếu đã rà soát và không phát sinh)');
  for (const incident of report?.incidents || []) {
    need(incident.id && incident.at && incident.symptom && (incident.sipCallId || incident.linkedId), 'Sự cố thiếu thời gian/triệu chứng/mã cuộc gọi để điều tra');
    const blocker = incident.blocking === true || ['no_audio', 'no_ring', 'dropped', 'reload_required'].includes(incident.symptom);
    if (blocker) need(incident.resolved === true && typeof incident.explanation === 'string' && incident.explanation.trim() && incident.retestPassed === true,
      `Sự cố ${incident.id || '(chưa có mã)'} chưa giải thích, sửa hoặc kiểm thử lại`);
  }
  return { ready: missing.length === 0, missing, reviewedBusinessDays: days.size };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try {
    const filename = process.argv[2];
    if (!filename) throw new Error('Cách dùng: node scripts/pilot-report.mjs <report.json>');
    const result = assessPilot(JSON.parse(fs.readFileSync(filename, 'utf8')));
    console.log(result.ready ? 'ĐẠT THEO DỮ LIỆU BÁO CÁO — người vận hành cần đối chiếu bằng chứng.' : 'CHƯA ĐỦ ĐIỀU KIỆN ĐƯA VÀO DÙNG');
    result.missing.forEach((message) => console.log(`- ${message}`));
    process.exitCode = result.ready ? 0 : 1;
  } catch { console.error('Không đọc được báo cáo hợp lệ. Dùng: node scripts/pilot-report.mjs <report.json>'); process.exitCode = 2; }
}
