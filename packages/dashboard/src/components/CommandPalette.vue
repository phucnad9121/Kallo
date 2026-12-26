<template>
  <dialog
    ref="box"
    aria-label="Tìm nhanh"
    class="mx-auto mt-[12vh] mb-auto w-[calc(100vw-1.5rem)] max-w-xl rounded-3xl border border-stone-200 bg-white p-0 text-stone-900 shadow-xl backdrop:bg-stone-900/30"
    @close="open = false"
    @click.self="box?.close()"
  >
    <template v-if="open">
      <label class="flex items-center gap-3 border-b border-stone-100 px-5 py-4">
        <i class="fa-solid fa-magnifying-glass text-sm text-stone-400"></i>
        <input
          ref="field"
          v-model="query"
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          :aria-activedescendant="items.length ? `palette-${active}` : undefined"
          aria-label="Tìm khách, số điện thoại hoặc trang"
          placeholder="Tên khách, số điện thoại hoặc trang cần mở"
          autocomplete="off"
          class="w-full min-w-0 bg-transparent text-base placeholder:text-stone-400 focus:outline-none"
          @keydown="onKey"
        />
      </label>
      <ul v-if="items.length" id="palette-list" ref="list" role="listbox" aria-label="Kết quả" class="max-h-[50vh] overflow-y-auto p-2">
        <li
          v-for="(item, i) in items"
          :id="`palette-${i}`"
          :key="item.key"
          role="option"
          :aria-selected="i === active"
          class="flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5"
          :class="i === active ? 'bg-accent-soft text-accent-ink' : 'text-stone-800'"
          @mousemove="active = i"
          @click="run(item)"
        >
          <i :class="item.icon" class="w-5 shrink-0 text-center text-sm text-stone-500"></i>
          <span class="min-w-0 flex-1 truncate text-sm font-medium">{{ item.label }}</span>
          <span v-if="item.hint" class="shrink-0 text-xs text-stone-500">{{ item.hint }}</span>
        </li>
      </ul>
      <p v-else class="px-5 py-8 text-center text-sm text-stone-500">Không có kết quả. Thử tên khác hoặc nhập cả số điện thoại.</p>
      <p class="hidden border-t border-stone-100 px-5 py-2.5 text-xs text-stone-500 sm:block">Phím lên, xuống để chọn; Enter để mở; Esc để đóng. Gõ "gọi" trước tên khách để gọi ngay.</p>
    </template>
  </dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useToast } from '../composables/useToast';
import { useCustomersStore } from '../stores/customers';
import { useSoftphoneStore } from '../stores/softphone';
import { cleanPhone, fold, matches } from './search';

interface Item { key: string; label: string; hint?: string; icon: string; run: () => unknown }

const props = defineProps<{ pages: { label: string; to: string; icon: string }[] }>();
const open = defineModel<boolean>('open', { required: true });
const router = useRouter();
const book = useCustomersStore();
const sp = useSoftphoneStore();
const toast = useToast();
const box = ref<HTMLDialogElement>();
const field = ref<HTMLInputElement>();
const list = ref<HTMLElement>();
const query = ref('');
const active = ref(0);

async function dial(num: string) {
  await sp.dial(num);
  if (sp.dialIssue?.target === num) toast.error(sp.dialIssue.message, { label: 'Mở Bàn làm việc', run: () => router.push('/app/workspace?dial=1') });
}

const items = computed<Item[]>(() => {
  const wantsCall = /^goi\s/.test(fold(query.value) + ' ') && fold(query.value) !== 'goi video';
  const q = wantsCall ? query.value.trim().replace(/^\S+\s*/, '') : query.value.trim();
  const out: Item[] = [];
  const free = !sp.activeCall && !sp.incomingCall && !sp.pendingTarget;
  const num = cleanPhone(q);
  if (/^\+?\d{2,15}$/.test(num)) {
    if (free) out.push({ key: 'dial', label: `Gọi ${num}`, icon: 'fa-solid fa-phone', run: () => dial(num) });
    out.push({ key: 'calls', label: `Xem lịch sử cuộc gọi của ${num}`, icon: 'fa-solid fa-clock-rotate-left', run: () => router.push({ path: '/app/calls', query: { q: num } }) });
  }
  if (q) {
    for (const c of book.items.filter((x) => matches(q, [x.name, x.company], [x.phone])).slice(0, 6)) {
      if (wantsCall && free) out.push({ key: `call-${c.id}`, label: `Gọi ${c.name}`, hint: c.phone, icon: 'fa-solid fa-phone', run: () => dial(c.phone) });
      else out.push({ key: c.id, label: c.name, hint: c.phone, icon: 'fa-solid fa-user', run: () => router.push({ path: '/app/workspace', query: { customer: c.id } }) });
    }
  }
  const commands: Item[] = [{ key: 'keypad', label: 'Gọi nhanh', hint: 'mở bàn phím số', icon: 'fa-solid fa-keyboard', run: () => router.push('/app/workspace?dial=1') }];
  if (sp.isOnline && sp.agentStatus === 'break') commands.push({ key: 'ready', label: 'Sẵn sàng', hint: 'nhận cuộc gọi trở lại', icon: 'fa-solid fa-circle-check', run: () => sp.setAgentStatus('available') });
  else if (sp.isOnline) commands.push({ key: 'break', label: 'Tạm nghỉ', hint: 'ngừng nhận cuộc gọi', icon: 'fa-solid fa-mug-hot', run: () => sp.setAgentStatus('break') });
  const pages = props.pages.map((p) => ({ key: p.to, label: p.label, hint: 'trang', icon: p.icon, run: () => router.push(p.to) }));
  const text = query.value;
  return [...out, ...[...commands, ...pages].filter((i) => matches(text, [i.label]))];
});

watch(query, () => { active.value = 0; });
watch(open, async (now) => {
  if (!now) return box.value?.close();
  query.value = '';
  active.value = 0;
  await nextTick();
  box.value?.showModal();
  field.value?.focus();
});
// Hộp này che cả trang: có cuộc gọi đến thì nhường chỗ ngay.
watch(() => sp.incomingCall, (call) => { if (call) open.value = false; });

function run(item: Item) {
  open.value = false;
  void item.run();
}
function onKey(e: KeyboardEvent) {
  if (e.isComposing) return; // đang gõ dấu tiếng Việt
  const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
  if (step && items.value.length) {
    e.preventDefault();
    active.value = (active.value + step + items.value.length) % items.value.length;
    void nextTick(() => list.value?.children[active.value]?.scrollIntoView({ block: 'nearest' }));
  } else if (e.key === 'Enter' && items.value[active.value]) {
    e.preventDefault();
    run(items.value[active.value]);
  }
}

function onShortcut(e: KeyboardEvent) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k') return;
  e.preventDefault();
  if (!sp.incomingCall) open.value = !open.value;
}
onMounted(() => window.addEventListener('keydown', onShortcut));
onUnmounted(() => window.removeEventListener('keydown', onShortcut));
</script>
