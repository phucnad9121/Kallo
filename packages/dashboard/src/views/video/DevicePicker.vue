<template>
  <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
    <BaseSelect v-if="room.microphones.value.length" label="Micro" icon="fa-solid fa-microphone" :model-value="room.local.microphone.device" @update:model-value="room.chooseDevice('microphone', $event)">
      <option v-for="(d, i) in room.microphones.value" :key="d.deviceId" :value="d.deviceId">{{ d.label || `Micro ${i + 1}` }}</option>
    </BaseSelect>
    <BaseSelect v-if="room.cameras.value.length" label="Camera" icon="fa-solid fa-video" :model-value="room.local.camera.device" @update:model-value="room.chooseDevice('camera', $event)">
      <option v-for="(d, i) in room.cameras.value" :key="d.deviceId" :value="d.deviceId">{{ d.label || `Camera ${i + 1}` }}</option>
    </BaseSelect>
  </div>
</template>

<script setup lang="ts">
import BaseSelect from '../../components/ui/BaseSelect.vue';
import type { useVideoRoom } from './useVideoRoom';

defineProps<{ room: ReturnType<typeof useVideoRoom> }>();
</script>
