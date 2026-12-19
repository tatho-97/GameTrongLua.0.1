import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { E } from '../src/sim/core.js';
import { growth } from '../src/sim/season.js';
import { quote } from '../src/sim/advice.js';
import { SCENES, choicesOf, closeScene, openScene, pickScene, sceneForSheet, storyOf } from '../src/story/story.js';
import { ANSWERS, SIGNS, afterSpray, guess, look } from '../src/story/doctor.js';
import { bulletin } from '../src/story/loa.js';
import { decode, encode, SEEDS } from '../src/story/duel.js';
import { fun } from '../src/story/events.js';
import { FACES } from '../src/ui/format.js';
import { BOTS } from '../tools/bots.mjs';
import { ENDINGS, EXAM, KNOWN, due, known, progress, rank } from '../src/story/ending.js';
import { CRAFTS, FRIENDS, GOALS, VOWS, ask, bond, bonds, canAsk, craft, craftState, helpDung, keepVow, makeVow, tick, visit, vowOf } from '../src/story/deeds.js';
import { suggestedDose } from '../src/sim/advice.js';

// Người chơi chăm chuyện làng: sang chơi đều, giữ lời, dùng nghề.
function neighbourly(g, said) {
  const b = bonds(g), say = (id, lines) => lines && said?.(id, lines);
  const low = Object.keys(b).sort((x, y) => b[x] - b[y])[0];
  say('visit', visit(g, Object.values(b).some((x) => x >= 4) || g.state.day < 400 ? low : Object.keys(b).sort((x, y) => b[y] - b[x])[0]));
  if (vowOf(g)) say('vow', keepVow(g));
  for (const id of Object.keys(CRAFTS)) say(id, craft(g, id));
  if (g.state.day % 720 > 360) for (const k of Object.keys(FRIENDS)) say(k, ask(g, k));
  if (g.state.day > 500) fun(g).right = Math.max(fun(g).right ?? 0, 2); // bot không đoán bệnh
  say('dung', helpDung(g));
}

// Chơi truyện tự động: pick(số lựa chọn, id) chọn phương án.
function run(g, id, pick, see, chain = false) {
  const e = SCENES[id];
  openScene(g, id, chain);
  const lines = [...e.lines(g)], list = choicesOf(e, g);
  let next = e.next;
  assert.ok(lines.length >= 1 && lines.length <= 8, `${id}: ${lines.length} câu`);
  if (list) {
    assert.ok(list.length >= 2, `${id}: chỉ còn ${list.length} lựa chọn`);
    for (const c of list) assert.ok(c.label && (typeof c.cost === 'function' ? c.cost(g) : c.cost ?? id.startsWith('do_')), id);
    const c = list[pick(list.length, id)], after = c.act(g);
    assert.ok(after.length, id);
    lines.push(...after); next = c.next ?? next;
  }
  e.done?.(g); closeScene(g);
  see?.(id, lines);
  if (next) run(g, next, pick, see, true);
}
function live(bot, seed, years, pick, see, deeds = false) {
  const g = new Game(seed);
  run(g, 've_lang', pick, see);
  while (g.state.day < years * 360 && !g.state.over) {
    bot.day(g);
    g.nextDay();
    tick(g);
    if (deeds) neighbourly(g, see);
    const id = pickScene(g) ?? sceneForSheet('stock', g);
    if (id) run(g, id, pick, see);
  }
  return g;
}
// Làm đủ mọi việc, chỉ quên nước.
const DRY = { day(g) { BOTS.tu_lam.day(g); g.state.waterTarget = null; } };
const stay = (n, id, seed) => (id === 'o_hay_di' ? 0 : seed % n);

test('mọi cảnh truyện đều tới được, câu đủ ngắn, người nói có thật, ván vẫn hợp lệ', () => {
  const met = new Set(), kets = new Set();
  for (let seed = 1; seed <= 24; seed += 1) {
    const bot = seed === 20 ? BOTS.bo_be : seed === 22 ? DRY : seed % 2 ? BOTS.mo_rong : BOTS.tu_lam;
    const g = new Game(seed);
    if (seed === 4) g.state.cash = 3e6;
    const play = live(bot, seed, 13, (n, id) => (seed === 6 && id === 'o_hay_di' ? 1 : stay(n, id, seed + (seed >> 3))), (id, lines) => {
      met.add(id);
      for (const [who, text] of lines) { assert.ok(FACES[who], who); assert.ok(text.length <= 190 && !/undefined|NaN/.test(text), `${id}: ${text}`); }
    }, seed % 4 < 2);
    const s = play.state;
    for (const k of ['cash', 'debt', 'laborLeft', 'morale', 'ownSao', 'rentedSao', 'riceDemand']) assert.ok(Number.isFinite(s[k]) && s[k] >= 0, `${seed} ${k}=${s[k]}`);
    if (s.over) kets.add(s.over.reason); else if (storyOf(play).flags.ket) kets.add(storyOf(play).flags.ket);
  }
  const missing = Object.keys(SCENES).filter((x) => !met.has(x) && !['co_hanh', 'lua_non'].includes(x));
  assert.deepEqual(missing, []);
  assert.deepEqual([...kets].sort(), ['Cánh đồng', 'Một chân trong một chân ngoài', 've_pho'].sort());
});

test('chuyện làng: hứa, tình làng, nghề của bố đúng số', () => {
  const g = new Game(9), m0 = () => g.state.morale;
  storyOf(g).pages = [1, 5, 6, 3];
  let m = m0(); makeVow(g, 'dieu'); const labor = g.state.laborLeft;
  assert.ok(keepVow(g)); assert.equal(g.state.laborLeft, labor - VOWS.dieu.labor); assert.equal(m0(), m + 6); assert.equal(vowOf(g), null);
  m = m0(); makeVow(g, 'hop'); g.state.day += VOWS.hop.days; assert.equal(tick(g).lines, null);
  g.state.day += 1; assert.ok(tick(g).lines); assert.ok(m0() <= m - 4 && vowOf(g) === null);
  assert.ok(visit(g, 'hanh') && bonds(g).hanh === 2); assert.equal(visit(g, 'hanh'), null); // một tháng một lần
  g.state.stock.fresh = 1500; assert.equal(canAsk(g, 'hanh'), false); bond(g, 'hanh', 1);
  assert.ok(ask(g, 'hanh')); assert.equal(g.state.stock.fresh, 500); assert.equal(bonds(g).hanh, 2);
  bond(g, 'hanh', 9); assert.equal(bonds(g).hanh, 5); assert.equal(ask(g, 'hanh'), null); // một vụ một lần
  while (g.state.day < 45) g.nextDay();
  assert.equal(craftState(g, 'soil'), 'wait'); assert.equal(craftState(g, 'prop'), 'wait');
  g.state.cash = 1e8; g.startCrop('xuan', 'thuong', 5);
  bond(g, 'bay', 5); assert.ok(ask(g, 'bay') && g.state.crop.landDone === 1);
  g.state.crop.needMul = 1.25; assert.ok(craft(g, 'soil') && craft(g, 'sparse') && craft(g, 'bund'));
  assert.equal(craft(g, 'soil'), null);
  assert.ok(Math.abs(suggestedDose(g.state.crop, g.state.day).p - E.inputs.need.p * 1.25) < 0.1);
  g.state.crop.applied.n = 99; assert.equal(suggestedDose(g.state.crop, g.state.day).n, 0);
  g.state.crop.lodging = 0.5; assert.ok(craft(g, 'prop') && Math.abs(g.state.crop.lodging - 0.3) < 1e-9);
  const self = g.laborPerSao('harvest', 'self'); storyOf(g).keep = ['harvest'];
  assert.ok(Math.abs(g.laborPerSao('harvest', 'self') - self * 0.95) < 1e-9);
  assert.deepEqual(tick(Game.duel(5, 'xuan')), { done: [], lines: null });
  assert.equal(new Set(Object.values(GOALS).flat().map(([id]) => id)).size, Object.values(GOALS).flat().length);
});

test('chăm chuyện làng không biến thành máy in tiền', () => {
  let a = 0, b = 0;
  for (let seed = 1; seed <= 20; seed += 1) for (const d of [false, true]) {
    const x = live(BOTS.tu_lam, seed * 17, 5, (n, id) => stay(n, id, seed), null, d).netWorth();
    if (d) a += x; else b += x;
  }
  console.log('tài sản sau 5 năm, triệu: thường', Math.round(b / 2e7), 'chăm chuyện làng', Math.round(a / 2e7));
  assert.ok(Math.abs(a - b) / 20 < 2.5e7);
});

test('ba kết: bỏ bê thì chưa tốt, quên một khâu thì cấy tốt, làm đủ thì nắm vững; chỉ lên không xuống', () => {
  const end = (bot, seed) => { const g = new Game(seed); while (g.state.seasons.length < EXAM && !g.state.over) { assert.ok(![1, 2, 3].some((r) => due(g, r))); bot.day(g); g.nextDay(); } return g; };
  const count = (bot) => { const n = { 1: 0, 2: 0, 3: 0 }; for (let i = 1; i <= 30; i += 1) n[rank(end(bot, i * 13))] += 1; return n; };
  const bad = count(BOTS.bo_be), dry = count(DRY), good = count(BOTS.tu_lam);
  console.log('kết 1/2/3: bỏ bê', bad, 'quên nước', dry, 'đủ khâu', good);
  assert.equal(bad[1], 30); assert.ok(dry[2] >= 27); assert.ok(good[3] >= 24 && good[1] === 0);
  const g = end(BOTS.tu_lam, 13), r = rank(g);
  assert.ok(due(g, r)); storyOf(g).rank = 3; assert.ok(![1, 2, 3].some((x) => due(g, x)));
  assert.ok(known(g) <= 6 && Object.values(progress(g)).every((x) => x <= EXAM) && KNOWN <= EXAM && ENDINGS[r]);
  const intro = SCENES.ve_lang.lines(g).map((x) => x[1]).join(' ');
  for (const x of ['cấy chưa tốt', 'cấy tốt', 'nắm vững quy trình']) assert.ok(intro.includes(x));
  assert.ok(SCENES.cham_3.lines(g).some((x) => x[1].includes('Chúc mừng')));
});

test('cô Hạnh mua thóc và bán lúa non: tiền, thóc đúng số', () => {
  const g = new Game(1);
  g.state.stock.fresh = 500; g.state.day = 170;
  assert.equal(sceneForSheet('stock', g), 'co_hanh');
  const before = g.state.cash, full = 500 * 7500;
  SCENES.co_hanh.choices[0].act(g);
  assert.equal(g.state.stock.fresh, 0);
  assert.ok(Math.abs(g.state.cash - before - (full - 500 * 300)) < 500 * 400); // giá dao động quanh 7.500
  g.state.cash = 1e6; g.state.crop = { harvested: 5, harvestKg: 900, area: 5, applied: {}, methods: {} };
  SCENES.lua_non.choices[0].act(g);
  assert.ok(g.state.cash >= 4.25e6 && g.state.owedGrain === 500);
  g.state.stock.fresh = 900; g.finishCrop(false);
  assert.equal(g.state.stock.fresh, 400);
  assert.equal(g.state.owedGrain, 0);
});

test('theo truyện thì nhà 5 sào không vỡ nợ hàng loạt', () => {
  let lost = 0;
  const N = 60;
  for (let seed = 1; seed <= N; seed += 1) if (live(BOTS.tu_lam, seed * 31, 10, (n, id) => stay(n, id, seed)).state.over) lost += 1;
  assert.ok(lost / N < 0.1, `thua ${lost}/${N}`);
});

test('đoán bệnh: đúng thì hết, sai thì mất tiền mà bệnh còn, không cần phun thì không phải phun', () => {
  const g = new Game(5);
  g.state.cash = 1e8;
  while (g.state.day < 45) g.nextDay();
  g.startCrop('xuan', 'thuong', 5); g.order('land', 'machine'); g.nextDay(); g.order('transplant', 'machine'); g.nextDay();
  const c = g.state.crop;
  c.pests = [{ id: 'dao_on', severity: 0.2 }];
  look(g);
  assert.equal(c.puzzle.id, 'dao_on');
  assert.ok(guess(g, 'ray_nau').spray);
  const cash = g.state.cash;
  assert.ok(g.order('spray', 'hand', null, 0, 'ray_nau')); g.nextDay();
  assert.ok(g.state.cash < cash && c.pests[0].severity >= 0.2);
  assert.ok(afterSpray(g).length && c.puzzle.tried.includes('ray_nau'));
  g.order('spray', 'hand', null, 0, 'dao_on'); g.nextDay();
  assert.ok(c.pests[0].severity < 0.06 && afterSpray(g).length);
  assert.equal(c.puzzle, null);
  assert.equal(fun(g).right, 1);
  c.puzzle = { id: 'thien_dich', tries: 0, tried: [], wait: 0 };
  assert.ok(guess(g, 'khong_sao').lines && c.puzzle === null);
  for (const x of Object.values(SIGNS)) assert.ok(!x.answer || ANSWERS[x.answer]);
});

test('mã thách đấu: mã đi về đúng, hai cách chơi vẫn cùng thời tiết, giá, đất', () => {
  for (const seed of [0, 1, 12345, SEEDS - 1]) {
    assert.deepEqual(decode(encode(seed, 'mua')), { seed, season: 'mua', rival: null });
  }
  assert.deepEqual(decode(encode(77, 'xuan', { kgPerSao: 207.4, profitPerSao: -735400 }).toLowerCase()).rival, { kg: 207, profit: -735000 });
  assert.equal(decode('XABC'), null); assert.equal(decode('Z11111'), null);
  for (const season of ['xuan', 'mua']) {
    const a = Game.duel(4242, season), b = Game.duel(4242, season), log = [[], []];
    for (let i = 0; i < 185; i += 1) [[a, BOTS.tu_lam], [b, BOTS.bo_be]].forEach(([g, bot], k) => {
      bot.day(g); g.nextDay();
      log[k].push([g.state.weather.rainCm, g.state.weather.storm, g.state.weather.canal, g.state.priceNoise]);
    });
    assert.deepEqual(log[0], log[1]);
    assert.ok(a.state.seasons[0].kgPerSao > b.state.seasons[0].kgPerSao * 1.3);
  }
});

test('vịt: thả đúng lúc thì bớt cỏ, quên lùa lên thì mất thóc, phun thuốc thì tự nhốt, bán được', () => {
  const start = (ducks) => {
    const g = new Game(8);
    while (g.state.day < 45) g.nextDay();
    g.startCrop('xuan', 'thuong', 5); g.order('land', 'machine'); g.nextDay(); g.order('transplant', 'machine');
    if (ducks) g.buyDucks();
    assert.equal(g.herdDucks(true), false); // chưa bén rễ
    while (g.state.day < 62) g.nextDay();
    if (ducks) assert.ok(g.herdDucks(true));
    return g;
  };
  const a = start(true), b = start(false);
  while (growth(a.state.crop, a.state.day) < 0.4) { a.nextDay(); b.nextDay(); }
  assert.ok(a.state.crop.weed < b.state.crop.weed);
  assert.equal(a.state.rng, b.state.rng);
  while (growth(a.state.crop, a.state.day) < 0.75) a.nextDay();
  assert.ok(a.state.crop.animalLoss > 0.02);
  a.order('spray', 'hand'); assert.equal(a.state.ducks.in, false);
  assert.ok(a.sellDucks() > 1.5e6 && a.state.ducks === null);
});

test('đổi công: giúp trước, gọi sau, không sinh thêm công; trâu cày không mất tiền', () => {
  const g = new Game(2);
  g.state.cash = 1e8;
  while (g.state.day < 35) g.nextDay();
  const had = g.state.laborLeft;
  assert.ok(g.lendDay('bay') && g.lendDay('bay'));
  assert.equal(g.callHelp('bay'), 0); // chưa có việc tự làm
  g.startCrop('xuan', 'thuong', 5); g.order('land', 'self');
  assert.equal(g.callHelp('bay'), 2);
  assert.ok(Math.abs(g.state.laborLeft - had) < 1e-9);
  g.nextDay();
  assert.ok(g.state.crop.landDone >= 3 / 2.5 - 1e-9); // một người nhà, hai người giúp
  g.cancel('land');
  g.buyBuffalo('Wi-Fi'); assert.equal(g.order('land', 'buffalo'), false);
  g.state.buffalo.day -= E.buffalo.growDays;
  const q = quote(g, 'land', 'buffalo');
  assert.ok(q.cash === 0 && q.labor > 0 && g.order('land', 'buffalo'));
  while (g.state.crop.phase === 'land') g.nextDay();
  assert.ok(g.state.crop.manureN > 0 && g.sellBuffalo() > 0);
});

test('loa phường đọc đúng lịch nước mương', () => {
  const g = new Game(3);
  for (let w = 0; w < 30; w += 1) {
    while (g.state.day % 7 || !g.state.day) g.nextDay();
    const said = bulletin(g), plan = [...g.state.canalPlan];
    assert.ok(said.length < 170 && !/undefined|NaN/.test(said));
    for (const x of plan) { g.nextDay(); assert.equal(g.state.weather.canal, x); }
  }
});
