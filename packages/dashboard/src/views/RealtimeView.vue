<template>
  <div class="space-y-6">
    <PageHeader
      title="Giám sát thời gian thực"
      subtitle="Theo dõi cuộc gọi đang diễn ra và trạng thái từng nhân viên"
      icon="fa-solid fa-tower-broadcast"
    >
      <template #actions>
        <div
          class="inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-semibold"
          :class="rt.connected ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'"
        >
          <i
            class="fa-solid fa-circle text-[8px]"
            :class="rt.connected ? 'text-green-500 animate-pulse' : 'text-red-500'"
          ></i>
          <span>{{ rt.connected ? 'Đang cập nhật trực tiếp' : 'Mất kết nối' }}</span>
        </div>
      </template>
    </PageHeader>

    <!-- Bento KPI Strip -->
    <div class="tile-grid sm:grid-cols-3">
      <MetricTile
        hero
        label="Cuộc gọi đang hoạt động"
        :value="callList.length"
        icon="fa-solid fa-phone-volume"
      />
      <MetricTile
        label="Nhân viên sẵn sàng"
        :value="availableCount"
        icon="fa-solid fa-headset"
      />
      <MetricTile
        label="Tạm nghỉ hoặc bận"
        :value="busyOrBreakCount"
        icon="fa-solid fa-mug-hot"
      />
    </div>

    <!-- Bento Main Grid -->
    <div class="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
      <!-- Left: Agent Status Control -->
      <div class="xl:col-span-4 space-y-5">
        <BaseCard
          title="Đổi trạng thái máy nhánh"
          icon="fa-solid fa-sliders"
        >
          <div class="space-y-4">
            <BaseInput
              v-model="myExt"
              label="Số máy nhánh của bạn"
              placeholder="101"
              icon="fa-solid fa-phone"
            />
            <div class="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                @click="setStatus('available')"
                :disabled="updating"
                class="p-3.5 rounded-2xl border text-left transition flex flex-col gap-2"
                :class="
                  lastStatus === 'available'
                    ? 'bg-accent-soft border-accent text-accent-ink'
                    : 'bg-white border-stone-200 hover:border-stone-400 text-stone-700'
                "
              >
                <span class="w-8 h-8 rounded-xl bg-accent text-white flex items-center justify-center text-sm">
                  <i class="fa-solid fa-circle-check"></i>
                </span>
                <div>
                  <div class="text-xs font-bold">Sẵn sàng</div>
                  <div class="text-[11px] text-stone-500">Nhận cuộc gọi</div>
                </div>
              </button>

              <button
                type="button"
                @click="setStatus('break')"
                :disabled="updating"
                class="p-3.5 rounded-2xl border text-left transition flex flex-col gap-2"
                :class="
                  lastStatus === 'break'
                    ? 'bg-amber-50 border-amber-400 text-amber-800'
                    : 'bg-white border-stone-200 hover:border-amber-300 text-stone-700'
                "
              >
                <span class="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center text-sm">
                  <i class="fa-solid fa-mug-hot"></i>
                </span>
                <div>
                  <div class="text-xs font-bold">Tạm nghỉ</div>
                  <div class="text-[11px] text-stone-500">Không nhận cuộc mới</div>
                </div>
              </button>
            </div>

            <div
              v-if="feedback"
              class="text-xs text-stone-800 bg-stone-100 border border-stone-200 rounded-2xl px-3.5 py-2.5 flex items-center gap-2"
            >
              <i class="fa-solid fa-circle-check"></i>
              <span>{{ feedback }}</span>
            </div>
          </div>
        </BaseCard>
      </div>

      <!-- Right: Live Calls & Agents -->
      <div class="xl:col-span-8 space-y-6">
        <BaseCard
          title="Cuộc gọi đang diễn ra"
          :subtitle="`${callList.length} kênh đang kết nối`"
          icon="fa-solid fa-phone-volume"
        >
          <div v-if="callList.length" class="space-y-3">
            <div
              v-for="c in callList"
              :key="c.linked_id"
              class="p-4 rounded-2xl bg-stone-50/80 border border-stone-200/80 hover:border-stone-200 transition flex flex-wrap items-center justify-between gap-3"
            >
              <div class="flex items-center gap-3">
                <span class="w-10 h-10 rounded-2xl bg-stone-100 text-stone-800 flex items-center justify-center">
                  <i :class="c.state === 'answered' ? 'fa-solid fa-headset' : 'fa-solid fa-bell fa-shake'"></i>
                </span>
                <div>
                  <div class="flex items-center gap-2 text-sm">
                    <span class="font-mono font-bold text-stone-800">{{ partyLabel(c.caller) }}</span>
                    <i class="fa-solid fa-arrow-right text-[11px] text-stone-400"></i>
                    <span class="font-mono font-bold text-stone-900">{{ c.agent_ext || c.callee }}</span>
                  </div>
                  <div class="text-xs text-stone-500 mt-0.5">
                    <span v-if="c.queue"><i class="fa-solid fa-layer-group mr-1 text-stone-400"></i>Hàng đợi {{ c.queue }}</span>
                    <span v-else>Cuộc gọi nội bộ</span>
                  </div>
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <BaseBadge
                  :tone="c.state === 'answered' ? 'success' : 'warning'"
                  :icon="c.state === 'answered' ? 'fa-solid fa-wave-square' : 'fa-solid fa-bell'"
                >
                  {{ c.state === 'answered' ? 'Đang nói chuyện' : 'Đang đổ chuông' }}
                </BaseBadge>
                <button
                  v-if="c.state === 'answered'"
                  type="button"
                  @click="startSpy(c.agent_ext || c.callee, 'listen')"
                  class="px-3 py-1 rounded-full bg-white border border-stone-200 hover:border-accent hover:text-accent-ink text-xs font-semibold transition inline-flex items-center gap-1"
                  title="Nghe lén cuộc gọi"
                >
                  <i class="fa-solid fa-ear-listen text-[11px]"></i>
                  <span>Nghe lén</span>
                </button>
                <button
                  v-if="c.state === 'answered'"
                  type="button"
                  @click="startSpy(c.agent_ext || c.callee, 'whisper')"
                  class="px-3 py-1 rounded-full bg-stone-100 border border-stone-200 hover:bg-accent hover:text-white text-stone-800 text-xs font-semibold transition inline-flex items-center gap-1"
                  title="Nhắc bài trực tiếp cho Agent"
                >
                  <i class="fa-solid fa-comment-dots text-[11px]"></i>
                  <span>Nhắc bài</span>
                </button>
              </div>
            </div>
          </div>
          <EmptyState
            v-else
            icon="fa-solid fa-phone-slash"
            title="Chưa có cuộc gọi nào đang hoạt động"
            description="Khi có cuộc gọi nội bộ hoặc vào hàng đợi, thông tin kênh sẽ hiển thị tức thì tại đây."
          />
        </BaseCard>

        <BaseCard
          title="Nhân viên trực tuyến"
          :subtitle="`${agentList.length} máy nhánh đã ghi nhận trạng thái`"
          icon="fa-solid fa-users"
        >
          <div v-if="agentList.length" class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div
              v-for="a in agentList"
              :key="a.extension"
              class="p-4 rounded-2xl bg-white border border-stone-200/80 hover:border-stone-200 transition flex items-center justify-between gap-3"
            >
              <div class="flex items-center gap-3">
                <span class="w-9 h-9 rounded-full bg-stone-100 text-stone-800 flex items-center justify-center text-sm font-bold">
                  <i class="fa-solid fa-headset"></i>
                </span>
                <div>
                  <div class="font-bold text-sm text-stone-900 break-words">{{ agentName(a.extension) }}</div>
                  <div class="text-xs text-stone-500">
                    Máy {{ a.extension }}, {{ a.paused ? 'tạm dừng nhận cuộc' : isOffline(a.status) ? 'chưa kết nối' : 'đang nhận cuộc' }}
                  </div>
                </div>
              </div>
              <BaseBadge :tone="agentTone(a.status)">
                {{ agentLabel(a.status) }}
              </BaseBadge>
            </div>
          </div>
          <EmptyState
            v-else
            icon="fa-solid fa-user-clock"
            title="Chưa có nhân viên nào trực tuyến"
            description="Hãy đổi trạng thái ở khung Đổi trạng thái máy nhánh hoặc đăng nhập Webphone để trạng thái hiện tại đây."
          />
        </BaseCard>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { apiFetch } from '../api/client';
import { useRealtimeStore } from '../stores/realtime';
import { partyLabel } from '../components/ui/disposition';
import { agentName } from '../composables/useAgentNames';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import MetricTile from '../components/ui/MetricTile.vue';
import EmptyState from '../components/ui/EmptyState.vue';

const rt = useRealtimeStore();
const myExt = ref('101');
const updating = ref(false);
const lastStatus = ref<'available' | 'break' | ''>('');
const feedback = ref('');

const isOffline = (status: string) => !status || status === 'offline';
const callList = computed(() => Object.values(rt.activeCalls));
const agentList = computed(() => Object.values(rt.agents));
const availableCount = computed(() => agentList.value.filter((a) => a.status === 'available').length);
const busyOrBreakCount = computed(() => agentList.value.filter((a) => a.status !== 'available' && !isOffline(a.status)).length);

async function setStatus(status: 'available' | 'break') {
  updating.value = true;
  feedback.value = '';
  try {
    await apiFetch('/agents/status', {
      method: 'POST',
      body: JSON.stringify({ extension: myExt.value.trim(), status }),
    });
    lastStatus.value = status;
    feedback.value =
      status === 'available'
        ? `Máy nhánh ${myExt.value.trim()} đã chuyển sang Sẵn sàng.`
        : `Máy nhánh ${myExt.value.trim()} đã chuyển sang Tạm nghỉ.`;
  } finally {
    updating.value = false;
  }
}

async function startSpy(targetExt: string, mode: 'listen' | 'whisper') {
  const sup = myExt.value.trim();
  if (!sup || !targetExt) return;
  feedback.value = '';
  try {
    await apiFetch('/calls/chanspy', {
      method: 'POST',
      body: JSON.stringify({ supervisor_ext: sup, target_ext: targetExt, mode }),
    });
    feedback.value =
      mode === 'whisper'
        ? `Đang gọi máy ${sup} để nhắc bài cho máy nhánh ${targetExt}.`
        : `Đang gọi máy ${sup} để nghe lén máy nhánh ${targetExt}.`;
  } catch (e) {
    feedback.value = e instanceof Error ? e.message : 'Không nghe được cuộc này';
  }
}

function agentTone(st: string): 'success' | 'info' | 'warning' | 'neutral' {
  if (st === 'available') return 'success';
  if (st === 'busy' || st === 'ringing') return 'info';
  if (st === 'break') return 'warning';
  return 'neutral';
}

function agentLabel(st: string): string {
  if (st === 'available') return 'Sẵn sàng';
  if (st === 'break') return 'Tạm nghỉ';
  if (st === 'busy') return 'Đang bận';
  if (st === 'ringing') return 'Đổ chuông';
  return 'Ngoại tuyến';
}

onMounted(() => rt.connect());
</script>
