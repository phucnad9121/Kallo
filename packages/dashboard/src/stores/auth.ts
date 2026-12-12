import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { api } from '../api/client';

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem('kallo_token'));
  const role = ref<string>(localStorage.getItem('kallo_role') || '');
  const email = ref<string>(localStorage.getItem('kallo_email') || '');

  const isAuthenticated = computed(() => Boolean(token.value));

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

  return { token, role, email, isAuthenticated, login, logout };
});
