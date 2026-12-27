import { ref } from 'vue';

export type ToastType = 'info' | 'success' | 'warning' | 'error';
export interface ToastAction {
  label: string;
  run: () => unknown;
}
export interface Toast {
  id: number;
  type: ToastType;
  message: string;
  icon: string;
  action?: ToastAction;
}

const ICON: Record<ToastType, string> = {
  info: 'fa-solid fa-circle-info',
  success: 'fa-solid fa-circle-check',
  warning: 'fa-solid fa-triangle-exclamation',
  error: 'fa-solid fa-circle-exclamation',
};
// Lỗi ở lại tới khi người dùng đóng; loại khác tự ẩn.
const LIFE: Record<ToastType, number> = { info: 4000, success: 4000, warning: 7000, error: 0 };
const MAX = 4;

const toasts = ref<Toast[]>([]);
let seq = 0;

function dismiss(id: number) {
  toasts.value = toasts.value.filter((t) => t.id !== id);
}

function push(type: ToastType, message: string, action?: ToastAction, icon = ICON[type]) {
  const id = ++seq;
  // Cùng một nội dung thì chỉ giữ thông báo mới nhất.
  toasts.value = [...toasts.value.filter((t) => t.message !== message), { id, type, message, icon, action }].slice(-MAX);
  if (LIFE[type]) setTimeout(() => dismiss(id), LIFE[type]);
  return id;
}

// Thông báo ngắn góc màn hình. Mỗi hàm trả về mã để đóng sớm bằng dismiss().
export function useToast() {
  return {
    toasts,
    dismiss,
    info: (message: string, action?: ToastAction) => push('info', message, action),
    success: (message: string, action?: ToastAction) => push('success', message, action),
    warning: (message: string, action?: ToastAction) => push('warning', message, action),
    error: (message: string, action?: ToastAction) => push('error', message, action),
    comingSoon: (feature: string) => push('info', `${feature}: chức năng sẽ sớm có mặt`, undefined, 'fa-solid fa-hourglass-half'),
  };
}
