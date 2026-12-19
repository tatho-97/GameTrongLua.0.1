import { dayOfYear, monthOf, yearOf } from '../sim/core.js';

const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
export const num = (x) => nf.format(Math.abs(x) < 0.05 ? 0 : x);
export const kg = (x) => `${new Intl.NumberFormat('vi-VN').format(Math.round(x))} kg`;
// Tiền gọn: 350k, 1,46 tr, 280 tr.
export function vnd(x) {
  const a = Math.abs(x);
  const sign = x < 0 && a >= 500 ? '−' : '';
  if (a < 1e6) return `${sign}${Math.round(a / 1e3)}k`;
  return `${sign}${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: a < 1e7 ? 2 : 1 }).format(a / 1e6)} tr`;
}
export const signed = (x) => (x > 0 ? `+${vnd(x)}` : vnd(x));
export const dateText = (day) => `${(dayOfYear(day) % 30) + 1}/${monthOf(day) + 1}, năm ${yearOf(day) + 1}`;
export const dayMonth = (day) => `${(dayOfYear(day) % 30) + 1}/${monthOf(day) + 1}`;
export const seasonName = (id) => (id === 'xuan' ? 'Vụ xuân' : 'Vụ mùa');

// Người nói trong hộp thoại: tên, và ô trong faces_22x22 (bác Điền cắt từ sprite nông dân).
export const FACES = { dien: ['Bác Điền'], lam: ['Lâm', 0], bin: ['Bin', 1], ba_tam: ['Bà Tám', 2], ong_bay: ['Ông Bảy', 3], dep: ['Chiếc dép', 4], dia: ['Con đỉa', 5], trau: ['Con trâu', 6], ga: ['Con gà', 7],
  thao: ['Thảo', 8], ha: ['Hà', 9], tuan: ['Anh Tuấn', 10], hanh: ['Cô Hạnh', 11], so: ['Sổ của bố', 12], loa: ['Loa phường', 13], bu_nhin: ['Bù nhìn', 14], vit: ['Con vịt', 15], chuot: ['Con chuột', 16], dt: ['Điện thoại', 17], dung: ['Dũng', 18] };

// name: [file, cột, hàng, số cột, số hàng]
const ICONS = {
  rice: ['rice_growth_extended_32x32', 2, 2, 4, 4], young: ['rice_growth_extended_32x32', 2, 0, 4, 4], sack: ['paddy_grain_32x32', 0, 1, 3, 2],
  fresh: ['paddy_grain_32x32', 1, 0, 3, 2], dry: ['paddy_grain_32x32', 2, 0, 3, 2], bowl: ['rice_products_32x32', 0, 1, 3, 2], bag: ['rice_products_32x32', 2, 1, 3, 2],
  hoe: ['soil_tools_inventory_32x32', 0, 0, 3, 2], plough: ['soil_tools_inventory_32x32', 2, 0, 3, 2], weeder: ['soil_tools_inventory_32x32', 1, 1, 3, 2],
  seed: ['seed_preparation_32x32', 1, 0, 3, 2], bundle: ['seedling_bundles_32x32', 0, 1, 2, 2], urea: ['fertilizer_32x32', 1, 0, 3, 2], phosphate: ['fertilizer_32x32', 2, 0, 3, 2], potash: ['fertilizer_32x32', 0, 1, 3, 2], npk: ['fertilizer_32x32', 1, 1, 3, 2],
  sprayer: ['crop_care_supplies_32x32', 0, 0, 2, 2], bottle: ['crop_care_supplies_32x32', 1, 0, 2, 2], sickle: ['harvest_tools_32x32', 0, 0, 2, 2], yoke: ['harvest_tools_32x32', 0, 1, 2, 2],
  duck: ['duck_idle_32x32', 0, 2, 2, 4],
  water: ['irrigation_tools_inventory_32x32', 0, 0, 3, 2], pump: ['irrigation_tools_inventory_32x32', 1, 0, 3, 2], brick: ['brick_yard_32x32', 0, 0, 3, 1], rake: ['drying_tools_32x32', 1, 1, 2, 2],
};
const BIG = {
  tractor: ['walking_tractor_idle_64x64', 64, 1, 4], transplanter: ['rice_transplanter_idle_96x96', 96, 1, 4], combine: ['mini_combine_idle_96x96', 96, 1, 4],
  buffalo: ['water_buffalo_idle_64x64', 64, 0, 2],
  granary: ['granary_96x96', 96, 0, 2], thresher: ['grain_processing_64x64', 64, 1, 3], rice_mill: ['grain_processing_64x64', 64, 2, 3],
};
export function icon(name) {
  const b = BIG[name];
  if (b) return `<span class="ico" style="background:url(assets/${b[0]}.png) ${-b[2] * 32}px 0/${b[3] * 32}px auto no-repeat"></span>`;
  const [f, x, y, w, h] = ICONS[name] ?? ICONS.rice;
  return `<span class="ico" style="background:url(assets/${f}.png) ${-x * 32}px ${-y * 32}px/${w * 32}px ${h * 32}px no-repeat"></span>`;
}
