// Đoán bệnh cho lúa. Game chỉ cho xem dấu hiệu; người chơi tự kết luận rồi mới phun.
// Dấu hiệu theo tài liệu khuyến nông, viết gọn; đây là cơ chế game, không phải chẩn đoán thật.
// c.puzzle = { id: sự thật, tries, tried: [], wait } ; c.known = các bệnh đã đoán đúng trong vụ.
import { E, rand } from '../sim/core.js';
import { growth } from '../sim/season.js';
import { visiblePests } from '../sim/advice.js';
import { fun, note } from './events.js';

export const ANSWERS = {
  oc_buou_vang: 'Ốc bươu vàng', sau_cuon_la: 'Sâu cuốn lá', dao_on: 'Đạo ôn', ray_nau: 'Rầy nâu', thieu_dam: 'Thiếu đạm', khong_sao: 'Không sao cả',
};
// cell: ô trong symptoms_48x48. answer: đáp án đúng.
export const SIGNS = {
  oc_buou_vang: { cell: 0, leaf: 'Mạ cụt ngang gốc, mất từng khóm, lá nổi trên nước.', root: 'Trên bờ và cọc có từng chùm trứng hồng.', hint: 'Cụt ngang thế kia là bị cắn. Con gì đẻ trứng hồng thì con ấy cắn.' },
  sau_cuon_la: { cell: 1, leaf: 'Lá bị khâu dọc lại như cái ống, có vệt trắng dài.', root: 'Gốc sạch, khô ráo.', hint: 'Bóc cái ống lá ra xem bên trong có gì không.' },
  dao_on: { cell: 2, leaf: 'Vết hình thoi, giữa xám, viền nâu.', root: 'Gốc bình thường. Mấy hôm nay trời âm u, sương nhiều.', hint: 'Vết ấy trông như mắt én. Nhớ ngừng đạm đã.' },
  ray_nau: { cell: 3, leaf: 'Lá vàng úa dần từ dưới lên, có chòm bắt đầu khô.', root: 'Vạch gốc ra, bám kín con nhỏ màu nâu.', hint: 'Đừng nhìn lá, nhìn cái gốc ấy.' },
  thieu_dam: { cell: 4, answer: 'thieu_dam', leaf: 'Cả ruộng vàng nhạt đều, lá già vàng trước, không có vết.', root: 'Ít nhánh, cây thấp. Không thấy con gì.', hint: 'Vàng đều mà không có vết thì không phải bệnh. Mở sổ phân ra xem đã bón mấy cân.' },
  ben_re: { cell: 5, answer: 'khong_sao', leaf: 'Lúa mới cấy, lá hơi vàng và rủ.', root: 'Nhổ thử một khóm: rễ mới trắng tinh đang nhú ra.', hint: 'Cháu mới chuyển nhà cháu có mệt không? Nó cũng thế.' },
  thien_dich: { cell: 6, answer: 'khong_sao', leaf: 'Lá xanh tốt, có nhện giăng tơ và bọ rùa bò.', root: 'Vạch mấy gốc mới thấy một hai con rầy.', hint: 'Nhện với bọ rùa nó ăn cái gì, cháu biết không?' },
};
const answerOf = (id) => SIGNS[id].answer ?? id;

// Gọi mỗi sáng: thấy lạ thì ra một câu đố.
export function look(g) {
  const s = g.state, c = s.crop;
  if (c?.phase !== 'growing') return;
  c.known ??= []; c.puzzle ??= null;
  const f = growth(c, s.day), p = c.puzzle;
  if (p && PEST(p.id) && !c.pests.some((x) => x.id === p.id && x.severity >= 0.05)) c.puzzle = null;
  if (f >= 0.95) { c.puzzle = null; return; }
  const sick = visiblePests(c).find((x) => !c.known.includes(x.id));
  if (sick && (!c.puzzle || !PEST(c.puzzle.id))) { c.puzzle = make(sick.id); return; }
  if (c.puzzle || c.omened || s.duel) return;
  const hungry = c.fert.n < 0.55 * E.inputs.need.n && !s.orders.some((o) => o.task === 'fertilize');
  const id = f > 0.02 && f < 0.07 && rand(fun(g)) < 0.08 ? 'ben_re'
    : f > 0.26 && f < 0.55 && hungry ? 'thieu_dam'
      : f > 0.3 && f < 0.8 && rand(fun(g)) < 0.015 ? 'thien_dich' : null;
  if (id) { c.omened = true; c.puzzle = make(id); }
}
const PEST = (id) => !SIGNS[id].answer;
const make = (id) => ({ id, tries: 0, tried: [], wait: 0 });
const right = (g) => { const f = fun(g); f.right = (f.right ?? 0) + 1; };

// Trả về { spray: true } nếu phải chọn cách phun, hoặc { lines, then? } nếu xong ngay.
export function guess(g, answer) {
  const c = g.state.crop, p = c.puzzle;
  if (answer !== 'khong_sao' && answer !== 'thieu_dam') return { spray: true };
  if (answerOf(p.id) === answer) {
    right(g); c.puzzle = null;
    if (answer === 'thieu_dam') return { lines: [['dien', 'Đúng. Đói chứ không ốm. Bón thúc vào, vài hôm là xanh lại.']], then: 'fertilize' };
    return { lines: p.id === 'ben_re'
      ? [['lam', 'Hôm qua vẫn chạy bình thường mà!'], ['dien', 'Nó đang bén rễ. Để yên ít hôm là xanh. Không phun gì là giỏi đấy.']]
      : [['dien', 'Phải. Mấy con ấy làm không công cho mình. Phun là chết cả bọn có ích.'], ['lam', 'Cháu có đồng nghiệp rồi.']] };
  }
  p.tries += 1; p.tried.push(answer); p.wait = g.state.day + 3;
  return { lines: [['dien', answer === 'khong_sao' ? 'Bác thì thấy có sao đấy. Vài hôm nữa ra nhìn lại cho kỹ.' : 'Vàng thì vàng, nhưng không phải đói đâu. Nhìn lại lá với gốc đi.']] };
}

// Sau khi phun xong: bác nhận xét. Trả về lời thoại hoặc null.
export function afterSpray(g) {
  const c = g.state.crop, r = c?.sprayed;
  if (!r) return null;
  c.sprayed = null;
  const p = c.puzzle;
  if (r.hit) {
    if (c.known?.includes(r.target)) return null;
    (c.known ??= []).push(r.target);
    right(g);
    if (p?.id === r.target) c.puzzle = null;
    return [['lam', `Có bug thật này bác: ${ANSWERS[r.target].toLowerCase()}.`], ['dien', `Bớc gì. Nhưng đoán đúng rồi đấy, phun trúng là đỡ ngay.`]];
  }
  if (!p) return null;
  note(g, 'Phun nhầm thuốc một lần');
  if (!PEST(p.id)) { c.puzzle = null; return [['dien', p.id === 'thieu_dam' ? 'Phun mà lúa vẫn vàng. Nó đói đạm chứ có ốm đâu, tiền thuốc ấy mua phân là xanh rồi.' : 'Phun phí rồi. Ruộng có sao đâu, giờ nhện với bọ rùa chết hết.']]; }
  p.tries += 1; p.tried.push(r.target); p.wait = 0;
  return [['dien', 'Phun xong chẳng đỡ tí nào. Không phải cái cháu đoán đâu, ra nhìn lại đi.']];
}
