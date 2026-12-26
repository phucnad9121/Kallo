<template>
  <div class="rounded-2xl border border-accent-line bg-accent-soft p-4 space-y-3 text-left">
    <div>
      <p class="text-sm font-semibold text-stone-800">Gửi link này cho khách</p>
      <p class="text-[13px] text-stone-500">Ai có link đều vào được. Link dùng được 24 giờ hoặc tới khi bạn kết thúc.</p>
    </div>
    <BaseInput :model-value="url" icon="fa-solid fa-link" @click="select" @update:model-value="() => undefined" />
    <BaseButton size="sm" variant="secondary" icon="fa-solid fa-copy" @click="copy">Sao chép link</BaseButton>
  </div>
</template>

<script setup lang="ts">
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import { useToast } from '../../composables/useToast';
import { copyText } from './video';

const props = defineProps<{ url: string }>();
const { show } = useToast();
const select = (e: MouseEvent) => { if (e.target instanceof HTMLInputElement) e.target.select(); };
async function copy() {
  if (await copyText(props.url)) show('Đã sao chép link mời', 'fa-solid fa-circle-check');
  else show('Không tự sao chép được, hãy bấm vào ô link rồi sao chép', 'fa-solid fa-triangle-exclamation');
}
</script>
