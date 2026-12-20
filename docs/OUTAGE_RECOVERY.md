# Phục hồi sự cố và nghiệm thu chất lượng

Mức bắt buộc: sau sự cố đăng ký lại được và gọi mới, không cần restart toàn bộ hệ thống.
Giữ nguyên cuộc gọi khi đổi Wi-Fi/4G cần kiểm chứng media trên thiết bị thật; chưa nghiệm thu.

## Chính sách trong SDK

- Mất SIP/network/media: cho phiên hiện tại một thời gian chờ phục hồi.
- Đang thiết lập hoặc đổ chuông: tối đa 10 giây; đang nói/hold: tối đa 30 giây.
- Sự kiện lỗi lặp không gia hạn thời gian chờ. SIP phục hồi không tự xóa lỗi media còn tồn tại.
- Đủ điều kiện phục hồi trước hạn thì giữ phiên; hết hạn dọn UI, micro và tài nguyên phiên.
- Kết thúc phát `callEnded` và lỗi `CALL_CONNECTION_LOST` có hướng dẫn chờ Online để gọi lại.
- Chỉ báo Online sau REGISTER thành công; SDK chặn gọi mới khi chưa đăng ký.
- Không suy luận mất tiếng từ khoảng lặng hoặc chỉ từ số gói không tăng.
- Cuộc gọi đi mới lấy token hiện hành trước INVITE, tránh mật khẩu cũ sau backend restart.

## AMI và presence

- Backend vẫn chạy và retry nếu Asterisk chưa sẵn sàng ở lần kết nối đầu.
- Ping mỗi 10 giây, chờ tối đa 5 giây; thất bại đóng transport để kích hoạt reconnect.
- Mỗi kết nối có context riêng; vòng đồng bộ cũ bị hủy khi kết nối đó mất.
- Yêu cầu CoreShowChannels và PJSIPShowEndpoints ngay sau kết nối, sau đó mỗi 15 giây.
- Snapshot kênh có ActionID riêng; chỉ kết thúc đối chiếu khi có Complete đúng lượt và đủ ListItems.
- Snapshot không đầy đủ/sai lượt không được dùng để xóa cuộc gọi.
- Xử lý Newchannel/Hangup xen giữa snapshot; không phục hồi lại kênh đã hangup trong lượt đó.
- Khi snapshot đủ: khôi phục cuộc gọi còn tồn tại, phát kết thúc cho cuộc gọi không còn kênh.
- Timestamp trả lời phục hồi là thời điểm quan sát; không suy thời điểm answer từ tuổi kênh.
- Endpoint snapshot xác định tenant và trạng thái thiết bị; presence hết TTL vẫn được quét riêng.
- AI worker và presence chạy trên hai vòng tuần tự độc lập; AI chậm không giữ vòng presence.
- Dashboard event WS có backoff/pong timeout; mất kết nối xóa dữ liệu giám sát cũ.
- Khi WS quay lại, Hub replay cuộc gọi còn sống đúng tenant, theo thứ tự ringing/answered;
  không replay cuộc gọi đã kết thúc hay dữ liệu AI. Presence được làm mới từ endpoint snapshot.

## Kiểm tra tự động đã đạt trên local

- 65 test SDK: rớt mạng ngắn/dài, đổ chuông, deadline không gia hạn, SIP/media độc lập,
  dọn micro rồi gọi mới, làm mới token trước INVITE và dọn timer khi ngắt.
- Toàn bộ Go test: AMI reconnect/khởi động muộn, burst 400 sự kiện, snapshot thiếu/sai lượt,
  khôi phục tenant/kênh, Hangup xen kẽ và AI chậm không chặn presence.
- Hai test dashboard kiểm tra bỏ dữ liệu cũ/reconnect, timer logout và pong timeout.
- Ngắt riêng phiên AMI: backend tự nối lại, yêu cầu đồng bộ và gọi mới được.
- Restart backend: cùng instance SDK xin token mới/đăng ký lại và gọi mới được.
- Restart Asterisk: SDK rời Online rồi tự đăng ký lại, gọi mới được.
- Backend khởi động trong khi Asterisk tắt: sau khi Asterisk lên vẫn đăng ký và gọi mới được.
- Các phép thử gọi mới dùng Local/600 trên Asterisk, kiểm tra ghi âm/CDR/sự kiện;
  không chứng minh chất lượng âm thanh hai thiết bị.

Chạy từ gốc repo, sau khi build SDK và cập nhật Docker:

```sh
node scripts/verify-outage-recovery.mjs --restart-services
```

Lệnh này restart backend/Asterisk local, ngắt riêng phiên AMI và tạo các cuộc gọi thử.
Script từ chối chạy nếu đang có cuộc gọi; chỉ thực hiện trong môi trường local phù hợp.
Không in admin password, JWT, SIP password hay toàn bộ AMI log.

## Nghiệm thu thiết bị thật — còn chờ

1. Hai thiết bị 101/102, ghi thời gian, loại mạng, SIP/media state và thông báo lỗi.
2. Khi rảnh: ngắt mạng 5 giây rồi khôi phục; tiếp tục thử 60 giây. Chờ Online rồi gọi mới.
3. Khi đang đổ chuông: ngắt mạng, xác nhận không treo phiên sau giới hạn chờ.
4. Khi đang nói: mất mạng ngắn có thể phục hồi; mất kéo dài phải kết thúc rõ lý do, micro tắt.
5. Sau bước 3/4: khôi phục mạng, chờ đăng ký rồi gọi mới bằng cùng tab, không reload toàn hệ thống.
6. Đổi Wi-Fi sang 4G rồi ngược lại: ghi riêng kết quả giữ nguyên audio và khả năng gọi mới.
7. Giữ im lặng/hold trên mạng tốt: không được tự cúp chỉ vì không có tiếng nói.
8. Khi tự cúp hoặc logout trong thời gian chờ: không có timer cũ làm kết thúc cuộc gọi sau.

Tham chiếu: [CoreShowChannel](https://docs.asterisk.org/Latest_API/API_Documentation/AMI_Events/CoreShowChannel/),
[CoreShowChannelsComplete](https://docs.asterisk.org/Latest_API/API_Documentation/AMI_Events/CoreShowChannelsComplete/).

## Phase 7 — khóa chất lượng và pilot

- CI: Go test/vet (Go theo go.mod), SDK typecheck/build/test, dashboard typecheck/build,
  test realtime, cấu hình mạng và bộ kiểm tra báo cáo (Node 22).
- `/health` là liveness; `/ready` và `/api/v1/ready` trả 200/503 theo dependency, không cache.
- Readiness kiểm tra Postgres/Redis/AMI và listener WS, TURN khi có cấu hình; deadline tổng 2 giây.
  Listener mở không chứng minh ICE relay/audio hai chiều. Không đưa AI/provider ngoài vào readiness nghe gọi.
- Docker backend dùng readiness; dependency mất có thể báo unhealthy nhưng không cần restart cả stack.
- Chạy `node scripts/verify-readiness.mjs`; thêm `--fault redis` hoặc `--fault asterisk`
  sẽ dừng dependency local rồi khôi phục, chỉ dùng lúc không có cuộc gọi.
- SDK phát `diagnostic` gồm timestamp, event, sessionId, SIP Call-ID, state/status nếu có.
- Dashboard có **Tải chẩn đoán cuộc gọi**: tối đa 200 sự kiện và 60 mẫu media gần nhất,
  giữ mẫu media sau cúp, xóa khi ngắt máy nhánh. Xuất trước logout/reload; không tự gửi đi.
- Asterisk phát UserEvent cho SIP Call-ID/Linkedid; backend log `voice call correlation` và
  `voice call cdr`. Đối chiếu sessionId -> sipCallId -> linked_id -> cdr_id/WAV.
- Dùng `node scripts/verify-pbx-signaling.mjs --trace --skip-no-answer` để kiểm tra liên kết local.
  Chưa coi mọi tình huống queue/trunk/media trên thiết bị thật là đã được kiểm chứng.

### Chốt mức tải và lịch pilot

1. Mục tiêu ban đầu: 5 agent, tối đa 5 cuộc gọi đồng thời; không suy sức chứa từ dải cổng RTP.
2. Ghi môi trường CPU/RAM/OS/Docker/mạng/codec, thiết bị và thời lượng của phép đo.
3. Tăng số cuộc gọi media theo mục tiêu, nói/nghe cả hai chiều, đối chiếu setup/loss/jitter/RTT,
   lỗi gọi/nhận, hold/transfer và cuộc gọi mới sau mất mạng. REGISTER/Local echo không thay tải WebRTC thật.
4. Smoke local đạt 5 SDK REGISTER và 5 cuộc Local; chưa kiểm chứng mức tải 5 cuộc WebRTC có âm thanh.
   Chạy lại lúc rảnh: `node scripts/verify-small-team.mjs`; báo cáo ở `backups/phase7-signaling-smoke.json`.
5. Pilot nhóm nhỏ 3–5 ngày làm việc: ngày 1 gọi/nhận/hold/DTMF; ngày 2 mất mạng/reconnect;
   ngày 3 tải và tác vụ hằng ngày; ngày 4–5 nếu cần để sửa, retest và quan sát thêm.
6. Mỗi ngày ghi ngày, số cuộc, số người dùng và xác nhận đã rà soát sự cố, kể cả khi không có lỗi.
7. Mỗi sự cố ghi id, at, symptom (`no_audio`, `no_ring`, `dropped`, `reload_required`, `other`),
   sipCallId hoặc linkedId, blocking, explanation, resolved, retestPassed. Không bỏ qua lần phải reload.

### Báo cáo quyết định đưa vào dùng

Sao chép `pilot/report.example.json` vào `backups/pilot.json` (bản thật được git ignore).
Điền targetConcurrentCalls/targetAgents, verifiedMediaConcurrency/verifiedRegisteredAgents,
loadEnvironment/loadDurationMinutes, devices, evidence, pilotDays và incidents theo bằng chứng thật.
devices gồm device/browser/network/audio; pilotDays gồm date/calls/activeUsers/incidentsReviewed.
Chỉ đặt status=`completed` sau pilot; không điền ngày tương lai để thông qua.

```sh
node scripts/pilot-report.mjs backups/pilot.json
```

Exit 0 chỉ là đạt theo dữ liệu nhập, cần người vận hành đối chiếu log và nghe thử.
Exit 1 là thiếu điều kiện; mẫu mặc định chưa chạy phải bị từ chối. Không tự đánh dấu pilot/media đạt.
