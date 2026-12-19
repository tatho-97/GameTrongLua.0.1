import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { harvestFactor, yieldPerSao, explainLoss } from '../src/sim/yield.js';
import { suggestedDose } from '../src/sim/advice.js';
import { EVENTS, TITLES, diaryOf, newTitles, pickEvent, titlesOf } from '../src/story/events.js';
import { FACES } from '../src/ui/format.js';
import { BOTS } from '../tools/bots.mjs';

// Người chơi tự cấy, tự chăm. Mỗi tình huống chọn theo pick(số lựa chọn).
const bot = BOTS.tu_lam ?? Object.values(BOTS).find((b) => /tự/i.test(b.name ?? '')) ?? Object.values(BOTS)[1];
function live(seed, days, pick, see) {
  const g = new Game(seed);
  while (g.state.day < days && !g.state.over) {
    bot.day(g); g.nextDay(); newTitles(g);
    if (g.state.day === 320) g.buy('good_tools');
    const id = pickEvent(g);
    if (!id) continue;
    const e = EVENTS[id], lines = [...e.lines(g)];
    if (e.choices) lines.push(...e.choices[pick(e.choices.length)].act(g, 3));
    e.done?.(g);
    see?.(id, g, lines);
  }
  return g;
}

test('mọi tình huống đều có lúc xảy ra, câu đủ ngắn, người nói có thật', () => {
  const met = new Set();
  for (let seed = 1; seed <= 40; seed += 1) {
    live(seed, 1440, (n) => (n > 1 ? seed % 2 : 0), (id, g, lines) => {
      met.add(id);
      for (const [who, text] of lines) {
        assert.ok(FACES[who], who);
        assert.ok(text.length <= 160 && !/undefined|NaN/.test(text), `${id}: ${text}`);
      }
      for (const k of ['cash', 'laborLeft', 'morale']) assert.ok(Number.isFinite(g.state[k]) && g.state[k] >= 0, `${id}: ${k}`);
    });
  }
  assert.deepEqual(Object.keys(EVENTS).filter((x) => !met.has(x)), []);
});

test('mỗi vụ tối đa 2 tình huống, cách nhau 15 ngày, không lặp trong 2 năm', () => {
  for (let seed = 1; seed <= 20; seed += 1) {
    const log = [];
    live(seed, 1080, () => 0, (id, g) => { if (!EVENTS[id].free) log.push({ id, day: g.state.day, no: g.state.crop ? g.state.cropNo : -g.state.cropNo }); });
    log.forEach((x, i) => {
      if (i) assert.ok(x.day - log[i - 1].day >= 15);
      assert.ok(log.filter((y) => y.no === x.no).length <= 2);
      assert.ok(!log.some((y) => y !== x && y.id === x.id && Math.abs(y.day - x.day) < 720));
    });
  }
});

test('chuyện bựa không làm đổi thời tiết và sâu bệnh của ván', () => {
  const a = new Game(9), b = new Game(9);
  for (let i = 0; i < 300; i += 1) { bot.day(a); a.nextDay(); bot.day(b); b.nextDay(); pickEvent(b); }
  assert.equal(a.state.rng, b.state.rng);
  assert.equal(a.state.weather.rainCm, b.state.weather.rainCm);
});

test('chiếc dép để lại thì vụ sau trồi lên', () => {
  let found = 0;
  for (let seed = 1; seed <= 10; seed += 1) {
    const g = live(seed, 720, (n) => n - 1);
    if (titlesOf(g).includes('doan_tu')) { found += 1; assert.equal(g.state.fun.dep, -1); }
  }
  assert.ok(found >= 5, `chỉ ${found}`);
});

test('tha cho trâu: được phân chuồng, lần bón 2 gợi ý bớt đúng chừng ấy đạm', () => {
  const g = new Game(1);
  g.state.cash = 1e8;
  while (g.state.day < 45) g.nextDay();
  g.startCrop('xuan', 'thuong', 5); g.order('land', 'machine'); g.nextDay(); g.order('transplant', 'machine');
  while (g.state.day < 66) g.nextDay();
  const before = suggestedDose(g.state.crop, g.state.day);
  EVENTS.trau.choices[1].act(g);
  const after = suggestedDose(g.state.crop, g.state.day);
  assert.equal(after.kind, 'top');
  assert.ok(Math.abs(before.n - after.n - 1) < 1e-9);
  assert.equal(g.state.crop.applied.n, 1);
  assert.ok(diaryOf(g, 1).length && titlesOf(g).includes('trau'));
});

test('tự tay làm: cấy khéo bớt tối đa 5% công, gặt khéo bớt rơi vãi 1%, phần mất vẫn cộng đúng', () => {
  const g = new Game(1);
  assert.ok(Math.abs(g.orderLabor({ task: 'transplant', method: 'self', skill: 1 }) - 1.25 * 0.95) < 1e-9);
  assert.equal(g.orderLabor({ task: 'transplant', method: 'self' }), 1.25);
  const crop = { season: 'xuan', variety: 'thuong', transplantDay: 50, seedlingAge: 20, waterLoss: 0, weedLoss: 0, pestLoss: 0, lodging: 0, needMul: 1, fert: { n: 8, p: 18, k: 6 } };
  const y = yieldPerSao(crop, 165, 'self', 1);
  assert.ok(Math.abs(y.factors.harvest - harvestFactor(1, 'self') * 1.01) < 1e-9 && y.factors.harvest < 1);
  assert.ok(Math.abs(Object.values(explainLoss(y)).reduce((a, b) => a + b, 0) - (y.potential - y.kg)) < 1e-6);
});

test('lưu rồi tải lại vẫn giữ danh hiệu; ván cũ chưa có phần này vẫn chạy', () => {
  const g = live(3, 400, () => 0);
  assert.deepEqual(titlesOf(Game.load(g.save())), titlesOf(g));
  const old = JSON.parse(g.save()); delete old.fun;
  const h = Game.load(JSON.stringify(old));
  h.nextDay(); newTitles(h); pickEvent(h);
  assert.ok(titlesOf(h).includes('anh_it'));
  for (const id of titlesOf(g)) assert.ok(TITLES[id]);
});
