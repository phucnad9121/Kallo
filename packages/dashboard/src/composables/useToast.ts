import { ref } from 'vue';

export interface Toast {
  id: number;
  message: string;
  icon: string;
}

const toasts = ref<Toast[]>([]);
let seq = 0;

// Thông báo ngắn góc màn hình, tự ẩn sau vài giây
export function useToast() {
  function show(message: string, icon = 'fa-solid fa-circle-info') {
    const id = ++seq;
    toasts.value.push({ id, message, icon });
    setTimeout(() => {
      toasts.value = toasts.value.filter((t) => t.id !== id);
    }, 2800);
  }
  function comingSoon(feature: string) {
    show(`${feature}: chức năng sẽ sớm có mặt`, 'fa-solid fa-hourglass-half');
  }
  return { toasts, show, comingSoon };
}
