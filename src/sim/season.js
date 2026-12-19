// Thời tiết, giai đoạn cây lúa và diễn biến hằng ngày của ruộng.
import { E, clamp, dayOfYear, fixed, monthOf, rand, uniform, exponential } from './core.js';

// sprite: số thứ tự trong rice_growth_extended (1-13).
// from: phần thời gian từ cấy (0) đến chín vàng (1). water: mực nước nên giữ, cm.
export const STAGES = [
  { sprite: 1, id: 'moi_cay', name: 'Mạ mới cấy', from: 0, water: [1, 5], sens: 1 },
  { sprite: 2, id: 'ben_re', name: 'Bén rễ hồi xanh', from: 0.07, water: [1, 5], sens: 1 },
  { sprite: 3, id: 'bat_dau_de_nhanh', name: 'Bắt đầu đẻ nhánh', from: 0.15, water: [1, 5], sens: 1 },
  { sprite: 4, id: 'de_nhanh_manh', name: 'Đẻ nhánh mạnh', from: 0.25, water: [-5, 4], sens: 0.5 },
  { sprite: 5, id: 'vuon_long', name: 'Vươn lóng', from: 0.4, water: [1, 7], sens: 1 },
  { sprite: 6, id: 'lam_dong', name: 'Làm đòng', from: 0.48, water: [2, 8], sens: 2 },
  { sprite: 7, id: 'bat_dau_tro', name: 'Bắt đầu trỗ', from: 0.6, water: [2, 8], sens: 3 },
  { sprite: 8, id: 'tro_hoan_toan', name: 'Trỗ hoàn toàn', from: 0.66, water: [2, 8], sens: 3 },
  { sprite: 9, id: 'chin_sua', name: 'Chín sữa', from: 0.72, water: [0, 6], sens: 1.5 },
  { sprite: 10, id: 'chin_sap', name: 'Chín sáp', from: 0.82, water: [-5, 5], sens: 0.7 },
  { sprite: 11, id: 'chin_vang', name: 'Chín vàng', from: 0.93, water: [-15, 2], sens: 0.4 },
  { sprite: 12, id: 'qua_chin', name: 'Quá chín', from: 1.08, water: [-15, 2], sens: 0.4 },
];
export const STUBBLE_SPRITE = 13;

export const PESTS = {
  oc_buou_vang: { name: 'Ốc bươu vàng', window: [0, 0.15], perSeason: 0.4 },
  sau_cuon_la: { name: 'Sâu cuốn lá', window: [0.2, 0.65], perSeason: 0.9 },
  dao_on: { name: 'Bệnh đạo ôn', window: [0.3, 0.75], perSeason: 0.6 },
  ray_nau: { name: 'Rầy nâu', window: [0.5, 0.9], perSeason: 0.8 },
};

export const growth = (crop, day) =>
  crop.transplantDay === null ? 0 : Math.max(0, (day - crop.transplantDay) / E.seasons[crop.season].duration);

export function stageAt(frac) {
  let s = STAGES[0];
  for (const x of STAGES) if (frac >= x.from) s = x;
  return s;
}

export function newCrop(state, season, variety, area) {
  return {
    season, variety, area,
    phase: 'land', // land -> transplant -> growing -> done
    landDone: 0, planted: 0, plantedDaySum: 0, transplantDay: null, seedlingAge: null,
    water: 0, waterLoss: 0, drainDays: 0,
    // applied: kg thực bón; fert: phần cây hút được
    applied: { n: 0, p: 0, k: 0 }, fert: { n: 0, p: 0, k: 0 }, needMul: state.duel ? 0.85 + 0.45 * fixed(state.duel.seed, 1, 1) : uniform(state, 0.85, 1.3),
    rat: E.rats.maxLoss * (state.duel ? fixed(state.duel.seed, 2, 2) : fixed(state.rng, 7, 7)), animalLoss: 0, pestMul: 1,
    weed: 0, weedLoss: 0, pests: [], pestLoss: 0, lodging: 0, sprays: 0,
    harvested: 0, harvestKg: 0, breakdown: null, cost: 0, value: 0,
    labor: 0, methods: {}, log: [],
  };
}

export function rollWeather(state) {
  const m = monthOf(state.day);
  const { rainMm, rainDays, stormsPerYear } = E.climate;
  let cm = 0;
  if (rand(state) < rainDays[m] / 30) cm = exponential(state, rainMm[m] / rainDays[m]) / 10;

  // Bão: tháng 7 đến giữa tháng 10, báo trước 3 ngày.
  const doy = dayOfYear(state.day);
  if (!state.storm && doy >= 190 && doy < 285 && rand(state) < stormsPerYear / 95) {
    state.storm = { day: state.day + 3, strength: uniform(state, 0.4, 1) };
    state.events.push({ day: state.day, type: 'storm_warning', strength: state.storm.strength });
  }
  let storm = 0;
  if (state.storm && state.day >= state.storm.day) {
    storm = state.storm.strength;
    cm += 8 + 14 * storm;
    state.storm = null;
    state.events.push({ day: state.day, type: 'storm', strength: storm });
  }
  // Mương có nước theo lịch hợp tác xã; mùa khô hay thiếu hơn.
  // Lịch được rút trước 7 ngày để loa phường đọc đúng.
  const plan = (state.canalPlan ??= []);
  const fill = () => { while (plan.length < 7) plan.push(rand(state) < (m <= 3 ? 0.55 : 0.8)); };
  if (!plan.length) fill();
  const canal = plan.shift();
  if (!plan.length) fill();
  state.weather = { rainCm: cm, storm, canal };
}

export function nitrogenExcess(crop) {
  return Math.max(0, crop.fert.n / (E.inputs.need.n * crop.needMul) - 1.15);
}

// Mỗi ngày: nước, cỏ, sâu bệnh, đổ ngã. Trả về tiền dầu bơm phải trả.
export function growDay(state, crop) {
  const frac = growth(crop, state.day);
  const stage = stageAt(frac);
  const { rainCm, storm, canal } = state.weather;
  const pump = Boolean(state.assets.pump);
  let pumpCost = 0;

  // Nước: waterTarget null nghĩa là bỏ mặc cho trời.
  crop.water += rainCm - (crop.crafts?.bund ? 0.5 : 0.7); // đắp bờ thì ít rò
  if (state.waterTarget !== null) {
    const diff = state.waterTarget - crop.water;
    if (diff > 0.5 && (canal || pump)) {
      crop.water += Math.min(diff, 4);
      if (!canal) pumpCost = E.assets.pump.fuel * crop.area;
    } else if (diff < -0.5) crop.water -= Math.min(-diff, pump ? 8 : 4);
  }
  crop.water = clamp(crop.water, -15, storm ? 30 : 14);
  const [lo, hi] = stage.water;
  const dev = crop.water < lo ? lo - crop.water : Math.max(0, crop.water - hi);
  // Vịt thả đồng: bớt cỏ, ốc, rầy. Lúa trỗ mà chưa lùa lên thì vịt rỉa bông.
  const d = state.ducks;
  const duck = d?.in ? Math.min(1, d.n / crop.area / 4) : 0;
  if (duck && frac >= E.ducks.to) crop.animalLoss = Math.min(0.15, (crop.animalLoss ?? 0) + 0.006 * duck);
  crop.waterLoss += 0.005 * stage.sens * Math.min(1, dev / 6);
  if (stage.sprite === 4 && crop.water <= 0) crop.drainDays += 1;

  // Cỏ: mọc mạnh trước khi lúa khép tán, mạnh hơn khi ruộng cạn.
  if (frac < 0.5) {
    crop.weed = Math.min(1, crop.weed + (crop.water < 0.5 ? 0.028 : 0.016) * (1 - 0.35 * duck) * (crop.crafts?.sparse ? 1.15 : 1));
    crop.weedLoss += 0.008 * Math.max(0, crop.weed - 0.15);
  }

  // Sâu bệnh: phát sinh ngẫu nhiên, lan dần tới khi phun.
  const duration = E.seasons[crop.season].duration;
  const eaten = (id) => (id === 'oc_buou_vang' || id === 'ray_nau' ? 1 - 0.5 * duck : 1);
  for (const [i, [id, p]] of Object.entries(PESTS).entries()) {
    const [a, b] = p.window;
    if (frac < a || frac > b || crop.pests.some((x) => x.id === id)) continue;
    const mul = E.varieties[crop.variety].pestMul * (1 + 2 * nitrogenExcess(crop)) * (crop.season === 'mua' ? 1.1 : 0.9) * eaten(id) * (crop.pestMul ?? 1);
    if ((state.duel ? fixed(state.duel.seed, state.day, 10 + i) : rand(state)) < (p.perSeason * mul) / ((b - a) * duration)) {
      crop.pests.push({ id, severity: 0.03 });
      state.events.push({ day: state.day, type: 'pest', pest: id });
    }
  }
  for (const p of crop.pests) {
    p.severity += 0.16 * p.severity * (1 - p.severity) * eaten(p.id);
    if (frac < 1) crop.pestLoss += 0.008 * p.severity;
  }

  // Bão quật đổ lúa đã trỗ.
  if (storm && frac > 0.6) {
    const firm = crop.drainDays >= 5 ? 0.7 : 1;
    crop.lodging = Math.max(crop.lodging, clamp(0.35 * storm * firm * (1 + nitrogenExcess(crop)), 0, 0.6));
  }
  return pumpCost;
}
