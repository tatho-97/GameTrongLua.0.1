// Dữ liệu cân bằng + số ngẫu nhiên theo seed. Không phụ thuộc giao diện.
import raw from '../../data/economy.json' with { type: 'json' };

// Bỏ lớp {value, unit, source, confidence}, chỉ giữ giá trị.
function unwrap(x) {
  if (Array.isArray(x) || x === null || typeof x !== 'object') return x;
  if ('value' in x && 'source' in x) return x.value;
  return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, unwrap(v)]));
}

export const rawEconomy = raw;
export const E = unwrap(raw);

export const DAYS_PER_YEAR = 360;
export const DAYS_PER_MONTH = 30;
export const dayOfYear = (day) => day % DAYS_PER_YEAR;
export const monthOf = (day) => Math.floor(dayOfYear(day) / DAYS_PER_MONTH); // 0 = tháng 1
export const yearOf = (day) => Math.floor(day / DAYS_PER_YEAR);
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// mulberry32; trạng thái nằm trong state.rng nên lưu/tải game vẫn lặp lại được.
export function rand(state) {
  state.rng = (state.rng + 0x6d2b79f5) | 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
// Số 0..1 cố định theo seed và vài số nguyên: không đụng tới state.rng.
export const fixed = (seed, a = 0, b = 0) => rand({ rng: Math.imul((seed ^ Math.imul(a + 1, 0x9e3779b1)) | 0, 0x85ebca6b) ^ Math.imul(b + 1, 0xc2b2ae35) });
export const uniform = (state, lo, hi) => lo + (hi - lo) * rand(state);
export const exponential = (state, mean) => -mean * Math.log(1 - rand(state));
