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
```html
<voice-widget server="ws://localhost:8088/ws" extension="101"></voice-widget>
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
const sdk = new VoiceSDK({
  server: 'ws://localhost:8088/ws',
  extension: '101',
  password: '...',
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
- **Sự kiện:** `registered`, `unregistered`, `incomingCall`, `callStarted`, `callEnded`, `connectionLost`, `reconnected`, `error`.
