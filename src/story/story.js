// Cốt truyện "sào thứ sáu": 4 chương, 8 trang sổ, 3 kết. Kế hoạch: docs/cot_truyen.md
// Mỗi cảnh: when(g), lines(g), choices [{label, cost, if?, act(g) -> lines}], done?, next? (cảnh nối liền).
import { E, dayOfYear, monthOf, yearOf } from '../sim/core.js';
import { growth } from '../sim/season.js';
import { num, vnd } from '../ui/format.js';
import { award, mood, note, quiet } from './events.js';
import { EXAM, KNOWN, due, known, weakest } from './ending.js';
import { DUNG_DAYS, KEEP, VOWS, bond, chapterDone, dungKg, makeVow, vowOf } from './deeds.js';

const GAP = 10, PER_CROP = 3;
export const CHAPTERS = { 1: 'Về làng', 2: 'Trụ lại', 3: 'Giữ ruộng', 4: 'Cánh đồng của mình' };

export const storyOf = (g) => (g.state.story ??= { seen: g.state.day > 40 ? { ve_lang: 0 } : {}, flags: {}, last: -99, no: 0, n: 0, pages: [], ch: 1, open: null });
const fl = (g) => storyOf(g).flags;
const had = (g, id) => storyOf(g).seen[id] !== undefined;
const since = (g, id) => g.state.day - (storyOf(g).seen[id] ?? 1e9);
const year = (g) => yearOf(g.state.day);
const doy = (g) => dayOfYear(g.state.day);
const frac = (g) => (g.state.crop?.phase === 'growing' ? growth(g.state.crop, g.state.day) : -1);
const last = (g) => g.state.seasons.at(-1);
const ago = (g) => (last(g) ? g.state.day - last(g).day : 1e9);
const page = (g, n) => { const p = storyOf(g).pages; if (!p.includes(n)) p.push(n); };
const work = (g, x) => { const s = g.state, now = Math.min(x, s.laborLeft); s.laborLeft -= now; s.laborDebt = (s.laborDebt ?? 0) + x - now; };
const bestYear = (g) => Math.max(g.farmNet(year(g)), year(g) ? g.farmNet(year(g) - 1) : 0);
const profit = (x) => x.value - x.cost;
const bestKg = (g) => Math.max(0, ...g.state.seasons.filter((x) => !x.failed).map((x) => x.kgPerSao));

// Sổ của bố. Trang 8 do ván chơi viết.
export const PAGES = {
  1: ['Nhà có sáu sào. Hai sào trũng đầu mương, bốn sào gò.', 'Mẹ nó bảo ghi sổ làm gì. Ghi cho thằng Lâm sau này còn biết.'],
  2: ['Vụ đầu bón muộn, lúa xấu. Lỗ.', 'Đừng nói với mẹ thằng Lâm.'],
  3: ['Lúa đổ thì tháo nước ngay, ba bốn khóm buộc một mà dựng.', 'Mất trắng. Mai cấy lại.'],
  4: ['Vụ này được mùa nhất từ trước tới nay.', 'Thằng Lâm đỗ. Mừng. Lo.'],
  5: ['Phân chia ba lần: lót, thúc, đón đòng. Đừng dồn một lúc.', 'Nó gọi về, bảo bận.'],
  6: ['Còn năm sào. Cấy thưa hơn, chăm kỹ hơn.', 'Một sào đổi một đứa con nên người. Không tiếc.'],
  7: ['Giữ bờ, giữ nước. Còn bờ còn nước là còn ruộng.', 'Nếu nó về thì nhờ bác Điền đưa sổ này cho nó.'],
};
export function lastPage(g) {
  const s = g.state, f = s.fun ?? {}, ok = s.seasons.filter((x) => !x.failed);
  return [
    `${year(g) + 1} năm, ${s.seasons.length} vụ. Vụ tốt nhất ${num(Math.round(bestKg(g)))} kg một sào.`,
    (ok.length < s.seasons.length ? `Mất mùa ${s.seasons.length - ok.length} vụ. Vẫn cấy lại.` : 'Chưa vụ nào phải bỏ.') + (storyOf(g).dung?.kg ? ` Ruộng nhà Dũng được ${storyOf(g).dung.kg} kg.` : ''),
    storyOf(g).vows ? `Hứa với nhà ${storyOf(g).vows} lần, giữ được ${storyOf(g).kept ?? 0}.` : f.dep === -1 ? 'Mất một chiếc dép, năm sau tìm thấy.' : 'Chưa lần nào tìm lại được hết đồ rơi dưới ruộng.',
    fl(g).nhuong ? 'Có một năm nhà làm bốn sào. Hà đỗ. Không tiếc.' : 'Hà đỗ. Ruộng vẫn còn nguyên.',
    fl(g).giup_bac ? 'Bác Điền ốm, mình gặt. Lúa nhà bác đẹp hơn lúa nhà mình.' : 'Bác Điền dạy gì cũng đúng, trừ chuyện thời tiết.',
  ];
}

export const SCENES = {
  // ---------- Chương 1. Về làng ----------
  ve_lang: {
    ch: 1, title: 'Về tới nhà', when: () => false, // mở ván thì chạy thẳng
    lines: () => [
      ['ha', 'Bố ơi, nhà này có Wi-Fi không ạ?'],
      ['lam', 'Có gió trời, con ạ. Tốc độ cao lắm.'],
      ['dien', 'Lâm đấy à? Cả làng đang bảo anh IT về tập làm ruộng.'],
      ['lam', 'Công ty cắt giảm bác ạ. Cháu nghĩ trồng lúa chắc cũng như viết phần mềm: có quy trình, có lỗi thì sửa.'],
      ['dien', 'Ừ. Chỉ khác là cây lúa nó không biết cháu nghĩ thế.'],
      ['dien', `Bác cho cháu ${EXAM === 4 ? 'bốn' : EXAM} vụ. Hết hạn bác chấm, có ba kết: <b>cấy chưa tốt</b>, <b>cấy tốt</b>, hoặc <b>nắm vững quy trình</b>.`],
      ['dien', `Có sáu khâu: cấy đúng vụ, nước, phân, cỏ, sâu bệnh, gặt. Khâu nào làm đúng ${KNOWN === 3 ? 'ba' : KNOWN} vụ thì bác coi là nắm được.`],
      ['dien', 'Đây, sổ của bố cháu. Ông ấy dặn bao giờ cháu về thì đưa. Để bác chỉ cho từng khâu nhé?'],
    ],
    choices: [
      { label: 'Nhờ bác chỉ cháu với', cost: 'bác Điền dặn từng việc', act: (g) => { fl(g).guide = true; return [['dien', 'Được. Đầu tiên là cởi giày ra đã.']]; } },
      { label: 'Cháu tự làm được ạ', cost: 'quên thì bấm "Hỏi bác" ở góc ruộng', act: (g) => { fl(g).guide = false; return [['dien', 'Thế thì bác ngồi trên bờ xem. Xem thôi, không cười đâu.']]; } },
    ],
  },
  trang_dau: {
    ch: 1, title: 'Trang sổ đầu', when: (g) => Boolean(g.state.crop) || g.state.cropNo > 0,
    lines: () => [
      ['so', '"Nhà có sáu sào. Hai sào trũng đầu mương, bốn sào gò."'],
      ['bin', 'Bố ơi, con đếm được có năm thôi mà?'],
      ['lam', 'Đếm lại đi con. …Năm thật. Dữ liệu không khớp với server gốc rồi.'],
      ['dien', 'Ừ… chắc ông ấy ghi nhầm. Thôi, ra cày đi kẻo muộn.'],
      ['bin', 'Bác Điền đi nhanh thế bố nhỉ?'],
    ],
    done: (g) => page(g, 1),
  },
  tuan_bo: {
    ch: 1, title: 'Anh Tuấn đứng trên bờ', when: (g) => had(g, 'trang_dau') && year(g) === 0 && (g.state.orders.some((o) => o.task === 'transplant') || (frac(g) >= 0 && frac(g) < 0.12)),
    lines: () => [
      ['tuan', 'Anh IT đấy à? Hàng lúa kia anh viết bằng ngôn ngữ gì thế?'],
      ['lam', 'Không phải lỗi đâu, tính năng đấy.'],
      ['tuan', 'Đi làm công ty không em xin cho?'],
      ['lam', 'Anh vừa ở công ty về đây này.'],
      ['tuan', '…Thôi, để em sang giúp. Mùa sau anh trả công em.'],
    ],
    choices: [
      { label: 'Đổi công với Tuấn', cost: 'có thêm 3 ngày công bây giờ, mùa sau trả lại 3',
        act: (g) => { g.addHelp(3); g.swap.tuan -= 3; bond(g, 'tuan', 1); return [['tuan', 'Ok anh. Em cấy thẳng hơn anh, nhưng đừng ghi vào sổ.'], ['dien', 'Đổi công là tốt. Nhớ trả, ở làng nợ công còn ngại hơn nợ tiền.']]; } },
      { label: 'Thôi, anh tự lo được', cost: 'không nợ ai', act: () => [['tuan', 'Thế em đứng đây cổ vũ. Cố lên anh ơi! Lệch rồi anh ơi!']] },
    ],
  },
  bua_com: {
    ch: 1, title: 'Bữa cơm tháng tư', when: (g) => year(g) === 0 && doy(g) >= 104 && doy(g) < 150,
    lines: (g) => [
      ['thao', `Anh xem này. Nhà mình còn ${vnd(g.state.cash)}. Lúa thì tháng sáu mới gặt.`],
      ['bin', 'Mẹ ơi, sao hôm nay rau nhiều thế?'],
      ['ha', 'Vì nó mọc ngoài vườn, miễn phí, hiểu chưa?'],
      ['thao', 'Em tính rồi. Hoặc nhịn bớt tới hôm gặt, hoặc cứ ăn tiêu như cũ rồi trông vào ruộng.'],
    ],
    choices: [
      { label: 'Nhịn bớt tới lúc gặt', cost: 'chi ăn tiêu bớt 15%, cả nhà hơi buồn', act: (g) => { g.state.living = 'tan_tien'; mood(g, -2); return [['bin', 'Con ăn ít được. Nhưng con ăn lâu.'], ['thao', 'Bao giờ muốn đổi lại thì vào mục Gia đình nhé anh.']]; } },
      { label: 'Cứ giữ nếp nhà', cost: 'chi tiêu như cũ, cả nhà vui', act: (g) => { g.state.living = 'binh_thuong'; mood(g, 4); return [['thao', 'Vâng. Thế thì lúa phải tốt đấy nhé.'], ['lam', 'Không áp lực gì cả.']]; } },
    ],
  },
  co_hanh: {
    ch: 1, title: 'Cô Hạnh ra giá', sheet: 'stock', when: (g) => g.state.stock.fresh > 30,
    lines: () => [
      ['hanh', 'Lúa đẹp đấy anh Lâm. Vụ đầu mà thế này là giỏi rồi.'],
      ['hanh', 'Em lấy hết, tiền tươi, khỏi phơi phóng. Chỗ người nhà nên mỗi cân em chỉ bớt có ba trăm.'],
      ['ha', 'Để con dịch cabin cho bố: cô ấy trả thấp hơn chợ ba trăm.'],
      ['tuan', 'Chuẩn! Sáng nay em vừa hỏi giá ngoài chợ xong.'],
      ['hanh', 'Anh Tuấn này… em block luôn, vô duyên!'],
    ],
    choices: [
      { label: 'Bán luôn cho cô Hạnh', cost: (g) => `rẻ hơn 300 đ/kg, tức ${vnd(g.state.stock.fresh * 300)}`, act: (g) => { const kg = g.state.stock.fresh; const m = g.sellFresh(); g.state.cash = Math.max(0, g.state.cash - kg * 300); g.book('in', 'sellFresh', -kg * 300); fl(g).hanh = true; bond(g, 'hanh', 1); return [['hanh', `${vnd(m - kg * 300)} đây, anh đếm đi. Em nhớ anh đấy nhé.`]]; } },
      { label: 'Đòi đúng giá chợ', cost: 'bán hết theo giá hôm nay', act: (g) => { const m = g.sellFresh(); return [['hanh', `Thôi được, ${vnd(m)}. Con bé nhà anh sau này đi buôn được đấy.`], ['ha', 'Cháu cảm ơn cô ạ.']]; } },
      { label: 'Để anh mang phơi đã', cost: 'chưa bán gì', act: () => [['hanh', 'Vâng. Trời mà mưa thì gọi em.'], ['tuan', 'Cô ấy nói câu ấy nghe như thách trời.']] },
    ],
  },
  hoc_phi: {
    ch: 1, title: 'Tờ giấy trong cặp', when: (g) => year(g) === 0 && doy(g) >= 210 && doy(g) < 260,
    lines: () => [
      ['bin', 'Bố ơi, chị Hà giấu cái gì trong cặp ấy.'],
      ['ha', 'Giấy báo học phí thôi. Con định mai đưa.'],
      ['ha', 'Con thấy bố mẹ tính tiền suốt nên… thôi, không gấp đâu ạ.'],
    ],
    choices: [
      { label: 'Kể thật với con chuyện tiền nong', cost: 'ngồi nói chuyện một tối', act: (g) => { fl(g).noi_that = true; mood(g, 3); return [['lam', 'Nhà mình đang chật thật. Nhưng tiền học của con thì bố mẹ tính từ đầu năm rồi.'], ['ha', 'Vâng. Thế con biết để con khỏi đoán.']]; } },
      { label: '"Con cứ học đi, đừng lo."', cost: 'con gật đầu', act: (g) => { fl(g).noi_that = false; return [['ha', 'Vâng ạ.'], ['lam', '(Nó gật nhanh quá.)']]; } },
    ],
  },
  tinh_so: {
    ch: 1, title: 'Đêm tính sổ', when: (g) => last(g)?.season === 'mua' && ago(g) > 3 && ago(g) < 90 && !had(g, 'trang_bon'),
    lines: (g) => {
      const p = profit(last(g));
      return [
        ['thao', p > 3e5 ? `Vụ này lãi ${vnd(p)}. Em cộng hai lần rồi, vẫn lãi.` : p < -3e5 ? `Vụ này lỗ ${vnd(-p)}. Em cộng hai lần rồi.` : 'Vụ này hòa. Làm nửa năm, được hòa.'],
        ['so', '"Vụ đầu bón muộn, lúa xấu. Lỗ. Đừng nói với mẹ thằng Lâm."'],
        ['lam', 'Bố anh cũng lỗ vụ đầu.'],
        ['thao', 'Mẹ biết đấy. Mẹ kể em lâu rồi.'],
      ];
    },
    done: (g) => { page(g, 2); mood(g, 2); },
  },
  ...vows(),
  // ---------- Chương 2. Trụ lại ----------
  ban_cu: {
    ch: 2, title: 'Cuộc gọi của bạn cũ', when: (g) => year(g) >= 1 && year(g) <= 3 && doy(g) >= 30 && doy(g) < 48 && g.state.crop?.phase !== 'growing',
    lines: () => [
      ['dt', 'Lâm à? Bên tớ có công trình, cần người kéo dây mạng nửa tháng. Sáu triệu, ăn ở tớ lo.'],
      ['lam', 'Nửa tháng là đúng lúc cấy.'],
      ['dt', 'Thì cậu thuê người cấy. Ngày xưa cậu bảo cái gì thuê ngoài được thì thuê cơ mà.'],
    ],
    choices: [
      { label: 'Đi nửa tháng', cost: '+6 triệu, mất 15 ngày công', act: (g) => { g.earn('oddJob', 6e6); work(g, 15); return [['thao', 'Anh đi thì nhớ gọi về. Ruộng để em với bác Điền ngó.'], ['dien', 'Không kịp cấy thì thuê máy, đừng cố.']]; } },
      { label: 'Ở lại cấy', cost: 'không đổi gì', act: () => [['dt', 'Cậu thay đổi rồi đấy.'], ['lam', 'Ừ. Đen hơn.']] },
    ],
  },
  tuan_vay: {
    ch: 2, title: 'Anh Tuấn hỏi vay', when: (g) => year(g) >= 1 && g.state.cash > 5e6 && g.state.seasons.length >= 2 && !g.state.storm,
    lines: () => [
      ['tuan', 'Anh Lâm… em hỏi cái này hơi khó.'],
      ['tuan', 'Thằng cu nhà em nằm viện từ hôm qua. Em thiếu hai triệu. Gặt xong em gửi.'],
      ['lam', '(Lần đầu thấy Tuấn không đùa câu nào.)'],
    ],
    solemn: true,
    choices: [
      { label: 'Cho vay 2 triệu', cost: 'Tuấn hẹn trả sau vụ tới', act: (g) => { if (!g.pay('lend', 2e6)) return [['lam', 'Anh cũng đang cạn. Để anh chở hai bố con đi viện.']]; fl(g).vay = g.state.seasons.length; bond(g, 'tuan', 1); return [['tuan', 'Em nhớ. Em không nói nhiều được.']]; } },
      { label: 'Nói thật là nhà cũng đang khó', cost: 'không mất tiền', act: (g) => { fl(g).tranh = true; bond(g, 'tuan', -1); return [['tuan', 'Vâng, không sao anh. Em hỏi thế thôi.'], ['lam', '(Mấy hôm sau Tuấn đi đường khác.)']]; } },
    ],
  },
  tuan_tra: {
    ch: 2, title: 'Tuấn sang trả tiền', free: true, when: (g) => fl(g).vay !== undefined && g.state.seasons.length > fl(g).vay && ago(g) > 4,
    lines: () => [
      ['tuan', 'Hai triệu của anh đây. Thằng cu khỏe rồi, hôm qua vừa phá cái điều khiển tivi.'],
      ['tuan', 'Nhà anh có việc gì thì ới em một câu. Nửa đêm cũng ới.'],
    ],
    done: (g) => { g.earn('lend', 2e6); fl(g).than = true; mood(g, 3); bond(g, 'tuan', 1); },
  },
  lua_non: {
    ch: 2, title: 'Bán lúa non', when: (g) => g.state.cash < 3e6 && frac(g) > 0.2 && frac(g) < 0.75 && !g.state.owedGrain,
    lines: () => [
      ['hanh', 'Em nghe nói nhà mình đang kẹt. Em ứng trước cho.'],
      ['hanh', 'Ba triệu hai rưỡi, cầm ngay bây giờ. Tới hôm gặt anh cân cho em năm tạ thóc tươi.'],
      ['thao', 'Năm tạ lúc gặt bán được hơn ba triệu bảy đấy anh.'],
    ],
    choices: [
      { label: 'Nhận tiền trước', cost: '+3,25 triệu, lúc gặt giao 500 kg', act: (g) => { g.earn('sellFresh', fl(g).hanh ? 3.4e6 : 3.25e6); g.state.owedGrain = 500; return fl(g).hanh ? [['hanh', 'Lần trước anh bán cho em, nên em thêm một trăm rưỡi. Em nhớ mà.']] : [['hanh', 'Anh ký vào đây. Chữ đẹp thế, đúng dân văn phòng.']]; } },
      { label: 'Thôi, để anh xoay', cost: 'giữ nguyên lúa', act: () => [['hanh', 'Vâng, bao giờ cần thì em vẫn ở chợ.']] },
    ],
  },
  cat_gio: {
    ch: 2, title: 'Thảo nói chuyện ở xưởng', solemn: true, when: (g) => year(g) === 2 && doy(g) >= 4 && doy(g) < 90,
    lines: () => [
      ['thao', 'Xưởng hết đơn hàng. Em bị cắt giờ hai tuần nay rồi.'],
      ['thao', 'Ba tháng tới lương bớt hai triệu. Em định không nói, mà giấu thì sổ nó lệch.'],
      ['lam', 'Hồi anh bị cắt, anh cũng ngồi quán nước ba hôm mới dám về nói.'],
    ],
    choices: [
      { label: 'Cùng ngồi tính lại chi tiêu', cost: 'ăn tiêu bớt 15%, lương vẫn giảm 3 tháng', act: (g) => { g.state.wageCut = { amount: 2e6, months: 3 }; g.state.living = 'tan_tien'; mood(g, 3); return [['thao', 'Thế thôi nhỉ. Nói ra nhẹ cả người.']]; } },
      { label: 'Anh nhận thêm việc thuê', cost: 'có thêm 6 ngày việc tháng này', act: (g) => { g.state.wageCut = { amount: 2e6, months: 3 }; g.state.oddJobsLeft += 6; g.state.oddJobs = true; return [['thao', 'Anh đừng cố quá. Ốm ra đấy thì lỗ.']]; } },
    ],
  },
  dem_bao: {
    ch: 2, title: 'Đêm trước bão', urgent: true, when: (g) => Boolean(g.state.storm) && frac(g) >= 0.85 && !g.state.orders.some((o) => o.task === 'harvest'),
    lines: (g) => [
      ['loa', 'Đề nghị bà con khẩn trương thu hoạch lúa đã chín. Nhắc lại, khẩn trương…'],
      ['dien', 'Cả làng ra đồng rồi. Gặt hay để, cháu quyết đi.'],
      fl(g).than ? ['tuan', 'Anh Lâm! Em mang cả nhà sang đây. Đèn pin có, liềm có, vợ em có cả nồi cháo.'] : ['lam', '(Nhà nào cũng lo ruộng nhà nấy.)'],
    ],
    choices: [
      { label: 'Gặt ngay trong đêm', cost: 'nhà Tuấn gặt giúp, không tốn công', if: (g) => Boolean(fl(g).than), play: 'gat',
        act: (g, x = 0.5) => { g.addHelp(Math.ceil(g.state.crop.area * g.laborPerSao('harvest', 'self'))); g.order('harvest', 'self', undefined, x); return [['tuan', x > 0.8 ? 'Anh cắt nhanh hơn em rồi đấy! Đèn pin soi không kịp!' : 'Không phải nghĩ. Cắt!'], ['thao', 'Cháo nóng đây, ăn rồi làm tiếp.']]; } },
      { label: 'Gặt ngay trong đêm', cost: (g) => `gọi máy, ${vnd(g.state.crop.area * E.hire.harvestMachine)}; lúa non thì hụt ít thóc`, if: (g) => !fl(g).than,
        act: (g) => { g.order('harvest', 'machine'); return [['dien', 'Phải. Xanh nhà hơn già đồng.']]; } },
      { label: 'Để chờ', cost: 'bão yếu thì lời, bão mạnh thì lúa đổ', act: () => [['dien', 'Thế thì tháo nước ruộng ra đã. Rồi về ngủ, nếu ngủ được.']] },
    ],
  },
  mat_trang: {
    ch: 2, title: 'Sáng hôm sau', solemn: true, when: (g) => !g.state.storm && ((g.state.crop?.lodging ?? 0) > 0.05 || (last(g) && ago(g) > 2 && ago(g) < 40 && (last(g).failed || profit(last(g)) < 0))) && had(g, 'tinh_so'),
    lines: () => [
      ['lam', '(Ra ruộng từ lúc chưa sáng. Không biết bắt đầu từ chỗ nào.)'],
      ['so', '"Lúa đổ thì tháo nước ngay, ba bốn khóm buộc một mà dựng."'],
      ['so', '"Mất trắng. Mai cấy lại."'],
      ['dien', 'Bố cháu viết câu ấy xong thì ngồi bờ ruộng hút hết bao thuốc. Rồi mai ông ấy cấy lại thật.'],
    ],
    done: (g) => page(g, 3),
  },
  hoi_lang: {
    ch: 2, title: 'Hội làng', when: (g) => year(g) >= 1 && last(g) && !last(g).failed && last(g).kgPerSao >= 190 && ago(g) > 8 && ago(g) < 60,
    lines: (g) => [
      ['ong_bay', `Lâm này, nghe bảo ruộng cháu được ${num(Math.round(last(g).kgPerSao))} cân một sào?`],
      ['ong_bay', 'Cháu bón thế nào, chỉ bác với.'],
      ['lam', 'Bác hỏi cháu ạ? …Cháu ấy ạ?'],
      ['ha', 'Bố ơi, bố đỏ mặt kìa.'],
    ],
    choices: [
      { label: 'Kể hết, từ bón lót trở đi', cost: 'mất một tối, được tiếng', act: (g) => { g.state.riceDemand = Math.min(E.market.riceDemandMax, g.state.riceDemand + 15); mood(g, 3); bond(g, 'bay', 1); bond(g, 'dien', 1); return [['ong_bay', 'Ra thế. Để bác bảo con gái bác trên phố mua gạo nhà cháu.'], ['dien', 'Nói được cho người khác hiểu là hiểu thật rồi đấy.']]; } },
      { label: '"Tại giống tốt thôi bác ạ."', cost: 'đùa cho qua', act: () => [['ong_bay', 'Khiêm tốn quá. Giống nhà bác cũng thế mà.']] },
    ],
  },
  trang_nam: {
    ch: 2, title: 'Hai tạ một sào', free: true, when: (g) => bestKg(g) >= 200 && ago(g) > 3 && had(g, 'tinh_so'),
    lines: () => [
      ['so', '"Phân chia ba lần: lót, thúc, đón đòng. Đừng dồn một lúc."'],
      ['lam', 'Bố biết hết từ hồi ấy rồi.'],
      ['so', '"Nó gọi về, bảo bận."'],
      ['lam', '…'],
    ],
    done: (g) => page(g, 5),
  },
  trang_bon: {
    ch: 2, title: 'Trang bốn', solemn: true, when: (g) => year(g) >= 2 && last(g)?.season === 'mua' && ago(g) > 10 && ago(g) < 120 && had(g, 'tinh_so'),
    lines: () => [
      ['so', '"Vụ này được mùa nhất từ trước tới nay. Thằng Lâm đỗ. Mừng. Lo."'],
      ['lam', 'Sau trang này bố chỉ ghi năm sào. Bác Điền, sào thứ sáu đâu hả bác?'],
      ['dien', 'Trời sắp mưa đấy. Mai nói.'],
      ['lam', 'Bác ơi, nếu cả đời không rực rỡ thì sao?'],
      ['dien', 'Thì vẫn phải ra thăm nước, cháu ạ.'],
    ],
    done: (g) => page(g, 4),
  },
  o_hay_di: {
    ch: 2, title: 'Bữa cơm cuối năm', when: (g) => year(g) >= 2 && doy(g) >= 345 && had(g, 'trang_bon'),
    lines: (g) => [
      ['thao', `Ba năm rồi đấy anh. Trong nhà có ${vnd(g.state.cash)}${g.state.debt > 0 ? `, nợ ${vnd(g.state.debt)}` : ', không nợ ai'}.`],
      ['dt', 'Lâm ơi, công ty cũ đang tuyển lại. Họ hỏi đúng tên cậu.'],
      ['ha', 'Con thì ở đâu cũng được. Con nói thật đấy.'],
      ['bin', 'Con không đi đâu. Con còn con trâu… à, trâu nhà ông Bảy.'],
    ],
    choices: [
      { label: 'Ở lại làm tiếp', cost: 'ruộng vẫn là ruộng nhà', act: (g) => { mood(g, 4); return [['thao', 'Em cũng đoán thế. Em mua thêm bao giống rồi.']]; } },
      { label: 'Trả ruộng, trở lại phố', cost: 'khép lại câu chuyện ở đây', act: (g) => { fl(g).ve_pho = true; return [['thao', 'Vâng. Thế để em gói bát.']]; }, next: 'ket_pho' },
    ],
  },
  ket_pho: {
    ch: 2, title: 'Trở lại phố', solemn: true, when: () => false,
    lines: (g) => [
      ['lam', 'Tuấn này, sổ của bố anh. Trong đấy ghi ruộng nào trũng, ruộng nào gò.'],
      ['tuan', `Anh cầm về mà giữ chứ. …Thôi được, em giữ hộ. ${g.state.seasons.length} vụ của anh em cũng chép thêm vào.`],
      ['dien', 'Đi thì đi. Ruộng nó không giận ai đâu.'],
      ['bin', 'Bố ơi, trên phố có ếch không?'],
    ],
    done: (g) => { g.state.over = { day: g.state.day, reason: 've_pho' }; },
  },
  // ---------- Chương 3. Giữ ruộng ----------
  tuan_di: {
    ch: 3, title: 'Anh Tuấn bỏ ruộng', when: (g) => year(g) >= 3 && !g.state.crop && monthOf(g.state.day) === 0 && g.totalSao + 5 <= E.start.maxSao,
    lines: () => [
      ['tuan', 'Anh Lâm, qua Tết em đi khu công nghiệp. Lương đều, có bảo hiểm.'],
      ['tuan', 'Năm sào nhà em, anh trông hộ. Vụ đầu em không lấy tiền thuê.'],
      ['lam', 'Thế dự án ốc nhồi của chú?'],
      ['tuan', 'Ốc nó đi hết rồi anh. Nó đi trước em.'],
    ],
    choices: [
      { label: 'Nhận cả 5 sào', cost: 'thêm 5 sào thuê, vụ tới miễn tiền thuê', act: (g) => { g.state.rentedSao += 5; g.state.freeRent = 5; bond(g, 'tuan', 1); return [['tuan', 'Bờ phía mương hay rò, anh nhớ ngó. Em biết vì em đào.'], ['lam', '…Hóa ra là chú.']]; } },
      { label: 'Anh không kham nổi', cost: 'ruộng bên bỏ hoang, vụ tới nhiều sâu bệnh, chuột hơn', act: (g) => { g.state.wild = true; bond(g, 'tuan', -1); return [['tuan', 'Vâng. Thế để cỏ mọc vậy.'], ['dien', 'Ruộng bỏ là chuột về đẻ. Vụ tới cháu thăm đồng kỹ vào.']]; } },
    ],
  },
  may_dau: {
    ch: 3, title: 'Cái máy đầu tiên', when: (g) => Boolean(g.state.assets.tractor) && g.state.day - g.state.assets.tractor.boughtDay < 40,
    lines: () => [
      ['bin', 'Bố ơi cho con ngồi lên! Con chỉ ngồi thôi!'],
      ['ong_bay', 'Máy to nhỉ. Trâu nhà bác nhìn nó từ sáng tới giờ.'],
      ['trau', '(suy nghĩ về nghề nghiệp)'],
      ['lam', 'Máy này cháu chạy được, có hướng dẫn. …Tiếng Nhật.'],
    ],
    choices: [
      { label: 'Cày giúp bác Điền trước', cost: 'mất 1 ngày công, có thêm khách cày', act: (g) => { work(g, 1); const m = (g.state.moreCustomers ??= {}); m.tractor = (m.tractor ?? 0) + 5; bond(g, 'dien', 1); return [['dien', 'Ruộng bác xưa nay chưa thẳng thế bao giờ. Để bác nói với mấy nhà trong xóm.']]; } },
      { label: 'Nhận khách trả tiền luôn', cost: 'như bình thường', act: () => [['ong_bay', 'Ừ, sòng phẳng thế cũng dễ tính.']] },
    ],
  },
  cong_ty: {
    ch: 3, title: 'Công ty hỏi thuê cánh đồng', when: (g) => year(g) >= 4 && g.totalSao >= 10 && !g.state.crop,
    lines: () => [
      ['loa', 'Mời các hộ có ruộng xứ Đồng Trũng ra nhà văn hóa họp về việc cho doanh nghiệp thuê đất.'],
      ['ong_bay', 'Họ muốn thuê liền một dải. Nhà tôi già rồi, ai làm thì tôi cho thuê.'],
      ['dien', 'Cháu tính sao? Không ai làm thì họ làm.'],
    ],
    choices: [
      { label: 'Đi từng nhà, xin được làm', cost: 'mất 5 ngày công, vụ tới có thêm 10 sào cho thuê', act: (g) => { work(g, 5); g.state.rentBonus = 10; bond(g, 'bay', 1); return [['ong_bay', 'Cho người làng thuê thì tôi còn ra bờ chửi được. Cứ lấy ruộng nhà tôi.']]; } },
      { label: 'Nhận cày thuê cho công ty', cost: 'cần máy cày; thêm 10 sào khách mỗi vụ', if: (g) => Boolean(g.state.assets.tractor), act: (g) => { const m = (g.state.moreCustomers ??= {}); m.tractor = (m.tractor ?? 0) + 10; return [['dien', 'Cũng là một cách. Đất vẫn có người cày.']]; } },
      { label: 'Kệ, nhà mình lo nhà mình', cost: 'vụ tới ít ruộng cho thuê hơn', act: (g) => { g.state.rentBonus = -5; return [['dien', 'Ừ. Để xem họ làm được mấy vụ.']]; } },
    ],
  },
  ha_do: {
    ch: 3, title: 'Giấy báo của Hà', solemn: true, when: (g) => year(g) >= 4 && doy(g) >= 212 && doy(g) < 300, next: 'tien_dau',
    lines: (g) => [
      ['bin', 'Chị Hà đỗ rồi! Chị Hà đỗ đại học rồi!'],
      ['thao', 'Đâu, đưa mẹ xem. …Đưa mẹ xem lại lần nữa.'],
      ['ha', 'Con không đi cũng được.'],
      fl(g).noi_that ? ['ha', 'Năm lớp tám bố kể thật chuyện tiền cho con. Con biết nhà mình đang có bao nhiêu.'] : ['ha', 'Năm lớp tám bố bảo con đừng lo. Bố nói câu ấy là con biết phải lo.'],
      ['lam', '…'],
    ],
  },
  tien_dau: {
    ch: 3, title: 'Tiền đâu cho con đi?', solemn: true, when: () => false, next: 'sao_sau',
    lines: (g) => [
      ['thao', `Nhập học, học phí kỳ đầu, tiền trọ: ${vnd(E.college.first)}. Rồi mỗi tháng gửi thêm ${vnd(E.college.month)}, còn lại con nó vay sinh viên với đi làm thêm.`],
      ['lam', `(Trong nhà có ${vnd(g.state.cash)}.)`],
    ],
    choices: [
      { label: 'Lấy tiền để dành', cost: 'trả ngay 20 triệu', if: (g) => g.state.cash >= E.college.first, act: (g) => { g.pay('education', E.college.first); g.state.college = 48; return [['thao', 'Tiền để dành thì để dành cho việc này chứ còn việc gì.']]; } },
      { label: 'Đi vay', cost: 'nợ thêm 20 triệu, lãi 9% một năm', if: (g) => g.creditLimit() - g.state.debt >= E.college.first, act: (g) => { g.borrow(E.college.first); g.pay('education', E.college.first); g.state.college = 48; return [['lam', 'Ký xong rồi. Chữ ký anh vẫn như hồi ký hợp đồng.']]; } },
      { label: 'Nhượng một sào ruộng', cost: 'đủ 20 triệu, nhà còn bớt đi một sào', act: (g) => { g.state.ownSao -= 1; g.earn('land', E.college.first); g.pay('education', E.college.first); g.state.college = 48; fl(g).nhuong = true; return [['lam', 'Một sào. Ruộng thì còn làm ra thóc được.'], ['thao', 'Anh vừa nói giống ai ấy nhỉ?']]; } },
    ],
  },
  sao_sau: {
    ch: 3, title: 'Sào thứ sáu', solemn: true, when: () => false,
    lines: (g) => [
      ['dien', 'Cháu ngồi xuống đây. Có tờ giấy này bác giữ hơn hai mươi năm rồi.'],
      ['dien', 'Năm cháu đỗ đại học, bố cháu sang đây lúc nửa đêm. Ông ấy bảo: "Anh lấy hộ tôi một sào."'],
      ['dien', 'Bác hỏi có tiếc không. Ông ấy cười, bảo ruộng thì còn làm ra thóc được, chứ chữ thì phải đúng năm mới học được.'],
      ['dien', 'Rồi dặn bác đừng kể, sợ cháu ở trên ấy học không yên.'],
      ['dien', fl(g).nhuong ? 'Bố cháu cũng chọn thế.' : 'Cháu còn có cách khác. Bố cháu không có cách ấy.'],
    ],
    choices: [
      { label: 'Sao bác không nói với cháu?', cost: 'giận', act: (g) => { page(g, 6); fl(g).gian = true; bond(g, 'dien', -1); return [['dien', 'Bác định nói mỗi lần cháu về. Mà cháu về có hai lần.'], ['so', '"Một sào đổi một đứa con nên người. Không tiếc."']]; } },
      { label: '(Ngồi im với bác)', cost: 'ấm nước nguội dần', act: (g) => { page(g, 6); bond(g, 'dien', 1); return [['dien', '…Trời tối rồi. Mai còn ra thăm nước.'], ['so', '"Một sào đổi một đứa con nên người. Không tiếc."']]; } },
    ],
  },
  trang_bay: {
    ch: 3, title: 'Trang áp chót', solemn: true, when: (g) => had(g, 'sao_sau') && since(g, 'sao_sau') > 60,
    lines: () => [
      ['so', '"Giữ bờ, giữ nước. Còn bờ còn nước là còn ruộng."'],
      ['so', '"Nếu nó về thì nhờ bác Điền đưa sổ này cho nó."'],
      ['thao', 'Bố viết câu này năm nào hả anh?'],
      ['lam', 'Năm anh bảo Tết bận, không về được.'],
    ],
    done: (g) => page(g, 7),
  },
  // ---------- Chương 4. Cánh đồng của mình ----------
  bac_om: {
    ch: 4, title: 'Bác Điền ốm', solemn: true, when: (g) => year(g) >= 5 && doy(g) >= 250 && doy(g) < 300 && had(g, 'sao_sau'),
    lines: () => [
      ['ong_bay', 'Lâm ơi, bác Điền nằm viện huyện từ tối qua. Không sao đâu, nhưng phải nằm.'],
      ['ong_bay', 'Ba sào nhà bác ấy chín rục rồi. Nhà có mỗi ông ấy.'],
    ],
    choices: [
      { label: 'Ra gặt giúp bác', cost: 'mất 4 ngày công', play: 'gat', act: (g, x = 0.5) => { work(g, 4); fl(g).giup_bac = true; bond(g, 'dien', 2); note(g, 'Gặt giúp bác Điền ba sào'); return [['lam', '(Lúa bác thẳng hàng. Không có khóm nào là "tính năng" cả.)'], ['dien', x > 0.9 ? 'Ông Bảy bảo cháu gặt không sót khóm nào. Bác nghe mà khỏe ra.' : 'Gặt sót đầu bờ phía tây rồi. Bác nằm đây bác cũng biết.']]; } },
      { label: 'Thuê máy gặt cho bác', cost: `mất ${vnd(3 * E.hire.harvestMachine)}`, act: (g) => { if (g.pay('hire', 3 * E.hire.harvestMachine)) { fl(g).giup_bac = true; bond(g, 'dien', 1); } return [['dien', 'Tốn kém làm gì. …Ừ, cảm ơn cháu.']]; } },
      { label: 'Lo lúa nhà mình trước', cost: 'không mất gì', act: (g) => { fl(g).bo_bac = true; bond(g, 'dien', -2); return [['ong_bay', 'Ừ, nhà ai chả bận. Để bác gọi thằng cháu.']]; } },
    ],
  },
  vo_chong_tre: {
    ch: 4, title: 'Đôi vợ chồng trẻ', when: (g) => had(g, 'bac_om') && since(g, 'bac_om') > 30, next: 'do_1',
    lines: () => [
      ['dung', 'Anh Lâm ơi, vợ chồng em mới ở phố về. Bác Điền bảo sang hỏi anh.'],
      ['dung', 'Em nghĩ trồng lúa chắc cũng như chạy quảng cáo: có số liệu, có tối ưu.'],
      ['lam', 'Ừ. Chỉ khác là cây lúa nó không biết chú nghĩ thế.'],
      ['dung', 'Anh cho em hỏi ba câu thôi ạ.'],
    ],
  },
  do_1: {
    ch: 4, title: 'Câu hỏi thứ nhất', when: () => false, next: 'do_2',
    lines: () => [['dung', 'Lân thì em bón lúc nào hả anh? Em định để lúa lớn rồi bón cho chắc.']],
    choices: quiz(['Bón lót hết, trước khi cấy', 'Đợi làm đòng hãy bón', 'Lúc nào rảnh thì bón'], 0, 'Lân tan chậm, rễ non cần sớm. Chú bón hết từ đầu.'),
  },
  do_2: {
    ch: 4, title: 'Câu hỏi thứ hai', when: () => false, next: 'do_3',
    lines: () => [['dung', 'Lúa đẻ nhánh kín ruộng rồi, sao bác Điền lại bảo em tháo nước ra? Em sợ nó chết khát.']],
    choices: quiz(['Giữ nước thật sâu cho an toàn', 'Phơi vài ngày cho rễ sâu, gốc cứng', 'Bón thêm đạm cho nó khỏe'], 1, 'Tắt đi bật lại ấy mà. Phơi năm bảy hôm cho cứng gốc, tới lúc làm đòng thì cho nước vào ngay.'),
  },
  do_3: {
    ch: 4, title: 'Câu hỏi thứ ba', when: () => false,
    lines: () => [['dung', 'Em thấy trên lá có mấy con nhện với bọ rùa. Em mua thuốc rồi, chiều nay phun nhé?']],
    choices: quiz(['Phun luôn cho chắc', 'Khoan, mấy con ấy ăn rầy giúp mình', 'Phun một nửa thôi'], 2 - 1, 'Con có ích đấy. Vạch gốc đếm rầy đã, quá ngưỡng mới phun.'),
  },
  dung_gat: {
    ch: 4, title: 'Dũng gặt vụ đầu', free: true, when: (g) => { const d = storyOf(g).dung; return Boolean(d) && !d.kg && g.state.day - d.day >= DUNG_DAYS; },
    lines: (g) => {
      const kg = dungKg(storyOf(g).dung);
      return [
        ['dung', `Anh Lâm! Nhà em được ${kg} cân một sào!`],
        ...(kg >= 150 ? [['lam', 'Vụ đầu của anh không được thế đâu.'], ['dien', 'Vụ đầu của nó, bác cười ba hôm.']] : [['lam', 'Vụ đầu mà. Ghi lại hết đi, sang năm đọc.'], ['dien', 'Câu ấy bác nghe ở đâu rồi nhỉ?']]),
        ['dung', 'Em mua quyển sổ rồi anh ạ. Trang đầu ghi gì hả anh?'],
      ];
    },
    done: (g) => { const d = storyOf(g).dung; d.kg = dungKg(d); mood(g, 3); },
  },
  ...keepsakes(),
  ...verdicts(),
  ha_goi: {
    ch: 4, title: 'Hà gọi về', when: (g) => year(g) >= 7 && doy(g) >= 28 && doy(g) < 50 && had(g, 'ha_do'),
    lines: () => [
      ['ha', 'Bố ơi, con đang nghĩ ra trường thì làm gì. Con muốn làm cái gì giúp được làng mình.'],
      ['ha', 'Bạn con hỏi quê tớ làm gì, con bảo nhà tớ trồng lúa, khá niche.'],
      ['lam', 'Dữ liệu không khớp với server gốc à?'],
      ['ha', 'Bố ơi, câu đấy từ đời nào rồi.'],
    ],
    choices: [
      { label: 'Con cứ đi đi, ruộng có bố', cost: 'nói xong thì im một lúc', act: (g) => { fl(g).ha = 'di'; return [['ha', 'Vâng. Con đi rồi con vẫn về mà. Không như bố đâu.']]; } },
      { label: 'Bao giờ muốn về thì về', cost: 'nói xong thì im một lúc', act: (g) => { fl(g).ha = 've'; return [['ha', 'Bố để phần con một góc ruộng nhé. Trũng cũng được.']]; } },
    ],
  },
  tra_ruong: {
    ch: 4, title: 'Bác trả lại sào ruộng', solemn: true, next: 'trang_cuoi', when: (g) => had(g, 'trang_bay') && had(g, 'bac_om') && (bestYear(g) >= E.household.yearTotalCheck || year(g) >= 9) && ago(g) > 5,
    lines: (g) => [
      ['dien', 'Bác khỏe rồi, nhưng lưng thì không. Tờ giấy này cháu cầm về.'],
      ['lam', 'Bác mua của bố cháu cơ mà.'],
      ['dien', 'Bác chỉ giữ hộ thôi.'],
      ['dien', fl(g).bo_bac ? 'Vụ bác ốm, cháu bận. Bác hiểu. Bố cháu có năm cũng thế.' : fl(g).gian ? 'Cháu giận bác mấy hôm, bác biết. Giận thế là phải.' : 'Bố cháu mà thấy ruộng bây giờ thì ông ấy lại chê hàng cấy lệch.'],
    ],
    choices: [
      { label: 'Nhận lại sào ruộng', cost: 'nhà có thêm 1 sào', act: (g) => { g.state.ownSao += 1; fl(g).nhan = true; return [['lam', `Nhà cháu có ${num(g.state.ownSao)} sào. Cháu ghi vào sổ nhé.`]]; } },
      { label: 'Bác cứ làm, cháu cày cho', cost: 'ruộng vẫn của bác', act: (g) => { fl(g).nhan = false; return [['dien', 'Thế thì cày cho thẳng. Bác vẫn ngồi trên bờ xem đấy.']]; } },
    ],
  },
  trang_cuoi: {
    ch: 4, title: 'Trang sổ của mình', solemn: true, when: () => false,
    lines: (g) => [
      ['lam', '(Trang cuối để trắng. Bố để dành.)'],
      ...lastPage(g).map((t) => ['so', `"${t}"`]),
      bestYear(g) >= E.household.yearTotalCheck ? ['thao', 'Viết xong chưa anh? Ra mà xem, lúa vàng kín cả cánh đồng rồi.'] : ['thao', 'Viết xong chưa anh? Em đi làm về rồi, vào ăn cơm gạo mới.'],
      ['loa', 'Cảm ơn anh Lâm IT đã sửa loa cho thôn. Kính chúc… rè… rè…'],
    ],
    done: (g) => {
      page(g, 8);
      fl(g).ket = bestYear(g) >= E.household.yearTotalCheck ? 'Cánh đồng' : 'Một chân trong một chân ngoài';
      storyOf(g).last8 = lastPage(g);
      award(g, 'nguoi_giu');
    },
  },
};
// Mỗi lời hứa một cảnh mở đầu: [chương, điều kiện, câu thoại, đáp khi hứa, đáp khi chưa hứa]
function vows() {
  const free = (g) => !vowOf(g) && g.state.day - storyOf(g).last >= 5;
  const list = {
    dieu: [1, (g) => doy(g) >= 192 && doy(g) < 220, [['bin', 'Bố ơi, con làm diều xong rồi. Đuôi dài hơn con luôn.'], ['bin', 'Bố đi thả với con nhé? Nhiệm vụ hệ thống đấy.']], [['bin', 'Bố hứa rồi nhé! Con ghi vào tường rồi!']], [['bin', 'Vâng. Con thả ở trong sân cũng được.']]],
    hop: [1, (g) => year(g) >= 1 && doy(g) >= 255 && doy(g) < 290, [['ha', 'Bố, lớp con họp phụ huynh. Bố bận gặt thì thôi ạ.'], ['lam', '(Nó nói chữ "thôi" trước cả khi mình trả lời.)']], [['ha', 'Vâng. …Bố nhớ rửa chân nhé.']], [['ha', 'Vâng, con biết mà.']]],
    chua: [1, (g) => year(g) >= 2 && doy(g) >= 32 && doy(g) < 60, [['thao', 'Đầu năm em muốn lên chùa. Từ hôm về quê mình chưa đi đâu với nhau.']], [['thao', 'Em nhớ đấy nhé. Em nhớ giỏi hơn cái lịch của anh.']], [['thao', 'Ừ, việc đồng đang gấp mà.']]],
    le: [1, (g) => year(g) >= 3 && doy(g) >= 140 && doy(g) < 165, [['bin', 'Bố, hôm tổng kết con lên sân khấu. Con đứng hàng thứ ba.'], ['bin', 'Bố đến thì con vẫy. Không đến thì con… đứng thôi.']], [['bin', 'Bố nhìn hàng thứ ba nhé!']], [['bin', 'Vâng ạ.']]],
    tham: [3, (g) => had(g, 'ha_do') && since(g, 'ha_do') > 90, [['thao', 'Con Hà gầy đi đấy anh. Gọi điện nó cứ bảo con ổn.'], ['lam', 'Câu ấy ngày xưa anh cũng nói suốt.']], [['thao', 'Anh mang gạo mới lên cho con. Nhớ cả ít trứng.']], [['thao', 'Ừ, để hết vụ rồi tính.']]],
  };
  return Object.fromEntries(Object.entries(list).map(([id, [ch, when, lines, yes, no]]) => {
    const v = VOWS[id];
    return [`hua_${id}`, {
      ch, title: 'Một lời hứa', free: true, when: (g) => free(g) && when(g), lines: () => lines,
      choices: [
        { label: 'Hứa', cost: `đi trong ${v.days} ngày tới, mất ${v.labor} ngày công${v.money ? `, ${vnd(v.money)}` : ''}`, act: (g) => { makeVow(g, id); return yes; } },
        { label: 'Chưa dám hứa', cost: 'không hứa thì không lỡ hẹn', act: (g) => { mood(g, -1); return no; } },
      ],
    }];
  }));
}
// Ba kết theo tay nghề. open: xong lời thoại thì mở bảng kết.
function verdicts() {
  const lines = {
    1: (g) => [
      ['dien', `Bác nói thật nhé: <b>cấy chưa tốt</b>. Sáu khâu cháu mới nắm được ${known(g)}.`],
      ['lam', 'Bác ơi, có cho thi lại không ạ?'],
      ['dien', `Ruộng năm nào chả thi lại. Khâu yếu nhất: ${weakest(g)[0].toLowerCase()}. ${weakest(g)[2]}`],
      ['bin', 'Con thấy bố cấy đẹp mà. Đẹp kiểu riêng.'],
    ],
    2: (g) => [
      ['dien', `Bác chấm rồi: <b>cấy tốt</b>. Sáu khâu nắm được ${known(g)}.`],
      ['thao', 'Thấy chưa, em bảo anh làm được mà.'],
      ['dien', `Còn khâu này nữa: ${weakest(g)[0].toLowerCase()}. ${weakest(g)[2]}`],
      ['lam', 'Vâng, để cháu đưa vào bản cập nhật vụ sau.'],
    ],
    3: () => [
      ['dien', 'Cả sáu khâu, khâu nào cũng đúng. Bác hết cái để dạy rồi.'],
      ['dien', '<b>Chúc mừng cháu, cháu đã nắm vững quy trình cấy lúa.</b>'],
      ['tuan', 'Từ nay ai gọi anh là "tập làm ruộng" thì em cãi hộ!'],
      ['lam', 'Cháu cảm ơn bác. …Mai bác vẫn ra bờ xem cháu chứ ạ?'],
      ['dien', 'Ra chứ. Xem thôi.'],
    ],
  };
  return Object.fromEntries([1, 2, 3].map((r) => [`cham_${r}`, {
    ch: 1, title: 'Bác Điền chấm', free: true, open: 'ending', when: (g) => due(g, r), lines: lines[r],
    done: (g) => { storyOf(g).rank = r; if (r > 1) { mood(g, r * 2); award(g, `ket_${r}`); note(g, r === 3 ? 'Bác Điền công nhận nắm vững quy trình' : 'Bác Điền chấm cấy tốt'); } },
  }]));
}
// Xong hết việc của một chương thì được một món của bố.
function keepsakes() {
  const lines = {
    1: [['dien', 'Cái liềm này bố cháu cho bác mượn từ năm nào. Giờ trả.'], ['lam', 'Cán mòn đúng chỗ ngón tay. Cầm vừa tay cháu bác ạ.']],
    2: [['thao', 'Em dọn gác bếp, thấy cái cuốc này. Cán khắc chữ "L".'], ['lam', 'Bố làm cho anh năm lớp bảy. Anh cuốc đúng một hôm rồi bỏ.']],
    3: [['bin', 'Bố ơi, trong nón có tờ giấy!'], ['so', '"Nắng thì đội. Đừng có ra vẻ."'], ['lam', '(Đội vào. Vừa.)']],
    4: [['ha', 'Cả nhà đứng sát vào! Chú Tuấn đừng giơ tay!'], ['bin', 'Con trâu che mất bố rồi!'], ['ha', 'Kệ. Ảnh này đẹp nhất đấy.']],
  };
  return Object.fromEntries(Object.entries(lines).map(([n, text]) => [`ky_vat_${n}`, {
    ch: 1, title: KEEP[n][1], free: true, when: (g) => chapterDone(g, Number(n)), lines: () => text,
    done: (g) => { const st = storyOf(g); (st.keep ??= []).push(KEEP[n][0]); mood(g, 4); note(g, `Nhận ${KEEP[n][1].toLowerCase()}`); if (n === '4') award(g, 'nguoi_lang'); },
  }]));
}
function quiz(options, right, why) {
  return options.map((label, i) => ({
    label,
    act: (g) => {
      const f = fl(g); f.quiz = (f.quiz ?? 0) + (i === right ? 1 : 0);
      return i === right ? [['lam', why], ['dung', 'Để em ghi lại.']] : [['dien', 'Khoan đã, đừng nghe anh ấy.'], ['dien', why]];
    },
  }));
}

// Cảnh tới lượt trong ngày, hoặc null. busy: có việc gấp vừa hiện.
export function pickScene(g, busy = false) {
  const s = g.state, st = storyOf(g);
  if (s.over || s.duel) return null;
  if (st.no !== s.cropNo) { st.no = s.cropNo; st.n = 0; }
  for (const [id, e] of Object.entries(SCENES)) {
    if (e.sheet || st.seen[id] !== undefined) continue;
    if ((busy || s.storm) && !e.urgent) continue;
    if (!e.urgent && !e.free && (st.n >= PER_CROP || s.day - st.last < GAP)) continue;
    if (e.when(g)) return id;
  }
  return null;
}
export function sceneForSheet(name, g) {
  if (g.state.duel || g.state.over) return null;
  return Object.keys(SCENES).find((id) => SCENES[id].sheet === name && !had(g, id) && SCENES[id].when(g)) ?? null;
}
// Đánh dấu đã tới; chain: nối liền cảnh trước thì không tính thêm. Trả về tên chương nếu vừa sang chương mới.
export function openScene(g, id, chain = false) {
  const st = storyOf(g), e = SCENES[id];
  st.seen[id] = g.state.day; st.open = id;
  if (!chain && !e.free) { st.n += 1; st.last = g.state.day; }
  if (e.solemn) quiet(g);
  if (e.ch > st.ch) { st.ch = e.ch; return `Chương ${e.ch}: ${CHAPTERS[e.ch]}`; }
  return null;
}
export function closeScene(g) { storyOf(g).open = null; }
export const choicesOf = (e, g) => e.choices?.filter((c) => !c.if || c.if(g));
