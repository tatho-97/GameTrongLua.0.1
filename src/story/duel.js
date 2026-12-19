// Mã thách đấu: một chữ vụ (X xuân, M mùa) + 5 chữ là thời tiết, sâu bệnh, giá.
// Gặt xong nối thêm kết quả: XAB2CD-207-735 = 207 kg/sào, lãi 735 nghìn/sào (N735 là lỗ).
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const SEEDS = ABC.length ** 5;

export function encode(seed, season, result) {
  let x = seed, t = '';
  for (let i = 0; i < 5; i += 1) { t = ABC[x % ABC.length] + t; x = Math.floor(x / ABC.length); }
  const k = result && Math.round(result.profitPerSao / 1000);
  return `${season === 'xuan' ? 'X' : 'M'}${t}${result ? `-${Math.round(result.kgPerSao)}-${k < 0 ? 'N' : ''}${Math.abs(k)}` : ''}`;
}
// Trả về { seed, season, rival } hoặc null nếu mã sai.
export function decode(text) {
  const m = /^([XM])([A-HJ-NP-Z2-9]{5})(?:-(\d{1,3})-(N?)(\d{1,5}))?$/.exec(String(text).toUpperCase().replace(/\s+/g, ''));
  if (!m) return null;
  const seed = [...m[2]].reduce((a, c) => a * ABC.length + ABC.indexOf(c), 0);
  return { seed, season: m[1] === 'X' ? 'xuan' : 'mua', rival: m[3] === undefined ? null : { kg: Number(m[3]), profit: Number(m[5]) * (m[4] ? -1 : 1) * 1000 } };
}
