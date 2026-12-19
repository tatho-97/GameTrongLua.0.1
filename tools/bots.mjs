// Người chơi tự động, dùng để kiểm cân bằng. Chỉ gọi những hành động người chơi thật cũng có.
import { E, dayOfYear } from '../src/sim/core.js';
import { priceFor } from '../src/sim/assets.js';
import { growth, stageAt } from '../src/sim/season.js';

const need = E.inputs.need;
const dose = (n, p, k) => ({ n: need.n * n, p: need.p * p, k: need.k * k });

function nextSeason(g) {
  const d = dayOfYear(g.state.day);
  for (const [id, c] of Object.entries(E.seasons)) if (d >= c.open && d <= c.lastTransplant - 15) return id;
  return null;
}

// cfg: { land, transplant, care, harvest } là hàm (g) => cách làm.
function farm(g, cfg) {
  const s = g.state;
  const d = dayOfYear(s.day);
  const season = nextSeason(g);
  const done = s.seasons.at(-1);
  const already = done && done.season === season && s.day - s.lastStart < 150;
  const variety = cfg.variety ?? 'thuong';

  if (season && !already) {
    const c = E.seasons[season];
    const hand = ['self', 'hand'].includes(cfg.transplant(g));
    if (!s.crop && cfg.prepare) cfg.prepare(g);
    if (hand && !s.nursery && s.crop?.season !== season && d >= c.idealFrom - c.seedlingDays) g.sowNursery(season, variety, g.totalSao);
    const lead = cfg.land(g) === 'self' ? 18 : 8;
    if (!s.crop && d >= c.idealFrom - lead && (!hand || s.nursery)) {
      if (g.startCrop(season, variety, hand ? s.nursery.area : g.totalSao)) s.lastStart = s.day;
    }
  }
  const c = s.crop;
  if (!c) return;
  if (c.phase === 'land') g.order('land', cfg.land(g));
  if (c.phase === 'transplant' && d >= E.seasons[c.season].idealFrom) {
    if (!c.botBase && g.order('fertilize', cfg.care(g), cfg.lazy ? dose(0.5, 0.5, 0.5) : dose(0.4, 1, 0.2))) c.botBase = true;
    g.order('transplant', cfg.transplant(g));
  }
  if (c.phase !== 'growing') return;
  const frac = growth(c, s.day);
  if (cfg.lazy) {
    if (frac >= 1.12) g.order('harvest', cfg.harvest(g));
    return;
  }
  const stage = stageAt(frac);
  s.waterTarget = stage.sprite === 4 ? -1 : stage.sprite >= 11 ? -5 : (stage.water[0] + stage.water[1]) / 2;
  const care = cfg.care(g);
  if (!c.botTop && frac >= 0.15 && g.order('fertilize', care, dose(0.4, 0, 0.4))) c.botTop = true;
  if (!c.botPan && frac >= 0.48 && g.order('fertilize', care, dose(0.2, 0, 0.4))) c.botPan = true;
  if (!c.botWeed1 && frac >= 0.12 && g.order('weed', care)) c.botWeed1 = true;
  if (!c.botWeed2 && frac >= 0.3 && g.order('weed', care)) c.botWeed2 = true;
  if (frac < 0.95 && c.pests.some((p) => p.severity > 0.1)) g.order('spray', care);
  if (frac >= 0.98 || (s.storm && frac >= 0.9)) g.order('harvest', cfg.harvest(g));
}

// Giữ đủ thóc ăn, còn lại bán tươi (hoặc phơi trữ khi có sân, kho).
function sellSimple(g) {
  const s = g.state;
  if (s.crop?.phase === 'growing' && s.crop.harvested > 0) return;
  if (s.stock.fresh <= 0) return;
  const wantDry = Math.max(0, 330 - s.stock.dry - s.drying.reduce((a, l) => a + l.kg * 0.87, 0));
  if (wantDry > 1) g.dry(wantDry / 0.87);
  g.sellFresh();
}

function money(g) {
  const s = g.state;
  if (s.debt > 0 && s.cash > 12e6) g.repay(s.cash - 12e6);
}

// Diện tích tối đa theo máy đang có, và ngưỡng bắt đầu thuê người chăm.
// 45 sào là mức một người còn tự chăm được; thử 65-100 sào thì tiền thuê chăm ăn hết lãi.
export const PLAN = { tractor: 45, transplanter: 45, combine: 45, hireCare: 45 };

export const BOTS = {
  thue_het: {
    name: 'Thuê hết, cấy tay',
    day(g) {
      farm(g, { land: () => 'machine', transplant: () => 'hand', care: () => 'hand', harvest: () => 'machine' });
      sellSimple(g); money(g);
    },
  },
  tu_lam: {
    name: 'Thuê cày gặt, tự cấy, tự chăm, 5 sào',
    day(g) {
      farm(g, { land: () => 'machine', transplant: () => 'self', care: () => 'self', harvest: () => 'machine' });
      sellSimple(g); money(g);
    },
  },
  mo_rong: {
    name: 'Mở rộng, mua máy dần',
    day(g) {
      const s = g.state;
      const own = (id, other) => () => (s.assets[id] ? 'own' : other);
      farm(g, {
        land: own('tractor', 'machine'),
        transplant: () => (s.assets.transplanter ? 'own' : g.totalSao <= 10 ? 'self' : 'machine'),
        care: () => (g.totalSao > PLAN.hireCare ? 'hand' : 'self'),
        harvest: own('combine', 'machine'),
        prepare(x) {
          const grow = Math.min(s.rentOffer, E.start.maxSao - x.totalSao);
          // Thuê hết dịch vụ trên ruộng thuê gần như không lãi, nên có máy cày rồi mới mở rộng.
          const top = s.assets.combine ? PLAN.combine : s.assets.transplanter ? PLAN.transplanter : s.assets.tractor ? PLAN.tractor : 5;
          if (grow > 0 && x.totalSao + grow <= top && s.cash > 0.6e6 * (x.totalSao + grow)) x.rentLand(grow);
        },
      });
      if (dayOfYear(s.day) % 30 === 5) {
        const n = g.totalSao;
        const reserve = 5e6 + 0.5e6 * n;
        const can = (id) => s.debt < 5e6 && s.cash > 0.75 * priceFor(id, n) + reserve;
        for (const [id, min] of [['sprayer', 5], ['tractor', 5], ['rice_mill', 5], ['pump', 15], ['transplanter', 30], ['combine', 35], ['brick_yard', 60]]) {
          if (n >= min && !s.assets[id]) { if (can(id)) g.buy(id); break; }
        }
      }
      if (s.assets.brick_yard && s.stock.dry < 1) s.sellRiceMonthly = true;
      sellSimple(g); money(g);
    },
  },
  bo_be: {
    name: 'Bỏ bê, bón một lần, gặt muộn',
    day(g) {
      farm(g, { lazy: true, land: () => 'machine', transplant: () => 'machine', care: () => 'self', harvest: () => 'machine' });
      sellSimple(g); money(g);
    },
  },
};
