# Dự án Kallo: tổng đài ảo tích hợp AI

## Stack
Asterisk 22 (PJSIP, WebRTC) + Coturn; Go (Clean Architecture, pgx, go-redis, asynq);
Vue 3 + TypeScript + Tailwind + Pinia; SDK bọc SIP.js build IIFE; Groq Whisper + LLM.

## Quy tắc
- Làm theo ROADMAP.md, mỗi lần một ngày/bước, xong thì cho tôi cách tự kiểm tra (lệnh hoặc thao tác).
- Chỉ dùng PJSIP, không dùng chan_sip/sip.conf.
- Không copy code từ repo có license AGPL (ví dụ Browser-Phone); chỉ học ý tưởng.
- Mọi bảng DB có tenant_id. Secrets đọc từ biến môi trường, không hard-code.
- Mỗi module Go có test cho logic chính (parser AMI, call tracker).
- Giải thích ngắn gọn các dòng cấu hình Asterisk quan trọng bằng comment tiếng Việt, vì tôi đang học.
- Trước khi dùng thư viện từ GitHub: kiểm tra license và ngày commit cuối, báo cho tôi nếu repo bị bỏ hoang.