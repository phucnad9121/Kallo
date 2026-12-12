# Quy tắc tầng Dashboard Vue (`packages/dashboard/`)

## Công nghệ & Cấu trúc
- Vue 3 (`<script setup lang="ts">`), Vue Router, Pinia, Tailwind CSS, `@fortawesome/fontawesome-free`.
- `src/components/ui/`: các component tái sử dụng (`BaseCard`, `BaseButton`, `BaseBadge`, `BaseInput`, `BaseSelect`, `PageHeader`, `StatCard`).
- `src/views/`: `HomeView`, `MonitorView`, `ExtensionsView`, `QueuesView`, `CallsView`, `CallDetailView`, `StatsView`, `IvrView`, `LoginView`.
- `packages/shared/contracts/`: client API và kiểu sự kiện tự sinh từ `mingw32-make gen` (không sửa tay).

## Quy tắc giao diện (đồng bộ với `CLAUDE.md` gốc & Landing Page)
1. **Bảng màu:** nền trắng sứ `#FDFCFC` / `#FFFFFF`, bề mặt `#F5F5F4`, màu nhấn chính đen tuyền `#0A0A0A` (chấm trạng thái `emerald-500` cho Online/Hoạt động).
2. **Icon:** chỉ sử dụng Font Awesome (`<i class="fa-solid ...">`), không dùng emoji hay ký tự mũi tên thô.
3. **Tái sử dụng:** mọi thẻ, nút, badge, input, select phải dùng component trong `src/components/ui/`, bo tròn mềm (`rounded-2xl`/`rounded-3xl`, nút `rounded-full`).
4. **Chạy & kiểm tra:** hệ thống chạy trực tiếp trong Docker qua dịch vụ `web` (`kallo-web`, cổng `5173`) — không cần chạy `npm run dev` thủ công; trước khi commit chạy `npx vue-tsc --noEmit` và `docker compose up -d --build web`.
