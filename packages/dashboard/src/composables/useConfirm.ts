import { ref } from 'vue';

export interface ConfirmRequest {
  title: string;
  message?: string;
  action: string; // chữ trên nút đồng ý, ví dụ "Xóa máy nhánh"
  danger?: boolean;
}

const current = ref<ConfirmRequest | null>(null);
let answer: ((ok: boolean) => void) | undefined;

function settle(ok: boolean) {
  current.value = null;
  answer?.(ok);
  answer = undefined;
}

// Hộp xác nhận dùng chung, thay cho window.confirm. Khung hiển thị là ConfirmDialog trong AppLayout.
export function useConfirm() {
  function confirm(request: ConfirmRequest): Promise<boolean> {
    settle(false); // đang hỏi việc khác thì coi như không đồng ý
    current.value = request;
    return new Promise((resolve) => { answer = resolve; });
  }
  return { current, confirm, settle };
}
