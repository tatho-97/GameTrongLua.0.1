// Điều phối ván chơi: mỗi lần gọi nextDay() là một ngày. state là JSON thuần để lưu máy.
import { E, DAYS_PER_YEAR, DAYS_PER_MONTH, dayOfYear, fixed, monthOf, yearOf, clamp } from './core.js';
import { growDay, growth, newCrop, rollWeather, stageAt } from './season.js';
import { explainLoss, yieldPerSao } from './yield.js';
import { prices, rollPrices } from './market.js';
import { LIVING, laborBudget, monthlyBills, riceNeedKg } from './household.js';
import { BUSY_MONTHS, BY_HAND, SWAP_MAX } from './hands.js';
import { HIRE_PRICE, monthlyRepair, priceFor, resaleValue, totalResale } from './assets.js';

const CARE = ['fertilize', 'weed', 'spray'];
const FARM_IN = ['sellFresh', 'sellDry', 'sellRice', 'bran', 'service', 'ownRice', 'animals'];
const FARM_OUT = ['seed', 'fertilizer', 'pesticide', 'waterFee', 'rent', 'hire', 'fuel', 'milling', 'repair', 'animalFeed'];

export class Game {
  constructor(seed = 1) {
    this.state = {
      version: 1, rng: seed | 0, day: 0,
      cash: E.start.cash, debt: 0, dueBase: 0, repaid: 0, arrears: 0, missed: 0, over: null,
      ownSao: E.start.ownSao, rentedSao: 0, rentOffer: E.start.rentOfferPerSeason,
      morale: E.start.morale, living: 'binh_thuong',
      laborLeft: E.labor.perMonth, laborToday: 1,
      oddJobs: true, oddJobsLeft: E.household.oddJobsByMonth[0], 
      services: true, serviceLeft: {},
      assets: {}, crop: null, nursery: null, orders: [], waterTarget: null,
      stock: { fresh: 0, freshAge: 0, dry: 0, quality: 1 }, stockVariety: 'thuong', drying: [],
      riceDemand: E.market.riceDemandStart, riceLeft: E.market.riceDemandStart, sellRiceMonthly: false,
      priceNoise: 0, weather: { rainCm: 0, storm: 0, canal: true }, storm: null,
      years: [], month: { in: {}, out: {} }, lastMonth: null,
      seasons: [], events: [], cropNo: 0,
    };
  }

  // Ván thách đấu: cùng mã thì cùng thời tiết, sâu bệnh, giá và độ màu của đất, dù hai người chơi khác nhau.
  static duel(seed, season, rival = null) {
    const g = new Game(seed);
    g.state.duel = { seed, season, rival };
    while (dayOfYear(g.state.day) < E.seasons[season].open) g.nextDay();
    Object.assign(g.state, { cash: E.start.cash, debt: 0, arrears: 0, dueBase: 0, missed: 0, morale: E.start.morale, rentOffer: 0, years: [], month: { in: {}, out: {} }, lastMonth: null });
    return g;
  }

  static load(json) {
    const g = new Game();
    g.state = JSON.parse(json);
    if (g.state.crop) g.state.crop.applied ??= { ...g.state.crop.fert }; // ván lưu từ bản trước
    return g;
  }
  save() { return JSON.stringify(this.state); }

  // ---------- Tiền ----------
  get year() {
    const y = yearOf(this.state.day);
    return (this.state.years[y] ??= { in: {}, out: {} });
  }
  book(side, cat, amount) {
    for (const r of [this.year, this.state.month]) r[side][cat] = (r[side][cat] ?? 0) + amount;
  }
  creditLimit() { return E.loan.unsecured + E.loan.assetShare * totalResale(this.state); }

  earn(cat, amount) {
    const s = this.state;
    this.book('in', cat, amount);
    const back = Math.min(s.arrears, amount);
    s.arrears -= back;
    s.cash += amount - back;
  }
  borrow(amount) {
    const s = this.state;
    if (amount <= 0 || s.debt + amount > this.creditLimit()) return false;
    s.debt += amount; s.cash += amount;
    return true;
  }
  repay(amount) {
    const s = this.state;
    const x = clamp(amount, 0, Math.min(s.debt, s.cash));
    s.debt -= x; s.cash -= x; s.repaid += x;
    return x;
  }
  // Khoản tự chọn: thiếu tiền thì vay; hết hạn mức thì thôi.
  pay(cat, amount, forCrop = false) {
    const s = this.state;
    if (s.cash < amount && !this.borrow(amount - s.cash)) return false;
    s.cash = Math.max(0, s.cash - amount);
    this.book('out', cat, amount);
    if (forCrop && s.crop) s.crop.cost += amount;
    return true;
  }
  // Khoản bắt buộc của gia đình: không đủ thì thành nợ khất.
  mustPay(cat, amount, forCrop = false) {
    const s = this.state;
    if (this.pay(cat, amount, forCrop)) return;
    if (forCrop && s.crop) s.crop.cost += amount;
    this.book('out', cat, amount);
    s.arrears += amount - s.cash;
    s.cash = 0;
    s.morale = Math.max(0, s.morale - 4);
  }

  // ---------- Hành động của người chơi; trả về true nếu nhận ----------
  get totalSao() { return this.state.ownSao + this.state.rentedSao; }

  rentLand(sao) {
    const s = this.state;
    if (s.crop || sao <= 0 || sao > s.rentOffer || this.totalSao + sao > E.start.maxSao) return false;
    s.rentedSao += sao; s.rentOffer -= sao;
    return true;
  }
  returnLand(sao) {
    const s = this.state;
    if (s.crop || sao <= 0 || sao > s.rentedSao) return false;
    s.rentedSao -= sao;
    return true;
  }
  buy(id) {
    const s = this.state;
    if (!E.assets[id] || s.assets[id]) return false;
    const paid = priceFor(id, this.totalSao);
    if (!this.pay('capex', paid)) return false;
    s.assets[id] = { boughtDay: s.day, paid };
    return true;
  }
  sell(id) {
    const s = this.state;
    if (!s.assets[id]) return false;
    s.cash += resaleValue(s, id);
    delete s.assets[id];
    return true;
  }

  // Ngâm ủ, gieo mạ. Cần cho tự cấy và thuê cấy tay; cấy máy đã gồm mạ khay.
  sowNursery(season, variety, area) {
    const s = this.state;
    const c = E.seasons[season];
    const d = dayOfYear(s.day);
    if (s.nursery || area > this.totalSao || d < c.open || d > c.lastTransplant - c.seedlingDays) return false;
    const cost = E.inputs.seed * area;
    if (!this.pay('seed', cost)) return false;
    s.nursery = { season, variety, area, day: s.day, cost };
    return true;
  }

  startCrop(season, variety, area) {
    const s = this.state;
    const c = E.seasons[season];
    const d = dayOfYear(s.day);
    if (s.crop || !(area > 0) || area > this.totalSao || d < c.open || d > c.lastTransplant) return false;
    s.crop = newCrop(s, season, variety, area);
    s.crop.no = ++s.cropNo;
    s.crop.water = 2;
    const rented = Math.max(0, Math.min(area, s.rentedSao) - (s.freeRent ?? 0));
    s.freeRent = 0;
    if (rented) this.mustPay('rent', E.inputs.rent * rented, true);
    if (s.wild) { s.crop.pestMul = 1.3; s.crop.rat += 0.02; s.wild = false; } // ruộng bên bỏ hoang
    return true;
  }

  // task: land | transplant | harvest | fertilize | weed | spray
  // method: self | hand (thuê người) | machine (thuê máy) | own (máy nhà). dose: kg/sào {n,p,k}.
  // skill: 0..1, kết quả màn tự tay làm; không chơi thì là 0.
  // target: tên sâu bệnh người chơi đoán; không đoán thì phun trúng hết.
  order(task, method, dose, skill = 0, target = null) {
    const s = this.state;
    const c = s.crop;
    if (!c || s.orders.some((o) => o.task === task)) return false;
    const frac = growth(c, s.day);
    if (task === 'land' && c.phase !== 'land') return false;
    if (task === 'transplant') {
      if (c.phase !== 'transplant' || dayOfYear(s.day) > E.seasons[c.season].lastTransplant) return false;
      if (method === 'self' || method === 'hand') {
        const n = s.nursery;
        if (!n || n.season !== c.season || n.variety !== c.variety || n.area < c.area) return false;
        if (s.day - n.day < E.seasons[c.season].seedlingDays) return false;
      }
    }
    if (task === 'harvest' && (c.phase !== 'growing' || frac < 0.85)) return false;
    if (CARE.includes(task) && !(c.phase === 'growing' || (task === 'fertilize' && c.phase === 'transplant'))) return false;
    if (method === 'own' && !Object.keys(s.assets).some((id) => E.assets[id].task === task)) return false;
    const allowed = { land: ['self', 'machine', 'own', ...(this.canPlough() ? ['buffalo'] : [])], transplant: ['self', 'hand', 'machine', 'own'], harvest: ['self', 'machine', 'own'] };
    if (!(allowed[task] ?? ['self', 'hand']).includes(method)) return false;
    // Làm tiếp phần còn dở nếu trước đó đã dừng giữa chừng.
    const done = { land: c.landDone, transplant: c.planted, harvest: c.harvested }[task] ?? 0;
    if (task === 'spray' && s.ducks) s.ducks.in = false; // phun thuốc thì phải nhốt vịt
    s.orders.push({ task, method, dose: dose ?? null, left: c.area - done, skill, ...(target && { target }) });
    return true;
  }
  // Dừng một việc; phần đã làm, đã trả tiền thì giữ nguyên.
  cancel(task) {
    const s = this.state;
    const n = s.orders.length;
    s.orders = s.orders.filter((o) => o.task !== task);
    return s.orders.length < n;
  }

  // ---------- Vịt, trâu ----------
  buyDucks() {
    const s = this.state, n = E.ducks.count;
    if (s.ducks || !this.pay('animalBuy', n * E.ducks.price)) return false;
    s.ducks = { n, day: s.day, in: false };
    return true;
  }
  ducksOk() { const c = this.state.crop, f = c ? growth(c, this.state.day) : 0; return c?.phase === 'growing' && f >= E.ducks.from && f < E.ducks.to && !this.state.orders.some((o) => o.task === 'spray'); }
  herdDucks(on) {
    const s = this.state;
    if (!s.ducks || (on && !this.ducksOk())) return false;
    s.ducks.in = on;
    return true;
  }
  sellDucks() {
    const s = this.state;
    if (!s.ducks || s.day - s.ducks.day < E.ducks.sellDays) return 0;
    const money = Math.round(s.ducks.n * E.ducks.survive) * E.ducks.sell;
    this.earn('animals', money);
    s.ducks = null;
    return money;
  }
  buyBuffalo(name) {
    const s = this.state;
    if (s.buffalo || !this.pay('animalBuy', E.buffalo.price)) return false;
    s.buffalo = { name, day: s.day };
    return true;
  }
  buffaloValue() {
    const b = this.state.buffalo, B = E.buffalo;
    return b ? B.price * 0.9 + (B.grown - B.price * 0.9) * Math.min(1, (this.state.day - b.day) / B.valueDays) : 0;
  }
  sellBuffalo() {
    const s = this.state;
    if (!s.buffalo || s.orders.some((o) => o.method === 'buffalo')) return 0;
    const money = this.buffaloValue();
    this.earn('animals', money);
    s.buffalo = null;
    return money;
  }
  canPlough() { const s = this.state; return Boolean(s.buffalo) && s.day - s.buffalo.day >= E.buffalo.growDays; }

  // ---------- Đổi công: số dương là hàng xóm nợ mình ----------
  get swap() { return (this.state.swap ??= { tuan: 0, bay: 0, dien: 0 }); }
  canLend(who) { const s = this.state; return s.laborLeft >= 1 && this.swap[who] < SWAP_MAX && (this.swap[who] < 0 || BUSY_MONTHS.includes(monthOf(s.day))); }
  lendDay(who) {
    if (!this.canLend(who)) return false;
    this.state.laborLeft -= 1; this.swap[who] += 1;
    return true;
  }
  callHelp(who) {
    const s = this.state, n = this.swap[who];
    if (n <= 0 || !s.orders.some((o) => o.method === 'self')) return 0;
    this.swap[who] = 0;
    this.addHelp(n);
    return n;
  }
  // Người tới giúp: làm ngay hôm sau, không trừ vào ngày công của mình.
  addHelp(n) { const s = this.state; s.help = (s.help ?? 0) + n; s.laborLeft += n; }

  // ---------- Bán và cất trữ ----------
  sellFresh(kg = Infinity) {
    const s = this.state;
    const x = Math.min(kg, s.stock.fresh);
    if (x <= 0) return 0;
    const money = x * prices(s, s.stockVariety).fresh * (1 - 0.04 * Math.max(0, s.stock.freshAge - 2));
    s.stock.fresh -= x;
    this.earn('sellFresh', money);
    return money;
  }
  yardCapacity() { return this.state.assets.brick_yard ? E.assets.brick_yard.yardKg : E.market.yardKg; }
  storeCapacity() { return this.state.assets.granary ? E.assets.granary.storeKg : E.market.storeKg; }
  // Chuyển thóc tươi ra sân phơi, tối đa theo sân và kho còn trống.
  dry(kg = Infinity) {
    const s = this.state;
    const onYard = s.drying.reduce((a, l) => a + l.kg, 0);
    const room = this.storeCapacity() - s.stock.dry - onYard * E.market.dryingYield;
    const x = Math.min(kg, s.stock.fresh, this.yardCapacity() - onYard, Math.max(0, room) / E.market.dryingYield);
    if (x <= 0) return 0;
    s.stock.fresh -= x;
    s.drying.push({ kg: x, labor: (x / 100) * E.labor.dryPer100kg, sun: 0, quality: 1 - 0.04 * Math.max(0, s.stock.freshAge - 2) });
    return x;
  }
  sellDry(kg = Infinity) {
    const s = this.state;
    const x = Math.min(kg, s.stock.dry);
    if (x <= 0) return 0;
    const money = x * prices(s, s.stockVariety).dry * s.stock.quality;
    s.stock.dry -= x;
    this.earn('sellDry', money);
    return money;
  }
  // Xay thóc khô thành gạo: trả tiền xay, bán cám. Trả về kg gạo.
  mill(paddyKg) {
    const s = this.state;
    const x = Math.min(paddyKg, s.stock.dry);
    if (x <= 0) return 0;
    const own = Boolean(s.assets.rice_mill);
    if (!this.pay('milling', x * (own ? E.assets.rice_mill.power : E.market.millingFee))) return 0;
    s.stock.dry -= x;
    this.earn('bran', x * E.market.branYield * E.market.branPrice);
    return x * E.market.millingYield;
  }
  sellRice(kg) {
    const s = this.state;
    const rice = this.mill(Math.min(kg, s.riceLeft) / E.market.millingYield);
    s.riceLeft -= rice;
    this.earn('sellRice', rice * prices(s, s.stockVariety).rice * s.stock.quality);
    return rice;
  }

  // ---------- Vòng thời gian ----------
  nextDay() {
    const s = this.state;
    if (s.over) return;
    if (s.duel) s.rng = (fixed(s.duel.seed, s.day, 3) * 2 ** 32) | 0;
    if (s.day % DAYS_PER_MONTH === 0) this.startMonth();
    s.laborToday = 1 + (s.help ?? 0);
    s.help = 0;
    rollWeather(s);
    rollPrices(s);
    this.workOrders();
    this.dryLots();
    if (s.ducks) { this.useLabor(E.ducks.labor); this.mustPay('animalFeed', s.ducks.n * E.ducks.feedDay * (s.ducks.in ? 0.5 : 1)); }
    this.workServices();
    this.workOddJobs();
    if (s.crop?.phase === 'growing') {
      const cost = growDay(s, s.crop);
      if (cost) this.mustPay('fuel', cost, true);
      if (growth(s.crop, s.day) > 1.4) this.finishCrop(true);
    } else if (s.crop && s.crop.planted === 0 && dayOfYear(s.day) > E.seasons[s.crop.season].lastTransplant) {
      this.finishCrop(true); // lỡ thời vụ
    }
    if (s.stock.fresh > 0) s.stock.freshAge += 1;
    const d = dayOfYear(s.day);
    if (d === E.seasons.xuan.close || d === E.seasons.mua.close) this.closeSeason();
    s.day += 1;
    // Mỗi vụ có thêm ruộng cho thuê, mở ngay sáng ngày người chơi quyết định vụ mới.
    const next = dayOfYear(s.day);
    if (next === E.seasons.xuan.open || next === E.seasons.mua.open) {
      s.rentOffer = s.duel ? 0 : Math.max(0, E.start.rentOfferPerSeason + (s.rentBonus ?? 0));
      s.rentBonus = 0;
    }
  }

  startMonth() {
    const s = this.state;
    const m = monthOf(s.day);
    s.lastMonth = s.month;
    s.month = { in: {}, out: {} };
    s.laborLeft = Math.max(0, laborBudget(s) - (s.laborDebt ?? 0)); // laborDebt: ngày công đã đi vắng từ tháng trước
    s.laborDebt = 0;
    if (s.buffalo) s.laborLeft = Math.max(0, s.laborLeft - E.buffalo.laborMonth);
    if (BUSY_MONTHS.includes(m)) for (const [who, n] of Object.entries(this.swap)) if (n < 0) { // tới mùa thì trả công
      const x = Math.min(-n, s.laborLeft);
      s.laborLeft -= x; this.swap[who] += x;
    }
    s.oddJobsLeft = E.household.oddJobsByMonth[m];
    s.morale = clamp(s.morale + LIVING[s.living].morale + (60 - s.morale) * 0.05, 0, 100);

    const cut = s.wageCut?.months > 0 ? s.wageCut.amount : 0;
    if (cut) s.wageCut.months -= 1;
    this.earn('wage', E.household.spouseWage - cut);
    if (s.buffalo) this.mustPay('animalFeed', E.buffalo.feedMonth);
    if (s.college > 0) { s.college -= 1; this.mustPay('education', E.college.month); }
    if (s.debt > 0) this.mustPay('interest', (s.debt * E.loan.rateYear) / 12);
    const repair = monthlyRepair(s);
    if (repair) this.mustPay('repair', repair);

    const loss = s.assets.granary ? E.assets.granary.storageLoss : E.market.storageLoss;
    s.stock.dry *= 1 - loss;

    for (const b of monthlyBills(s, m)) this.mustPay(b.cat, b.amount);
    // Ăn gạo nhà trước, thiếu mới mua.
    const need = riceNeedKg();
    const own = Math.min(need, this.mill(need / E.market.millingYield));
    if (own) this.book('in', 'ownRice', (own / E.market.millingYield) * prices(s, s.stockVariety).dry);
    if (need - own > 1e-9) this.mustPay('rice', (need - own) * E.market.rice);

    s.riceLeft = s.riceDemand;
    if (s.sellRiceMonthly && s.stock.dry > 1) {
      this.sellRice(s.riceLeft);
      if (s.riceLeft < 0.5) s.riceDemand = Math.min(E.market.riceDemandMax, s.riceDemand + E.market.riceDemandGrowth);
    }
    if (s.assets.rice_mill) {
      const a = E.assets.rice_mill;
      const kg = Math.min(a.customerKgMonth, (s.laborLeft / a.laborPerTon) * 1000);
      s.laborLeft -= (kg / 1000) * a.laborPerTon;
      this.earn('service', kg * E.market.millingFee);
      this.mustPay('fuel', kg * a.power);
    }
  }

  useLabor(want) {
    const s = this.state;
    const x = Math.min(want, s.laborToday, s.laborLeft);
    s.laborToday -= x; s.laborLeft -= x;
    return x;
  }

  laborPerSao(task, method) {
    const s = this.state;
    if (method === 'buffalo') return E.buffalo.ploughLabor;
    if (method === 'own') return Object.values(E.assets).find((a) => a.task === task).labor;
    let l = E.labor[task];
    if (task === 'harvest' && s.assets.thresher) l = E.assets.thresher.harvestLabor;
    if (s.story?.keep?.includes(CARE.includes(task) ? 'care' : task)) l *= 0.95; // kỷ vật của bố
    return s.assets.good_tools ? l * E.assets.good_tools.laborMul : l;
  }

  // Cấy khéo tay thì nhanh hơn, tối đa 5%.
  orderLabor(o) { return this.laborPerSao(o.task, o.method) * (o.task === 'transplant' ? 1 - 0.05 * (o.skill ?? 0) : 1); }

  cashPerSao(o) {
    let c = 0;
    if (o.method === 'machine') c = E.hire[HIRE_PRICE[o.task]];
    else if (o.method === 'own') c = Object.values(E.assets).find((a) => a.task === o.task).fuel;
    else if (o.method === 'hand') c = o.task === 'transplant' ? E.hire.transplantHand : E.hire.carePerCong * E.labor[o.task];
    return c;
  }

  workOrders() {
    const s = this.state;
    for (const o of s.orders) {
      const c = s.crop;
      if (!c) break;
      let sao;
      if (BY_HAND.includes(o.method)) {
        const per = this.orderLabor(o);
        sao = Math.min(o.left, Math.min(s.laborToday, s.laborLeft) / per);
        if (sao <= 1e-9) continue;
      } else sao = Math.min(o.left, o.method === 'machine' ? E.hire.machineSaoPerDay : E.hire.handSaoPerDay);

      const labor = this.cashPerSao(o) * sao;
      let goods = 0;
      let cat = null;
      if (o.task === 'fertilize') {
        goods = sao * ['n', 'p', 'k'].reduce((a, x) => a + o.dose[x] * E.inputs.price[x], 0);
        cat = 'fertilizer';
      } else if (o.task === 'spray') { goods = sao * E.inputs.spray; cat = 'pesticide'; }
      if (labor + goods > 0 && s.cash < labor + goods && !this.borrow(labor + goods - s.cash)) continue;
      if (labor) this.pay(o.method === 'own' ? 'fuel' : 'hire', labor, true);
      if (goods) this.pay(cat, goods, true);
      if (BY_HAND.includes(o.method)) c.labor += this.useLabor(sao * this.orderLabor(o));
      c.methods[o.task] = o.method;
      o.left -= sao;
      this.applyWork(c, o, sao);
      if (o.left <= 1e-6) this.completeTask(c, o);
    }
    s.orders = s.crop ? s.orders.filter((o) => o.left > 1e-6) : [];
  }

  applyWork(c, o, sao) {
    const s = this.state;
    const share = sao / c.area;
    const frac = growth(c, s.day);
    if (o.task === 'land') c.landDone += sao;
    else if (o.task === 'transplant') { c.planted += sao; c.plantedDaySum += sao * s.day; }
    else if (o.task === 'fertilize') {
      // Bón lệch thời điểm thì cây hấp thu kém.
      const eff = {
        n: frac <= 0.35 || (frac >= 0.4 && frac <= 0.6) ? 1 : 0.6,
        p: frac <= 0.12 ? 1 : 0.5,
        k: frac <= 0.65 ? 1 : 0.5,
      };
      for (const x of ['n', 'p', 'k']) {
        c.applied[x] += o.dose[x] * share;
        c.fert[x] += o.dose[x] * eff[x] * share;
      }
    } else if (o.task === 'harvest') {
      const y = yieldPerSao(c, s.day, o.method, o.skill);
      const kg = y.kg * sao;
      c.harvested += sao; c.harvestKg += kg;
      c.value += kg * prices(s, c.variety).fresh;
      c.breakdown = { ...y, loss: explainLoss(y) };
      if (s.stock.fresh <= 0) s.stock.freshAge = 0;
      s.stock.fresh += kg;
      s.stockVariety = c.variety; // giản lược: kho mang tên giống vụ mới nhất
    }
  }

  completeTask(c, o) {
    const s = this.state;
    c.log.push({ task: o.task, day: s.day, stage: stageAt(growth(c, s.day)).sprite, phase: c.phase, ...(o.dose && { dose: o.dose }) });
    if (o.task === 'land') {
      c.phase = 'transplant';
      if (this.canPlough()) this.addManure(E.buffalo.manureKg / c.area);
    }
    else if (o.task === 'transplant') {
      c.transplantDay = Math.round(c.plantedDaySum / c.planted);
      c.phase = 'growing';
      if (o.method === 'self' || o.method === 'hand') {
        c.seedlingAge = c.transplantDay - s.nursery.day;
        c.cost += s.nursery.cost;
        s.nursery = null;
      }
      this.mustPay('waterFee', E.inputs.waterFee * c.area, true);
    } else if (o.task === 'weed') c.weed *= 0.1; // phun, làm cỏ: tính khi xong cả ruộng
    else if (o.task === 'spray') {
      c.sprays += 1;
      const eff = s.assets.sprayer ? E.assets.sprayer.sprayEff : 0.82;
      // Phun sớm thì dứt điểm; để lan rộng mới phun thì ổ sâu còn lại mọc tiếp.
      const hit = !o.target || c.pests.some((p) => p.id === o.target && p.severity >= 0.05);
      if (hit) for (const p of c.pests) {
        p.severity *= 1 - eff;
        if (p.severity < 0.05) p.severity = 0;
      }
      if (o.target) c.sprayed = { target: o.target, hit }; // để bác Điền nhận xét
    }
    else if (o.task === 'harvest') this.finishCrop(false);
  }

  // Phân chuồng: kg đạm quy đổi mỗi sào, lần bón sau tự gợi ý bớt đi.
  addManure(x) {
    const s = this.state, c = s.crop, n = Math.round(Math.min(1, x) * 10) / 10;
    c.manureN = (c.manureN ?? 0) + n;
    c.applied.n += n; c.fert.n += n;
    c.log.push({ task: 'manure', day: s.day, stage: stageAt(growth(c, s.day)).sprite, phase: c.phase, dose: { n, p: 0, k: 0 } });
    return n;
  }

  finishCrop(failed) {
    const s = this.state;
    const c = s.crop;
    if (s.owedGrain > 0) { // thóc đã bán non
      const x = Math.min(s.owedGrain, s.stock.fresh);
      s.stock.fresh -= x; s.owedGrain -= x;
    }
    if (s.ducks) s.ducks.in = false;
    s.seasons.push({
      no: c.no, season: c.season, year: yearOf(s.day), area: c.area, variety: c.variety, failed,
      kg: c.harvestKg, kgPerSao: c.harvestKg / c.area, value: c.value, cost: c.cost,
      profitPerSao: (c.value - c.cost) / c.area, breakdown: c.breakdown,
      day: s.day, labor: c.labor, harvestMethod: c.methods.harvest ?? null, fert: c.applied,
    });
    if (s.nursery?.season === c.season) s.nursery = null;
    s.crop = null; s.orders = []; s.waterTarget = null;
  }

  dryLots() {
    const s = this.state;
    for (const l of s.drying) {
      if (l.labor > 1e-9) l.labor -= this.useLabor(l.labor);
      if (s.weather.rainCm < 0.1) { if (l.labor <= 1e-9) l.sun += 1; }
      else if (s.weather.rainCm > 1) l.quality *= s.assets.brick_yard ? 0.99 : 0.97;
      if (l.sun >= 3) {
        const kg = l.kg * E.market.dryingYield;
        s.stock.quality = (s.stock.quality * s.stock.dry + l.quality * kg) / (s.stock.dry + kg);
        s.stock.dry += kg;
      }
    }
    s.drying = s.drying.filter((l) => l.sun < 3);
  }

  // Làm thuê bằng máy nhà, sau khi xong việc nhà trong ngày.
  workServices() {
    const s = this.state;
    const d = dayOfYear(s.day);
    for (const id of Object.keys(s.assets)) {
      const a = E.assets[id];
      if (!a.task) continue;
      if (a.windows.some(([from]) => from === d)) s.serviceLeft[id] = a.customers + (s.moreCustomers?.[id] ?? 0);
      if (!s.services || !a.windows.some(([x, y]) => d >= x && d <= y) || !(s.serviceLeft[id] > 0)) continue;
      const sao = Math.min(s.serviceLeft[id], Math.min(s.laborToday, s.laborLeft) / a.labor);
      if (sao <= 0 || !this.pay('fuel', sao * a.fuel)) continue;
      this.useLabor(sao * a.labor);
      s.serviceLeft[id] -= sao;
      this.earn('service', sao * E.hire[HIRE_PRICE[a.task]]);
    }
  }

  workOddJobs() {
    const s = this.state;
    if (!s.oddJobs || s.oddJobsLeft <= 0) return;
    const x = this.useLabor(Math.min(s.oddJobsLeft, s.laborToday));
    s.oddJobsLeft -= x;
    if (x > 0) this.earn('oddJob', x * E.household.oddJobWage);
  }

  // Chốt sổ cuối vụ: trả một phần dư nợ đầu vụ; tiền trả sớm trong vụ được tính vào. Lỡ hai lần liền thì thua.
  closeSeason() {
    const s = this.state;
    const due = clamp(s.dueBase * E.loan.dueShare - s.repaid, 0, s.debt);
    const missed = s.arrears > 0 || s.cash < due;
    this.repay(due);
    s.dueBase = s.debt; s.repaid = 0;
    s.missed = missed ? s.missed + 1 : 0;
    if (missed) s.events.push({ day: s.day, type: 'missed_payment' });
    if (s.missed >= 2) s.over = { day: s.day, reason: 'no_qua_han' };
    s.events = s.events.slice(-60);
  }

  // Lãi nghề nông một năm: bán nông sản + dịch vụ + gạo nhà ăn - chi phí, chưa trừ tiền mua máy.
  farmNet(y) {
    const r = this.state.years[y] ?? { in: {}, out: {} };
    const sum = (o, keys) => keys.reduce((a, k) => a + (o[k] ?? 0), 0);
    return sum(r.in, FARM_IN) - sum(r.out, FARM_OUT);
  }
  netWorth() {
    const s = this.state;
    return s.cash - s.debt - s.arrears + totalResale(s) + this.buffaloValue()
      + s.stock.dry * E.market.dry + s.stock.fresh * E.market.fresh;
  }
}

export { DAYS_PER_YEAR };
