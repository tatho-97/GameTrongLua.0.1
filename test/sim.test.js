import test from 'node:test';
import assert from 'node:assert/strict';
import { E, rawEconomy } from '../src/sim/core.js';
import { Game } from '../src/sim/game.js';
import { STAGES, growth, stageAt } from '../src/sim/season.js';
import { advice, openSeason, suggestedDose, waterAdvice } from '../src/sim/advice.js';
import { combine, explainLoss, harvestFactor, nutritionFactor, timingFactor } from '../src/sim/yield.js';
import { expectedYearlySpend, riceNeedKg, standardCost } from '../src/sim/household.js';
import { prices } from '../src/sim/market.js';
import { estimatePayback, priceFor } from '../src/sim/assets.js';
import { BOTS } from '../tools/bots.mjs';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} không gần ${b} (±${tol})`);
const run = (bot, seed, days) => {
  const g = new Game(seed);
  while (g.state.day < days && !g.state.over) { bot.day(g); g.nextDay(); }
  return g;
};
// Đưa ván tới lúc lúa đang lớn, ruộng `area` sào, cấy máy.
const growing = (area = 5) => {
  const g = new Game(1);
  g.state.cash = 1e9;
  while (g.state.day < 30) g.nextDay();
  if (area > 5) { g.rentLand(area - 5); }
  assert.ok(g.startCrop('xuan', 'thuong', area));
  assert.ok(g.order('land', 'machine'));
  g.nextDay();
  assert.ok(g.order('transplant', 'machine'));
  g.nextDay();
  assert.equal(g.state.crop.phase, 'growing');
  return g;
};

test('ví dụ trong kế hoạch: khoảng 195 kg/sào, và phần mất cộng lại đúng tổng', () => {
  const factors = { water: 0.98, nutrition: 0.97, weeds: 0.98, timing: 1, pests: 0.95, harvest: 0.96 };
  const kg = combine(230, factors);
  near(kg, 195, 1);
  const loss = explainLoss({ potential: 230, factors, kg });
  near(Object.values(loss).reduce((a, b) => a + b, 0), 230 - kg, 1e-6);
  assert.equal(Math.abs(loss.timing), 0);
});

test('bảng chi phí một sào', () => {
  const m = 'machine';
  near(standardCost({ land: m, transplant: 'hand', care: 'hand', harvest: m }), 1510e3, 3e3);
  near(standardCost({ land: m, transplant: m, care: 'self', harvest: m }), 1080e3, 3e3);
  near(standardCost({ land: m, transplant: 'self', care: 'self', harvest: m }), 810e3, 3e3);
  near(standardCost({ land: 'self', transplant: 'self', care: 'self', harvest: 'self' }), 465e3, 3e3);
});

test('gia đình chi 120 triệu/năm; mô phỏng ra đúng kỳ vọng', () => {
  assert.equal(expectedYearlySpend(), E.household.yearTotalCheck);
  near(riceNeedKg(), 28.4, 1e-9);
  let total = 0;
  const cats = ['food', 'utilities', 'transport', 'education', 'tet', 'clothesHome', 'medical', 'ceremony', 'rice'];
  for (let seed = 1; seed <= 300; seed++) {
    const g = new Game(seed);
    for (let i = 0; i < 360; i++) g.nextDay();
    total += cats.reduce((a, c) => a + (g.state.years[0].out[c] ?? 0), 0);
  }
  near(total / 300, 120e6, 1.2e6);
});

test('tổng các bảng theo tháng', () => {
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  assert.equal(sum(E.household.oddJobsByMonth), 40);
  assert.equal(sum(E.household.educationByMonth), 19);
  near(sum(E.household.ceremonyByMonth), 1, 1e-9);
});

test('dinh dưỡng: thiếu nhất quyết định', () => {
  const { n, p, k } = E.inputs.need;
  assert.equal(nutritionFactor({ n, p, k }), 1);
  near(nutritionFactor({ n, p, k: 0 }), 0.55, 1e-9);
  assert.equal(nutritionFactor({ n: n / 2, p, k }), nutritionFactor({ n: n / 2, p: p / 2, k: k / 2 }));
});

test('thời vụ và thu hoạch', () => {
  assert.equal(timingFactor('xuan', 50, null), 1);
  near(timingFactor('xuan', 70, null), 0.9, 1e-9);
  assert.ok(harvestFactor(0.88, 'machine') < harvestFactor(1, 'machine'));
  assert.ok(harvestFactor(1.2, 'machine') < harvestFactor(1, 'machine'));
});

test('12 giai đoạn khớp sprite 1-12 và tăng dần', () => {
  assert.deepEqual(STAGES.map((s) => s.sprite), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  STAGES.forEach((s, i) => { if (i) assert.ok(s.from > STAGES[i - 1].from); });
  assert.equal(stageAt(1).sprite, 11);
});

test('phun và làm cỏ kéo dài nhiều ngày vẫn đủ tác dụng', () => {
  const g = growing(15); // thuê người 8 sào/ngày -> 2 ngày
  g.state.crop.weed = 0.8;
  g.state.crop.pests = [{ id: 'dao_on', severity: 0.2 }];
  assert.ok(g.order('weed', 'hand'));
  assert.ok(g.order('spray', 'hand'));
  g.nextDay(); g.nextDay();
  assert.ok(g.state.crop.weed < 0.15);
  assert.equal(g.state.crop.pests.find((p) => p.id === 'dao_on').severity, 0);
});

test('hành động sai bị từ chối', () => {
  const g = new Game(1);
  assert.equal(g.startCrop('mua', 'thuong', 5), false);
  assert.equal(g.order('land', 'machine'), false);
  assert.equal(g.buy('khong_co'), false);
  while (g.state.day < 25) g.nextDay();
  assert.equal(g.startCrop('xuan', 'thuong', 99), false);
  assert.ok(g.startCrop('xuan', 'thuong', 5));
  assert.equal(g.order('land', 'own'), false);
  assert.equal(g.order('transplant', 'self'), false);
  assert.equal(g.order('harvest', 'machine'), false);
});

test('tự cấy cần mạ đủ tuổi', () => {
  const g = new Game(2);
  while (g.state.day < 25) g.nextDay();
  assert.ok(g.sowNursery('xuan', 'thuong', 5));
  assert.ok(g.startCrop('xuan', 'thuong', 5));
  g.order('land', 'machine');
  g.nextDay();
  assert.equal(g.order('transplant', 'self'), false);
  while (g.state.day < 46) g.nextDay();
  assert.ok(g.order('transplant', 'self'));
});

test('sản phẩm: 100 kg tươi -> 87 kg khô -> 56,6 kg gạo; bán gạo bị giới hạn', () => {
  near(100 * E.market.dryingYield * E.market.millingYield, 56.55, 1e-9);
  const g = new Game(3);
  g.state.stock.dry = 1000;
  near(g.sellRice(500), E.market.riceDemandStart, 1e-9);
  assert.equal(g.sellRice(500), 0);
});

test('phơi thóc xong vào kho với khối lượng khô', () => {
  const g = new Game(4);
  g.state.stock.fresh = 300;
  assert.equal(g.dry(), 300);
  for (let i = 0; i < 25; i++) g.nextDay();
  assert.equal(g.state.drying.length, 0);
  near(g.state.stock.dry, 261, 1e-6);
});

test('giá thóc tươi luôn trong khung', () => {
  const g = new Game(5);
  for (let i = 0; i < 3600; i++) {
    g.nextDay();
    const p = prices(g.state).fresh;
    assert.ok(p >= E.market.freshMin && p <= E.market.freshMax);
  }
});

test('mua được hỗ trợ rồi bán lại không có lời', () => {
  const g = new Game(6);
  g.state.cash = 1e9; g.state.ownSao = 40;
  assert.equal(priceFor('combine', 40), 196e6);
  const before = g.state.cash;
  assert.ok(g.buy('combine')); assert.ok(g.sell('combine'));
  assert.ok(g.state.cash < before);
});

test('trả nợ sớm được tính vào kỳ hạn; lỡ hai vụ thì thua', () => {
  const g = new Game(7);
  Object.assign(g.state, { debt: 10e6, dueBase: 10e6, cash: 5e6 });
  g.repay(4e6); g.state.cash = 0;
  g.closeSeason();
  assert.equal(g.state.missed, 0);
  Object.assign(g.state, { debt: 10e6, dueBase: 10e6, cash: 0 });
  g.closeSeason();
  assert.equal(g.state.over, null);
  g.closeSeason();
  assert.equal(g.state.over.reason, 'no_qua_han');
});

test('cùng seed cho cùng kết quả; lưu rồi tải chạy tiếp y hệt', () => {
  const a = run(BOTS.mo_rong, 42, 1500);
  assert.equal(a.save(), run(BOTS.mo_rong, 42, 1500).save());
  const b = Game.load(run(BOTS.mo_rong, 42, 700).save());
  while (b.state.day < 1500) { BOTS.mo_rong.day(b); b.nextDay(); }
  assert.equal(b.save(), a.save());
});

test('số liệu trong ván luôn hợp lệ', () => {
  for (const bot of Object.values(BOTS)) for (let seed = 1; seed <= 10; seed++) {
    const g = new Game(seed);
    while (g.state.day < 2160 && !g.state.over) {
      bot.day(g); g.nextDay();
      const s = g.state;
      for (const v of [s.cash, s.debt, s.arrears, s.stock.dry, s.stock.fresh, s.laborLeft, s.laborToday]) {
        assert.ok(Number.isFinite(v) && v >= -1e-6, `giá trị sai ${v} ngày ${s.day}`);
      }
    }
  }
});

test('không món nào từ bậc 2 hoàn vốn dưới 1 vụ', () => {
  for (const [id, a] of Object.entries(E.assets)) if (a.tier > 1) for (const n of [5, 30, 65, 100]) {
    const y = estimatePayback(id, n).years;
    assert.ok(y === null || y >= 0.5, `${id} ${n} sào: ${y}`);
  }
});

test('mọi con số trong economy.json có nguồn hợp lệ và độ tin cậy', () => {
  const levels = ['high', 'medium', 'low', 'design'];
  (function walk(x) {
    if (Array.isArray(x) || x === null || typeof x !== 'object') return;
    if ('value' in x) {
      assert.ok(rawEconomy.sources[x.source], JSON.stringify(x));
      assert.ok(levels.includes(x.confidence), JSON.stringify(x));
      return;
    }
    Object.values(x).forEach(walk);
  })(rawEconomy);
});
test('gợi ý việc: đủ các bước từ mở vụ đến gặt, và làm theo thì được mùa', () => {
  const g = new Game(8);
  const seen = new Set();
  while (g.state.day < 180 && !g.state.seasons.length) {
    for (const a of advice(g)) {
      if (a.level !== 'now') continue;
      seen.add(a.action);
      const c = g.state.crop;
      if (a.action === 'start') g.startCrop(openSeason(g.state), 'thuong', 5);
      else if (a.action === 'nursery') g.sowNursery(c.season, c.variety, c.area);
      else if (a.action === 'fertilize') g.order('fertilize', 'self', suggestedDose(c, g.state.day));
      else if (a.action === 'water') g.state.waterTarget = waterAdvice(stageAt(growth(c, g.state.day)));
      else g.order(a.action, ['land', 'harvest'].includes(a.action) ? 'machine' : 'self');
    }
    g.nextDay();
  }
  for (const x of ['start', 'land', 'nursery', 'fertilize', 'transplant', 'water', 'weed', 'harvest']) assert.ok(seen.has(x), x);
  assert.ok(g.state.seasons[0].kgPerSao > 185, String(g.state.seasons[0].kgPerSao));
  assert.ok(g.state.seasons[0].labor > 5);
});

test('dừng giữa chừng rồi đổi cách làm thì chỉ làm phần còn lại', () => {
  const g = new Game(9);
  while (g.state.day < 25) g.nextDay();
  g.startCrop('xuan', 'thuong', 5);
  g.order('land', 'self');
  g.nextDay(); g.nextDay();
  const done = g.state.crop.landDone;
  assert.ok(done > 0 && done < 5);
  assert.ok(g.cancel('land'));
  assert.equal(g.cancel('land'), false);
  assert.ok(g.order('land', 'machine'));
  near(g.state.orders[0].left, 5 - done, 1e-9);
  g.nextDay();
  near(g.state.crop.landDone, 5, 1e-6);
  assert.equal(g.state.crop.phase, 'transplant');
});

test('ruộng cho thuê có sẵn đúng sáng ngày mở vụ', () => {
  const g = new Game(10);
  g.rentLand(10);
  while (g.state.day < E.seasons.mua.open) g.nextDay();
  assert.equal(g.state.rentOffer, E.start.rentOfferPerSeason);
});
test('lượng phân đã bón ghi đúng số kg thực bón, tách với phần cây hút được', () => {
  const g = growing(15); // thuê người 8 sào/ngày nên bón mất 2 ngày
  assert.ok(g.order('fertilize', 'hand', { n: 3.2, p: 18, k: 1.2 }));
  g.nextDay(); g.nextDay();
  const c = g.state.crop;
  near(c.applied.n, 3.2, 1e-9); near(c.applied.p, 18, 1e-9); near(c.applied.k, 1.2, 1e-9);
  assert.deepEqual(c.log.at(-1).dose, { n: 3.2, p: 18, k: 1.2 });
  // Lân bón muộn: vẫn ghi đủ 5 kg, nhưng cây chỉ hút một nửa.
  const before = c.fert.p;
  while (growthOf(g) < 0.2) g.nextDay();
  assert.ok(g.order('fertilize', 'hand', { n: 0, p: 5, k: 0 }));
  g.nextDay(); g.nextDay();
  near(c.applied.p, 23, 1e-9);
  near(c.fert.p - before, 2.5, 1e-9);
});
const growthOf = (g) => growth(g.state.crop, g.state.day);
