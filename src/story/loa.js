// Loa phường: mỗi tuần một bản tin. Tin nước, tin giá, tin bão là số thật của ván; phần còn lại để vui.
import { rand } from '../sim/core.js';
import { prices } from '../sim/market.js';
import { dayMonth, num } from '../ui/format.js';
import { fun } from './events.js';

const CHAT = [
  'Nhà ông Bảy lạc mất con trâu. Trâu tự về rồi.',
  'Ai nhặt được chiếc dép bên trái thì liên hệ anh Lâm IT.',
  'Đề nghị các cháu không thả diều gần loa. Loa rất sợ.',
  'Bà Tám tìm gà. Gà đang ở nhà bà Tám.',
  'Tối nay nhà văn hóa họp. Nội dung: họp về việc ít người đi họp.',
  'Anh Tuấn nhắn cả thôn: dự án vẫn đang tiến triển.',
  'Đề nghị chủ nhân con ngỗng ra đưa bưu tá xuống khỏi cây.',
  'Thông báo hôm qua là nhầm. Thông báo hôm nay thì chưa biết.',
  'Con trâu nhà ông Bảy đã quen với máy cày. Máy cày thì chưa.',
];

export function bulletin(g) {
  const s = g.state, f = fun(g), p = prices(s).fresh;
  if (s.storm) return `Bão dự kiến tới ngày ${dayMonth(s.storm.day)}. Bà con tháo nước, lúa chín thì gặt sớm.`;
  const week = (f.week = (f.week ?? 0) + 1);
  const days = (s.canalPlan ?? []).map((x, i) => (x ? dayMonth(s.day + i) : null)).filter(Boolean);
  const diff = p - (f.price ?? p);
  f.price = p;
  const price = `Thóc tươi ${num(Math.round(p / 10) * 10)} đ/kg${Math.abs(diff) < 20 ? '' : `, ${diff > 0 ? 'tăng' : 'giảm'} ${num(Math.round(Math.abs(diff) / 10) * 10)} đ`}.`;
  const water = days.length === 7 ? 'Tuần này ngày nào mương cũng có nước.' : days.length ? `Mương có nước ngày ${days.join(', ')}.` : 'Tuần này mương cạn.';
  if (f.hot && week % 6 === 0) return 'Nhắc lại: nhà anh Lâm không thu hoạch hai tấn một sào. Xin đừng hỏi bí quyết.';
  const info = s.crop?.phase === 'growing' ? water : price;
  if (week % 3) return info;
  const i = Math.floor(rand(f) * CHAT.length), pick = i === f.chat ? (i + 1) % CHAT.length : i;
  f.chat = pick;
  return `${info} ${CHAT[pick]}`;
}
export const LOA_CHAT = CHAT;
