# Quy tắc tầng Dashboard Vue (`packages/dashboard/`)

## Công nghệ & Cấu trúc
- Vue 3 (`<script setup lang="ts">`), Vue Router, Pinia, Tailwind CSS, `@fortawesome/fontawesome-free`.
- `src/components/ui/`: các component tái sử dụng (`BaseCard`, `BaseButton`, `BaseBadge`, `BaseInput`, `BaseSelect`, `PageHeader`, `MetricTile`, `EmptyState`, `BrandLogo`), cộng `LoadState` (đang tải, lỗi kèm Thử lại), `SidePanel` (form tạo ở bên phải), `ReadOnlyNote`.
- `src/composables/`: `useLoad` (tải dữ liệu), `useToast` (thông báo theo loại), `useConfirm` (hỏi trước khi xóa, không dùng `window.confirm`).
- `src/router/access.ts`: vai trò nào mở được trang nào; `src/components/search.ts`: so khớp không dấu và số điện thoại.
- `src/views/`: `HomeView`, `WorkspaceView` (Bàn làm việc), `CallsView`, `CampaignsView`, `VideoCallsView`, `InsightsView` (báo cáo AI), `InsightDetailView` (chi tiết cuộc gọi/phân tích), `AnalyticsView` (tab `RealtimeView`, `StatsView`), `SettingsView` (tab `ExtensionsView`, `AgentsView`, `QueuesView`, `BlacklistView` và các panel trong `settings/`), `LandingView`, `LoginView`.
- `src/components/ai/` + `src/api/ai.ts`: toàn bộ phần Kallo AI; nhãn và màu trạng thái chỉ khai báo ở `labels.ts`, bộ lọc ở `filter.ts`.
- `src/views/video/`: phòng gọi video dùng chung cho nhân viên (`VideoRoomView`) và khách (`VideoGuestView`, không đăng nhập); chỉ thư mục này được import `livekit-client`, các trang khác không tải nó.
- `packages/shared/contracts/`: client API và kiểu sự kiện tự sinh từ `mingw32-make gen` (không sửa tay).

## Quy tắc giao diện (đồng bộ với `CLAUDE.md` gốc & Landing Page)
1. **Bảng màu:** nền trắng sứ `#FDFCFC` / `#FFFFFF`, bề mặt `#F5F5F4`, màu nhấn chính xanh lá `accent` `#16A34A` (khai báo trong `tailwind.config.js`; chỉ dùng cho nút, mục đang chọn, số liệu chính), chữ và icon trang trí xám `stone`, không dùng mảng đen (chấm trạng thái `green-500` cho Online/Hoạt động).
2. **Icon:** chỉ sử dụng Font Awesome (`<i class="fa-solid ...">`), không dùng emoji hay ký tự mũi tên thô.
3. **Tái sử dụng:** mọi thẻ, nút, badge, input, select phải dùng component trong `src/components/ui/`, bo tròn mềm (`rounded-2xl`/`rounded-3xl`, nút `rounded-full`).
4. **Logo & ảnh:** logo luôn dùng `<BrandLogo>` (`variant="mark"` chỉ biểu tượng, `on-dark` cho nền tối), không dùng icon thay logo. Ảnh thương hiệu trong `src/assets/brand/` và favicon/icon trong `public/` đều sinh từ `src/assets/brand/source/` bằng `python scripts/gen-brand-assets.py`, không sửa tay. Ảnh khác đặt theo loại trong `src/assets/images/` (`illustrations/`, `backgrounds/`, `avatars/`, `screenshots/`), import trong component để Vite gắn hash; chỉ file cần đường dẫn cố định mới đặt ở `public/`.
5. **Chạy & kiểm tra:** hệ thống chạy trực tiếp trong Docker qua dịch vụ `web` (`kallo-web`, cổng `5173`) — không cần chạy `npm run dev` thủ công; trước khi commit chạy `npx vue-tsc --noEmit` và `docker compose up -d --build web`.
