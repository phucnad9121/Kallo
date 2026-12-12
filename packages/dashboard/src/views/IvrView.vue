<template>
  <div class="space-y-6">
    <PageHeader
      title="Cấu hình IVR đơn giản"
      subtitle="Thiết lập số tổng đài đầu vào, file lời chào và ánh xạ phím bấm DTMF sang hàng đợi"
      icon="fa-solid fa-sitemap"
    >
      <template #actions>
        <BaseButton icon="fa-solid fa-floppy-disk" size="sm" @click="saveLocal">
          Lưu cấu hình
        </BaseButton>
      </template>
    </PageHeader>

    <!-- Bento KPI Strip -->
    <div class="grid gap-4 sm:grid-cols-3">
      <MetricTile
        hero
        label="Số đầu vào IVR"
        :value="entryExten || '1900'"
        hint="Khách gọi số này để nghe lời chào"
        icon="fa-solid fa-phone-volume"
      />
      <MetricTile
        label="Nhánh phím DTMF"
        :value="rules.length"
        hint="Số nhánh điều hướng vào hàng đợi"
        icon="fa-solid fa-diagram-project"
      />
      <MetricTile
        label="Âm thanh lời chào"
        :value="shortGreeting"
        hint="/var/lib/asterisk/sounds/"
        icon="fa-solid fa-file-audio"
      />
    </div>

    <!-- Bento 12-Col Flow Builder + Dialplan Preview -->
    <div class="grid gap-6 lg:grid-cols-12 items-start">
      <BaseCard
        class="lg:col-span-6"
        title="Trình thiết lập kịch bản IVR"
        subtitle="Chỉnh lời chào và các phím chuyển hướng DTMF"
        icon="fa-solid fa-sliders"
      >
        <div class="space-y-5">
          <div class="grid gap-4 sm:grid-cols-2">
            <BaseInput
              v-model="entryExten"
              label="Số đầu vào IVR"
              placeholder="1900"
              icon="fa-solid fa-hashtag"
            />
            <BaseInput
              v-model="greeting"
              label="Đường dẫn lời chào"
              placeholder="custom/ivr-greeting"
              icon="fa-solid fa-file-audio"
            />
          </div>

          <div class="space-y-3 pt-4 border-t border-slate-100">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-slate-600 uppercase tracking-wide">
                Ánh xạ phím DTMF sang Hàng đợi
              </span>
              <BaseButton variant="secondary" size="sm" icon="fa-solid fa-plus" @click="addRule">
                Thêm phím
              </BaseButton>
            </div>

            <div class="space-y-2.5">
              <div
                v-for="(r, idx) in rules"
                :key="idx"
                class="p-3 rounded-2xl bg-slate-50/80 border border-slate-200/80 flex items-center gap-3"
              >
                <span class="w-9 h-9 rounded-xl bg-[#F5F5F4] text-[#0A0A0A] font-mono font-bold text-sm flex items-center justify-center shrink-0">
                  {{ r.digit || '?' }}
                </span>
                <BaseInput v-model="r.digit" :maxlength="1" placeholder="1" class="w-20" />
                <i class="fa-solid fa-arrow-right text-xs text-slate-400 shrink-0"></i>
                <BaseInput
                  v-model="r.queue"
                  placeholder="Tên hàng đợi (vd: sales)"
                  icon="fa-solid fa-users-line"
                  class="flex-1"
                />
                <BaseButton
                  variant="danger"
                  size="sm"
                  icon="fa-solid fa-trash"
                  @click="rules.splice(idx, 1)"
                />
              </div>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-3 pt-2">
            <BaseButton icon="fa-solid fa-floppy-disk" @click="saveLocal">
              Lưu cấu hình IVR
            </BaseButton>
            <span
              v-if="savedMsg"
              class="text-xs text-[#0A0A0A] bg-[#F5F5F4] border border-stone-200 px-3.5 py-2 rounded-full font-medium inline-flex items-center gap-1.5"
            >
              <i class="fa-solid fa-circle-check"></i>{{ savedMsg }}
            </span>
          </div>
        </div>
      </BaseCard>

      <BaseCard
        class="lg:col-span-6"
        title="Xem trước Dialplan Asterisk"
        subtitle="Sao chép vào infra/asterisk/conf/extensions.conf rồi reload"
        icon="fa-solid fa-code"
      >
        <template #actions>
          <BaseButton
            variant="secondary"
            size="sm"
            :icon="copied ? 'fa-solid fa-check' : 'fa-regular fa-copy'"
            @click="copyDialplan"
          >
            {{ copied ? 'Đã sao chép' : 'Sao chép' }}
          </BaseButton>
        </template>

        <pre class="text-xs font-mono bg-slate-900 text-green-300 p-5 rounded-2xl overflow-auto leading-relaxed">{{ dialplanPreview }}</pre>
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
import MetricTile from '../components/ui/MetricTile.vue';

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
const copied = ref(false);

const shortGreeting = computed(() => {
  const parts = (greeting.value || 'ivr-greeting').split('/');
  return parts[parts.length - 1] || 'ivr-greeting';
});

function addRule() {
  rules.value.push({ digit: String(rules.value.length + 1), queue: 'support' });
}

function saveLocal() {
  localStorage.setItem(
    'kallo_ivr_config',
    JSON.stringify({ entryExten: entryExten.value, greeting: greeting.value, rules: rules.value })
  );
  savedMsg.value = 'Đã lưu cấu hình IVR vào trình duyệt.';
}

async function copyDialplan() {
  await navigator.clipboard?.writeText(dialplanPreview.value).catch(() => undefined);
  copied.value = true;
  setTimeout(() => (copied.value = false), 2000);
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
