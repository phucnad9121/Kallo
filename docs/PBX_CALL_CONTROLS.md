# Nghiệm thu thao tác tổng đài và SIP Trunk

Nhánh triển khai: `feat/pbx-call-controls`. Phần nghe thử thực tế chưa được thay thế bằng unit test.

## Hành vi đã bổ sung

- Hold/unhold chỉ cập nhật trạng thái sau SIP 200; từ chối/timeout không báo đã hold thành công.
- Chờ xác nhận hold tối đa 15 giây; chặn thao tác giữ máy/chuyển máy chồng nhau.
- Unmute trong lúc hold vẫn không mở track gửi; unhold giữ nguyên lựa chọn mute trước đó.
- DTMF: một phím 0–9, *, #, A–D; ưu tiên RTP, fallback SIP INFO khi RTP không dùng được.
- Chuyển máy: REFER 202 chỉ là tiếp nhận yêu cầu; NOTIFY `message/sipfrag` 2xx mới báo thành công.
- Busy/không nghe/chưa đăng ký báo thất bại; không tự cúp cuộc gọi gốc vì một kết quả lỗi.
- Không có kết quả cuối sau 45 giây hoặc mất phiên thì báo chưa xác định, không báo thành công giả.
- Dashboard/widget hiển thị tiến trình chuyển; dashboard giữ số đích khi thao tác thất bại.
- Dialplan trả nguyên nhân bận/không nghe/không có contact, thay vì kết thúc bình thường cho mọi trường hợp.

## Kiểm tra tự động

```sh
npm --prefix packages/sdk run build
npm --prefix packages/sdk test
node scripts/verify-pbx-signaling.mjs
node scripts/verify-e2e.mjs
```

- 71 test SDK, gồm 10 vòng hold/unhold kết hợp mute, re-INVITE bị từ chối, hủy pending khi cúp,
  DTMF fallback và REFER/NOTIFY thành công/thất bại/timeout.
- Script SIP dùng 102/103, không mở micro: 103 chưa đăng ký trả 480, Busy trả 486,
  có đăng ký nhưng không nghe trả 480 nếu ring timeout không quá 30 giây.
- Script không chạy nếu 103 đã có contact; không dùng lúc các máy nhánh này đang phục vụ người dùng.
- E2E tạo cuộc gọi Local/600, đối chiếu CDR đúng Linkedid và tải WAV từ đúng CDR qua API.
- Những kiểm tra này không chứng minh âm thanh hai chiều hoặc chuyển REFER qua ba máy thật đã đạt.

## Checklist thiết bị thật — còn chờ

1. Đăng ký 101, 102, 103 trên ba trình duyệt/thiết bị riêng; cấp quyền micro, ưu tiên tai nghe.
2. Gọi 101 tới 102; mute/unmute tối thiểu 10 lần. Mỗi lần xác nhận phía kia mất/có tiếng đúng.
3. Hold/unhold tối thiểu 10 lần, nói thử cả hai chiều sau mỗi lần; thử cả khi đang mute.
4. Gọi IVR 1900 trong giờ mở cửa, bấm 1 lúc lời chào đang phát và sau lời chào; phải vào sales.
   Ngoài giờ sẽ vào voicemail: kiểm tra cấu hình giờ làm việc, không coi đây là lỗi DTMF.
5. Khi 101 nói với 102, thực hiện chuyển từ phía cần chuyển tới 103. Xác nhận hai bên còn lại nói được;
   giao diện phải nhận kết quả chuyển cuối, không chỉ thông báo tổng đài đã nhận yêu cầu.
6. Lặp bước 5 khi 103 bận, không nhấc máy và chưa đăng ký; ghi SIP/status, tình trạng cuộc gọi gốc.
   Khả năng giữ cầu gọi gốc sau chuyển thất bại còn phụ thuộc cách Asterisk thực hiện blind transfer.
7. Nếu dùng queue: agent sẵn sàng nhận được cuộc gọi; tạm nghỉ không nhận; mất kết nối không bị chọn mãi.
8. Với từng cuộc: ghi thời điểm, Linkedid, các máy tham gia, kết quả, CDR/disposition và nội dung ghi âm.

## SIP Trunk — chưa đấu số thật trong lượt triển khai này

- Cấu hình hiện có dành cho Viettel xác thực IP; không mặc định tương thích nhà cung cấp yêu cầu REGISTER.
- Chưa kích hoạt/gọi ra số thật; cần xác nhận IP/cổng nhà mạng, IP public/NAT, hotline và quyền gọi ra.
- Chốt kế hoạch số với nhà mạng trước khi chuẩn hóa 0/+84/0084; hiện route cũ chỉ định hướng số bắt đầu 0.
- Rà soát lại pattern số 8–12 chữ số trong outbound context trước khi dùng trunk thực tế.
- Kiểm tra caller ID được nhà mạng cho phép; phản hồi 403/404/480/486/503 phải được ghi nhận theo cuộc gọi.
- Kiểm tra định tuyến DID vào đúng tenant/IVR/queue/máy nhánh và tenant nào được phép gọi ra.
- Mở SIP/UDP chỉ theo IP nhà mạng, không mở rộng ACL để chữa lỗi kết nối.
- Nghiệm thu riêng tối thiểu 10 cuộc vào và 10 cuộc ra; đối chiếu số hiển thị, CDR, WAV và nghe hai chiều.

Tham chiếu: [PJSIP DTMF](https://docs.asterisk.org/Latest_API/API_Documentation/Module_Configuration/res_pjsip/),
[hangup causes](https://docs.asterisk.org/Configuration/Miscellaneous/Hangup-Cause-Mappings/).
