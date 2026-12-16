<template>
  <img :src="src" alt="Kallo" class="block w-auto select-none" draggable="false" />
</template>

<script setup lang="ts">
import { computed } from 'vue';
// Ảnh sinh bởi scripts/gen-brand-assets.py, không sửa tay.
import logo from '../../assets/brand/kallo-logo.png';
import logoOnDark from '../../assets/brand/kallo-logo-on-dark.png';
import mark from '../../assets/brand/kallo-mark.png';

// variant "full": biểu tượng + chữ kallo; "mark": chỉ biểu tượng (ô vuông).
// onDark: dùng chữ trắng khi đặt trên nền tối. Kích thước đặt bằng class chiều cao (h-8...).
const props = withDefaults(defineProps<{ variant?: 'full' | 'mark'; onDark?: boolean }>(), {
  variant: 'full',
  onDark: false,
});

const src = computed(() => (props.variant === 'mark' ? mark : props.onDark ? logoOnDark : logo));
</script>
