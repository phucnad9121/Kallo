<template>
  <!-- <dialog> của trình duyệt tự giữ con trỏ bên trong, đóng bằng Esc và trả con trỏ về nút đã bấm. -->
  <dialog
    ref="box"
    aria-labelledby="confirm-title"
    aria-describedby="confirm-message"
    class="m-auto w-[calc(100vw-2rem)] max-w-md rounded-3xl border border-stone-200 bg-white p-6 text-stone-900 shadow-xl backdrop:bg-stone-900/30"
    @cancel.prevent="settle(false)"
    @click.self="settle(false)"
  >
    <template v-if="shown">
      <h2 id="confirm-title" class="text-lg font-semibold break-words">{{ shown.title }}</h2>
      <p id="confirm-message" class="mt-2 text-sm leading-relaxed text-stone-600 break-words">{{ shown.message }}</p>
      <div class="mt-6 flex flex-wrap justify-end gap-2">
        <BaseButton variant="secondary" autofocus @click="settle(false)">Hủy</BaseButton>
        <BaseButton :variant="shown.danger ? 'danger' : 'primary'" @click="settle(true)">{{ shown.action }}</BaseButton>
      </div>
    </template>
  </dialog>
</template>

<script setup lang="ts">
import { nextTick, onUnmounted, ref, watch } from 'vue';
import { useConfirm, type ConfirmRequest } from '../../composables/useConfirm';
import { useSoftphoneStore } from '../../stores/softphone';
import BaseButton from './BaseButton.vue';

const { current, settle } = useConfirm();
const box = ref<HTMLDialogElement>();
const shown = ref<ConfirmRequest | null>(null);

watch(current, async (request) => {
  if (!request) return box.value?.close();
  shown.value = request;
  await nextTick();
  if (!box.value?.open) box.value?.showModal();
});
// Hộp này che cả trang: có cuộc gọi đến thì hủy câu hỏi để nhân viên nghe máy được.
const sp = useSoftphoneStore();
watch(() => sp.incomingCall, (call) => { if (call) settle(false); });
onUnmounted(() => settle(false));
</script>
