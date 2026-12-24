import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { api, isTokenExpired } from '../api/client';

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem('kallo_token'));
  const role = ref<string>(localStorage.getItem('kallo_role') || '');
  const email = ref<string>(localStorage.getItem('kallo_email') || '');

  // computed chỉ theo dõi token (Date.now() không reactive), nên hạn token được kiểm tra
  // lại trong checkExpiry() mỗi lần chuyển trang / quay lại tab.
  const isAuthenticated = computed(() => !!token.value);

  // Token hết hạn (JWT backend sống 24h) hoặc hỏng: xoá phiên, buộc đăng nhập lại.
  function checkExpiry(): boolean {
    if (token.value && isTokenExpired(token.value)) logout();
    return isAuthenticated.value;
  }

  async function login(userEmail: string, password: string) {
    const res = await api.login<{ access_token: string; role: string }>({
      email: userEmail,
      password,
    });
    token.value = res.access_token;
    role.value = res.role;
    email.value = userEmail;
    localStorage.setItem('kallo_token', res.access_token);
    localStorage.setItem('kallo_role', res.role);
    localStorage.setItem('kallo_email', userEmail);
  }

  function logout() {
    token.value = null;
    role.value = '';
    email.value = '';
    localStorage.removeItem('kallo_token');
    localStorage.removeItem('kallo_role');
    localStorage.removeItem('kallo_email');
  }

  if (token.value) checkExpiry();
  // Tab để mở qua đêm: quay lại là kiểm tra hạn ngay, nhãn nút trên Landing đổi theo.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkExpiry();
  });
  return { token, role, email, isAuthenticated, checkExpiry, login, logout };
});
