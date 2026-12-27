// Kết quả cuộc gọi do tổng đài ghi nhận, hiện bằng tiếng Việt thống nhất ở mọi trang.
type Tone = 'success' | 'danger' | 'warning' | 'neutral';
interface Look {
  label: string;
  tone: Tone;
  icon: string;
}

export const DISPOSITION: Record<string, Look> = {
  ANSWERED: { label: 'Đã nghe', tone: 'success', icon: 'fa-solid fa-circle-check' },
  NO_ANSWER: { label: 'Không nghe', tone: 'warning', icon: 'fa-solid fa-phone-slash' },
  BUSY: { label: 'Máy bận', tone: 'danger', icon: 'fa-solid fa-ban' },
  ABANDONED: { label: 'Cúp ngang', tone: 'danger', icon: 'fa-solid fa-person-walking-arrow-right' },
  FAILED: { label: 'Không gọi được', tone: 'danger', icon: 'fa-solid fa-circle-exclamation' },
};

export const dispositionLook = (d: string): Look =>
  DISPOSITION[d] ?? { label: d || 'Chưa rõ', tone: 'neutral', icon: 'fa-solid fa-circle-question' };

// Asterisk ghi "<unknown>" khi máy gọi không gửi số.
export const hasNumber = (n?: string) => !!n && !/^<?unknown>?$|^anonymous$/i.test(n);
export const partyLabel = (n?: string) => (hasNumber(n) ? n! : 'Số ẩn');
