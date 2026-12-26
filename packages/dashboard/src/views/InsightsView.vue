<template>
  <div class="space-y-6">
    <PageHeader title="Phân tích cuộc gọi bằng AI" subtitle="Bấm vào bất kỳ con số nào để mở đúng những cuộc gọi tạo ra nó">
      <template #actions>
        <SegmentedControl :model-value="view" :options="VIEWS" @update:model-value="go({ view: String($event) })" />
      </template>
    </PageHeader>

    <div class="flex flex-wrap items-center gap-2.5">
      <SegmentedControl :model-value="preset" :options="PRESETS" @update:model-value="go({ from: daysAgo(Number($event) - 1), to: localDay(new Date()) })" />
      <label class="flex items-center gap-2 text-[13px] text-stone-600">Từ<input type="date" :class="FIELD" :value="filter.from" :max="filter.to" @change="setDay('from', $event)" /></label>
      <label class="flex items-center gap-2 text-[13px] text-stone-600">đến<input type="date" :class="FIELD" :value="filter.to" :min="filter.from" @change="setDay('to', $event)" /></label>
      <button v-for="c in chips" :key="c.key" type="button" class="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-3 py-1.5 text-[13px] text-stone-800 hover:border-accent" :aria-label="`Bỏ lọc ${c.label}`" @click="go(c.clear)">
        {{ c.label }}<i class="fa-solid fa-xmark text-xs text-stone-400"></i>
      </button>
      <span v-if="loading" class="text-[13px] text-stone-500" role="status"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Đang tải</span>
    </div>

    <div v-if="error" class="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700 flex flex-wrap items-center justify-between gap-3">
      <span><i class="fa-solid fa-circle-exclamation mr-2"></i>{{ error }}</span>
      <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate-right" @click="load">Tải lại</BaseButton>
    </div>
    <template v-else-if="view === 'list' && list">
      <p class="text-sm text-stone-600"><b class="text-stone-900">{{ list.total }}</b> cuộc khớp bộ lọc</p>
      <InsightList :rows="list.items" :total="list.total" :page="list.page" :page-size="list.page_size" @page="go({ page: String($event) })" />
    </template>
    <template v-else-if="view === 'report' && report">
      <InsightReport v-if="report.total" :report="report" :from="filter.from" :to="filter.to" @drill="go({ ...$event, view: 'list' })" />
      <BaseCard v-else><EmptyState icon="fa-solid fa-wand-magic-sparkles" title="Chưa có cuộc gọi nào được phân tích trong khoảng này" description="Cuộc gọi có ghi âm sẽ tự được phân tích sau khi kết thúc. Kiểm tra trạng thái bật tắt trong Quản trị > Kallo AI." /></BaseCard>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { aiApi, aiErrorMessage, type AIReport } from '../api/ai';
import { agentName } from '../composables/useAgentNames';
import InsightList from '../components/ai/InsightList.vue';
import InsightReport from '../components/ai/InsightReport.vue';
import { ANY_ALERT, daysAgo, localDay, readFilter, toQuery, type InsightFilter } from '../components/ai/filter';
import { FIELD, resultLook, sentimentLook, statusLook } from '../components/ai/labels';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import SegmentedControl from '../components/ui/SegmentedControl.vue';

type Change = InsightFilter & { view?: string; page?: string };

const VIEWS = [{ label: 'Báo cáo', value: 'report' }, { label: 'Danh sách', value: 'list' }];
const PRESETS = [7, 30, 90].map((n) => ({ label: `${n} ngày`, value: n }));

const route = useRoute();
const router = useRouter();
const report = ref<AIReport | null>(null);
const list = ref<Awaited<ReturnType<typeof aiApi.list>> | null>(null);
const loading = ref(false);
const error = ref('');

const filter = computed(() => readFilter(route.query));
const view = computed(() => (route.query.view === 'list' ? 'list' : 'report'));
const preset = computed(() => (filter.value.to === localDay(new Date()) ? (PRESETS.find((p) => daysAgo(p.value - 1) === filter.value.from)?.value ?? 0) : 0));

// Đổi bộ lọc thì về trang 1; giá trị rỗng nghĩa là bỏ điều kiện đó.
function go(change: Change) {
  const query: Record<string, string> = {};
  for (const [k, v] of Object.entries({ ...route.query, page: '', ...change })) if (typeof v === 'string' && v) query[k] = v;
  void router.push({ query });
}
function setDay(key: 'from' | 'to', e: Event) {
  const v = (e.target as HTMLInputElement).value;
  if (v) go({ from: filter.value.from, to: filter.value.to, [key]: v });
}

// Tên tiêu chí và cảnh báo lấy từ báo cáo đã tải; mở thẳng link lọc thì tạm hiện mã.
const names = ref<Record<string, string>>({});
const chips = computed(() => {
  const f = filter.value;
  const out: { key: string; label: string; clear: Change }[] = [];
  const add = (key: keyof InsightFilter, label: string, clear: Change = { [key]: '' }) => f[key] && out.push({ key, label, clear });
  add('status', statusLook(f.status!).label);
  add('agent_id', agentName(f.agent_id));
  add('sentiment', `Khách ${sentimentLook(f.sentiment).label.toLowerCase()}`);
  add('topic', `Chủ đề: ${f.topic}`);
  add('alert', f.alert === ANY_ALERT ? 'Có cảnh báo' : `Cảnh báo: ${names.value[`a:${f.alert}`] ?? f.alert}`);
  add('criterion', `${names.value[`c:${f.criterion}`] ?? f.criterion}: ${f.result ? resultLook(f.result).label.toLowerCase() : 'mọi kết quả'}`, { criterion: '', result: '' });
  add('needs_review', 'Chờ xác nhận');
  return out;
});

let seq = 0;
async function load() {
  const mine = ++seq;
  loading.value = true;
  try {
    const q = toQuery(filter.value);
    if (view.value === 'list') {
      const got = await aiApi.list({ ...q, page: String(route.query.page || 1) });
      if (mine !== seq) return;
      list.value = got;
      for (const r of got.items) {
        for (const a of r.alerts) names.value[`a:${a.type}`] = a.label;
        for (const c of r.scorecard) names.value[`c:${c.key}`] = c.label;
      }
    } else {
      const got = await aiApi.report(q);
      if (mine !== seq) return;
      report.value = got;
    }
    error.value = '';
  } catch (e) {
    if (mine === seq) error.value = aiErrorMessage(e);
  } finally {
    if (mine === seq) loading.value = false;
  }
}

watch(() => (route.name === 'insights' ? JSON.stringify(route.query) : null), (q) => q !== null && void load(), { immediate: true });
</script>
