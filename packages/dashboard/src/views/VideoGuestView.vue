<template>
  <div class="min-h-dvh bg-[#FDFCFC] text-stone-900 px-4 py-5 sm:py-8">
    <div class="max-w-5xl mx-auto space-y-6">
      <header class="flex items-center justify-between gap-3">
        <BrandLogo class="h-8" />
        <span class="text-sm text-stone-500">Cuộc gọi video</span>
      </header>
      <main class="bg-white border border-stone-200 rounded-3xl p-4 sm:p-7">
        <EmptyState v-if="problem" icon="fa-solid fa-link-slash" title="Không mở được cuộc gọi" :description="`${problem} Hãy liên hệ nhân viên để nhận link mới.`" />
        <VideoStage v-else :join="join" ask-name peer-label="Nhân viên" @failed="onFailed">
          <template #setup>
            <div>
              <h1 class="text-xl font-bold">Vào cuộc gọi với nhân viên</h1>
              <p class="text-sm text-stone-500 mt-1">Trình duyệt sẽ hỏi quyền dùng camera và micro. Bạn vẫn gọi được khi chỉ có micro. Cuộc gọi không được ghi hình.</p>
            </div>
          </template>
          <template #waiting><i class="fa-solid fa-hourglass-half text-2xl"></i><span class="text-sm">Nhân viên sẽ vào trong giây lát, vui lòng giữ trang này mở</span></template>
        </VideoStage>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute } from 'vue-router';
import BrandLogo from '../components/ui/BrandLogo.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import VideoStage from './video/VideoStage.vue';
import { isFinal, joinAsGuest, videoError } from './video/video';

// Mã mời nằm sau dấu # nên không bao giờ được gửi trong địa chỉ trang tới máy chủ.
const invite = useRoute().hash.slice(1);
const problem = ref(/^[0-9a-f]{64}$/.test(invite) ? '' : 'Link mời không đầy đủ hoặc bị sai.');
const join = (name: string) => joinAsGuest(invite, name);
function onFailed(e: unknown) { if (isFinal(e)) problem.value = videoError(e); }
</script>
