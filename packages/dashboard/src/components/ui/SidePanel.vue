<template>
  <!-- Panel không chặn trang: có cuộc gọi đến khi đang điền form thì vẫn nghe máy được. -->
  <aside
    v-if="open"
    ref="box"
    tabindex="-1"
    role="dialog"
    :aria-label="title"
    class="!mt-0 fixed inset-y-0 right-0 z-40 w-full sm:w-[440px] bg-white border-l border-stone-200 shadow-xl flex flex-col focus:outline-none"
    @keydown.esc="close"
  >
    <header class="shrink-0 px-5 py-4 border-b border-stone-100 flex items-center justify-between gap-3">
      <h2 class="min-w-0 text-[17px] font-semibold text-stone-900 break-words">{{ title }}</h2>
      <IconButton icon="fa-solid fa-xmark" label="Đóng" @click="close" />
    </header>
    <div class="flex-1 overflow-y-auto p-5 space-y-4">
      <p v-if="error" role="alert" class="flex items-start gap-2.5 text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-2xl">
        <i class="fa-solid fa-circle-exclamation mt-0.5"></i><span class="min-w-0 break-words">{{ error }}</span>
      </p>
      <slot />
    </div>
  </aside>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import IconButton from './IconButton.vue';

defineProps<{ title: string }>();
const open = defineModel<boolean>('open', { required: true });
const error = defineModel<string>('error');
const box = ref<HTMLElement>();
let opener: HTMLElement | null = null;

// Mở thì đặt con trỏ vào ô đầu tiên, đóng thì trả về nút đã bấm.
watch(open, async (now) => {
  if (now) {
    opener = document.activeElement as HTMLElement | null;
    error.value = '';
  }
  await nextTick();
  if (now) (box.value?.querySelector<HTMLElement>('input:not([disabled]), select') ?? box.value)?.focus({ preventScroll: true });
  else opener?.focus({ preventScroll: true });
});
function close() {
  open.value = false;
}
</script>
