<template>
  <div class="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4">
    <div class="w-full max-w-3xl bg-white border border-slate-200/80 rounded-3xl shadow-md overflow-hidden grid md:grid-cols-12">
      <!-- Left Green Hero Brand Panel -->
      <div class="md:col-span-5 bg-gradient-to-br from-[#16A34A] to-[#15803D] text-white p-8 flex flex-col justify-between">
        <div class="space-y-4">
          <div class="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center text-2xl">
            <i class="fa-solid fa-headset"></i>
          </div>
          <div>
            <h1 class="text-2xl font-extrabold tracking-tight">Kallo PBX</h1>
            <p class="text-xs text-green-100 mt-1">Tổng đài ảo WebRTC tích hợp AI</p>
          </div>
        </div>

        <ul class="space-y-3 text-xs text-green-50 my-8">
          <li class="flex items-center gap-2.5">
            <i class="fa-solid fa-circle-check text-white"></i>
            <span>Gọi WebRTC trực tiếp trên trình duyệt</span>
          </li>
          <li class="flex items-center gap-2.5">
            <i class="fa-solid fa-circle-check text-white"></i>
            <span>Giám sát hàng đợi & Agent theo thời gian thực</span>
          </li>
          <li class="flex items-center gap-2.5">
            <i class="fa-solid fa-circle-check text-white"></i>
            <span>AI gỡ băng, tóm tắt & chấm điểm tự động</span>
          </li>
        </ul>

        <div class="text-[11px] text-green-200/90">Asterisk 22 · Go · Vue 3 · Groq AI</div>
      </div>

      <!-- Right Form Panel -->
      <form @submit.prevent="onSubmit" class="md:col-span-7 p-8 flex flex-col justify-center space-y-5">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h2 class="text-xl font-bold text-slate-900">Đăng nhập hệ thống</h2>
            <p class="text-xs text-slate-500 mt-1">Nhập tài khoản của bạn để truy cập tổng đài Kallo</p>
          </div>
          <RouterLink
            to="/"
            class="text-xs font-semibold text-slate-500 hover:text-[#16A34A] inline-flex items-center gap-1.5 transition"
          >
            <i class="fa-solid fa-arrow-left text-[11px]"></i>
            <span>Trang chủ</span>
          </RouterLink>
        </div>

        <div class="space-y-4">
          <BaseInput v-model="email" label="Email" type="email" icon="fa-solid fa-envelope" required />
          <BaseInput v-model="password" label="Mật khẩu" type="password" icon="fa-solid fa-lock" required />
        </div>

        <div v-if="error" class="flex items-center gap-2 text-xs text-red-700 bg-red-50 border border-red-200 p-3 rounded-2xl">
          <i class="fa-solid fa-circle-exclamation"></i>
          <span>{{ error }}</span>
        </div>

        <BaseButton type="submit" :loading="loading" icon="fa-solid fa-right-to-bracket" class="w-full">
          {{ loading ? 'Đang đăng nhập...' : 'Đăng nhập hệ thống' }}
        </BaseButton>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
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
    await router.push('/app');
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Đăng nhập thất bại';
  } finally {
    loading.value = false;
  }
}
</script>
