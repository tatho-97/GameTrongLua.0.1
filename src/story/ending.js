// Ba kết theo tay nghề: hết bốn vụ bác Điền chấm. Sau đó chơi tiếp vẫn lên được kết cao hơn, không bị hạ.
// Chỉ chấm việc người chơi quyết được; lúa đổ vì bão không tính.
export const EXAM = 4, KNOWN = 3; // số vụ trước khi chấm; số vụ làm đúng thì coi như nắm được một khâu
export const STEPS = { // khâu: [tên, hệ số tối thiểu của vụ, cần sửa gì]
  timing: ['Cấy đúng vụ', 0.98, 'Cấy trong khung ngày đẹp, đừng để mạ già.'],
  water: ['Giữ nước', 0.95, 'Lúa làm đòng và trỗ thì không được thiếu nước.'],
  nutrition: ['Bón phân', 0.95, 'Bón đủ ba lần: lót, thúc, đón đòng.'],
  weeds: ['Làm cỏ', 0.94, 'Cỏ quá một phần ba ruộng là phải làm ngay.'],
  pests: ['Trừ sâu bệnh', 0.95, 'Ra ruộng xem sớm, đoán cho đúng rồi mới phun.'],
  harvest: ['Gặt đúng lúc', 0.94, 'Lúa chín vàng là gặt, đừng sớm quá hay để rụng.'],
};
const IDS = Object.keys(STEPS);
export const ENDINGS = {
  1: { name: 'Cấy chưa tốt', id: 'ket_1', icon: 'young' },
  2: { name: 'Cấy tốt', id: 'ket_2', icon: 'rice' },
  3: { name: 'Nắm vững quy trình', id: 'ket_3', icon: 'sack' },
};
// Các khâu làm đúng trong một vụ; vụ mất trắng thì không khâu nào được tính.
export const stepsOf = (x) => (x.failed || !x.breakdown ? [] : IDS.filter((k) => x.breakdown.factors[k] >= STEPS[k][1] - 1e-9));
export function progress(g) {
  const n = Object.fromEntries(IDS.map((k) => [k, 0]));
  for (const x of g.state.seasons) for (const k of stepsOf(x)) n[k] += 1;
  return n;
}
export const known = (g) => Object.values(progress(g)).filter((x) => x >= KNOWN).length;
export function rank(g) { const n = known(g); return n === IDS.length ? 3 : n >= 3 ? 2 : 1; }
// Tới lúc mở kết r chưa: đủ vụ, đúng hạng, và cao hơn kết đã nhận.
export const due = (g, r) => g.state.seasons.length >= EXAM && rank(g) === r && r > (g.state.story?.rank ?? 0);
// Khâu yếu nhất còn chưa nắm được.
export function weakest(g) {
  const p = progress(g), k = IDS.filter((x) => p[x] < KNOWN).sort((a, b) => p[a] - p[b])[0];
  return k ? STEPS[k] : null;
}
