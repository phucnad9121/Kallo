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
- **Phương thức:** `init()`, `register()`, `unregister()`, `call(number)`, `answer()`, `hangup()`, `hold()`, `unhold()`, `mute()`, `unmute()`, `sendDTMF(tone)`, `blindTransfer(number)`, `getState()`, `on(event, fn)`, `off(event, fn)`, `destroy()`.
- **Sự kiện:** `registered`, `unregistered`, `incomingCall`, `callStarted`, `callEnded`, `connectionLost`, `reconnected`, `error` (mã `TOKEN_ERROR` khi không lấy được voice-token).
