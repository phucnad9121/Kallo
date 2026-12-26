export function clock(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function dateText(v: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?/.exec(v);
  return m ? `${m[4] ? `${m[4]} ` : ''}${m[3]}/${m[2]}/${m[1]}` : v;
}

export function valueText(type: string, value: string, unit?: string): string {
  if (type === 'money' && /^\d+$/.test(value)) return `${Number(value).toLocaleString('vi-VN')} ${!unit || unit === 'VND' ? 'đ' : unit}`;
  return type === 'datetime' ? dateText(value) : value;
}

const pick = (map: Record<string, string>, fallback?: string) => (key?: string) => map[key || ''] ?? fallback ?? key ?? '';

export const speaker = pick({ agent: 'Nhân viên', customer: 'Khách' }, 'Người nói');
export const sentiment = pick({ positive: 'Khách hài lòng', neutral: 'Khách bình thường', negative: 'Khách không hài lòng' });
export const result = pick({ pass: 'Đạt', fail: 'Chưa đạt', insufficient_data: 'Chưa đủ dữ liệu' });
export const entityStatus = pick({ verified: 'Khớp', needs_review: 'Cần xác nhận', confirmed_by_user: 'Đã xác nhận' });
export const entityType = pick({
  phone: 'Số điện thoại',
  money: 'Số tiền',
  datetime: 'Ngày giờ',
  name: 'Tên',
  email: 'Email',
  id_number: 'Số giấy tờ',
  card: 'Số thẻ',
  number: 'Con số khác',
});
