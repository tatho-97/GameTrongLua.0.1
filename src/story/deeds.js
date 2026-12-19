// Cơ chế chơi đi cùng cốt truyện: việc từng chương, tình làng, lời hứa, nghề trong sổ của bố, ruộng của Dũng.
// Mọi thứ nằm trong state.story, tự thêm khi thiếu nên ván cũ vẫn chơi tiếp được.
import { E } from '../sim/core.js';
import { growth } from '../sim/season.js';
import { fun, mood, note } from './events.js';
import { ANSWERS, SIGNS } from './doctor.js';
import { storyOf } from './story.js';

const month = (g) => Math.floor(g.state.day / 30);
const frac = (g) => (g.state.crop?.phase === 'growing' ? growth(g.state.crop, g.state.day) : -1);
const last = (g) => g.state.seasons.at(-1);
// Đi vắng: hết ngày công tháng này thì trừ sang tháng sau.
export const away = (g, x) => { const s = g.state, now = Math.min(x, s.laborLeft); s.laborLeft -= now; s.laborDebt = (s.laborDebt ?? 0) + x - now; };

// ---------- Tình làng: 0 đến 5 mỗi nhà. Sang chơi thì tăng, nhờ việc thì giảm. ----------
export const BOND = ['Lạnh nhạt', 'Quen mặt', 'Qua lại', 'Thân', 'Như người nhà', 'Ruột thịt'];
export const ASK_AT = 3, TOP = 5, HANH_KG = 1000, HANH_ADD = 200;
export const bonds = (g) => (storyOf(g).bond ??= { dien: 2, tuan: 1, hanh: 1, bay: 1 });
export const bond = (g, who, x) => { const b = bonds(g); b[who] = Math.max(0, Math.min(TOP, b[who] + x)); };

export const FRIENDS = {
  dien: {
    name: 'Bác Điền', ask: 'Nhờ xem bệnh lúa', why: 'lúc lúa có gì lạ',
    visit: [
      [['dien', 'Ngồi đi. Chè bố cháu thích đấy, đắng ngắt.'], ['lam', 'Vâng… đắng thật bác ạ.']],
      [['lam', 'Bác có bao giờ chán ruộng không ạ?'], ['dien', 'Có. Chán xong lại ra thăm nước.']],
      [['dien', 'Cháu cấy hàng thẳng hơn rồi đấy.'], ['lam', 'Bác khen cháu ạ?'], ['dien', 'Bác khen cái dây căng.']],
    ],
    can: (g) => Boolean(g.state.crop?.puzzle),
    act: (g) => { const id = g.state.crop.puzzle.id; return [['dien', `Để bác vạch ra xem. …<b>${ANSWERS[SIGNS[id].answer ?? id]}</b>. Chắc như đinh.`], ['lam', 'Bác nhìn có ba giây.'], ['dien', 'Ba giây với bốn mươi năm.']]; },
  },
  tuan: {
    name: 'Anh Tuấn', ask: 'Nhờ làm hộ 2 công', why: 'lúc nhà mình đang tự làm',
    visit: [
      [['tuan', 'Anh ngồi xem em giới thiệu dự án mới. Có cả slide.'], ['lam', 'Slide vẽ trên bao phân à?'], ['tuan', 'Tiết kiệm mà anh.']],
      [['tuan', 'Anh em mình hát một bài không? Loa em vừa sạc.'], ['lam', 'Thôi, để lúa nó ngủ.']],
      [['tuan', 'Em tính rồi, năm sau em giàu.'], ['lam', 'Năm ngoái chú cũng tính rồi.'], ['tuan', 'Năm ngoái em tính nhẩm.']],
    ],
    can: (g) => g.state.orders.some((o) => o.method === 'self'),
    act: (g) => { g.addHelp(2); return [['tuan', 'Mai em sang, rủ thêm thằng em. Hai người hai công, không ghi nợ.'], ['lam', 'Cơm trưa nhà anh nhé.']]; },
  },
  hanh: {
    name: 'Cô Hạnh', ask: 'Bán giá người quen', why: 'lúc có thóc tươi',
    visit: [
      [['hanh', 'Anh uống nước đi, em không tính tiền đâu.'], ['lam', 'Câu ấy làm anh lo hơn đấy.']],
      [['hanh', 'Nghề em nghe cân kêu là biết thóc ẩm hay khô.'], ['lam', 'Nghề cũ của anh nghe quạt máy kêu là biết sắp hỏng.']],
      [['hanh', 'Người ta bảo em ép giá. Em đi xe từ ba giờ sáng thì ai ép em?'], ['lam', '(Chuyện này thì anh chưa nghĩ tới.)']],
    ],
    can: (g) => g.state.stock.fresh > 1,
    act: (g) => { const x = Math.min(HANH_KG, g.state.stock.fresh), money = g.sellFresh(x) + x * HANH_ADD; g.earn('sellFresh', x * HANH_ADD); return [['hanh', `${Math.round(x).toLocaleString('vi-VN')} cân, em thêm mỗi cân hai trăm. Cả thảy ${Math.round(money / 1000).toLocaleString('vi-VN')} nghìn.`], ['hanh', 'Đừng kể với ai nhé. Nhất là anh Tuấn.']]; },
  },
  bay: {
    name: 'Ông Bảy', ask: 'Mượn trâu cày 1 sào', why: 'trước khi gọi người làm đất',
    visit: [
      [['ong_bay', 'Trâu nhà bác nó quý cháu đấy. Nó chưa nhai cái gì của cháu.'], ['trau', '(nhìn cái mũ)']],
      [['ong_bay', 'Bác với bố cháu từng tranh nhau một con cá, kéo từ mương này sang mương kia.'], ['lam', 'Ai được hả bác?'], ['ong_bay', 'Con cá được.']],
      [['ong_bay', 'Cháu cài hộ bác cái đồng hồ báo thức.'], ['lam', 'Bác dậy lúc mấy giờ ạ?'], ['ong_bay', 'Bốn giờ. Bác dậy rồi bác mới bật nó.']],
    ],
    can: (g) => { const c = g.state.crop; return c?.phase === 'land' && c.area - c.landDone > 1 && !g.state.orders.some((o) => o.task === 'land'); },
    act: (g) => { g.state.crop.landDone += 1; return [['ong_bay', 'Dắt nó ra đi. Cày xong một sào nhớ cho nó uống nước.'], ['trau', '(làm thêm giờ)']]; },
  },
};
export const canVisit = (g) => storyOf(g).visitMonth !== month(g) && g.state.laborLeft >= 1;
export function visit(g, who) {
  if (!canVisit(g)) return null;
  const st = storyOf(g), v = (st.visits ??= {});
  g.state.laborLeft -= 1; st.visitMonth = month(g);
  v[who] = (v[who] ?? 0) + 1;
  bond(g, who, 1);
  return FRIENDS[who].visit[(v[who] - 1) % 3];
}
// Mỗi nhà một vụ nhờ được một lần.
export const canAsk = (g, who) => bonds(g)[who] >= ASK_AT && storyOf(g).asked?.[who] !== g.state.cropNo && FRIENDS[who].can(g);
export function ask(g, who) {
  if (!canAsk(g, who)) return null;
  (storyOf(g).asked ??= {})[who] = g.state.cropNo;
  bond(g, who, -1);
  return FRIENDS[who].act(g);
}

// ---------- Nghề trong sổ của bố: mở trang nào thì làm được nghề ấy, mỗi vụ một lần. ----------
export const CRAFTS = {
  bund: {
    page: 1, name: 'Đắp bờ giữ nước', effect: 'ruộng mất nước chậm hơn', labor: (c) => 0.2 * c.area,
    can: (g) => frac(g) < 0.8, when: 'từ lúc làm đất tới khi lúa trỗ',
    act: () => [['lam', 'Vá hết chỗ rò rồi. Bố gọi là giữ bờ, con gọi là vá lỗi.']],
  },
  prop: {
    page: 3, name: 'Buộc lúa đổ', effect: 'cứu 40% phần lúa đổ', labor: (c) => 0.5 * c.area,
    can: (g) => (g.state.crop?.lodging ?? 0) > 0.02 && !g.state.orders.some((o) => o.task === 'harvest'), when: 'sau khi bão làm đổ lúa',
    act: (g) => { g.state.crop.lodging *= 0.6; note(g, 'Buộc lúa đổ theo sổ của bố'); return [['so', '"Ba bốn khóm buộc một mà dựng."'], ['lam', '(Buộc tới khóm cuối thì trời tối.)']]; },
  },
  soil: {
    page: 5, name: 'Xem đất, xem lá', effect: 'biết đúng ruộng này cần bao nhiêu phân', labor: () => 0.5,
    can: (g) => frac(g) < 0.6, when: 'nên làm trước khi bón lần 1',
    act: (g) => { const m = g.state.crop.needMul; return [['lam', m > 1.12 ? 'Đất bạc màu thế này thì phải bón hơn mức chung.' : m < 0.95 ? 'Đất còn màu lắm, bón bớt đi cũng đủ.' : 'Đất vừa phải, cứ mức chung mà bón.'], ['lam', 'Bảng bón phân giờ ghi đúng số của ruộng nhà mình rồi.']]; },
  },
  sparse: {
    page: 6, name: 'Cấy thưa', effect: 'sâu bệnh bớt 15%, cỏ mọc nhanh hơn 15%', labor: () => 0,
    can: (g) => ['land', 'transplant'].includes(g.state.crop?.phase) && !g.state.crop.planted, when: 'chọn trước khi cấy',
    act: (g) => { g.state.crop.pestMul = (g.state.crop.pestMul ?? 1) * 0.85; return [['so', '"Cấy thưa hơn, chăm kỹ hơn."'], ['dien', 'Thưa thì thoáng, sâu bệnh bớt. Nhưng cỏ nó cũng thích thoáng đấy.']]; },
  },
};
export function craftState(g, id) {
  const c = g.state.crop, k = CRAFTS[id];
  if (!storyOf(g).pages.includes(k.page)) return 'locked';
  if (c?.crafts?.[id]) return 'done';
  if (!c || !k.can(g)) return 'wait';
  return g.state.laborLeft >= k.labor(c) ? 'ok' : 'tired';
}
export function craft(g, id) {
  if (g.state.duel || craftState(g, id) !== 'ok') return null;
  const c = g.state.crop, st = storyOf(g), x = CRAFTS[id].labor(c);
  g.state.laborLeft -= x; c.labor += x;
  (c.crafts ??= {})[id] = true;
  if (!(st.crafts ??= []).includes(id)) st.crafts.push(id);
  return CRAFTS[id].act(g);
}

// ---------- Lời hứa: mỗi lúc một lời, có hạn. Hết ngày công vẫn đi được, trừ sang tháng sau. ----------
export const VOWS = {
  dieu: { who: 'bin', name: 'Thả diều với Bin', days: 20, labor: 1, money: 0,
    kept: [['bin', 'Lên rồi! Lên rồi bố ơi! Nó cao hơn cả cột loa!'], ['lam', '(Chạy có ba vòng mà thở như vừa cấy xong năm sào.)']],
    lost: [['bin', 'Hết gió rồi bố ạ. Thôi để sang năm.'], ['lam', '(Cái diều vẫn dựng sau cửa.)']] },
  hop: { who: 'ha', name: 'Họp phụ huynh cho Hà', days: 14, labor: 1, money: 0,
    kept: [['ha', 'Bố đi dép tổ ong vào họp thật ạ?'], ['lam', 'Cô giáo con cũng đi. Cô vừa ở ruộng lên.'], ['ha', '…Con cảm ơn bố đã đi.']],
    lost: [['ha', 'Cô hỏi bố con đâu. Con bảo bố bận gặt.'], ['ha', 'Con không giận đâu ạ.']] },
  chua: { who: 'thao', name: 'Đi chùa với Thảo', days: 18, labor: 1, money: 2e5,
    kept: [['thao', 'Em chỉ xin cả nhà khỏe thôi. Anh xin gì?'], ['lam', 'Anh xin mương có nước đúng lịch.']],
    lost: [['thao', 'Qua rằm rồi anh ạ. Em đi với chị hàng xóm rồi.']] },
  le: { who: 'bin', name: 'Dự lễ tổng kết của Bin', days: 12, labor: 1, money: 0,
    kept: [['bin', 'Con được giấy khen "Có tiến bộ"! Cả lớp có mỗi con có bố đi!'], ['lam', '(Tờ giấy khen treo cạnh lịch bón phân.)']],
    lost: [['bin', 'Giấy khen con để trên bàn ấy.'], ['lam', '(Để úp.)']] },
  tham: { who: 'ha', name: 'Lên thành phố thăm Hà', days: 25, labor: 2, money: 5e5,
    kept: [['ha', 'Bố mang cả bao gạo lên thật ạ? Năm tầng không thang máy đấy.'], ['lam', 'Nhẹ hơn bó mạ ướt.'], ['ha', '(Bữa ấy Hà ăn ba bát.)']],
    lost: [['ha', 'Dạ không sao, con cũng bận thi.'], ['lam', '(Bố mình ngày xưa nghe câu "con bận" chắc cũng thế này.)']] },
};
export const vowOf = (g) => storyOf(g).vow ?? null;
export function makeVow(g, id) { const st = storyOf(g); st.vow = { id, by: g.state.day + VOWS[id].days }; st.vows = (st.vows ?? 0) + 1; }
export function keepVow(g) {
  const st = storyOf(g), v = st.vow && VOWS[st.vow.id];
  if (!v || (v.money && !g.pay('gadget', v.money))) return null;
  away(g, v.labor); mood(g, 6); note(g, `Giữ lời: ${v.name}`);
  st.vow = null; st.kept = (st.kept ?? 0) + 1;
  return v.kept;
}

// ---------- Ruộng của Dũng ----------
export const DUNG_DAYS = 120, DUNG_HELP = 3;
export const dungKg = (d) => 110 + 20 * d.q + 8 * d.help; // đúng ba câu, sang giúp đủ ba lần: 194 kg/sào
export const canHelpDung = (g) => { const d = storyOf(g).dung; return Boolean(d) && !d.kg && d.help < DUNG_HELP && d.month !== month(g) && g.state.laborLeft >= 1; };
export function helpDung(g) {
  if (!canHelpDung(g)) return null;
  const d = storyOf(g).dung;
  g.state.laborLeft -= 1; d.help += 1; d.month = month(g);
  return [
    [['dung', 'Anh ơi, ruộng em nó vàng. Em tăng ngân sách phân bón nhé?'], ['lam', 'Khoan, đếm lại xem đã bón mấy cân.']],
    [['dung', 'Em làm bảng theo dõi từng khóm lúa rồi anh ạ.'], ['lam', 'Anh cũng từng làm. Trâu nó ăn mất tờ giấy.']],
    [['dung', 'Anh nhìn này, có bông rồi! Nó tự làm đấy, em có làm gì đâu!'], ['lam', 'Chú làm cả mấy tháng nay rồi.']],
  ][d.help - 1];
}

// ---------- Việc của từng chương ----------
const year120 = (g, x) => g.state.years.some((_, y) => g.farmNet(y) >= x);
export const GOALS = {
  1: [
    ['gat', 'Gặt được vụ đầu', (g) => g.state.seasons.some((x) => !x.failed)],
    ['phoi', 'Phơi được mẻ thóc khô', (g) => g.state.stock.dry > 1],
    ['com', 'Ăn cơm gạo nhà mình', (g) => g.state.years.some((y) => y?.in.ownRice > 0)],
    ['choi', 'Sang chơi một nhà hàng xóm', (g) => Object.keys(storyOf(g).visits ?? {}).length > 0],
  ],
  2: [
    ['ta9', 'Một vụ từ 190 kg/sào', (g) => g.state.seasons.some((x) => !x.failed && x.kgPerSao >= 190)],
    ['benh', 'Đoán đúng bệnh lúa 2 lần', (g) => (fun(g).right ?? 0) >= 2],
    ['no', 'Hết một vụ mà không nợ ai', (g) => g.state.seasons.length >= 2 && g.state.day - last(g).day <= 3 && g.state.debt <= 0 && g.state.arrears <= 0],
    ['than', 'Có một nhà coi mình như người nhà', (g) => Object.values(bonds(g)).some((x) => x >= 4)],
  ],
  3: [
    ['rong', 'Làm từ 10 sào trong một vụ', (g) => g.state.seasons.some((x) => !x.failed && x.area >= 10)],
    ['quy', 'Trong nhà có 20 triệu', (g) => g.state.cash >= E.college.first],
    ['nghe', 'Dùng 3 nghề trong sổ của bố', (g) => (storyOf(g).crafts ?? []).length >= 3],
    ['hua', 'Giữ được 3 lời hứa', (g) => (storyOf(g).kept ?? 0) >= 3],
  ],
  4: [
    ['dung', 'Ruộng của Dũng được 150 kg/sào', (g) => (storyOf(g).dung?.kg ?? 0) >= 150],
    ['lang', 'Thân với cả bốn nhà', (g) => Object.values(bonds(g)).every((x) => x >= 3)],
    ['lai', 'Làm ruộng lãi 60 triệu một năm', (g) => year120(g, 6e7)],
  ],
};
export const goalsDone = (g) => (storyOf(g).goals ??= []);
export const chapterDone = (g, ch) => ch <= storyOf(g).ch && GOALS[ch].every(([id]) => goalsDone(g).includes(id));
// Kỷ vật khi xong hết việc của chương; KEEP: nhóm việc được nhẹ tay 5%.
export const KEEP = {
  1: ['harvest', 'Cái liềm của bố', 'tự gặt đỡ 5% công'],
  2: ['land', 'Cái cuốc của bố', 'tự làm đất đỡ 5% công'],
  3: ['care', 'Cái nón của bố', 'tự bón, làm cỏ, phun đỡ 5% công'],
  4: ['photo', 'Tấm ảnh cả nhà trên bờ ruộng', 'để ngắm thôi'],
};

// Mỗi sáng: xem việc nào vừa xong, lời hứa nào quá hạn. Trả về { done: [tên việc], lines }.
export function tick(g) {
  const st = storyOf(g), out = { done: [], lines: null };
  if (g.state.duel || g.state.over) return out;
  if (!st.dung && st.seen.do_3 !== undefined) st.dung = { q: st.flags.quiz ?? 0, day: g.state.day, help: 0 };
  for (let ch = 1; ch <= st.ch; ch += 1) for (const [id, name, ok] of GOALS[ch]) if (!goalsDone(g).includes(id) && ok(g)) { st.goals.push(id); mood(g, 2); out.done.push(name); }
  if (st.vow && g.state.day > st.vow.by) { out.lines = VOWS[st.vow.id].lost; mood(g, -6); st.vow = null; }
  return out;
}
