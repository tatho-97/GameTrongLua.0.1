// Công thức sản lượng và phần giải thích "mất bao nhiêu kg vì lý do gì".
import { E, clamp } from './core.js';
import { growth } from './season.js';

export const FACTOR_NAMES = {
  water: 'Nước', nutrition: 'Dinh dưỡng', weeds: 'Cỏ', timing: 'Thời vụ',
  pests: 'Sâu bệnh', lodging: 'Đổ ngã', harvest: 'Thu hoạch', animals: 'Chuột, vịt',
};

export function nutritionFactor(fert, needMul = 1) {
  const r = Math.min(...['n', 'p', 'k'].map((x) => fert[x] / (E.inputs.need[x] * needMul)));
  return 0.55 + 0.45 * (1 - (1 - clamp(r, 0, 1)) ** 1.5);
}

// transplantDoy: ngày cấy trung bình trong năm; seedlingAge: tuổi mạ (null = mạ khay).
export function timingFactor(season, transplantDoy, seedlingAge) {
  const s = E.seasons[season];
  let loss = 0.01 * Math.max(0, transplantDoy - s.idealTo) + 0.008 * Math.max(0, s.idealFrom - transplantDoy);
  if (seedlingAge !== null) loss += 0.006 * Math.max(0, seedlingAge - s.seedlingDays - 15);
  return clamp(1 - loss, 0.7, 1);
}

export function harvestFactor(frac, method) {
  const base = method === 'self' ? 0.03 : 0.04;
  const green = 1.6 * Math.max(0, 0.97 - frac);
  const late = 0.9 * Math.max(0, frac - 1.05);
  return clamp(1 - base - green - late, 0.3, 1);
}

export function combine(potential, factors) {
  return Object.values(factors).reduce((a, f) => a * f, potential);
}

// skill: gặt tay khéo thì bớt rơi vãi, tối đa 1%.
export function yieldPerSao(crop, day, method, skill = 0) {
  const factors = {
    water: clamp(1 - crop.waterLoss, 0.5, 1),
    nutrition: nutritionFactor(crop.fert, crop.needMul),
    weeds: clamp(1 - crop.weedLoss, 0.7, 1),
    timing: timingFactor(crop.season, crop.transplantDay % 360, crop.seedlingAge),
    pests: clamp(1 - crop.pestLoss, 0.6, 1),
    lodging: 1 - crop.lodging,
    animals: clamp(1 - (crop.rat ?? 0) - (crop.animalLoss ?? 0), 0.7, 1),
    harvest: harvestFactor(growth(crop, day), method) * (method === 'self' ? 1 + 0.01 * skill : 1),
  };
  const potential = E.seasons[crop.season].potential * E.varieties[crop.variety].yieldMul;
  return { potential, factors, kg: combine(potential, factors) };
}

// Chia tổng thất thoát theo tỷ lệ log để các phần cộng lại đúng bằng tổng.
export function explainLoss({ potential, factors, kg }) {
  const total = Object.values(factors).reduce((a, f) => a - Math.log(f), 0);
  return Object.fromEntries(Object.entries(factors).map(([k, f]) =>
    [k, total > 0 ? ((potential - kg) * -Math.log(f)) / total : 0]));
}
