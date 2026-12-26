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
        <BaseCard
          class="xl:col-span-7 !h-auto"
          title="Cuộc gọi đang diễn ra"
          :subtitle="`${callList.length} kênh đang kết nối`"
          icon="fa-solid fa-phone-volume"
        >
          <p v-if="feedback" role="status" class="mb-3 text-[13px] text-stone-700 bg-stone-50 border border-stone-200 rounded-2xl px-3.5 py-2.5">{{ feedback }}</p>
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
          class="xl:col-span-5 !h-auto"
          title="Nhân viên trực tuyến"
          :subtitle="`${agentList.length} máy nhánh đã ghi nhận trạng thái`"
          icon="fa-solid fa-users"
        >
          <div v-if="agentList.length" class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1">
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
              <div class="flex items-center gap-2 shrink-0">
                <BaseBadge :tone="agentTone(a.status)">{{ agentLabel(a.status) }}</BaseBadge>
                <IconButton
                  v-if="canManage && !isOffline(a.status)"
                  :icon="a.paused ? 'fa-solid fa-circle-play' : 'fa-solid fa-mug-hot'"
                  :label="a.paused ? `Cho máy ${a.extension} nhận cuộc` : `Cho máy ${a.extension} tạm nghỉ`"
                  :disabled="updating === a.extension"
                  class="disabled:opacity-40"
                  @click="setStatus(a.extension, a.paused ? 'available' : 'break')"
                />
              </div>
            </div>
          </div>
          <EmptyState
            v-else
            icon="fa-solid fa-user-clock"
            title="Chưa có nhân viên nào trực tuyến"
            description="Trạng thái hiện tại đây khi nhân viên kết nối máy nhánh ở Bàn làm việc."
          />
        </BaseCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { apiFetch, errorText } from '../api/client';
import { useAuthStore } from '../stores/auth';
import { useRealtimeStore } from '../stores/realtime';
import { useSoftphoneStore } from '../stores/softphone';
import { useToast } from '../composables/useToast';
import { partyLabel } from '../components/ui/disposition';
import { agentName } from '../composables/useAgentNames';
import PageHeader from '../components/ui/PageHeader.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import IconButton from '../components/ui/IconButton.vue';
import MetricTile from '../components/ui/MetricTile.vue';
import EmptyState from '../components/ui/EmptyState.vue';

const rt = useRealtimeStore();
const sp = useSoftphoneStore();
const auth = useAuthStore();
const { show } = useToast();
const canManage = computed(() => auth.role === 'admin' || auth.role === 'supervisor');
const updating = ref('');
const feedback = ref('');

const isOffline = (status: string) => !status || status === 'offline';
const callList = computed(() => Object.values(rt.activeCalls));
const agentList = computed(() => Object.values(rt.agents));
const availableCount = computed(() => agentList.value.filter((a) => a.status === 'available').length);
const busyOrBreakCount = computed(() => agentList.value.filter((a) => a.status !== 'available' && !isOffline(a.status)).length);

// Đổi trạng thái giúp nhân viên khác; trạng thái của chính mình nằm trên thanh đầu trang.
async function setStatus(extension: string, status: 'available' | 'break') {
  updating.value = extension;
  try {
    await apiFetch('/agents/status', { method: 'POST', body: JSON.stringify({ extension, status }) });
    show(`${agentName(extension)} đã chuyển sang ${agentLabel(status)}`, 'fa-solid fa-circle-check');
  } catch (e) {
    show(`Chưa đổi được trạng thái. ${errorText(e)}`, 'fa-solid fa-triangle-exclamation');
  } finally {
    updating.value = '';
  }
}

async function startSpy(targetExt: string, mode: 'listen' | 'whisper') {
  if (!targetExt) return;
  feedback.value = '';
  // Tổng đài gọi vào máy của người giám sát nên máy đó phải đang kết nối.
  if (!sp.isOnline) {
    if (auth.role !== 'agent' && !sp.extension) {
      feedback.value = 'Hãy kết nối máy nhánh của bạn ở Bàn làm việc trước khi nghe.';
      return;
    }
    feedback.value = 'Đang kết nối máy nhánh của bạn...';
    try { await sp.connect(); } catch {
      feedback.value = `Chưa kết nối được máy nhánh. ${sp.errorMsg}`;
      return;
    }
  }
  const sup = sp.extension;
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
    feedback.value = errorText(e);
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
