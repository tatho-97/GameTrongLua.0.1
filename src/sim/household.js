// Chi tiêu gia đình, tinh thần, và chi phí mỗi sào để so sánh cách làm.
import { E, rand, uniform } from './core.js';

export const LIVING = {
  tan_tien: { name: 'Tằn tiện', mul: 0.85, morale: -1.5 },
  binh_thuong: { name: 'Bình thường', mul: 1, morale: 0 },
  thoai_mai: { name: 'Thoải mái', mul: 1.2, morale: 2 },
};

export const riceNeedKg = () => E.household.people * E.household.riceKgPerPerson;

// Danh sách khoản chi của một tháng (m: 0-11). Học và chữa bệnh không co giãn theo mức sống.
export function monthlyBills(state, m) {
  const h = E.household;
  const k = LIVING[state.living].mul;
  const bills = [
    { cat: 'food', amount: (h.food - riceNeedKg() * E.market.rice) * k },
    { cat: 'utilities', amount: h.utilities * k },
    { cat: 'transport', amount: (h.transport / 12) * k },
  ];
  const eduShare = h.educationByMonth[m] / 19;
  if (eduShare) bills.push({ cat: 'education', amount: h.education * eduShare });
  if (m === 1) bills.push({ cat: 'tet', amount: h.tet * k });
  if (m % 3 === 2) bills.push({ cat: 'clothesHome', amount: (h.clothesHome / 4) * k });
  // Ốm đau: xác suất 25%/tháng, trung bình 2 triệu/lần -> kỳ vọng 6 triệu/năm.
  if (rand(state) < 0.25) bills.push({ cat: 'medical', amount: (h.medical / 3) * uniform(state, 0.3, 1.7) });
  const expected = (h.ceremony * h.ceremonyByMonth[m]) / h.ceremonyEach;
  const count = Math.floor(expected) + (rand(state) < expected % 1 ? 1 : 0);
  if (count) bills.push({ cat: 'ceremony', amount: count * h.ceremonyEach });
  return bills;
}

// Tổng chi kỳ vọng một năm, gồm gạo tính theo giá mua.
export function expectedYearlySpend() {
  const h = E.household;
  return h.food * 12 + h.utilities * 12 + h.transport + h.education + h.medical + h.ceremony + h.tet + h.clothesHome;
}

export function laborBudget(state) {
  return E.labor.perMonth * (0.7 + 0.3 * Math.min(1, state.morale / 60));
}

// Chi phí tiền mặt chuẩn cho 1 sào, dùng cho bảng so sánh và màn gợi ý.
export function standardCost({ land, transplant, care, harvest }) {
  const { inputs: i, hire: h } = E;
  const fert = i.need.n * i.price.n + i.need.p * i.price.p + i.need.k * i.price.k;
  return fert + 2 * i.spray + i.waterFee
    + (transplant === 'machine' ? h.transplantMachine : i.seed + (transplant === 'hand' ? h.transplantHand : 0))
    + (land === 'self' ? 0 : h.landMachine)
    + (care === 'self' ? 0 : h.carePerCong)
    + (harvest === 'self' ? 0 : h.harvestMachine);
}
