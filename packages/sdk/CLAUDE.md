# Quy tắc tầng Webphone SDK (`packages/sdk/`)

## Cấu trúc
- `src/voice-sdk.ts`: lớp `VoiceSDK` bọc `sip.js` (register, call, answer, hangup, hold, mute, DTMF, blind transfer, auto-reconnect, `iceTransportPolicy: 'relay'`).
- `src/widget/VoiceWidget.ce.vue`: Web Component `<voice-widget>` dùng Vue `defineCustomElement` + Shadow DOM (tách biệt CSS với trang chủ).
- `src/index.ts`: điểm xuất IIFE gắn `window.KalloVoiceSDK` và đăng ký custom element `<voice-widget>`.

## Quy tắc bắt buộc
1. **Khớp hợp đồng:** mọi sự kiện (`registered`, `incomingCall`, `callStarted`, `callEnded`, `error`,...) và phương thức công khai phải khớp `contracts/sdk.d.ts`.
2. **SIP 180 Ringing:** luôn gửi `invitation.progress()` khi nhận `INVITE` đến để bên gọi biết đang đổ chuông.
3. **Giao diện widget:** giữ bảng màu trắng + `#16A34A`, bo tròn gọn, tách biệt hoàn toàn bằng Shadow DOM.
4. **Voice-token:** trình duyệt không nhận mật khẩu SIP cố định; dùng `tokenProvider` (SDK) hoặc `token-url` (widget). Backend cấp qua `POST /api/v1/voice-token`, Asterisk đọc từ AstDB (`infra/asterisk/conf/sorcery.conf`).
5. **Build & kiểm tra:** chạy `npm run build` và `npm test` trong `packages/sdk/` sau mọi thay đổi; file xuất ra `dist/voice-sdk.iife.js`.
