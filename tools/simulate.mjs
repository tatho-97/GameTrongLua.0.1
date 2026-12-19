// node tools/simulate.mjs [số ván] [số năm]
import { Game } from '../src/sim/game.js';
import { E } from '../src/sim/core.js';
import { estimatePayback } from '../src/sim/assets.js';
import { expectedYearlySpend } from '../src/sim/household.js';
import { BOTS } from './bots.mjs';

const runs = Number(process.argv[2] ?? 1000);
const years = Number(process.argv[3] ?? 10);
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const pct = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))];
const M = (x) => (x / 1e6).toFixed(1);
const goal = expectedYearlySpend();

export function play(bot, seed, nYears) {
  const g = new Game(seed);
  const worth = [g.netWorth()];
  while (g.state.day < nYears * 360 && !g.state.over) {
    bot.day(g);
    g.nextDay();
    if (g.state.day % 360 === 0) worth.push(g.netWorth());
  }
  return { g, worth };
}

const result = {};
for (const [id, bot] of Object.entries(BOTS)) {
  const r = { xuan: [], mua: [], pX: [], pM: [], failed: 0, seasons: 0, gain: [], year1: [], lost3: 0, lost: 0, reach: [], farm: [], end: [], area: [], loss: {} };
  for (let i = 1; i <= runs; i++) {
    const { g, worth } = play(bot, i * 7919, years);
    const s = g.state;
    for (const x of s.seasons) {
      r.seasons++;
      if (x.failed) { r.failed++; continue; }
      (x.season === 'xuan' ? r.xuan : r.mua).push(x.kgPerSao);
      (x.season === 'xuan' ? r.pX : r.pM).push(x.profitPerSao);
      for (const [k, v] of Object.entries(x.breakdown.loss)) r.loss[k] = (r.loss[k] ?? 0) + v;
    }
    if (worth.length > 1) r.year1.push(worth[1] - worth[0]);
    r.gain.push((g.netWorth() - worth[0]) / (s.day / 360));
    if (s.over) { r.lost++; if (s.over.day < 1080) r.lost3++; }
    let y = 0;
    while (y < years && g.farmNet(y) < goal) y++;
    r.reach.push(y < years ? y + 1 : Infinity);
    r.farm.push(g.farmNet(years - 1));
    r.end.push(worth.at(-1));
    r.area.push(g.totalSao);
  }
  result[id] = r;
  console.log(`\n== ${bot.name} (${runs} ván x ${years} năm)`);
  console.log(`  Năng suất kg/sào: xuân ${mean(r.xuan).toFixed(0)} (10-90%: ${pct(r.xuan, 0.1).toFixed(0)}-${pct(r.xuan, 0.9).toFixed(0)}), mùa ${mean(r.mua).toFixed(0)} (${pct(r.mua, 0.1).toFixed(0)}-${pct(r.mua, 0.9).toFixed(0)}); vụ hỏng ${r.failed}/${r.seasons}`);
  console.log(`  Lãi nghìn đ/sào: xuân ${(mean(r.pX) / 1e3).toFixed(0)}, mùa ${(mean(r.pM) / 1e3).toFixed(0)}`);
  console.log(`  Mất kg/sào: ${Object.entries(r.loss).map(([k, v]) => `${k} ${(v / (r.xuan.length + r.mua.length)).toFixed(1)}`).join(', ')}`);
  console.log(`  Tài sản ròng tăng: năm đầu ${M(mean(r.year1))} tr; TB ${M(mean(r.gain))} tr/năm (10-90%: ${M(pct(r.gain, 0.1))}..${M(pct(r.gain, 0.9))})`);
  console.log(`  Thua: ${((100 * r.lost3) / runs).toFixed(1)}% trong 3 năm, ${((100 * r.lost) / runs).toFixed(1)}% cả ván`);
  const ok = r.reach.filter(Number.isFinite);
  console.log(`  Sống bằng nghề nông (≥${M(goal)} tr/năm): ${((100 * ok.length) / runs).toFixed(0)}% ván, năm trung vị ${pct(r.reach, 0.5)}; nông nghiệp năm cuối ${M(mean(r.farm))} tr; diện tích cuối ${mean(r.area).toFixed(0)} sào`);
}

console.log('\n== Hoàn vốn ước tính (năm) theo diện tích 5 / 30 / 100 sào');
let fastest = Infinity;
for (const [id, a] of Object.entries(E.assets)) {
  const p = [5, 30, 100].map((n) => estimatePayback(id, n));
  if (a.tier > 1) for (const x of p) if (x.years) fastest = Math.min(fastest, x.years);
  console.log(`  ${a.name}: ${p.map((x) => (x.years ? x.years.toFixed(1) : '-')).join(' / ')}`);
}

const good = result.tu_lam;
const avg = (r) => (mean(r.xuan) + mean(r.mua)) / 2;
const checks = [
  ['Thuê hết: trung bình lỗ mỗi sào', mean([mean(result.thue_het.pX), mean(result.thue_het.pM)]) < 0],
  ['Tự làm: dư 5-12 triệu/năm', mean(good.gain) >= 5e6 && mean(good.gain) <= 12e6],
  ['Tự làm: dưới 10% ván thua trong 3 năm', good.lost3 / runs < 0.1],
  ['Mở rộng: trung vị đạt mục tiêu ở năm 6-10', pct(result.mo_rong.reach, 0.5) >= 6 && pct(result.mo_rong.reach, 0.5) <= 10],
  ['Bỏ bê: năng suất dưới 60% mức tự làm', avg(result.bo_be) < 0.6 * avg(good)],
  ['Không món nào từ bậc 2 hoàn vốn dưới 1 vụ', fastest >= 0.5],
];
console.log('\n== Mục tiêu cân bằng');
for (const [name, ok] of checks) console.log(`  ${ok ? 'ĐẠT ' : 'TRƯỢT'} ${name}`);
process.exitCode = checks.every(([, ok]) => ok) ? 0 : 1;
