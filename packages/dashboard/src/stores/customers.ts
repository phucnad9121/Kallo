import { defineStore } from 'pinia';
import { ref, watch } from 'vue';
import { apiFetch } from '../api/client';
import { localPhone } from '../components/search';
import { useAuthStore } from './auth';

export interface NoteItem {
  id: string;
  text: string;
  created_by: string;
  created_at: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  company: string;
  email: string;
  tier: string;
  notes: NoteItem[];
}

// Danh bạ dùng chung: Bàn làm việc sửa, thanh cuộc gọi và thông báo gọi đến tra tên.
export const useCustomersStore = defineStore('customers', () => {
  const items = ref<Customer[]>([]);
  const findByPhone = (num: string) => items.value.find((c) => localPhone(c.phone) === localPhone(num));
  const nameOf = (num: string) => findByPhone(num)?.name || '';

  async function load() {
    items.value = (await apiFetch<Customer[]>('/customers')) || [];
  }

  const auth = useAuthStore();
  watch(() => auth.token, () => { items.value = []; });
  return { items, findByPhone, nameOf, load };
});
