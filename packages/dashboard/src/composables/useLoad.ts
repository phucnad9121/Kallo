import { ref } from 'vue';
import { errorText } from '../api/client';
import { useToast } from './useToast';

// Bọc một hàm tải dữ liệu để màn hình phân biệt được: đang tải, tải xong (có thể rỗng) và tải lỗi.
// Đã có dữ liệu mà lần tải lại bị lỗi thì giữ dữ liệu cũ và báo ngắn góc màn hình.
export function useLoad(task: () => Promise<void>) {
  const { show } = useToast();
  const loading = ref(false);
  const loaded = ref(false);
  const error = ref('');

  async function load() {
    loading.value = true;
    try {
      await task();
      loaded.value = true;
      error.value = '';
    } catch (e) {
      error.value = errorText(e);
      if (loaded.value) show(`Không tải lại được. ${error.value}`, 'fa-solid fa-triangle-exclamation');
    } finally {
      loading.value = false;
    }
  }
  return { loading, loaded, error, load };
}
