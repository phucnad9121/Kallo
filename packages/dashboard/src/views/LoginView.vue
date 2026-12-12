<template>
  <div class="min-h-screen flex items-center justify-center bg-slate-950 p-4">
    <form
      @submit.prevent="onSubmit"
      class="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl"
    >
      <div>
        <h1 class="text-xl font-bold text-white">Đăng nhập Kallo</h1>
        <p class="text-xs text-slate-400 mt-1">Tổng đài ảo tích hợp AI</p>
      </div>
      <div class="space-y-1">
        <label class="text-xs text-slate-300">Email</label>
        <input
          v-model="email"
          type="email"
          required
          class="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm focus:outline-none focus:border-blue-500"
        />
      </div>
      <div class="space-y-1">
        <label class="text-xs text-slate-300">Mật khẩu</label>
        <input
          v-model="password"
          type="password"
          required
          class="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm focus:outline-none focus:border-blue-500"
        />
      </div>
      <p v-if="error" class="text-xs text-red-400 bg-red-950/60 p-2 rounded-lg">{{ error }}</p>
      <button
        type="submit"
        :disabled="loading"
        class="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-semibold text-white transition"
      >
        {{ loading ? 'Đang đăng nhập...' : 'Đăng nhập' }}
      </button>
    </form>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const auth = useAuthStore();
const router = useRouter();
const email = ref('admin@kallo.local');
const password = ref('admin123');
const loading = ref(false);
const error = ref('');

async function onSubmit() {
  loading.value = true;
  error.value = '';
  try {
    await auth.login(email.value, password.value);
    await router.push('/');
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Đăng nhập thất bại';
  } finally {
    loading.value = false;
  }
}
</script>
