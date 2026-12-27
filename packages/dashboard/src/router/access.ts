// Vai trò nào mở được trang nào, khớp với quyền của API. Chỉ để ẩn chỗ không dùng được:
// máy chủ vẫn là nơi quyết định quyền.
const MANAGER = ['admin', 'supervisor'];

export interface Viewer {
  role: string;
  platform: boolean; // quản trị viên của doanh nghiệp vận hành tổng đài
}

export function canOpen(viewer: Viewer, path: string, tab?: unknown): boolean {
  if (path.startsWith('/app/settings')) return tab === 'tenants' ? viewer.platform : MANAGER.includes(viewer.role);
  // Trang chi tiết /app/insights/:id thì nhân viên vẫn xem được.
  if (path.startsWith('/app/analytics') || path === '/app/insights') return MANAGER.includes(viewer.role);
  return true;
}

// Trang mở ra ngay sau khi đăng nhập.
export const startPage = (role: string) => (role === 'agent' ? '/app/workspace' : '/app');
