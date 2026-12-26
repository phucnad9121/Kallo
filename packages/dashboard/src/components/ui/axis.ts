// Trục đếm số cuộc gọi: chỉ dùng mốc nguyên tròn, tối đa 5 mốc, không trùng nhau.
export function countAxis(maxValue: number): { top: number; ticks: number[] } {
  const max = Math.max(1, Number.isFinite(maxValue) ? maxValue : 1);
  const unit = 10 ** Math.floor(Math.log10(Math.max(1, max / 4)));
  const step = [1, 2, 5, 10].map((m) => m * unit).find((s) => s * 4 >= max)!;
  const n = Math.ceil(max / step);
  return { top: n * step, ticks: Array.from({ length: n + 1 }, (_, i) => i * step) };
}
