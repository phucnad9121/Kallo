import { ref } from 'vue';
import { errorText } from '../api/client';
import { useToast } from './useToast';

// Bọc một hàm tải dữ liệu để màn hình phân biệt được: đang tải, tải xong (có thể rỗng) và tải lỗi.
// Đã có dữ liệu mà lần tải lại bị lỗi thì giữ dữ liệu cũ và báo ngắn góc màn hình.
export function useLoad(task: () => Promise<void>) {
  const toast = useToast();
  const loading = ref(false);
  const loaded = ref(false);
  const error = ref('');

  let failed = 0;

  async function load(): Promise<void> {
    loading.value = true;
    try {
      await task();
      loaded.value = true;
      error.value = '';
      toast.dismiss(failed);
    } catch (e) {
      error.value = errorText(e);
      if (loaded.value) failed = toast.error(`Không tải lại được. ${error.value}`, { label: 'Thử lại', run: load });
    } finally {
      loading.value = false;
    }
  }
  return { loading, loaded, error, load };
}
