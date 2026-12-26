# Kallo — Tổng đài ảo tích hợp AI

## Stack
- **Viễn thông & Hạ tầng:** Asterisk 22 (PJSIP, WebRTC), Coturn (STUN/TURN), PostgreSQL 16, Redis 7, Docker Compose.
- **Backend:** Go (Clean Architecture, `pgx`, hàng đợi AI bằng bảng Postgres, AMI client tự viết).
- **Frontend & SDK:** Vue 3 + TypeScript + Tailwind + Pinia; `VoiceSDK` bọc SIP.js build 1 file IIFE (`<voice-widget>`).
- **AI:** Groq Whisper (STT tiếng Việt) + LLM phân tích sau cuộc gọi.

## Cách làm việc
- Làm việc theo từng mã hạng mục trong `ROADMAP.md` (`INF`, `TEL`, `CON`, `ADP`, `API`, `RT`, `AI`, `SDK`, `DSH`, `CRM`, `VID`, `E2E`, `SEC`, `DOC`) hoặc vấn đề cụ thể do người dùng đưa ra.
- Mỗi hạng mục có tiêu chí hoàn thành (`→ ...`); xong thay đổi thì chỉ rõ lệnh/thao tác tự kiểm tra và đánh dấu hoàn thành khi đạt.
- Trên Windows dùng `mingw32-make` thay cho `make`:
  - `mingw32-make up` / `down` / `reload`
  - `mingw32-make verify` (chạy theo tầng, lọc bằng `LAYER="docs infra"`)
  - `mingw32-make docs-lint` (kiểm tra ngân sách dòng tài liệu)
- Giữ dự án gọn nhẹ: không tạo thêm file ghi chú thừa trong `docs/`, luôn tuân thủ ngân sách dòng của `docs-lint`.

## Quy tắc kỹ thuật
- Chỉ dùng **PJSIP** (`pjsip.conf`), tuyệt đối không dùng `chan_sip` / `sip.conf`.
- Không copy code từ repo có license **AGPL** (ví dụ Browser-Phone); chỉ tham khảo ý tưởng.
- Mọi bảng DB đều có cột `tenant_id` (mặc định 1 tenant) để sẵn sàng mở rộng multi-tenant.
- Secrets đọc từ `.env` hoặc file sinh tự động bị git ignore, không hard-code; các cổng nhạy cảm (`5038`, `8088`, `5432`, `6379`) chỉ bind `127.0.0.1` khi dev.
- Mỗi module Go cần có unit test cho logic chính (parser AMI, call tracker...).
- Giải thích ngắn gọn bằng comment tiếng Việt cho các tham số cấu hình Asterisk quan trọng.
- Trước khi dùng thư viện mới từ GitHub, kiểm tra license và mức độ duy trì.

## Quy tắc giao diện (UI/UX)
- Bảng màu chuẩn (đồng bộ Landing Page & Dashboard): nền trắng sứ `#FDFCFC` / `#FFFFFF`, bề mặt đá ấm `#F5F5F4`, màu nhấn chính xanh lá `accent` `#16A34A` (khai báo trong `tailwind.config.js`; chỉ dùng cho nút, mục đang chọn, số liệu chính), chữ và icon trang trí xám `stone`, không dùng mảng đen (viền mảnh `stone-200`, chấm trạng thái `green-500` chỉ dùng cho Online/Đã nghe).
- Chỉ sử dụng icon **Font Awesome** (`@fortawesome/fontawesome-free`, cú pháp `<i class="fa-solid ...">`), không dùng emoji hay ký tự mũi tên thô.
- Bố cục Sidebar trái + Topbar gọn gàng, mọi khung/card/nút/input bo tròn mềm (`rounded-3xl`/`rounded-2xl`, nút `rounded-full`).
- Ưu tiên đóng gói và tái sử dụng các component trong `packages/dashboard/src/components/ui/` (`BaseCard`, `BaseButton`, `BaseBadge`, `BaseInput`, `BaseSelect`, `PageHeader`, `MetricTile`, `EmptyState`, `BrandLogo`).

## Quy tắc commit (Conventional Commits)
- Định dạng 1 dòng bằng tiếng Việt: `<loại>(<phạm vi>): <mô tả ngắn>`
- Các `<loại>`: `feat` (tính năng mới), `fix` (sửa lỗi), `docs` (tài liệu), `refactor` (tối ưu/đổi cấu trúc), `test` (thêm/sửa test), `chore` (việc vặt/cấu hình).
- Không đưa mã mốc hay mã hạng mục (như `phase 1`, `Ngày 1`, `INF-1`, `TEL-1`...) vào commit message; chỉ mô tả trực tiếp nội dung thay đổi.
- Ví dụ: `feat(asterisk): thêm ghi âm MixMonitor tách hai chiều`, `refactor(scripts): đổi tên script kiểm tra theo tầng`.
