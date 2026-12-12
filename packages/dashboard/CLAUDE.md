# Quy tắc tầng Dashboard Vue (`packages/dashboard/`)

## Công nghệ & Cấu trúc
- Vue 3 (`<script setup lang="ts">`), Vue Router, Pinia, Tailwind CSS, `@fortawesome/fontawesome-free`.
- `src/components/ui/`: các component tái sử dụng (`BaseCard`, `BaseButton`, `BaseBadge`, `BaseInput`, `BaseSelect`, `PageHeader`, `StatCard`).
- `src/views/`: `HomeView`, `MonitorView`, `ExtensionsView`, `QueuesView`, `CallsView`, `CallDetailView`, `StatsView`, `IvrView`, `LoginView`.
- `packages/shared/contracts/`: client API và kiểu sự kiện tự sinh từ `mingw32-make gen` (không sửa tay).

## Quy tắc giao diện (đồng bộ với `CLAUDE.md` gốc)
1. **Bảng màu:** nền trắng `#FFFFFF` / `#F8FAFC`, màu chủ đạo xanh lá `#16A34A` (hover `#15803D`, nhấn nhạt `#F0FDF4`).
2. **Icon:** chỉ sử dụng Font Awesome (`<i class="fa-solid ...">`), không dùng emoji hay ký tự mũi tên thô.
3. **Tái sử dụng:** mọi thẻ, nút, badge, input, select phải dùng component trong `src/components/ui/`, bo tròn mềm (`rounded-2xl`/`rounded-3xl`, nút `rounded-full`).
4. **Kiểm tra:** chạy `npm run build` (kèm `vue-tsc`) trước khi commit; chạy dev server bằng `npm run dev` (cổng `5173`, không dùng `npx serve`).
