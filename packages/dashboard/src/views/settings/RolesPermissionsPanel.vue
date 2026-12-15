<template>
  <div class="space-y-6">
    <PageHeader
      title="Phân quyền (Roles & Permissions)"
      subtitle="Phân cấp quyền vận hành cho Quản trị viên, Giám sát và Tổng đài viên"
      icon="fa-solid fa-user-shield"
    />

    <div class="grid gap-4 md:grid-cols-3">
      <BaseCard v-for="r in roles" :key="r.key" :title="r.name" :subtitle="r.desc" :icon="r.icon">
        <template #actions>
          <BaseBadge :tone="r.key === 'admin' ? 'info' : r.key === 'supervisor' ? 'success' : 'neutral'">
            {{ r.key.toUpperCase() }}
          </BaseBadge>
        </template>
        <ul class="space-y-2 text-xs text-stone-600">
          <li v-for="p in r.perms" :key="p" class="flex items-center gap-2">
            <i class="fa-solid fa-check text-[#0A0A0A] text-[10px]"></i>
            <span>{{ p }}</span>
          </li>
        </ul>
      </BaseCard>
    </div>

    <BaseCard title="Ma trận phân quyền hệ thống" icon="fa-solid fa-table-cells" no-padding>
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left">
          <thead class="bg-[#FAFAF9] text-stone-500 uppercase border-b border-stone-100">
            <tr>
              <th class="px-6 py-3.5">Chức năng</th>
              <th class="px-6 py-3.5 text-center">Admin</th>
              <th class="px-6 py-3.5 text-center">Supervisor</th>
              <th class="px-6 py-3.5 text-center">Agent</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-stone-100">
            <tr v-for="row in matrix" :key="row.label" class="hover:bg-stone-50/70">
              <td class="px-6 py-3 font-medium text-[#0A0A0A]">{{ row.label }}</td>
              <td class="px-6 py-3 text-center"><i :class="row.admin ? 'fa-solid fa-circle-check text-emerald-600' : 'fa-solid fa-minus text-stone-300'"></i></td>
              <td class="px-6 py-3 text-center"><i :class="row.sup ? 'fa-solid fa-circle-check text-emerald-600' : 'fa-solid fa-minus text-stone-300'"></i></td>
              <td class="px-6 py-3 text-center"><i :class="row.agent ? 'fa-solid fa-circle-check text-emerald-600' : 'fa-solid fa-minus text-stone-300'"></i></td>
            </tr>
          </tbody>
        </table>
      </div>
    </BaseCard>
  </div>
</template>

<script setup lang="ts">
import PageHeader from '../../components/ui/PageHeader.vue';
import BaseCard from '../../components/ui/BaseCard.vue';
import BaseBadge from '../../components/ui/BaseBadge.vue';

const roles = [
  {
    key: 'admin',
    name: 'Quản trị viên (Admin)',
    desc: 'Toàn quyền cấu hình hệ thống & viễn thông',
    icon: 'fa-solid fa-crown',
    perms: ['Tạo/xóa máy nhánh, hàng đợi, SIP Trunk', 'Quản lý phân quyền & bảo mật', 'Xem toàn bộ báo cáo, ghi âm & AI'],
  },
  {
    key: 'supervisor',
    name: 'Giám sát (Supervisor)',
    desc: 'Điều hành ca trực và đánh giá chất lượng',
    icon: 'fa-solid fa-eye',
    perms: ['Giám sát cuộc gọi thời gian thực', 'Nghe xen (Listen) & nhắc thầm (Whisper)', 'Xem báo cáo SLA, ghi âm & chấm điểm AI'],
  },
  {
    key: 'agent',
    name: 'Tổng đài viên (Agent)',
    desc: 'Nghe gọi & chăm sóc khách hàng trên Bàn làm việc',
    icon: 'fa-solid fa-headset',
    perms: ['Nghe gọi WebRTC, chuyển máy, ghi chú CRM', 'Đổi trạng thái Sẵn sàng / Tạm nghỉ', 'Xem lịch sử cuộc gọi và gọi lại cuộc gọi nhỡ'],
  },
];

const matrix = [
  { label: 'Nghe gọi Webphone & Bàn làm việc CRM', admin: true, sup: true, agent: true },
  { label: 'Xem lịch sử cuộc gọi & gọi lại nhỡ máy', admin: true, sup: true, agent: true },
  { label: 'Giám sát thời gian thực & ChanSpy (Nghe lén / Nhắc bài)', admin: true, sup: true, agent: false },
  { label: 'Xem báo cáo hiệu suất, SLA & phân tích AI toàn nhóm', admin: true, sup: true, agent: false },
  { label: 'Cấu hình Máy nhánh, SIP Trunks, DIDs, IVR & Bảo mật', admin: true, sup: false, agent: false },
];
</script>
