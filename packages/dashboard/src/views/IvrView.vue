<template>
  <div class="space-y-6">
    <PageHeader
      title="Cấu hình IVR đơn giản"
      subtitle="Thiết lập lời chào tổng đài và ánh xạ phím bấm DTMF vào hàng đợi"
      icon="fa-solid fa-sitemap"
    />

    <div class="grid gap-6 lg:grid-cols-2">
      <BaseCard title="Thiết lập kịch bản" icon="fa-solid fa-sliders">
        <div class="space-y-4">
          <BaseInput v-model="entryExten" label="Số đầu vào IVR" icon="fa-solid fa-hashtag" class="w-48" />
          <BaseInput v-model="greeting" label="File lời chào (/var/lib/asterisk/sounds/custom/)" icon="fa-solid fa-file-audio" />

          <div class="space-y-2.5 pt-2 border-t border-slate-100">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-600 uppercase">Ánh xạ phím DTMF sang Hàng đợi</span>
              <BaseButton variant="ghost" size="sm" icon="fa-solid fa-plus" @click="addRule">Thêm phím</BaseButton>
            </div>
            <div v-for="(r, idx) in rules" :key="idx" class="flex gap-2 items-center">
              <BaseInput v-model="r.digit" :maxlength="1" placeholder="1" class="w-16" />
              <i class="fa-solid fa-arrow-right text-xs text-slate-400"></i>
              <BaseInput v-model="r.queue" placeholder="sales" icon="fa-solid fa-users-line" class="flex-1" />
              <BaseButton variant="danger" size="sm" icon="fa-solid fa-xmark" @click="rules.splice(idx, 1)" />
            </div>
          </div>

          <BaseButton icon="fa-solid fa-floppy-disk" @click="saveLocal">Lưu cấu hình IVR</BaseButton>
          <p v-if="savedMsg" class="text-xs text-[#16A34A] font-medium">
            <i class="fa-solid fa-circle-check mr-1"></i>{{ savedMsg }}
          </p>
        </div>
      </BaseCard>

      <BaseCard title="Xem trước dialplan Asterisk" icon="fa-solid fa-code">
        <pre class="text-xs font-mono bg-slate-50 border border-slate-200 p-4 rounded-xl text-slate-800 overflow-auto">{{ dialplanPreview }}</pre>
      </BaseCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseInput from '../components/ui/BaseInput.vue';

interface IvrRule {
  digit: string;
  queue: string;
}

const stored = localStorage.getItem('kallo_ivr_config');
const initial = stored
  ? JSON.parse(stored)
  : {
      entryExten: '1900',
      greeting: 'custom/ivr-greeting',
      rules: [
        { digit: '1', queue: 'sales' },
        { digit: '2', queue: 'support' },
      ],
    };

const entryExten = ref<string>(initial.entryExten);
const greeting = ref<string>(initial.greeting);
const rules = ref<IvrRule[]>(initial.rules);
const savedMsg = ref('');

function addRule() {
  rules.value.push({ digit: String(rules.value.length + 1), queue: 'support' });
}

function saveLocal() {
  localStorage.setItem(
    'kallo_ivr_config',
    JSON.stringify({ entryExten: entryExten.value, greeting: greeting.value, rules: rules.value })
  );
  savedMsg.value = 'Đã lưu cấu hình IVR (copy dialplan bên phải vào extensions.conf để áp dụng ngay).';
}

const dialplanPreview = computed(() => {
  const lines = [
    `[from-internal]`,
    `exten => ${entryExten.value},1,Goto(ivr-main,s,1)`,
    ``,
    `[ivr-main]`,
    `exten => s,1,Answer()`,
    ` same => n,Background(${greeting.value})`,
    ` same => n,WaitExten(10)`,
    ``,
  ];
  for (const r of rules.value) {
    if (!r.digit || !r.queue) continue;
    lines.push(
      `exten => ${r.digit},1,Gosub(sub-record,s,1(b))`,
      ` same => n,Queue(${r.queue})`,
      ` same => n,Hangup()`,
      ``
    );
  }
  lines.push(`exten => i,1,Goto(s,1)`, `exten => t,1,Goto(s,1)`);
  return lines.join('\n');
});
</script>
