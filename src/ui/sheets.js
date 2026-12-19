// Nội dung các bảng kéo lên. Mỗi hàm nhận ui, trả về { title, html, on } với on là các hành động data-do.
// Quy ước: số liệu luôn hiện; lời giải thích nằm trong class "note", chỉ hiện khi bấm nút "?".
import { E } from '../sim/core.js';
import { PESTS, growth, stageAt } from '../sim/season.js';
import { FACTOR_NAMES } from '../sim/yield.js';
import { riceNeedKg } from '../sim/household.js';
import { estimatePayback, priceFor, resaleValue } from '../sim/assets.js';
import { offSeason, prices } from '../sim/market.js';
import { openSeason, quote, suggestedDose, visiblePests, waterAdvice, daysToNextSeason } from '../sim/advice.js';
import { TITLES, award, diaryOf, titlesOf } from '../story/events.js';
import { CHAPTERS, PAGES, storyOf } from '../story/story.js';
import { ASK_AT, BOND, CRAFTS, DUNG_DAYS, DUNG_HELP, FRIENDS, GOALS, KEEP, TOP, VOWS, ask, bonds, canAsk, canHelpDung, canVisit, craft, craftState, goalsDone, helpDung, keepVow, visit, vowOf } from '../story/deeds.js';
import { ENDINGS, EXAM, KNOWN, STEPS, progress, stepsOf, weakest } from '../story/ending.js';
import { ANSWERS, SIGNS, guess } from '../story/doctor.js';
import { SEEDS, decode, encode } from '../story/duel.js';
import { drawCard, shareCard } from './share.js';
import { SWAP_MAX } from '../sim/hands.js';
import { GROUPS, LESSONS, lessonsNow } from './guide.js';
import { dayMonth, icon, kg, num, seasonName, signed, vnd } from './format.js';

const VARIETY = { thuong: 'Giống thường', thom: 'Giống thơm' };
const CAT = {
  wage: 'Lương vợ/chồng', oddJob: 'Đi làm thuê', sellFresh: 'Bán thóc tươi', sellDry: 'Bán thóc khô', sellRice: 'Bán gạo', bran: 'Bán cám', gift: 'Đền bù, quà', animals: 'Bán vịt, trâu', animalBuy: 'Mua vịt, nghé', animalFeed: 'Thức ăn vịt, trâu', lend: 'Cho vay, trả lại', land: 'Nhượng ruộng', gadget: 'Mua linh tinh', service: 'Cho thuê máy', ownRice: 'Gạo nhà ăn (quy tiền)',
  food: 'Ăn uống', rice: 'Mua gạo', utilities: 'Điện, nước, gas', transport: 'Xăng xe', education: 'Học cho 2 con', medical: 'Khám chữa bệnh', ceremony: 'Hiếu hỉ', tet: 'Tết', clothesHome: 'Quần áo, sửa nhà',
  interest: 'Lãi vay', repair: 'Sửa máy', seed: 'Giống', fertilizer: 'Phân bón', pesticide: 'Thuốc trừ sâu bệnh', waterFee: 'Phí nước', rent: 'Thuê ruộng', hire: 'Thuê người, máy', fuel: 'Dầu máy, mạ khay', milling: 'Xay xát', capex: 'Mua máy, dụng cụ',
};
const METHOD = {
  land: { self: ['hoe', 'Tự làm'], machine: ['tractor', 'Thuê máy cày'], own: ['tractor', 'Dùng máy nhà'], buffalo: ['buffalo', 'Trâu nhà cày'] },
  transplant: { self: ['bundle', 'Tự cấy'], hand: ['yoke', 'Thuê người'], machine: ['transplanter', 'Thuê máy cấy, có sẵn mạ'], own: ['transplanter', 'Dùng máy nhà'] },
  harvest: { self: ['sickle', 'Tự gặt'], machine: ['combine', 'Thuê máy gặt'], own: ['combine', 'Dùng máy nhà'] },
  weed: { self: ['weeder', 'Tự làm'], hand: ['yoke', 'Thuê người'] },
  spray: { self: ['sprayer', 'Tự phun'], hand: ['yoke', 'Thuê người'] },
};
export const TASK = { land: 'Làm đất', transplant: 'Cấy lúa', harvest: 'Gặt lúa', weed: 'Làm cỏ', spray: 'Phun thuốc', fertilize: 'Bón phân' };
const FERT = { n: ['urea', 'Đạm', 'tốt lá'], p: ['phosphate', 'Lân', 'tốt rễ'], k: ['potash', 'Kali', 'chắc hạt'] };

const rows = (o) => Object.entries(o).filter(([, v]) => v >= 500).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<dt>${CAT[k] ?? k}</dt><dd>${vnd(v)}</dd>`).join('');
const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const fig = (b, s, cls = '') => `<div><b class="${cls}">${b}</b><span>${s}</span></div>`;
const tags = (list, cls = '') => `<span class="tags ${cls}">${list.filter(Boolean).map((t) => `<i>${t}</i>`).join('')}</span>`;
const stepper = (id, label, sub, val) => `<div class="step"><span>${label}<small>${sub}</small></span><button data-do="dec" data-k="${id}" aria-label="Bớt ${label}">−</button><output>${val}</output><button data-do="inc" data-k="${id}" aria-label="Thêm ${label}">+</button></div>`;
const applied = (c) => c.applied ?? c.fert;

// Ba chỉ số của ruộng: [số đo, nhận xét, có đáng lo không]
export function meters(c, day) {
  const [lo, hi] = stageAt(growth(c, day)).water;
  const worst = Math.max(0, ...visiblePests(c).map((p) => p.severity));
  return {
    water: [`${num(c.water)} cm`, ...(c.water < lo - 1 ? ['thiếu', true] : c.water > hi + 1 ? ['thừa', true] : ['đủ', false])],
    weed: [`${Math.round(c.weed * 100)}%`, ...(c.weed > 0.35 ? ['nhiều', true] : ['ít', false])],
    pest: c.puzzle ? ['?', 'có gì lạ', true] : [`${Math.round(worst * 100)}%`, ...(worst ? ['phải phun', true] : ['không có', false])],
  };
}

// Bảng phân bón: đã bón, lần này (nếu có), cả vụ cần. Đơn vị kg/sào.
function fertTable(c, now) {
  const a = applied(c);
  return `<table class="fert"><thead><tr><th>kg/sào</th><th>Đã bón</th>${now ? '<th>Lần này</th>' : ''}<th>${c.crafts?.soil ? 'Ruộng này cần' : 'Cần cả vụ'}</th></tr></thead><tbody>${Object.entries(FERT).map(([x, [i, n, d]]) => {
    const sum = a[x] + (now ? now[x] : 0), need = { [x]: E.inputs.need[x] * (c.crafts?.soil ? c.needMul : 1) };
    return `<tr><th>${icon(i)}<span>${n}<small>${d}</small></span></th><td>${num(a[x])}</td>${now ? `<td><b>${num(now[x])}</b></td>` : ''}<td class="${sum > need[x] * 1.15 ? 'bad' : sum >= need[x] * 0.95 ? 'good' : ''}">${num(need[x])}</td></tr>`;
  }).join('')}</tbody></table>`;
}
function fertLog(c) {
  const list = c.log.filter((x) => x.dose);
  return list.length ? `<h3>Các lần đã bón</h3><dl>${list.map((x) => `<dt>Ngày ${dayMonth(x.day)}${x.task === 'manure' ? ', phân chuồng' : ''}</dt><dd>${Object.entries(FERT).filter(([k]) => x.dose[k] > 0).map(([k, [, n]]) => `${n} ${num(x.dose[k])}`).join(', ')}</dd>`).join('')}</dl><p class="say">kg mỗi sào</p>` : '';
}

// Nhận xét sau màn tự tay làm, kèm đúng phần lợi được.
function handmade(kind, x, labor) {
  const gain = kind === 'cay' ? `Đỡ được ${num(labor * 0.05 * x)} ngày công` : `Bớt rơi vãi ${num(x)}%`;
  const say = kind === 'cay'
    ? (x > 0.85 ? [['dien', 'Thẳng như kẻ chỉ! Ai dạy mà khéo thế?'], ['lam', 'Dạ, bác ạ.']]
      : x > 0.5 ? [['dien', 'Được đấy, hàng nào ra hàng nấy.']]
        : [['lam', 'Không phải lỗi đâu bác, tính năng đấy.'], ['dien', 'Thế mai cháu làm cỏ bằng tính năng nhé.']])
    : (x > 0.95 ? [['dien', 'Sạch bong! Chim sẻ ra đây chắc khóc.']]
      : x > 0.6 ? [['dien', 'Còn sót mấy khóm, quay lại cắt nốt là xong.']]
        : [['lam', 'Cháu để phần cho chim ạ.'], ['dien', 'Chim nó cảm ơn. Cơm nhà cháu thì không.']]);
  const [who, text] = say.at(-1);
  return [...say.slice(0, -1), [who, `${text} <b>${gain}.</b>`]];
}

// Sáu khâu bác Điền chấm: ô vuông là số vụ đã làm đúng.
const pips = (x, top) => `<span class="pips" role="img" aria-label="${x} trên ${top}">${Array.from({ length: top }, (_, i) => `<i class="${i < x ? 'on' : ''}"></i>`).join('')}</span>`;
const stepList = (g) => `<ul class="goals steps">${Object.entries(progress(g)).map(([k, n]) => `<li class="${n >= KNOWN ? 'ok' : ''}">${STEPS[k][0]}${pips(Math.min(n, KNOWN), KNOWN)}</li>`).join('')}</ul>`;

export const SHEETS = {
  ending(ui) {
    const g = ui.game, s = g.state, r = storyOf(g).rank ?? 1, e = ENDINGS[r], ok = s.seasons.filter((x) => !x.failed), w = weakest(g);
    const sum = s.seasons.reduce((a, x) => a + x.value - x.cost, 0);
    return {
      title: `Kết ${r}/3`,
      html: `<div class="result end${r}">${icon(e.icon)}<span>${r === 3 ? 'Chúc mừng!' : 'Bác Điền chấm'}</span><b>${e.name}</b></div>
        ${stepList(g)}
        <dl><dt>Đã làm</dt><dd>${s.seasons.length} vụ</dd><dt>Trung bình</dt><dd>${num(ok.length ? ok.reduce((a, x) => a + x.kgPerSao, 0) / ok.length : 0)} kg/sào</dd><dt>Vụ tốt nhất</dt><dd>${num(Math.max(0, ...ok.map((x) => x.kgPerSao)))} kg/sào</dd><dt>${sum < 0 ? 'Lỗ' : 'Lãi'} cả ${s.seasons.length} vụ</dt><dd class="${sum < 0 ? 'bad' : 'good'}">${vnd(Math.abs(sum))}</dd></dl>
        ${w ? `<p class="say"><b>${w[0]}:</b> ${w[2]}</p>` : ''}
        <button class="btn wide" data-do="on">${r === 3 ? 'Chơi tiếp' : 'Chơi tiếp để lên kết cao hơn'}</button><button class="btn alt wide" data-do="share">Ảnh khoe bạn bè</button>
        <p class="note">Mỗi khâu làm đúng ${KNOWN} vụ là nắm được. Nắm 3 khâu thì cấy tốt, đủ 6 khâu thì nắm vững. Kết đã đạt thì không bị hạ. Lúa đổ vì bão không tính. Truyện vẫn còn tiếp sau kết này.</p>`,
      on: { on: () => ui.close(), share: () => ui.open('share', s.seasons.length - 1) },
    };
  },

  start(ui) {
    const g = ui.game, s = g.state;
    const id = openSeason(s);
    if (!id || s.crop) return SHEETS.field(ui);
    const f = (ui.form.start ??= { variety: 'thuong', area: g.totalSao });
    const max = Math.min(E.start.maxSao, g.totalSao + s.rentOffer);
    f.area = Math.min(Math.max(1, f.area), max);
    const rented = Math.max(0, f.area - s.ownSao);
    const best = E.seasons[id].potential;
    const V = { thuong: ['rice', [`Tối đa ${best} kg/sào`, 'Ít bệnh']], thom: ['bowl', [`Tối đa ${Math.round(best * E.varieties.thom.yieldMul)} kg/sào`, `Giá +${vnd(E.varieties.thom.priceAdd)}/kg`, 'Dễ bệnh']] };
    return {
      title: seasonName(id),
      html: `${Object.entries(V).map(([k, [ic, t]]) => `<button class="opt" data-do="variety" data-k="${k}" aria-pressed="${f.variety === k}">${icon(ic)}<span><b>${VARIETY[k]}</b>${tags(t)}</span></button>`).join('')}
        ${stepper('area', 'Ruộng', rented ? `thuê ${rented} sào, ${vnd(rented * E.inputs.rent)}` : 'ruộng nhà', `${f.area} sào`)}
        <p class="note">1 sào = 360 m². Chăm khá thường được khoảng ${id === 'xuan' ? 195 : 160} kg thóc tươi mỗi sào. Quá ${s.ownSao} sào là ruộng thuê, trả ${vnd(E.inputs.rent)} mỗi sào. Thuê ruộng mà thuê nốt mọi việc thì thường lỗ.</p>
        <button class="btn wide" data-do="go">Bắt đầu</button>`,
      on: {
        variety: (k) => { f.variety = k; },
        inc: () => { f.area += f.area >= 20 ? 5 : 1; },
        dec: () => { f.area -= f.area > 20 ? 5 : 1; },
        go: () => {
          const extra = f.area - g.totalSao;
          if (extra > 0) g.rentLand(extra);
          if (extra < 0 && s.rentedSao) g.returnLand(Math.min(s.rentedSao, -extra));
          if (g.startCrop(id, f.variety, f.area)) { ui.form = {}; ui.close(); } else ui.toast('Chưa bắt đầu vụ được');
        },
      },
    };
  },

  nursery(ui) {
    const g = ui.game, c = g.state.crop;
    if (!c || c.phase === 'growing') return SHEETS.field(ui);
    const days = E.seasons[c.season].seedlingDays;
    return {
      title: 'Gieo mạ',
      html: `<div class="flow">${[['seed', 'Ngâm giống'], ['young', `Chờ ${days} ngày`], ['bundle', 'Đem cấy']].map(([i, t]) => `<div>${icon(i)}<span>${t}</span></div>`).join('')}</div>
        <p class="note">Mạ là cây lúa non, dùng khi cấy bằng tay. Thuê máy cấy thì đã có sẵn mạ.</p>
        <button class="btn wide" data-do="go">Gieo, ${vnd(E.inputs.seed * c.area)}</button>`,
      on: { go: () => { if (g.sowNursery(c.season, c.variety, c.area)) ui.close(); else ui.toast('Thiếu tiền hoặc đã muộn'); } },
    };
  },

  method(ui, task) {
    const g = ui.game, s = g.state, c = s.crop;
    if (!c) return SHEETS.field(ui);
    const n = s.nursery, age = n ? s.day - n.day : -1, needAge = E.seasons[c.season].seedlingDays;
    const list = Object.entries(METHOD[task]).filter(([m]) => m !== 'buffalo' || g.canPlough()).filter(([m]) => m !== 'own' || Object.keys(s.assets).some((id) => E.assets[id].task === task));
    const frac = growth(c, s.day);
    const sick = visiblePests(c), guessed = task === 'spray' ? ui.form.guess : null;
    const target = guessed ?? (task === 'spray' ? sick.find((p) => c.known?.includes(p.id))?.id : null) ?? null;
    const warn = {
      transplant: c.log.some((x) => x.task === 'fertilize') ? '' : 'Chưa bón phân lần 1',
      harvest: frac < 0.97 ? `Lúa còn non, mất ${Math.round(160 * (0.97 - frac))}% thóc` : '',
      spray: guessed || sick.length ? '' : 'Chưa có sâu bệnh, không cần phun',
    }[task] ?? '';
    const now = { spray: guessed ? `<dt>Bạn đoán</dt><dd>${ANSWERS[guessed]}</dd>` : sick.map((p) => `<dt>${PESTS[p.id].name}</dt><dd>${Math.round(p.severity * 100)}% ruộng</dd>`).join(''), weed: `<dt>Cỏ đang phủ</dt><dd>${Math.round(c.weed * 100)}% ruộng</dd>` }[task];
    return {
      title: TASK[task],
      html: `${warn ? `<p class="warnline">${warn}</p>` : ''}${now ? `<dl>${now}</dl>` : ''}${list.map(([m, [ic, name]]) => {
        const q = quote(g, task, m);
        const lock = task === 'transplant' && (m === 'self' || m === 'hand') && (!n ? 'Chưa gieo mạ' : age < needAge ? `Mạ còn non, chờ ${needAge - age} ngày` : '');
        const t = lock ? [lock] : [q.cash ? vnd(q.cash) : 'Không tốn tiền', q.labor ? `${num(q.labor)} ngày công` : `Xong trong ${q.days} ngày`];
        return `<button class="opt" data-do="go" data-k="${m}" ${lock ? 'disabled' : ''}>${icon(ic)}<span><b>${name}</b>${tags(t)}${!lock && !q.enoughLabor ? tags(['Tháng này không đủ ngày công'], 'bad') : ''}</span></button>`;
      }).join('')}<p class="note">Tính cho ${c.area} sào. Ngày công là sức của bạn: mỗi tháng khoảng 25 ngày, dùng cho việc ruộng hoặc đi làm thuê. Bạn còn ${num(s.laborLeft)} ngày.</p>`,
      on: {
        go: (m) => {
          if (!g.order(task, m, null, 0, target)) { ui.toast('Chưa làm được lúc này'); return; }
          ui.close(); ui.run();
          const kind = m === 'self' && { transplant: 'cay', harvest: 'gat' }[task];
          if (kind) ui.play(kind, (x) => { const o = s.orders.find((y) => y.task === task); if (o) o.skill = x; return handmade(kind, x, quote(g, task, 'self').labor); });
        },
      },
    };
  },

  // Nhìn dấu hiệu rồi đoán; không gọi tên bệnh hộ người chơi.
  doctor(ui) {
    const g = ui.game, c = g.state.crop, p = c.puzzle, s = SIGNS[p.id];
    return {
      title: 'Lúa bị gì?',
      html: `<div class="sign" style="--i:${s.cell}" role="img" aria-label="Cận cảnh khóm lúa"></div>
        <p class="clue"><b>Nhìn lá</b>${s.leaf}</p><p class="clue"><b>Vạch gốc</b>${s.root}</p>
        <div class="two">${Object.entries(ANSWERS).map(([k, n]) => `<button class="btn alt" data-do="guess" data-k="${k}" ${p.tried.includes(k) ? 'disabled' : ''}>${n}</button>`).join('')}</div>
        <button class="link" data-do="hint">Hỏi bác Điền gợi ý</button>
        <p class="note">Chọn tên bệnh rồi mới tới bước phun. Đoán sai thì mất tiền thuốc mà bệnh vẫn lan. Không phải lúc nào cũng cần phun.</p>`,
      on: {
        hint: () => ui.chat({ title: 'Gợi ý', lines: [['dien', s.hint]] }),
        guess: (k) => {
          const r = guess(g, k);
          if (r.spray) { ui.form.guess = k; return; }
          ui.close();
          ui.chat({ title: 'Lúa bị gì?', lines: r.lines, fin: r.then && (() => ui.open(r.then)) });
        },
      },
    };
  },

  // Vịt, trâu và sổ đổi công.
  village(ui) {
    const g = ui.game, s = g.state, D = E.ducks, B = E.buffalo, d = s.ducks, b = s.buffalo;
    const age = d ? s.day - d.day : 0, can = (x) => s.cash + Math.max(0, g.creditLimit() - s.debt) >= x;
    const self = s.orders.some((o) => o.method === 'self');
    const WHO = { tuan: 'Anh Tuấn', bay: 'Ông Bảy', dien: 'Bác Điền' };
    const gone = s.story?.seen.tuan_di !== undefined;
    return {
      title: 'Vịt, trâu, hàng xóm',
      html: `<h3>Đàn vịt</h3>
        ${d ? `<div class="item">${icon('duck')}<div><b>${d.n} con, ${d.in ? 'đang ở ruộng' : 'đang nhốt'}</b>${tags([`Nuôi được ${age} ngày`, age >= D.sellDays ? 'Bán được rồi' : `${D.sellDays - age} ngày nữa bán được`])}</div>
          <div class="two acts"><button class="btn" data-do="herd" ${d.in || g.ducksOk() ? '' : 'disabled'}>${d.in ? 'Lùa vịt lên' : 'Thả xuống ruộng'}</button><button class="btn alt" data-do="sellDucks" ${age >= D.sellDays ? '' : 'disabled'}>Bán, ${vnd(Math.round(d.n * D.survive) * D.sell)}</button></div></div>`
        : `<button class="opt" data-do="buyDucks" ${can(D.count * D.price) ? '' : 'disabled'}>${icon('duck')}<span><b>Mua ${D.count} vịt con, ${vnd(D.count * D.price)}</b>${tags([`Bán sau ${D.sellDays} ngày`, 'Bớt ốc, rầy, cỏ'])}</span></button>`}
        <p class="note">Thả khi lúa bén rễ chắc, chừng 9 ngày sau cấy. Lúa bắt đầu trỗ thì phải lùa lên, không thì vịt rỉa bông. Khi phun thuốc, vịt tự được nhốt lại. Thức ăn khoảng ${vnd(D.count * D.feedDay)} mỗi ngày, thả đồng còn một nửa. Nuôi chừng 4 con một sào là đủ tác dụng.</p>
        <h3>Trâu</h3>
        ${b ? `<div class="item">${icon('buffalo')}<div><b>${b.name}</b>${tags([g.canPlough() ? `Cày được, ${num(B.ploughLabor)} công/sào` : `${B.growDays - (s.day - b.day)} ngày nữa cày được`, 'Bin đang chăn'])}</div>
          <div class="acts"><button class="btn ${ui.form.sureB ? 'red' : 'alt'}" data-do="sellB">${ui.form.sureB ? `Bin đang nhìn. Vẫn bán ${b.name}?` : `Bán, ${vnd(g.buffaloValue())}`}</button></div></div>`
        : `<button class="opt" data-do="buyB" ${can(B.price) ? '' : 'disabled'}>${icon('buffalo')}<span><b>Mua một con nghé, ${vnd(B.price)}</b>${tags([`${B.growDays / 360} năm thì cày được`, 'Có phân chuồng'])}</span></button>`}
        <p class="note">Mỗi tháng tốn ${vnd(B.feedMonth)} và ${num(B.laborMonth)} ngày công. Trâu lớn cày không mất tiền thuê máy, mỗi vụ cho phân thay được ${num(B.manureKg)} kg đạm.</p>
        <h3>Sổ đổi công</h3>
        ${Object.entries(WHO).map(([k, n]) => { const x = g.swap[k], off = k === 'tuan' && gone; return `<div class="item"><span></span><div><b>${n}</b>${tags([off ? 'Đi khu công nghiệp rồi' : x > 0 ? `Nợ nhà mình ${x} ngày công` : x < 0 ? `Nhà mình nợ ${num(-x)} ngày công` : 'Không ai nợ ai'])}</div>
          <div class="two acts"><button class="btn alt" data-do="lend" data-k="${k}" ${!off && g.canLend(k) ? '' : 'disabled'}>${x < 0 ? 'Sang trả 1 ngày' : 'Sang giúp 1 ngày'}</button><button class="btn" data-do="call" data-k="${k}" ${x > 0 && self ? '' : 'disabled'}>Gọi sang giúp</button></div></div>`; }).join('')}
        <p class="note">Hàng xóm cần người vào mùa cấy và mùa gặt (tháng 2, 3, 6, 7, 9, 10). Giúp họ lúc đó, tới lúc nhà mình đang tự cấy, tự gặt thì gọi lại, hôm sau họ sang. Mỗi nhà nợ nhau nhiều nhất ${SWAP_MAX} ngày. Mình nợ thì tới mùa tự trừ vào ngày công.</p>`,
      on: {
        herd: () => { g.herdDucks(!d.in); }, buyDucks: () => ui.toast(g.buyDucks() ? 'Đã đón đàn vịt về' : 'Không đủ tiền'),
        sellDucks: () => { const x = g.sellDucks(); if (x) { ui.toast(`Bán vịt: +${vnd(x)}`); award(g, 'vit'); } },
        buyB: () => { if (g.buyBuffalo('Cu Tí')) ui.chat({ title: 'Thành viên mới', lines: [['bin', 'Con đặt tên nó là Cu Tí nhé bố!'], ['trau', '(nhai mũ của Bin)']] }); },
        sellB: () => { if (!ui.form.sureB) { ui.form.sureB = true; return; } ui.form.sureB = false; const x = g.sellBuffalo(); ui.toast(x ? `Bán trâu: +${vnd(x)}` : 'Trâu đang cày dở'); },
        lend: (k) => ui.toast(g.lendDay(k) ? `${WHO[k]} cảm ơn nhà mình` : 'Chưa giúp được lúc này'),
        call: (k) => { const n = g.callHelp(k); ui.toast(n ? `Mai ${WHO[k]} sang làm ${n} công` : 'Đang không có việc tự làm'); },
      },
    };
  },

  // Chuyện làng: lời hứa, việc của chương, nghề của bố, tình làng.
  story(ui) {
    const g = ui.game, s = g.state, st = storyOf(g), v = vowOf(g), b = bonds(g), d = st.dung, c = s.crop, done = goalsDone(g);
    const told = (title, lines) => { if (!lines) { ui.toast('Chưa làm được lúc này'); return; } ui.chat({ title, lines }); };
    const goals = (ch) => GOALS[ch].map(([id, n]) => `<li class="${done.includes(id) ? 'ok' : ''}">${n}</li>`).join('');
    const old = Object.keys(GOALS).map(Number).filter((n) => n < st.ch && GOALS[n].some(([id]) => !done.includes(id)));
    const why = { wait: (k) => k.when, tired: (k) => `Cần ${num(k.labor(c))} ngày công, tháng này không đủ`, done: () => 'Vụ này làm rồi' };
    const open = Object.entries(CRAFTS).filter(([id]) => craftState(g, id) !== 'locked'), locked = Object.keys(CRAFTS).length - open.length;
    return {
      title: 'Chuyện làng',
      html: `${v ? `<h3>Đã hứa</h3><div class="item">${icon('bowl')}<div><b>${VOWS[v.id].name}</b>${tags([`Còn ${v.by - s.day} ngày`, `${VOWS[v.id].labor} ngày công`, VOWS[v.id].money ? vnd(VOWS[v.id].money) : ''])}</div><div class="acts"><button class="btn wide" data-do="vow">Đi ngay</button></div></div>` : ''}
        <h3>Bác Điền chấm</h3><p class="say">${st.rank ? `Đang là: <b>${ENDINGS[st.rank].name}</b>` : s.seasons.length < EXAM ? `Còn ${EXAM - s.seasons.length} vụ nữa thì chấm` : 'Bác sắp sang chấm'}. Đúng ${KNOWN} vụ là nắm được một khâu.</p>${stepList(g)}${st.rank ? '<button class="link" data-do="ending">Xem lại kết</button>' : ''}
        <h3>Chương ${st.ch}: ${CHAPTERS[st.ch]}</h3><ul class="goals">${goals(st.ch)}</ul>
        ${old.map((n) => `<h3>Còn lại từ chương ${n}</h3><ul class="goals">${goals(n)}</ul>`).join('')}
        ${st.keep?.length ? `<div class="tags">${Object.values(KEEP).filter(([k]) => st.keep.includes(k)).map(([, n, e]) => `<i>${n}: ${e}</i>`).join('')}</div>` : ''}
        <p class="note">Xong hết việc của một chương thì được một món của bố để lại. Không làm cũng không sao, truyện vẫn đi tiếp.</p>
        ${d && !d.kg ? `<h3>Ruộng của Dũng</h3><div class="item">${icon('young')}<div><b>Trả lời đúng ${d.q}/3 câu, đã sang ${d.help}/${DUNG_HELP} lần</b>${tags([`${Math.max(1, DUNG_DAYS - (s.day - d.day))} ngày nữa gặt`])}</div><div class="acts"><button class="btn wide" data-do="dung" ${canHelpDung(g) ? '' : 'disabled'}>Sang chỉ Dũng, 1 ngày công</button></div></div><p class="note">Mỗi tháng sang được một lần. Mỗi lần ruộng Dũng thêm 8 kg một sào.</p>` : ''}
        <h3>Nghề trong sổ của bố</h3>
        ${open.map(([id, k]) => { const x = craftState(g, id); return `<button class="opt" data-do="craft" data-k="${id}" ${x === 'ok' ? '' : 'disabled'}>${icon({ bund: 'hoe', prop: 'rice', soil: 'young', sparse: 'bundle' }[id])}<span><b>${k.name}</b><small>${k.effect}</small>${tags([x === 'ok' ? (k.labor(c) ? `${num(k.labor(c))} ngày công` : 'Không tốn công') : why[x](k)])}</span></button>`; }).join('')}
        ${locked ? `<p class="say">${locked} nghề còn nằm trong những trang chưa mở</p>` : ''}
        <h3>Tình làng</h3>
        ${Object.entries(FRIENDS).map(([k, f]) => `<div class="item bond"><div><b>${f.name}</b> ${pips(b[k], TOP)} <small>${BOND[b[k]]}</small></div>
          <div class="two acts"><button class="btn alt" data-do="visit" data-k="${k}" ${canVisit(g) ? '' : 'disabled'}>Sang chơi</button><button class="btn" data-do="ask" data-k="${k}" ${canAsk(g, k) ? '' : 'disabled'}>${f.ask}</button></div>${b[k] < ASK_AT ? '' : canAsk(g, k) ? '' : `<small class="acts">${st.asked?.[k] === s.cropNo ? 'Vụ này nhờ rồi' : `Nhờ được ${f.why}`}</small>`}</div>`).join('')}
        <p class="note">Mỗi tháng sang chơi được một nhà, mất 1 ngày công, thân thêm một bậc. Từ bậc ${ASK_AT} thì nhờ được, mỗi nhà một vụ một lần, nhờ xong bớt một bậc. Cách bạn chọn trong truyện cũng làm tình làng thay đổi.</p>`,
      on: {
        ending: () => ui.open('ending'),
        vow: () => told(VOWS[v.id].name, keepVow(g)), dung: () => told('Ruộng của Dũng', helpDung(g)),
        craft: (k) => told(CRAFTS[k].name, craft(g, k)), visit: (k) => told(`Sang nhà ${FRIENDS[k].name}`, visit(g, k)), ask: (k) => told(FRIENDS[k].ask, ask(g, k)),
      },
    };
  },

  // Thách bạn bè: cùng mã thì cùng thời tiết, sâu bệnh, giá.
  duel(ui) {
    const s = ui.game.state;
    if (s.duel) return { title: 'Đang thách đấu', html: `<p>Mã này cho mọi người cùng thời tiết, sâu bệnh và giá:</p><output class="code">${encode(s.duel.seed, s.duel.season)}</output><button class="btn alt wide" data-do="quit">Bỏ cuộc, về ruộng nhà</button>`, on: { quit: () => ui.endDuel() } };
    const make = (season) => ui.startDuel({ seed: Math.floor(Math.random() * SEEDS), season, rival: null });
    return {
      title: 'Thách bạn bè',
      html: `<p>Hai người chơi cùng một vụ, 5 sào, cùng thời tiết. Ai được nhiều hơn thì thắng. Ruộng nhà vẫn giữ nguyên.</p>
        <h3>Có mã của bạn gửi</h3><input class="code" id="code" maxlength="18" placeholder="XABCDE-207-735" aria-label="Mã thách đấu" autocomplete="off" autocapitalize="characters" spellcheck="false">
        <button class="btn wide" data-do="enter">Nhận lời</button>
        <h3>Mở trận mới</h3><div class="two"><button class="btn alt" data-do="make" data-k="xuan">Vụ xuân</button><button class="btn alt" data-do="make" data-k="mua">Vụ mùa</button></div>
        <p class="note">Gặt xong game cho bạn một mã có sẵn kết quả. Gửi mã đó cho bạn bè bằng tin nhắn, họ nhập vào đây là được so với bạn.</p>`,
      on: {
        make, enter: () => { const x = decode(document.getElementById('code').value); if (x) ui.startDuel(x); else ui.toast('Mã chưa đúng, xem lại từng chữ'); },
      },
    };
  },

  share(ui, i) {
    const s = ui.game.state, x = s.seasons[i], t = titlesOf(ui.game).at(-1), key = `${s.duel?.seed}-${i}`;
    if (ui.form.card?.key !== key) {
      ui.form.card = { key };
      const card = ui.form.card;
      drawCard({ season: x.season, year: x.year, kgPerSao: x.kgPerSao, profit: x.value - x.cost, title: t ? TITLES[t][0] : TITLES.anh_it[0], fun: diaryOf(ui.game, x.no).at(-1), code: s.duel && encode(s.duel.seed, s.duel.season, x) })
        .then((cv) => { card.cv = cv; card.url = cv.toDataURL('image/png'); if (ui.sheet?.name === 'share') ui.render(); });
    }
    const c = ui.form.card;
    return {
      title: 'Ảnh khoe bạn bè',
      html: c.url ? `<img class="card" src="${c.url}" alt="Ảnh kết quả vụ lúa"><button class="btn wide" data-do="send">Gửi hoặc lưu ảnh</button><p class="say">Nút không chạy thì giữ ngón tay vào ảnh rồi chọn lưu.</p>` : '<p>Đang vẽ ảnh…</p>',
      on: { send: () => { shareCard(c.cv); } },
    };
  },

  fertilize(ui) {
    const g = ui.game, s = g.state, c = s.crop;
    if (!c || c.phase === 'land') return { title: 'Bón phân', html: '<p>Làm đất xong mới bón được.</p>', on: {} };
    const sug = suggestedDose(c, s.day);
    const key = `fert${c.no}${sug.kind}`;
    const f = (ui.form[key] ??= { n: sug.n, p: sug.p, k: sug.k, level: 1, by: 'self', custom: false });
    const step = { n: 0.4, p: 2, k: 0.4 };
    const P = E.inputs.price;
    const price = (d) => c.area * (d.n * P.n + d.p * P.p + d.k * P.k);
    const at = (l) => ({ n: Math.round(sug.n * l * 10) / 10, p: Math.round(sug.p * l * 10) / 10, k: Math.round(sug.k * l * 10) / 10 });
    return {
      title: { base: 'Bón phân lần 1', top: 'Bón phân lần 2', panicle: 'Bón phân lần 3' }[sug.kind],
      html: `${fertTable(c, f)}
        ${f.custom ? Object.entries(FERT).map(([x, [, n]]) => stepper(x, n, 'kg/sào', num(f[x]))).join('')
        : `<div class="seg">${[[0.6, 'Ít'], [1, 'Vừa'], [1.4, 'Nhiều']].map(([l, n]) => `<button data-do="level" data-k="${l}" aria-pressed="${f.level === l}">${n}<small>${vnd(price(at(l)))}</small><em>${l === 1 ? 'Nên chọn' : ''}</em></button>`).join('')}</div>`}
        <button class="link" data-do="custom">${f.custom ? 'Quay lại chọn nhanh' : 'Tự chỉnh từng loại'}</button>
        <p class="say">Cả ruộng ${c.area} sào: ${Object.entries(FERT).filter(([x]) => f[x] > 0).map(([x, [, n]]) => `${n.toLowerCase()} ${num(f[x] * c.area)} kg`).join(', ') || 'chưa bón gì'}</p>
        <div class="seg"><button data-do="by" data-k="self" aria-pressed="${f.by === 'self'}">Tự bón<small>${num(quote(g, 'fertilize', 'self').labor)} ngày công</small></button><button data-do="by" data-k="hand" aria-pressed="${f.by === 'hand'}">Thuê người<small>${vnd(quote(g, 'fertilize', 'hand').cash)}</small></button></div>
        <button class="btn wide" data-do="go" ${price(f) ? '' : 'disabled'}>Bón, ${vnd(price(f) + quote(g, 'fertilize', f.by).cash)}</button>
        <p class="note">Đạm là urê, lân là supe lân, kali là kali clorua. "Cần cả vụ" là mức trung bình, ruộng nhà bạn có thể cần hơn hoặc kém. Thiếu chất nào thì lúa kém vì chất đó. Thừa đạm thì lúa dễ bệnh, dễ đổ. Bón sai lúc thì cây chỉ hút được 50 đến 60%.</p>
        ${fertLog(c)}`,
      on: {
        level: (l) => { f.level = Number(l); Object.assign(f, at(f.level)); },
        custom: () => { f.custom = !f.custom; if (!f.custom) { f.level = 1; Object.assign(f, at(1)); } },
        by: (k) => { f.by = k; },
        inc: (k) => { f[k] = Math.round((f[k] + step[k]) * 10) / 10; },
        dec: (k) => { f[k] = Math.max(0, Math.round((f[k] - step[k]) * 10) / 10); },
        go: () => { if (g.order('fertilize', f.by, { n: f.n, p: f.p, k: f.k })) { delete ui.form[key]; ui.close(); ui.run(); } else ui.toast('Chưa bón được lúc này'); },
      },
    };
  },

  water(ui) {
    const g = ui.game, s = g.state, c = s.crop;
    if (c?.phase !== 'growing') return { title: 'Nước ruộng', html: '<p>Cấy xong mới cần giữ nước.</p>', on: {} };
    const st = stageAt(growth(c, s.day)), m = meters(c, s.day);
    const opts = [[-5, 'Cạn', 0], [-1, 'Ẩm', 10], [3, 'Nông', 45], [5, 'Vừa', 75]];
    return {
      title: 'Nước ruộng',
      html: `<dl><dt>Đang có</dt><dd class="${m.water[2] ? 'bad' : 'good'}">${m.water[0]}, ${m.water[1]}</dd><dt>Nên giữ lúc này</dt><dd>${st.water[0]} đến ${st.water[1]} cm</dd><dt>Mương hôm nay</dt><dd>${s.weather.canal ? 'có nước' : 'cạn'}</dd></dl>
        <div class="pots">${opts.map(([v, n, h]) => `<button data-do="set" data-k="${v}" aria-pressed="${s.waterTarget === v}"><i><u style="height:${h}%"></u></i>${n}<small>${v} cm</small><em>${v === waterAdvice(st) ? 'Nên chọn' : ''}</em></button>`).join('')}</div>
        <p class="note">Lúa đang ở giai đoạn "${st.name.toLowerCase()}". Số âm là nước đã rút xuống dưới mặt ruộng. ${s.assets.pump ? 'Máy bơm chạy khi mương cạn.' : 'Mương cạn thì phải chờ; có máy bơm thì lấy nước được ngay.'}</p>`,
      on: { set: (k) => { s.waterTarget = Number(k); ui.close(); } },
    };
  },

  field(ui) {
    const g = ui.game, s = g.state, c = s.crop;
    if (!c) {
      const id = openSeason(s);
      return {
        title: 'Ruộng',
        html: `<div class="figs">${fig(g.totalSao, 'sào ruộng')}${fig(id ? 'Tới vụ' : daysToNextSeason(s), id ? 'ruộng đang trống' : 'ngày nữa tới vụ')}${fig(s.seasons.length, 'vụ đã làm')}</div>
          ${id ? '<button class="btn wide" data-do="start">Bắt đầu vụ</button>' : ''}`,
        on: { start: () => ui.open('start') },
      };
    }
    const growing = c.phase === 'growing', frac = growth(c, s.day), st = stageAt(frac), m = growing ? meters(c, s.day) : null;
    const left = Math.max(0, Math.ceil((1 - frac) * E.seasons[c.season].duration));
    const act = (k, n, ic, ok = true) => `<button class="pick" data-do="act" data-k="${k}" ${ok ? '' : 'disabled'}>${icon(ic)}${n}</button>`;
    const gauge = (x, name) => fig(x[0], `${name}: ${x[1]}`, x[2] ? 'bad' : 'good');
    return {
      title: `Ruộng ${c.area} sào`,
      html: `${growing ? `<div class="figs">${gauge(m.water, 'Nước')}${gauge(m.weed, 'Cỏ')}${gauge(m.pest, 'Sâu bệnh')}</div>` : ''}
        <div class="grid3">${growing
        ? act('water', 'Nước', 'water') + act('fertilize', 'Bón phân', 'urea') + act('weed', 'Làm cỏ', 'weeder') + act('spray', 'Phun thuốc', 'sprayer') + act('harvest', 'Gặt', 'sickle', frac >= 0.85)
        : c.phase === 'land' ? act('land', 'Làm đất', 'plough') + act('nursery', 'Gieo mạ', 'seed', !s.nursery)
          : act('fertilize', 'Bón phân', 'urea') + act('nursery', 'Gieo mạ', 'seed', !s.nursery) + act('transplant', 'Cấy', 'bundle')}</div>
        <dl>${growing ? `<dt>Lúa đang</dt><dd>${st.name.toLowerCase()}</dd><dt>Tới lúc gặt</dt><dd>${left ? `${left} ngày` : 'đã chín'}</dd>` : ''}<dt>Đã chi</dt><dd>${vnd(c.cost)}</dd><dt>Đã bỏ công</dt><dd>${num(c.labor)} ngày</dd></dl>
        <h3>Phân bón</h3>${fertTable(c)}${fertLog(c)}
        <p class="note">${VARIETY[c.variety]}. Cỏ và sâu bệnh tính theo phần trăm mặt ruộng bị phủ.</p>`,
      on: { act: (k) => ui.open(k) },
    };
  },

  stock(ui) {
    const g = ui.game, s = g.state, p = prices(s, s.stockVariety);
    const onYard = s.drying.reduce((a, l) => a + l.kg, 0);
    const eat = riceNeedKg() / E.market.millingYield;
    const late = Math.max(0, s.stock.freshAge - 2) * 4;
    const keep = Math.min(s.stock.dry, eat * 6);
    const said = (name, x) => ui.toast(x ? `${name}: +${vnd(x)}` : 'Không có gì để bán');
    const per = (x) => `${num(Math.round(x / 10) * 10)} đ/kg`;
    const row = (ic, name, amount, t, acts) => `<div class="item">${icon(ic)}<div><b>${name}: ${kg(amount)}</b>${tags(t)}</div><div class="two acts">${acts}</div></div>`;
    const has = s.stock.fresh > 0.5, dry = s.stock.dry;
    return {
      title: 'Kho thóc',
      html: `${row('fresh', 'Thóc tươi', s.stock.fresh, [per(p.fresh), late && has ? `Để lâu, giảm ${late}%` : ''], `<button class="btn" data-do="fresh" ${has ? '' : 'disabled'}>Bán hết${has ? `, ${vnd(s.stock.fresh * p.fresh * (1 - late / 100))}` : ''}</button><button class="btn alt" data-do="dry" ${has ? '' : 'disabled'}>Phơi khô</button>`)}
        ${onYard ? `<p class="say">Đang phơi ${kg(onYard)}, cần 3 ngày nắng</p>` : ''}
        ${row('sack', 'Thóc khô', dry, [per(p.dry), `Đủ nhà ăn ${num(dry / eat)} tháng`], `<button class="btn" data-do="dryKeep" ${dry - keep > 1 ? '' : 'disabled'}>Bán, chừa 6 tháng ăn</button><button class="btn alt" data-do="dryAll" ${dry > 0.5 ? '' : 'disabled'}>Bán hết</button>`)}
        ${row('bowl', 'Gạo bán được', Math.min(s.riceLeft, dry * E.market.millingYield), [per(p.rice), `Khách mua ${kg(s.riceDemand)}/tháng`], `<button class="btn" data-do="rice" ${dry > 0.5 && s.riceLeft > 0.5 ? '' : 'disabled'}>Xay và bán</button><button class="btn alt" data-do="auto">Tự bán: ${s.sellRiceMonthly ? 'bật' : 'tắt'}</button>`)}
        <p class="note">Bán tươi thì có tiền ngay. Phơi khô thì để dành ăn hoặc chờ giá lên, khoảng 8% sau 3 tháng. ${offSeason(s.day) < 0.3 ? 'Bây giờ đang gặt rộ, giá thấp.' : 'Giá thóc khô đang lên.'} 100 kg thóc tươi phơi còn 87 kg, xay được 57 kg gạo. Nhà ăn khoảng ${kg(eat)} thóc khô mỗi tháng. Sân phơi được ${kg(g.yardCapacity())} một lần, kho chứa ${kg(g.storeCapacity())}.</p>`,
      on: {
        fresh: () => said('Bán thóc tươi', g.sellFresh()),
        dry: () => { const x = g.dry(); ui.toast(x ? `Đem phơi ${kg(x)}` : 'Sân hoặc kho đã đầy'); },
        dryKeep: () => said('Bán thóc khô', g.sellDry(s.stock.dry - keep)),
        dryAll: () => said('Bán thóc khô', g.sellDry()),
        rice: () => { const x = g.sellRice(s.riceLeft); ui.toast(x ? `Đã bán ${kg(x)} gạo` : 'Chưa bán được'); },
        auto: () => { s.sellRiceMonthly = !s.sellRiceMonthly; },
      },
    };
  },

  shop(ui) {
    const g = ui.game, s = g.state, A = E.assets;
    const ic = { good_tools: 'hoe', sprayer: 'sprayer', pump: 'pump', brick_yard: 'brick' };
    const effect = {
      good_tools: 'Làm tay bớt 12% công', sprayer: 'Phun diệt 92% sâu bệnh, thay vì 82%', pump: 'Có nước cả khi mương cạn',
      brick_yard: `Phơi ${kg(A.brick_yard.yardKg)} một lần`, granary: `Chứa ${kg(A.granary.storeKg)}, hao một nửa`, thresher: 'Tự gặt 1,1 công/sào, thay vì 1,5',
      tractor: 'Cày nhà, cày thuê 40 sào/vụ', rice_mill: 'Xay thuê 2 tấn/tháng', transplanter: 'Cấy nhà, cấy thuê 60 sào/vụ', combine: 'Gặt nhà, gặt thuê 250 sào/vụ',
    };
    return {
      title: 'Mua sắm',
      html: `<p class="note">"Hoàn vốn" là số năm để món đồ kiếm lại đủ tiền mua, tính lúc thuận lợi nhất với ${g.totalSao} sào hiện có. Thiếu tiền thì tự vay phần còn thiếu, lãi 9% một năm.</p>
        ${Object.entries(A).map(([id, a]) => {
        const own = s.assets[id], price = priceFor(id, g.totalSao), pb = estimatePayback(id, g.totalSao);
        const can = s.cash + Math.max(0, g.creditLimit() - s.debt) >= price;
        const loan = Math.max(0, price - s.cash);
        const t = own ? ['Đang có'] : [pb.years ? `Hoàn vốn ${num(pb.years)} năm` : pb.laborPerYear > 0 ? `Đỡ ${num(pb.laborPerYear)} công/năm` : 'Ruộng còn ít, chưa đáng mua', price < a.price ? 'Được hỗ trợ 30%' : '', loan && can ? `Phải vay ${vnd(loan)}` : ''];
        return `<div class="item buy">${icon(ic[id] ?? id)}<div><b>${a.name}</b><small>${effect[id]}</small>${tags(t)}</div>
          ${own ? `<button class="btn alt" data-do="sell" data-k="${id}">Bán<br>${vnd(resaleValue(s, id))}</button>` : `<button class="btn" data-do="buy" data-k="${id}" ${can ? '' : 'disabled'}>${vnd(price)}</button>`}</div>`;
      }).join('')}`,
      on: {
        buy: (id) => ui.toast(g.buy(id) ? `Đã mua ${A[id].name.toLowerCase()}` : 'Không đủ tiền'),
        sell: (id) => { if (g.sell(id)) ui.toast(`Đã bán ${A[id].name.toLowerCase()}`); },
      },
    };
  },

  home(ui) {
    const g = ui.game, s = g.state;
    const room = Math.max(0, g.creditLimit() - s.debt);
    const due = Math.max(0, Math.min(s.debt, s.dueBase * E.loan.dueShare - s.repaid));
    const dIn = { ...s.month.in }; delete dIn.ownRice;
    const out = s.month.out, more = ui.form.homeMore;
    return {
      title: 'Gia đình',
      html: `<div class="figs">${fig(vnd(s.cash), 'tiền mặt')}${fig(s.debt ? vnd(s.debt) : '0', 'nợ', s.debt ? 'bad' : '')}${fig(`${Math.round(s.morale)}/100`, 'tinh thần', s.morale < 40 ? 'bad' : '')}</div>
        ${s.arrears > 0 ? `<p class="warnline">Còn thiếu ${vnd(s.arrears)} chưa trả</p>` : ''}
        <h3>Ăn tiêu</h3>
        <div class="seg">${Object.entries({ tan_tien: ['Tằn tiện', '−15%'], binh_thuong: ['Vừa phải', '10 tr/tháng'], thoai_mai: ['Thoải mái', '+20%'] }).map(([k, [n, d]]) => `<button data-do="living" data-k="${k}" aria-pressed="${s.living === k}">${n}<small>${d}</small></button>`).join('')}</div>
        <p class="note">Tằn tiện lâu thì tinh thần xuống, mỗi tháng làm được ít ngày công hơn. Tiền học và chữa bệnh không bớt được.</p>
        <h3>Tháng này</h3>
        <dl><dt>Thu</dt><dd class="good">+${vnd(total(dIn))}</dd>${more ? rows(dIn) : ''}<dt>Chi</dt><dd class="bad">−${vnd(total(out))}</dd>${more ? rows(out) : ''}</dl>
        <button class="link" data-do="more">${more ? 'Thu gọn' : 'Xem từng khoản'}</button>
        <h3>Vay tiền</h3>
        ${due ? `<p class="warnline">Cuối vụ phải trả ${vnd(due)}</p>` : ''}
        <div class="two"><button class="btn alt" data-do="borrow" ${room >= 1e6 ? '' : 'disabled'}>Vay ${vnd(Math.min(5e6, room))}</button><button class="btn" data-do="repay" ${s.debt > 0 && s.cash > 0 ? '' : 'disabled'}>${s.debt ? `Trả ${vnd(Math.min(5e6, s.debt, s.cash))}` : 'Không có nợ'}</button></div>
        <p class="note">Lãi 9% một năm, vay thêm được tối đa ${vnd(room)}. Hai vụ liền không trả được là thua.</p>
        <h3>Lúc rảnh</h3>
        <button class="opt" data-do="odd" aria-pressed="${s.oddJobs}">${icon('yoke')}<span><b>Đi làm thuê: ${s.oddJobs ? 'có' : 'không'}</b>${tags([`${vnd(E.household.oddJobWage)}/ngày`, `Tháng này còn ${num(s.oddJobsLeft)} ngày việc`])}</span></button>
        <button class="opt" data-do="village">${icon('duck')}<span><b>Vịt, trâu, hàng xóm</b>${tags([s.ducks ? `${s.ducks.n} con vịt` : '', s.buffalo ? s.buffalo.name : '', 'Đổi công'])}</span></button>
        ${Object.keys(s.assets).some((id) => E.assets[id].task) ? `<button class="opt" data-do="svc" aria-pressed="${s.services}">${icon('tractor')}<span><b>Cho thuê máy: ${s.services ? 'có' : 'không'}</b></span></button>` : ''}`,
      on: {
        village: () => ui.open('village'), living: (k) => { s.living = k; }, odd: () => { s.oddJobs = !s.oddJobs; }, svc: () => { s.services = !s.services; }, more: () => { ui.form.homeMore = !more; },
        borrow: () => g.borrow(Math.min(5e6, room)), repay: () => g.repay(5e6),
      },
    };
  },

  book(ui) {
    const g = ui.game, s = g.state, y = Math.max(0, s.years.length - 1), r = s.years[y] ?? { in: {}, out: {} };
    if (s.duel) return SHEETS.duel(ui);
    const net = g.farmNet(y), goal = E.household.yearTotalCheck, more = ui.form.bookMore;
    const st = storyOf(g), read = [...st.pages].sort((a, b) => b - a);
    return {
      title: `Sổ năm ${y + 1}`,
      html: `<div><p><b>Mục tiêu: làm ruộng đủ nuôi nhà</b></p><div class="bar big"><i style="width:${Math.max(0, Math.min(100, (net / goal) * 100))}%"></i></div><p>${signed(net)} / ${vnd(goal)} một năm</p></div>
        <p class="note">Tiền lãi từ ruộng và cho thuê máy trong năm. Chưa tính thóc còn trong kho và tiền mua máy.</p>
        <h3>Làng gọi bạn là</h3><div class="tags">${titlesOf(g).map((t) => `<i>${TITLES[t][0]}</i>`).reverse().join('')}</div>
        <h3>Sổ của bố</h3><p class="say">Chương ${st.ch}: ${CHAPTERS[st.ch]}. Đã mở ${read.length}/8 trang${st.flags.ket ? `. Kết: ${st.flags.ket}` : ''}</p>
        ${read.length ? `<div class="pages">${read.slice(0, ui.form.pages ? 8 : 1).map((n) => (n === 8 ? `<p>${st.last8.join(' ')}</p>` : `<p>${PAGES[n][0]}<i>${PAGES[n][1]}</i></p>`)).join('')}</div>` : ''}
        ${read.length > 1 ? `<button class="link" data-do="pages">${ui.form.pages ? 'Thu gọn' : 'Đọc các trang trước'}</button>` : ''}
        <button class="opt" data-do="duel">${icon('rice')}<span><b>Thách bạn bè</b>${tags(['Cùng thời tiết, xem ai khéo hơn'])}</span></button>
        <h3>Các vụ đã gặt</h3>
        ${s.seasons.length ? s.seasons.map((x, i) => `<button class="opt" data-do="report" data-k="${i}">${icon(x.failed ? 'young' : 'rice')}<span><b>${seasonName(x.season)} năm ${x.year + 1}</b>${tags([x.failed ? 'Mất mùa' : `${Math.round(x.kgPerSao)} kg/sào`, `${x.value < x.cost ? 'Lỗ' : 'Lãi'} ${vnd(Math.abs(x.value - x.cost))}`])}</span></button>`).reverse().slice(0, 8).join('') : '<p>Chưa có vụ nào.</p>'}
        <button class="link" data-do="more">${more ? 'Thu gọn' : 'Xem thu chi cả năm'}</button>
        ${more ? `<dl><dt class="sum">Thu</dt><dd class="sum">${vnd(total(r.in))}</dd>${rows(r.in)}<dt class="sum">Chi</dt><dd class="sum">${vnd(total(r.out))}</dd>${rows(r.out)}</dl>` : ''}
        <div class="two"><button class="btn alt" data-do="again" ${ui.hasSeasonSave() ? '' : 'disabled'}>Chơi lại vụ này</button><button class="btn ${ui.form.sure ? 'red' : 'alt'}" data-do="fresh">${ui.form.sure ? 'Chạm lần nữa để xóa' : 'Ván mới'}</button></div>
        <button class="link" data-do="help">Hỏi bác Điền cách làm ruộng</button>${st.seen.trang_bon !== undefined && !st.flags.ket ? `<button class="link" data-do="leave">${ui.form.leave ? 'Chạm lần nữa: trả ruộng, kết truyện' : 'Trả ruộng, trở lại phố'}</button>` : ''}`,
      on: {
        duel: () => ui.open('duel'), pages: () => { ui.form.pages = !ui.form.pages; },
        leave: () => { if (!ui.form.leave) { ui.form.leave = true; return; } ui.close(); ui.scene('ket_pho'); },
        report: (i) => ui.open('report', Number(i)), help: () => ui.open('guide'), again: () => ui.restartSeason(), more: () => { ui.form.bookMore = !more; },
        fresh: () => { if (ui.form.sure) ui.newGame(); else ui.form.sure = true; },
      },
    };
  },

  report(ui, i) {
    const s = ui.game.state, x = s.seasons[i ?? s.seasons.length - 1];
    const profit = x.value - x.cost, b = x.breakdown, at = i ?? s.seasons.length - 1;
    const duel = s.duel ? (() => {
      const r = s.duel.rival, code = encode(s.duel.seed, s.duel.season, x), win = r && Math.round(x.kgPerSao) - r.kg;
      return { code, html: `${r ? `<p class="${win >= 0 ? 'say' : 'warnline'}">${win > 0 ? `Thắng ${win} kg một sào!` : win < 0 ? `Thua ${-win} kg một sào. Phục thù đi.` : 'Hòa đúng từng cân!'}</p><div class="vs"><span></span><b>Bạn</b><b>Người kia</b><span>kg/sào</span><b>${Math.round(x.kgPerSao)}</b><b>${r.kg}</b><span>Lãi/sào</span><b>${vnd(x.profitPerSao)}</b><b>${vnd(r.profit)}</b></div>` : ''}
        <h3>Mã gửi cho bạn</h3><output class="code">${code}</output><div class="two"><button class="btn" data-do="copy">Chép mã</button><button class="btn alt" data-do="again">Chơi lại mã này</button></div>` };
    })() : null;
    const on = {
      stock: () => ui.open('stock'), share: () => ui.open('share', at), again: () => ui.startDuel({ seed: s.duel.seed, season: s.duel.season, rival: s.duel.rival }),
      copy: () => { const ok = navigator.clipboard?.writeText(duel.code); if (ok) ok.then(() => ui.toast('Đã chép mã'), () => ui.toast('Giữ vào mã để chép')); else ui.toast('Giữ vào mã để chép'); },
    };
    if (x.failed && !b) return duel ? { title: 'Mất mùa', html: `<p class="warnline">Vụ này không gặt được.</p>${duel.html}`, on } : { title: 'Mất mùa', html: `<p class="warnline">Vụ này không gặt được, mất ${vnd(x.cost)}.</p>`, on: {} };
    const loss = Object.entries(b.loss).filter(([, v]) => v >= 0.5).sort((p, q) => q[1] - p[1]);
    const max = Math.max(1, ...loss.map(([, v]) => v));
    return {
      title: `Gặt xong ${seasonName(x.season).toLowerCase()}`,
      html: `<div class="result">${icon('sack')}<b>${kg(x.kg)} thóc</b><span class="${profit < 0 ? 'bad' : 'good'}">${profit < 0 ? 'Lỗ' : 'Lãi'} ${vnd(Math.abs(profit))}</span></div>
        ${duel?.html ?? ''}
        <dl><dt>Mỗi sào được</dt><dd>${num(x.kgPerSao)} kg</dd><dt>Tiền thóc</dt><dd>${vnd(x.value)}</dd><dt>Đã chi</dt><dd>${vnd(x.cost)}</dd>${x.fert ? `<dt>Đã bón, kg/sào</dt><dd>${Object.entries(FERT).map(([k, [, n]]) => `${n} ${num(x.fert[k])}`).join(', ')}</dd>` : ''}${x.labor > 0.5 ? `<dt>Lãi mỗi ngày công</dt><dd>${vnd(profit / x.labor)}</dd>` : ''}</dl>
        ${duel ? '' : `<h3>Sáu khâu vụ này</h3><ul class="goals steps">${Object.entries(STEPS).map(([k, [n]]) => `<li class="${stepsOf(x).includes(k) ? 'ok' : ''}">${n}</li>`).join('')}</ul>`}
        ${loss.length ? `<h3>Mất thóc vì, kg/sào</h3><div class="loss">${loss.map(([k, v]) => `<span>${FACTOR_NAMES[k]}</span><i style="width:${(v / max) * 100}%"></i><span>${num(v)}</span>`).join('')}</div>` : ''}
        ${diaryOf(ui.game, x.no).length ? `<h3>Chuyện đáng nhớ</h3><ul class="diary">${diaryOf(ui.game, x.no).map((t) => `<li>${t}</li>`).join('')}</ul>` : ''}
        <p class="note">Ruộng này tốt nhất được ${Math.round(b.potential)} kg/sào. "Thu hoạch" là thóc rơi vãi khi gặt, lúc nào cũng mất một ít. Đi làm thuê thì được ${vnd(E.household.oddJobWage)} mỗi ngày công. Tiền thóc tính theo giá tươi hôm gặt.</p>
        ${s.stock.fresh > 1 && !duel ? '<button class="btn wide" data-do="stock">Bán hoặc phơi thóc</button>' : ''}<button class="btn alt wide" data-do="share">Ảnh khoe bạn bè</button>`,
      on,
    };
  },

  // Cẩm nang: mọi bài của bác Điền, xếp theo chương.
  guide(ui) {
    const now = lessonsNow(ui.game);
    const row = (id) => `<button class="opt lesson" data-do="hear" data-k="${id}">${icon(LESSONS[id].icon)}<span><b>${LESSONS[id].title}</b></span>${ui.guide.heard.includes(id) ? '<em>Đã nghe</em>' : ''}</button>`;
    return {
      title: 'Hỏi bác Điền',
      html: `${now.length ? `<h3>Đang cần lúc này</h3>${now.map(row).join('')}` : ''}
        ${Object.entries(GROUPS).map(([k, n]) => `<h3>${n}</h3>${Object.keys(LESSONS).filter((id) => LESSONS[id].group === k).map(row).join('')}`).join('')}
        <button class="opt" data-do="auto" aria-pressed="${ui.guide.on}">${icon('rice')}<span><b>Bác tự nhắc khi tới việc: ${ui.guide.on ? 'có' : 'không'}</b></span></button>
        <p class="note">Cách làm theo tài liệu khuyến nông các tỉnh phía Bắc. Chi tiêu gia đình theo Khảo sát mức sống dân cư 2024. Giá phân, làm đất, công cấy theo báo chí năm 2026. Năng suất, lượng phân, giá gạo, giá máy và nhiều số khác là ước lượng, còn chờ người làm ruộng kiểm tra. Làm ruộng thật thì hỏi thêm khuyến nông xã.</p>`,
      on: { hear: (id) => ui.say(id), auto: () => { ui.guide.on = !ui.guide.on; ui.saveGuide(); } },
    };
  },

  over(ui) {
    const s = ui.game.state, best = Math.max(0, ...s.seasons.filter((x) => !x.failed).map((x) => x.kgPerSao));
    if (s.over?.reason === 've_pho') return {
      title: 'Kết: Trở lại phố',
      html: `<p>${s.years.length} năm, ${s.seasons.length} vụ, vụ tốt nhất ${Math.round(best)} kg một sào. Cuốn sổ ở lại với Tuấn.</p>
        <button class="btn wide" data-do="stay">Nghĩ lại, ở lại làm tiếp</button><button class="btn alt wide" data-do="fresh">Ván mới</button>`,
      on: { stay: () => { s.over = null; ui.sheet = null; ui.render(); ui.chat({ title: 'Quay xe', lines: [['bin', 'Bố quay xe à?'], ['dien', 'Bác biết ngay. Ấm nước còn nóng đấy.']] }); }, fresh: () => ui.newGame() },
    };
    return {
      title: 'Vỡ nợ',
      html: `<p>Hai vụ liền không trả được nợ.</p><p>Bin hỏi: "Mình lại đi à bố?"</p>
        ${ui.hasSeasonSave() ? '<button class="btn wide" data-do="again">Chơi lại vụ này</button>' : ''}<button class="btn alt wide" data-do="fresh">Ván mới</button>`,
      on: { again: () => ui.restartSeason(), fresh: () => ui.newGame() },
    };
  },
};
for (const t of Object.keys(METHOD)) SHEETS[t] = (ui) => SHEETS.method(ui, t);
SHEETS.spray = (ui) => (ui.game.state.crop?.puzzle && !ui.form.guess ? SHEETS.doctor(ui) : SHEETS.method(ui, 'spray'));
