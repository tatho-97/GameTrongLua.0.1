// Giá thóc gạo. Giá gốc là giá lúc gặt rộ; thóc khô và gạo tăng dần sau vụ.
import { E, clamp, dayOfYear, uniform } from './core.js';

export function rollPrices(state) {
  state.priceNoise = clamp(state.priceNoise * 0.97 + uniform(state, -0.012, 0.012), -0.13, 0.13);
}

// 0 lúc gặt rộ (từ đầu tháng 6, cuối tháng 9), đạt 1 sau 90 ngày.
export function offSeason(day) {
  const d = dayOfYear(day);
  const since = d >= 265 ? d - 265 : d >= 150 ? d - 150 : d + 95;
  return clamp(since / 90, 0, 1);
}

export function prices(state, variety = 'thuong') {
  const m = E.market;
  const add = E.varieties[variety].priceAdd;
  const d = dayOfYear(state.day);
  const seasonMul = d >= 200 && d < 340 ? E.seasons.mua.priceMul : E.seasons.xuan.priceMul;
  const noise = 1 + state.priceNoise;
  const rise = 1 + m.offSeasonRise * offSeason(state.day);
  return {
    fresh: clamp(m.fresh * seasonMul * noise, m.freshMin, m.freshMax) + add,
    dry: m.dry * noise * rise + add,
    rice: m.rice * (1 + 0.5 * state.priceNoise) + 1.5 * add,
  };
}
