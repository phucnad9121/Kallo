import { defineStore } from 'pinia';
import { ref } from 'vue';

// Nội dung đang gõ dở của từng khách: cuộc gọi đến tự đổi hồ sơ nên không được dùng chung một ô.
// Chỉ nằm trong bộ nhớ, xóa khi đăng xuất để người dùng sau trên cùng máy không thấy.
export const useNoteDrafts = defineStore('noteDrafts', () => {
  const byCustomer = ref<Record<string, string>>({});
  const clear = () => { byCustomer.value = {}; };
  return { byCustomer, clear };
});
