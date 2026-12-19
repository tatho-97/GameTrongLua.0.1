import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { E } from '../src/sim/core.js';
import { suggestedDose } from '../src/sim/advice.js';
import { GROUPS, LESSONS, lessonForDay, lessonForSheet, lessonsNow } from '../src/ui/guide.js';
import { num } from '../src/ui/format.js';
import { BOTS } from '../tools/bots.mjs';

const SHEETS = ['start', 'land', 'nursery', 'transplant', 'fertilize', 'water', 'weed', 'spray', 'harvest', 'stock', 'report', 'home', 'shop', 'book', 'field', 'guide', 'over'];
const bot = Object.values(BOTS).find((x) => typeof x.day === 'function');
const check = (g) => {
  for (const [id, l] of Object.entries(LESSONS)) {
    const lines = l.lines(g);
    assert.ok(lines.length >= 3, `${id} quá ngắn`);
    for (const x of lines) {
      assert.ok(!/undefined|NaN|null|\[object/.test(x), `${id}: ${x}`);
      assert.ok(x.replace(/<[^>]+>/g, '').length <= 260, `${id}: câu dài ${x.length}: ${x}`);
    }
  }
};

test('mọi bài đọc được ở mọi lúc trong năm, câu không quá dài', () => {
  const g = new Game(7);
  for (const l of Object.values(LESSONS)) assert.ok(GROUPS[l.group]);
  check(g);
  while (g.state.day < 720 && !g.state.over) { bot.day(g); g.nextDay(); if (g.state.day % 5 === 0) check(g); }
});

test('chơi hai năm thì bài nào cũng có lúc tới', () => {
  const met = new Set(['mo_dau']);
  for (let seed = 1; seed <= 6; seed += 1) {
    const g = new Game(seed);
    while (g.state.day < 720 && !g.state.over) {
      bot.day(g); // xem sau khi bot ra lệnh: lúc đó vụ đã mở mà đất chưa cày
      for (const id of [...SHEETS.map((n) => lessonForSheet(n, g)), lessonForDay(g), ...lessonsNow(g)]) {
        if (id) { assert.ok(LESSONS[id], id); met.add(id); }
      }
      g.nextDay();
    }
  }
  assert.deepEqual(Object.keys(LESSONS).filter((id) => !met.has(id)), []);
});

test('lượng phân bác nói khớp với mức bảng bón phân gợi ý', () => {
  const g = new Game(1);
  while (g.state.day < E.seasons.xuan.open) g.nextDay();
  g.startCrop('xuan', 'thuong', 5);
  g.state.crop.phase = 'transplant';
  const d = suggestedDose(g.state.crop, g.state.day);
  assert.ok(LESSONS.bon_lot.lines(g).some((x) => x.includes(`đạm ${num(d.n)} kg, lân ${num(d.p)} kg, kali ${num(d.k)} kg</b> một sào`)));
});
