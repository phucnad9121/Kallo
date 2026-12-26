<template>
  <section v-if="item && !sp.activeCall && !sp.incomingCall" aria-label="Ghi kết quả cuộc gọi vừa xong" class="bg-white border border-stone-200 rounded-2xl shadow-xl p-4 max-h-[calc(100dvh-7rem)] overflow-y-auto">
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <div class="text-xs text-stone-500">Vừa gọi xong, {{ clock(item.seconds) }}</div>
        <div class="text-sm font-bold text-stone-900 break-words">{{ customer?.name || item.contact?.name || item.phone }}</div>
        <div v-if="customer || item.contact?.name" class="font-mono text-xs text-stone-600">{{ item.phone }}</div>
      </div>
      <IconButton icon="fa-solid fa-xmark" label="Bỏ qua, không ghi" @click="drop" />
    </div>
    <form class="mt-3 space-y-3" @submit.prevent="save">
      <div role="radiogroup" aria-label="Kết quả cuộc gọi" class="flex flex-wrap gap-1.5">
        <button
          v-for="(label, v) in choices"
          :key="v"
          type="button"
          role="radio"
          :aria-checked="item.outcome === v"
          class="rounded-full border px-3 py-1.5 text-[13px] font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          :class="item.outcome === v ? 'bg-accent border-accent text-white' : 'bg-white border-stone-200 text-stone-700 hover:border-accent'"
          @click="item.outcome = String(v)"
        >
          {{ label }}
        </button>
      </div>
      <template v-if="item.outcome === 'callback'">
        <BaseInput v-model="item.at" type="datetime-local" label="Gọi lại lúc" required />
        <p class="text-xs text-stone-500">{{ item.contact ? 'Chiến dịch sẽ tự gọi lại đúng giờ này.' : 'Giờ hẹn được lưu trong ghi chú của khách, hệ thống chưa tự nhắc.' }}</p>
      </template>
      <BaseInput v-if="!item.contact && !customer" v-model="item.name" label="Tên khách (để lưu vào danh bạ)" required />
      <BaseInput v-model="item.note" label="Ghi chú" placeholder="Nội dung trao đổi" />
      <p v-if="error" role="alert" class="text-xs text-red-700"><i class="fa-solid fa-circle-exclamation mr-1"></i>{{ error }}</p>
      <BaseButton type="submit" size="sm" icon="fa-solid fa-check" class="w-full" :loading="saving" :disabled="!item.outcome && (!!item.contact || !item.note.trim())">Lưu kết quả</BaseButton>
    </form>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { apiFetch } from '../api/client';
import { useToast } from '../composables/useToast';
import { useCustomersStore, type Customer, type NoteItem } from '../stores/customers';
import { useSoftphoneStore } from '../stores/softphone';
import { OUTCOME, errMsg, formatTime, type CampaignContact } from '../views/campaigns/campaigns';
import { clock } from './ai/labels';
import { localPhone } from './search';
import BaseButton from './ui/BaseButton.vue';
import BaseInput from './ui/BaseInput.vue';
import IconButton from './ui/IconButton.vue';

interface Ended { phone: string; seconds: number; outcome: string; at: string; note: string; name: string; contact?: CampaignContact }

const sp = useSoftphoneStore();
const book = useCustomersStore();
const toast = useToast();
const ended = ref<Ended[]>([]);
const saving = ref(false);
const error = ref('');
const item = computed(() => ended.value[ended.value.length - 1]);
const customer = computed(() => (item.value ? book.findByPhone(item.value.phone) : undefined));
// "Yêu cầu không gọi nữa" chỉ có tác dụng trong chiến dịch nên không hiện ở cuộc gọi thường.
const choices = computed(() => Object.fromEntries(Object.entries(OUTCOME).filter(([v]) => v !== 'dnc' || item.value?.contact)));
const touched = (e: Ended) => !!(e.outcome || e.note || e.name || e.at);

// Chỉ hỏi sau cuộc đã nói chuyện với khách; gọi nội bộ và số thử 600 thì bỏ qua.
let talk: { phone: string; since: number } | null = null;
watch(() => [sp.activeCall?.id, sp.activeCall?.state] as const, ([id, state]) => {
  if (id && state === 'active' && !talk) talk = { phone: localPhone(sp.activeCall!.remoteNumber), since: Date.now() };
  if (id || !talk) return;
  const { phone, since } = talk;
  talk = null;
  if (!/^\+?\d{8,15}$/.test(phone) && !book.findByPhone(phone)) return;
  const entry = reactive<Ended>({ phone, seconds: Math.round((Date.now() - since) / 1000), outcome: '', at: '', note: '', name: '' });
  error.value = '';
  // Form trước đang ghi dở thì giữ lại, hiện ra sau khi xong form này.
  ended.value = [...ended.value.filter(touched), entry];
  setTimeout(() => void findContact(entry, since), 1500); // chờ tổng đài ghi nhận cuộc gọi kết thúc
});

async function findContact(entry: Ended, since: number) {
  const ext = sp.extension ? `?extension=${encodeURIComponent(sp.extension)}` : '';
  const mine = await apiFetch<CampaignContact[]>(`/campaign-contacts/mine${ext}`).catch(() => null);
  entry.contact = mine?.find((k) => localPhone(k.phone) === entry.phone && new Date(k.last_dial_at || 0).getTime() > since - 120_000);
}

function drop() {
  error.value = '';
  ended.value = ended.value.slice(0, -1);
}

async function save() {
  const e = item.value;
  if (!e || saving.value) return;
  saving.value = true;
  error.value = '';
  try {
    if (e.contact) {
      await apiFetch(`/campaign-contacts/${e.contact.id}/outcome`, {
        method: 'POST',
        body: JSON.stringify({ outcome: e.outcome, note: e.note.trim(), ...(e.outcome === 'callback' ? { callback_at: new Date(e.at).toISOString() } : {}) }),
      });
    } else {
      let who = book.findByPhone(e.phone);
      if (!who) {
        const made = await apiFetch<Customer>('/customers', { method: 'POST', body: JSON.stringify({ name: e.name.trim(), phone: e.phone, company: '', tier: 'Mới' }) });
        book.items.unshift(made);
        who = book.findByPhone(e.phone) ?? made;
      }
      const result = e.outcome && `${OUTCOME[e.outcome]}${e.outcome === 'callback' ? ` lúc ${formatTime(new Date(e.at).toISOString())}` : ''}`;
      const note = await apiFetch<NoteItem>(`/customers/${who.id}/notes`, { method: 'POST', body: JSON.stringify({ text: [result, e.note.trim()].filter(Boolean).join('. ') }) });
      (who.notes ??= []).unshift(note);
    }
    ended.value = ended.value.filter((x) => x !== e);
    toast.success('Đã lưu kết quả cuộc gọi');
  } catch (err) {
    error.value = errMsg(err);
  } finally {
    saving.value = false;
  }
}
</script>
