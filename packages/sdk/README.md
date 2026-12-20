# @kallo/voice-sdk

SDK Webphone bọc SIP.js kèm Web Component `<voice-widget>` (Vue 3 Shadow DOM), đóng gói thành **1 file IIFE duy nhất** (`dist/voice-sdk.iife.js`).

## Build & Kiểm tra
```bash
cd packages/sdk
npm install
npm run typecheck   # kiểm tra khớp contracts/sdk.d.ts
npm run build       # xuất dist/voice-sdk.iife.js
npm test
```

## 1. Nhúng nhanh bằng 1 thẻ `<script>`
Trang nhúng phải khai báo `<meta charset="utf-8">`: bundle có ký tự ngoài ASCII, đọc sai bảng mã thì SIP.js không phân tích được địa chỉ SIP.
```html
<!-- Voice-token: widget tự POST token-url (kèm Bearer `token`) để lấy mật khẩu SIP tạm, không hỏi mật khẩu. -->
<voice-widget token-url="https://api.example.com/api/v1/voice-token" token="JWT_PHIEN_DANG_NHAP"></voice-widget>
<script src="dist/voice-sdk.iife.js"></script>
<script>
  const widget = document.querySelector('voice-widget');
  widget.addEventListener('incomingCall', (e) => {
    const [call] = e.detail;
    console.log('Cuộc gọi đến từ:', call.remoteNumber);
  });
</script>
```

## 2. Dùng trực tiếp qua JavaScript (`VoiceSDK`)
```js
const { VoiceSDK } = window.KalloVoiceSDK;
// Khuyên dùng voice-token: hàm trả { server, extension, password, expires_at } từ backend
// (POST /api/v1/voice-token). SDK tự xin lại trước khi hết hạn và khi bị từ chối 401.
// Kiểm thử nội bộ có thể thay tokenProvider bằng server/extension/password cố định.
const sdk = new VoiceSDK({
  tokenProvider: () => fetch('/api/v1/voice-token', { method: 'POST', headers: { Authorization: `Bearer ${jwt}` } }).then((r) => r.json()),
  iceServers: [{ urls: 'turn:localhost:3478', username: 'kallo', credential: '...' }],
});
sdk.on('registered', ({ extension }) => console.log('Online:', extension));
sdk.on('incomingCall', (call) => sdk.answer());
sdk.on('error', (err) => console.error(err.code, err.message));
await sdk.register();
await sdk.call('102');
```

## 3. Danh sách phương thức & sự kiện (khớp `contracts/sdk.d.ts`)
- **Phương thức:** `init()`, `register()`, `unregister()`, `call(number)`, `answer()`, `hangup()`, `hold()`, `unhold()`, `mute()`, `unmute()`, `sendDTMF(tone)`, `blindTransfer(number)`, `getState()`, `getConnectionState()`, `on(event, fn)`, `off(event, fn)`, `destroy()`.
- **Sự kiện:** `connectionState`, `registered`, `unregistered`, `incomingCall`, `callStarted`, `callEnded`, `connectionLost`, `reconnected`, `error` (mã `TOKEN_ERROR` khi không lấy được voice-token).

## 4. Vòng đời kết nối

- `getConnectionState()` trả `idle`, `connecting`, `registered`, `disconnected`, `reconnecting` hoặc `error`.
- `connectionState` trả `{ state, extension }`; chỉ `registered` mới cho phép gọi đi.
- Nhiều lệnh `register()` đồng thời dùng chung một tác vụ; gọi lại khi đã đăng ký không tạo UA mới.
- Mất socket hoặc đăng ký hết hạn chuyển khỏi Online; SDK tự thử lại với backoff tối đa 30 giây nếu bật `autoReconnect`.
- `reconnected` chỉ phát sau khi tổng đài chấp nhận REGISTER, không phát ngay khi mở socket.
- SDK xin lại voice-token khi phục hồi; nếu SIP từ chối token thì xin lại một lần. Sai xác thực lần cuối dừng tự thử.
- REGISTER không có phản hồi trong 30 giây báo lỗi; có thể hủy cả khi đang chờ token hoặc socket.
- `unregister()` hủy lịch nối lại, token timer và listener mạng; phản hồi phiên cũ bị bỏ qua.
- Đổi máy nhánh: `await sdk.unregister()`, `sdk.init(configMoi)`, `await sdk.register()`.
- `destroy()` dọn SDK vĩnh viễn; tạo instance mới nếu cần dùng lại.
- Phục hồi đăng ký không bảo đảm giữ được âm thanh của cuộc gọi đang diễn ra khi đổi mạng.

Kiểm tra đăng ký thật (từ gốc repo): `node scripts/verify-sdk-connection.mjs`.
Script dùng máy nhánh dev 102 từ file bị git ignore: 20 vòng đăng ký/ngắt và phục hồi socket;
không gọi điện hoặc mở micro. Cần Node có WebSocket, Asterisk local và bundle SDK vừa build.
