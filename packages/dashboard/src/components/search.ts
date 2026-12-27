// So khớp chữ và số điện thoại khi tìm kiếm.

// Bỏ dấu tiếng Việt: gõ "nguyen" vẫn ra "Nguyễn".
export const fold = (text: string) => text.trim().toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Bỏ khoảng trắng, dấu chấm, gạch và ngoặc mà người dùng hay chép kèm số.
export const cleanPhone = (num: string) => num.replace(/[\s.\-()]/g, '');

// Danh bạ lưu số dạng 0xxx; tổng đài có thể báo số gọi đến dạng 84xxx hoặc +84xxx.
export const localPhone = (num: string) => cleanPhone(num).replace(/^\+?84(?=\d{9,10}$)/, '0');

// Mọi cách ghi của cùng một số. Lịch sử cuộc gọi tìm đúng từng ký tự nên phải thử hết.
export function phoneForms(num: string): string[] {
  const local = localPhone(num);
  return /^0\d{9,10}$/.test(local) ? [local, `84${local.slice(1)}`, `+84${local.slice(1)}`] : [local];
}

export function matches(query: string, texts: string[], phones: string[] = []): boolean {
  const q = fold(query);
  if (!q) return true;
  if (texts.some((t) => fold(t || '').includes(q))) return true;
  const digits = cleanPhone(query);
  if (!/^\+?\d+$/.test(digits)) return false;
  const forms = [digits, digits.replace(/^\+?84/, '0')];
  return phones.some((p) => forms.some((f) => localPhone(p || '').includes(f)));
}
