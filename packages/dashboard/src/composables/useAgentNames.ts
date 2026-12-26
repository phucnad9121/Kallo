import { ref } from 'vue';
import { api } from '../api/client';
import { useAuthStore } from '../stores/auth';

// Bản ghi cuộc gọi lưu mã nhân viên hoặc số máy nhánh; tra cả hai để hiện tên thật.
const names = ref<Record<string, string>>({});
let loadedFor = '';

function load() {
  const user = useAuthStore().email || '';
  if (loadedFor === user) return;
  loadedFor = user;
  names.value = {};
  // Tài khoản không có quyền xem danh sách nhân viên thì giữ cách hiện số máy.
  api.listAgents<{ id: string; name: string; extension: string }[]>()
    .then((rows) => {
      const map: Record<string, string> = {};
      for (const a of rows || []) {
        map[a.id] = a.name;
        if (a.extension) map[a.extension] = a.name;
      }
      names.value = map;
    })
    .catch(() => (loadedFor = ''));
}

export function agentName(id?: string): string {
  if (!id) return 'Chưa rõ';
  load();
  return names.value[id] || (/^\d+$/.test(id) ? `Máy ${id}` : id);
}
