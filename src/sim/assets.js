// Mua sắm, khấu hao, bán lại và ước tính hoàn vốn.
import { E, DAYS_PER_YEAR } from './core.js';

export const HIRE_PRICE = { land: 'landMachine', transplant: 'transplantMachine', harvest: 'harvestMachine' };

// Giá phải trả: máy bậc 4 được hỗ trợ một phần khi canh tác đủ lớn.
export function priceFor(id, area) {
  const a = E.assets[id];
  const r = E.assetRules;
  return a.tier === 4 && area >= r.supportMinSao ? a.price * (1 - r.supportShare) : a.price;
}

// Bán lại tính trên số tiền đã thực trả, để không mua hỗ trợ rồi bán kiếm lời.
export function resaleValue(state, id) {
  const r = E.assetRules;
  const years = (state.day - state.assets[id].boughtDay) / DAYS_PER_YEAR;
  return state.assets[id].paid * Math.max(r.resaleMin, r.resaleStart - r.resaleDropYear * years);
}

export const totalResale = (state) =>
  Object.keys(state.assets).reduce((a, id) => a + resaleValue(state, id), 0);

export const monthlyRepair = (state) =>
  Object.keys(state.assets).reduce((a, id) => a + (E.assets[id].price * E.assetRules.repairYear) / 12, 0);

// Lợi tiền mặt ước tính mỗi năm với `area` sào, hai vụ. Công tiết kiệm được ghi riêng.
// Giả định đủ khách và đủ công, nên đây là mức tối đa.
export function estimatePayback(id, area) {
  const a = E.assets[id];
  const kgYear = area * (195 + 160);
  let cash = 0;
  let labor = 0;
  if (a.task) {
    const price = E.hire[HIRE_PRICE[a.task]];
    cash = 2 * (area + a.customers) * (price - a.fuel);
    labor = -2 * (area + a.customers) * a.labor;
  } else if (id === 'rice_mill') {
    cash = 12 * a.customerKgMonth * (E.market.millingFee - a.power);
    labor = (-12 * a.customerKgMonth * a.laborPerTon) / 1000;
  } else if (id === 'good_tools') labor = 2 * area * 1.25 * (1 - a.laborMul) + 2 * area * (1 - a.laborMul);
  else if (id === 'thresher') labor = 2 * area * (E.labor.harvest - a.harvestLabor);
  else if (id === 'sprayer') cash = 0.005 * kgYear * E.market.fresh;
  else if (id === 'pump') cash = 0.02 * kgYear * E.market.fresh;
  else if (id === 'brick_yard') {
    // Phơi thêm phần vượt sân sẵn có: chênh giá khô so với tươi.
    const extra = Math.max(0, Math.min(kgYear, a.yardKg * 6) - E.market.yardKg * 2);
    cash = extra * (E.market.dry * E.market.dryingYield - E.market.fresh);
  } else if (id === 'granary') {
    const dry = Math.max(0, Math.min(kgYear * E.market.dryingYield, a.storeKg * 2) - E.market.storeKg * 2);
    cash = dry * E.market.dry * (E.market.offSeasonRise - 3 * a.storageLoss);
  }
  cash -= a.price * E.assetRules.repairYear;
  return { cashPerYear: cash, laborPerYear: labor, years: cash > 0 ? priceFor(id, area) / cash : null };
}
