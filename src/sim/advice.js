// "Việc cần làm": suy ra từ trạng thái ván. now = nên quyết định ngay; soon = biết trước.
import { E, clamp, dayOfYear, yearOf } from './core.js';
import { PESTS, growth, stageAt } from './season.js';
import { BY_HAND } from './hands.js';

// Vụ đang trong thời gian làm được, và chưa làm trong năm nay.
export function openSeason(state) {
  const d = dayOfYear(state.day);
  const last = state.seasons.at(-1);
  for (const [id, c] of Object.entries(E.seasons)) {
    if (d < c.open || d > c.lastTransplant - 5) continue;
    if (last && last.season === id && last.year === yearOf(state.day)) return null;
    return id;
  }
  return null;
}

// Số ngày tới lần mở vụ kế tiếp.
export function daysToNextSeason(state) {
  const d = dayOfYear(state.day);
  return Math.min(...Object.values(E.seasons).map((c) => (c.open - d + 360) % 360));
}

export function waterAdvice(stage) {
  if (stage.sprite === 4) return -1;
  if (stage.sprite >= 10) return -5;
  return stage.water[1] >= 8 ? 5 : 3;
}

export const DOSES = { base: [0.4, 1, 0.2], top: [0.4, 0, 0.4], panicle: [0.2, 0, 0.4] };
export function suggestedDose(crop, day) {
  const frac = growth(crop, day);
  const kind = crop.phase !== 'growing' || frac < 0.12 ? 'base' : frac < 0.4 ? 'top' : 'panicle';
  const [n, p, k] = DOSES[kind];
  const need = E.inputs.need, r1 = (x) => Math.round(Math.max(0, x) * 10) / 10;
  if (crop.crafts?.soil) { // đã xem đất: tính đúng phần ruộng này còn thiếu
    const m = crop.needMul, a = crop.applied, [cn, ck] = { base: [0.4, 0.2], top: [0.8, 0.6], panicle: [1, 1] }[kind];
    return { kind, n: r1(need.n * m * cn - a.n), p: kind === 'base' ? r1(need.p * m - a.p) : 0, k: r1(need.k * m * ck - a.k) };
  }
  const manure = kind === 'top' ? crop.manureN ?? 0 : 0; // phân chuồng ông Bảy cho
  return { kind, n: Math.round((need.n * n - manure) * 10) / 10, p: need.p * p, k: Math.round(need.k * k * 10) / 10 };
}

export const visiblePests = (crop) => crop.pests.filter((p) => p.severity >= 0.05);

export function advice(g) {
  const s = g.state;
  const c = s.crop;
  const d = dayOfYear(s.day);
  const out = [];
  const add = (level, id, title, why, action) => out.push({ level, id: `${c?.no ?? s.cropNo}:${id}`, title, why, action });
  const busy = (t) => s.orders.some((o) => o.task === t);
  const did = (t, test = () => true) => Boolean(c?.log.some((x) => x.task === t && test(x)));

  if (s.storm) {
    const ripe = c?.phase === 'growing' && growth(c, s.day) >= 0.85;
    add('now', `storm${s.storm.day}`, `Bão tới sau ${Math.max(1, s.storm.day - s.day)} ngày`,
      ripe ? 'Gặt sớm hay chờ?' : 'Tháo bớt nước đi', ripe ? 'harvest' : 'water');
  }
  const ducks = s.ducks;
  if (ducks?.in && c && growth(c, s.day) >= E.ducks.to - 0.03) add('now', 'ducks-out', 'Lùa vịt lên', 'Lúa sắp trỗ, vịt rỉa mất bông', 'village');
  if (ducks && s.day - ducks.day >= E.ducks.sellDays) add('now', `ducks-sell-${ducks.day}`, 'Bán đàn vịt', 'Vịt đã lớn', 'village');
  if (s.stock.fresh > 1) {
    add('now', 'fresh', `Có ${Math.round(s.stock.fresh)} kg thóc tươi`, 'Bán hoặc phơi ngay', 'stock');
  }
  if (!c) {
    const id = openSeason(s);
    if (id) add('now', `start-${id}`, id === 'xuan' ? 'Bắt đầu vụ xuân' : 'Bắt đầu vụ mùa', 'Chọn giống, chọn ruộng', 'start');
    return out;
  }

  const cfg = E.seasons[c.season];
  if (c.phase === 'land' && !busy('land')) add('now', 'land', 'Làm đất', 'Cày bừa trước khi cấy', 'land');
  if (c.phase !== 'growing') {
    if (!s.nursery && d <= cfg.lastTransplant - cfg.seedlingDays && !busy('transplant')) {
      add('now', 'nursery', 'Gieo mạ', 'Chỉ cần nếu cấy tay', 'nursery');
    }
  }
  if (c.phase === 'transplant') {
    if (!did('fertilize') && !busy('fertilize')) add('now', 'base', 'Bón phân lần 1', 'Bón trước khi cấy', 'fertilize');
    if (!busy('transplant')) {
      const age = s.nursery ? s.day - s.nursery.day : null;
      const ready = age !== null && age >= cfg.seedlingDays;
      if (d < cfg.idealFrom) add('soon', 'wait', 'Chờ ngày cấy đẹp', `Còn ${cfg.idealFrom - d} ngày`, 'transplant');
      else if (!s.nursery || ready) add('now', 'transplant', 'Cấy lúa', d > cfg.idealTo ? `Trễ ${d - cfg.idealTo} ngày, mất ${d - cfg.idealTo}% thóc` : 'Đang đúng vụ', 'transplant');
      else add('soon', 'seedling', 'Chờ mạ lớn', `Còn ${cfg.seedlingDays - age} ngày`, 'transplant');
    }
  }
  if (c.phase !== 'growing') return out;

  const frac = growth(c, s.day);
  const stage = stageAt(frac);
  const want = waterAdvice(stage);
  const t = s.waterTarget;
  if (frac >= 0.97 && !busy('harvest')) {
    add('now', frac > 1.05 ? 'late' : 'harvest', 'Gặt lúa', frac > 1.05 ? 'Quá chín, hạt đang rụng' : 'Lúa đã chín vàng', 'harvest');
  }
  for (const p of visiblePests(c)) {
    if (frac >= 0.95 || busy('spray') || (c.puzzle !== undefined && !c.known?.includes(p.id))) continue;
    add('now', `pest-${p.id}-${c.sprays}`, `Trừ ${PESTS[p.id].name.toLowerCase()}`, `Đã lan ${Math.round(p.severity * 100)}% ruộng`, 'spray');
  }
  if (c.puzzle && !busy('spray') && s.day >= (c.puzzle.wait ?? 0)) {
    add('now', `puzzle-${c.puzzle.id}-${c.puzzle.tries}`, 'Lúa có gì lạ', c.puzzle.tries ? 'Vẫn chưa đỡ, ra xem lại' : 'Ra xem rồi đoán bệnh', 'spray');
  }
  const off = t === null || t < stage.water[0] || t > stage.water[1];
  if (off || (stage.sprite === 4 && t > 0 && c.drainDays < 5)) {
    const why = stage.sprite === 4 ? 'Rút 5 ngày cho cây cứng'
      : stage.sens >= 2 ? 'Lúa sắp có bông, rất cần nước'
        : stage.sprite >= 10 ? 'Sắp tới ngày gặt' : 'Lúa cần lớp nước nông';
    add('now', `water-${stage.sprite}`, want < 0 ? 'Tháo nước' : `Giữ nước ${want} cm`, why, 'water');
  }
  if (c.weed > 0.35 && frac < 0.5 && !busy('weed')) add('now', `weed-${c.log.filter((x) => x.task === 'weed').length}`, 'Làm cỏ', `Đã phủ ${Math.round(c.weed * 100)}% ruộng`, 'weed');
  if (!busy('fertilize')) {
    if (stage.sprite === 3 && !did('fertilize', (x) => x.phase === 'growing')) add('now', 'top', 'Bón phân lần 2', 'Cho lúa ra nhiều nhánh', 'fertilize');
    if (stage.sprite === 6 && !did('fertilize', (x) => x.phase === 'growing' && x.stage >= 5)) add('now', 'panicle', 'Bón phân lần 3', 'Cho hạt chắc', 'fertilize');
  }
  return out;
}

// Ước tính cho màn chọn cách làm: tiền, công, số ngày.
export function quote(g, task, method) {
  const s = g.state;
  const c = s.crop;
  const done = { land: c.landDone, transplant: c.planted, harvest: c.harvested }[task] ?? 0;
  const area = c.area - done;
  const byLabor = BY_HAND.includes(method);
  const labor = byLabor ? area * g.laborPerSao(task, method) : 0;
  const cash = area * (g.cashPerSao({ task, method }) + (task === 'spray' ? E.inputs.spray : 0));
  const days = byLabor ? Math.ceil(labor - 1e-9) : Math.ceil(area / (method === 'machine' ? E.hire.machineSaoPerDay : E.hire.handSaoPerDay));
  return { cash, labor, days: clamp(days, 1, 999), enoughLabor: labor <= s.laborLeft };
}
