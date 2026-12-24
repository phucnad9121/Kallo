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

## Cài bằng npm (từ GitHub)
npm không cài được thư mục con của repo, nên bản build được phát hành lên nhánh `sdk-dist` kèm tag `sdk-v<version>`:
```bash
npm install "github:phucnad9121/Kallo#sdk-v0.1.0"
```
Package không có dependency (sip.js, Vue đã đóng gói sẵn), gồm 3 điểm vào:
- `@kallo/voice-sdk`: `VoiceSDK`, kiểu TypeScript, tự đăng ký `<voice-widget>`.
- `@kallo/voice-sdk/crm`: driver softphone cho engine `window.CrmSoftphone` của CRM, không kéo Vue: `registerCrmDriver('kallo')`.
- `@kallo/voice-sdk/iife`: file IIFE như mục 1.

Phát hành phiên bản mới: tăng `version` trong `package.json`, rồi `sh scripts/release-sdk.sh` (chỉ tạo commit/tag ở máy) hoặc thêm `--push` để đẩy lên GitHub.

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
- **Phương thức:** `init()`, `register()`, `unregister()`, `call(number)`, `answer()`, `hangup()`, `hold()`, `unhold()`, `mute()`, `unmute()`, `sendDTMF(tone)`, `blindTransfer(number)`, `getState()`, `getConnectionState()`, `checkMicrophone()`, `retryMicrophone()`, `resumeAudio()`, `getMediaStatus()`, `getMediaStats()`, `on(event, fn)`, `off(event, fn)`, `destroy()`.
- **Sự kiện:** `connectionState`, `mediaState`, `mediaStats`, `mediaDevicesChanged`, `registered`, `unregistered`, `incomingCall`, `callStarted`, `callEnded`, `connectionLost`, `reconnected`, `error` (mã `TOKEN_ERROR` khi không lấy được voice-token).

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

## 5. Micro, phát âm thanh và chẩn đoán

- `call()` và `answer()` kiểm tra micro trước khi gửi INVITE/accept, dùng lại cùng stream cho SIP.js.
- `checkMicrophone()` thử quyền/thiết bị khi chưa có cuộc gọi và dừng thu ngay sau khi kiểm tra.
- Lỗi micro có mã `MIC_PERMISSION_DENIED`, `MIC_NOT_FOUND`, `MIC_DEVICE_UNAVAILABLE`, `MIC_UNSUPPORTED` hoặc `MIC_CAPTURE_FAILED`.
- Rút micro được nhận biết qua track `ended`; `retryMicrophone()` thay audio sender bằng thiết bị hiện tại, giữ trạng thái mute/hold.
- `AUDIO_PLAYBACK_BLOCKED` cần thao tác người dùng: gọi `resumeAudio()` trực tiếp từ nút bấm. Lỗi phát khác có mã `AUDIO_PLAYBACK_FAILED`.
- `mediaState` mô tả riêng đường media, micro và playback; media bị lỗi không tự đổi trạng thái đăng ký SIP.
- `mediaDevicesChanged` chỉ thông báo danh sách thiết bị đổi; không tự kết luận mất tiếng hoặc chọn loa thay người dùng.
- `mediaStats` cập nhật khoảng 2 giây/lần trong cuộc gọi; `getMediaStats()` lấy mẫu hiện tại hoặc trả null khi chưa có PC.
- Cặp ICE được chọn: `candidateType` (phía trình duyệt), `remoteCandidateType`, `transportProtocol`, `relayProtocol` (trình duyệt tới TURN); thiếu số liệu trả null. Không xuất IP/SDP/credentials.
- `iceTransportPolicy: 'relay'` yêu cầu TURN có tài khoản; `iceServers` của ứng dụng ưu tiên hơn token, kể cả mảng rỗng. Cấu hình sai phát `NETWORK_CONFIG_ERROR`, dừng retry để sửa cấu hình.
- Kết hợp `turnTransport: 'udp' | 'tcp' | 'tls'` để chỉ dùng URL TURN tương ứng; mặc định `'auto'`. Chế độ cụ thể bỏ STUN và không sửa danh sách trong token; thiếu URL phù hợp báo lỗi trước SIP.
- Trang HTTPS bắt buộc SIP WSS; thiết bị ở xa không được nhận SIP/STUN/TURN loopback. Xem [kiểm thử nhiều mạng](../../docs/NETWORK_TESTING.md).
- Số gói và tỷ lệ mất gói là tích lũy trên luồng RTP hiện có; jitter/RTT theo ms, codec theo báo cáo trình duyệt.
- Null là chưa có dữ liệu. RTT mạng không phải độ trễ giọng nói đầu-cuối; audioLevel thấp/khoảng lặng không bị coi là mất tiếng.
- Không gửi IP candidate, SDP, device ID, audio hoặc chẩn đoán sang dịch vụ ngoài.
- Cúp/hủy/ngắt SDK dọn stream micro, audio element, listener và timer; stream về muộn từ hộp xin quyền cũng được dừng.

Tham chiếu: [WebRTC getStats](https://developer.mozilla.org/en-US/docs/Web/API/RTCPeerConnection/getStats),
[xử lý play() bị chặn](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/play).

## 6. Phục hồi sau sự cố

- Phiên chờ tối đa 10 giây lúc thiết lập/đổ chuông, 30 giây lúc đang nói khi mất SIP/network/media; lỗi lặp không gia hạn.
- Hết hạn phát `callEnded` và `error.code = 'CALL_CONNECTION_LOST'`; giải phóng micro và cho phép gọi mới sau khi Registered.
- SIP và media phải phục hồi độc lập; không dựa trên khoảng lặng. Cuộc gọi mới lấy token hiện hành trước INVITE.
- Không bảo đảm giữ nguyên audio khi chuyển Wi-Fi/4G; xem [nghiệm thu sự cố](../../docs/OUTAGE_RECOVERY.md).

## 7. Hold, DTMF và chuyển máy

- `hold()`/`unhold()` chờ phản hồi SIP 200, reject nếu bị từ chối/hết 15 giây/phiên kết thúc; không gửi chồng thao tác.
- `sendDTMF()` nhận một phím hợp lệ, fallback từ RTP sang SIP INFO; gửi thất bại phát `DTMF_FAILED`.
- `blindTransfer()` chờ NOTIFY cuối tối đa 45 giây; REFER được chấp nhận chưa đồng nghĩa chuyển thành công.
- Sự kiện `transferState` gồm `requesting`, `accepted`, `ringing`, `succeeded`, `failed`, `unknown`, kèm target/callId/message và SIP status nếu có.
- Thất bại/không rõ kết quả không chủ động cúp cuộc gọi gốc. Xem [nghiệm thu tổng đài](../../docs/PBX_CALL_CONTROLS.md).

## 8. Chẩn đoán và dọn phiên

- `CallInfo.sipCallId` liên kết sự kiện trình duyệt với SIP Call-ID, AMI Linkedid và CDR.
- Sự kiện `diagnostic` cung cấp timestamp, event, sessionId, sipCallId và state/statusCode nếu có.
- Payload chẩn đoán không chứa số gọi, mật khẩu hay SDP; ứng dụng quyết định cách lưu và xuất.
- `hangup()` dọn trạng thái và micro ngay cả khi BYE/CANCEL còn chờ mạng; lỗi gọi không buộc tạo lại SDK.
- Dashboard giữ tối đa 200 sự kiện và 60 mẫu media, cho tải JSON trước khi logout hoặc tải lại trang.
