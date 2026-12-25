<template>
  <div class="min-h-screen flex items-center justify-center bg-[#FDFCFC] p-4">
    <div class="w-full max-w-3xl bg-white border border-stone-200/90 rounded-3xl shadow-[0_20px_60px_rgba(10,10,10,0.08)] overflow-hidden grid md:grid-cols-12">
      <!-- Left Brand Panel -->
      <div class="md:col-span-5 bg-accent-soft border-b md:border-b-0 md:border-r border-accent-line text-stone-800 p-8 flex flex-col justify-between">
        <div class="space-y-4">
          <div>
            <h1><BrandLogo class="h-10" /></h1>
            <p class="text-xs text-stone-500 mt-2">AI Cloud Contact Center</p>
          </div>
        </div>

        <ul class="space-y-3 text-xs text-stone-600 my-8">
          <li class="flex items-center gap-2.5">
            <i class="fa-solid fa-check text-accent text-[11px]"></i>
            <span>Webphone WebRTC tích hợp sẵn</span>
          </li>
          <li class="flex items-center gap-2.5">
            <i class="fa-solid fa-check text-accent text-[11px]"></i>
            <span>Bàn làm việc 3 cột &amp; Screen Pop</span>
          </li>
          <li class="flex items-center gap-2.5">
            <i class="fa-solid fa-check text-accent text-[11px]"></i>
            <span>AI gỡ băng, tóm tắt &amp; chấm điểm</span>
          </li>
        </ul>

        <div class="text-[11px] font-mono text-stone-500">Asterisk 20 · Go · Vue 3 · Groq AI</div>
      </div>

      <!-- Right Form Panel -->
      <form @submit.prevent="onSubmit" class="md:col-span-7 p-8 flex flex-col justify-center space-y-5">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h2 class="text-xl font-semibold text-stone-800">Đăng nhập hệ thống</h2>
            <p class="text-xs text-stone-500 mt-1">Nhập tài khoản của bạn để truy cập tổng đài Kallo</p>
          </div>
          <RouterLink
            to="/"
            class="text-xs font-semibold text-stone-500 hover:text-accent-ink inline-flex items-center gap-1.5 transition"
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
import BrandLogo from '../components/ui/BrandLogo.vue';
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
