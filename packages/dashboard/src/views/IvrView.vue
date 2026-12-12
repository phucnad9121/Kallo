<template>
  <div class="space-y-6">
    <h1 class="text-2xl font-bold">Cấu hình IVR đơn giản</h1>

    <div class="grid gap-6 lg:grid-cols-2">
      <div class="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <div>
          <label class="block text-xs text-slate-400 mb-1">Số đầu vào IVR</label>
          <input v-model="entryExten" class="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm w-40 font-mono" />
        </div>
        <div>
          <label class="block text-xs text-slate-400 mb-1">File lời chào (trong /var/lib/asterisk/sounds/custom/)</label>
          <input v-model="greeting" class="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm font-mono" />
        </div>

        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-xs text-slate-400 uppercase font-semibold">Ánh xạ phím DTMF → Hàng đợi</span>
            <button @click="addRule" class="text-xs text-blue-400 hover:underline">+ Thêm phím</button>
          </div>
          <div v-for="(r, idx) in rules" :key="idx" class="flex gap-2 items-center">
            <input v-model="r.digit" maxlength="1" placeholder="1" class="w-16 px-2.5 py-1.5 rounded bg-slate-800 border border-slate-700 text-sm text-center font-mono" />
            <span class="text-slate-500">→</span>
            <input v-model="r.queue" placeholder="sales" class="flex-1 px-2.5 py-1.5 rounded bg-slate-800 border border-slate-700 text-sm font-mono" />
            <button @click="rules.splice(idx, 1)" class="px-2 py-1 text-red-400 hover:text-red-300 text-sm">×</button>
          </div>
        </div>

        <button @click="saveLocal" class="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold">
          Lưu cấu hình IVR
        </button>
        <p v-if="savedMsg" class="text-xs text-emerald-400">{{ savedMsg }}</p>
      </div>

      <div class="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-2">
        <h2 class="text-sm font-semibold text-slate-300 uppercase">Xem trước dialplan Asterisk</h2>
        <pre class="text-xs font-mono bg-slate-950 p-4 rounded-lg text-emerald-300 overflow-auto">{{ dialplanPreview }}</pre>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';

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
