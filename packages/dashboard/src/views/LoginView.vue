<template>
  <div class="min-h-screen flex items-center justify-center bg-slate-50 p-4">
    <form
      @submit.prevent="onSubmit"
      class="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-7 space-y-5 shadow-sm"
    >
      <div class="flex items-center gap-3">
        <div class="w-11 h-11 rounded-2xl bg-[#16A34A] text-white flex items-center justify-center text-xl shadow-sm">
          <i class="fa-solid fa-headset"></i>
        </div>
        <div>
          <h1 class="text-lg font-bold text-slate-900">Đăng nhập Kallo</h1>
          <p class="text-xs text-slate-500">Tổng đài ảo tích hợp AI</p>
        </div>
      </div>

      <BaseInput v-model="email" label="Email" type="email" icon="fa-solid fa-envelope" required />
      <BaseInput v-model="password" label="Mật khẩu" type="password" icon="fa-solid fa-lock" required />

      <div v-if="error" class="flex items-center gap-2 text-xs text-red-700 bg-red-50 border border-red-200 p-3 rounded-xl">
        <i class="fa-solid fa-circle-exclamation"></i>
        <span>{{ error }}</span>
      </div>

      <BaseButton type="submit" :loading="loading" icon="fa-solid fa-right-to-bracket" class="w-full">
        {{ loading ? 'Đang đăng nhập...' : 'Đăng nhập' }}
      </BaseButton>
    </form>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import BaseInput from '../components/ui/BaseInput.vue';
import BaseButton from '../components/ui/BaseButton.vue';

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
