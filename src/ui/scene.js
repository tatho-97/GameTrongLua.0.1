// Vẽ làng và ruộng bằng các atlas trong assets/. Chỉ đọc state, không thay đổi ván chơi.
import { growth, stageAt } from '../sim/season.js';
import { visiblePests } from '../sim/advice.js';
import { dayOfYear } from '../sim/core.js';

const T = 32;
export const W = 384;
const H = 448; // 14 hàng; màn thấp thì cắt bớt phía trên, màn cao thì thêm cỏ
const FX = 1, FY = 7, FW = 10, FH = 6, CELLS = FW * FH;

const FILES = {
  terrain: 'terrain_tileset_32x32', bund: 'paddy_bund_grass_32x32', canal: 'canal_tileset_32x32', gate: 'irrigation_structures_32x32',
  rice: 'rice_growth_extended_32x32', stress: 'rice_stress_32x32', weeds: 'pests_and_weeds_32x32', bed: 'seedling_bed_32x32', water: 'water_effects_32x32',
  house: 'village_house_128x128', granary: 'granary_96x96', brick: 'brick_yard_32x32', bridge: 'bridge_ns_32x64', plants: 'tall_plants_64x96',
  grass: 'low_vegetation_32x32', straw: 'straw_stack_world_64x96', paddy: 'paddy_overlays_32x32', sacks: 'paddy_grain_32x32',
  idle: 'farmer_idle_32x48', walk: 'farmer_walk_32x48', hoe: 'farmer_hoeing_64x64', plant: 'farmer_transplanting_64x64', cut: 'farmer_harvesting_64x64',
  fert: 'farmer_fertilizing_64x64', weed: 'farmer_weeding_64x64', rake: 'farmer_raking_paddy_64x64',
  tractor: 'walking_tractor_working_64x64', transplanter: 'rice_transplanter_working_96x96', combine: 'mini_combine_working_96x96',
  tractorIdle: 'walking_tractor_idle_64x64', transplanterIdle: 'rice_transplanter_idle_96x96', combineIdle: 'mini_combine_idle_96x96',
  pump: 'irrigation_tools_world_64x64', mill: 'grain_processing_64x64',
  duck: 'duck_walk_32x32', hen: 'hen_idle_32x32', henWalk: 'hen_walk_32x32', egret: 'white_egret_idle_32x48', buffalo: 'water_buffalo_idle_64x64', buffaloWalk: 'water_buffalo_walk_64x64', props: 'village_props_32x64',
  drizzle: 'drizzle_64x64', rain: 'light_rain_64x64', heavy: 'heavy_rain_64x64', fog: 'fog_64x64',
};
export const img = {};
export function loadAssets(onProgress) {
  const names = Object.entries(FILES);
  let done = 0;
  return Promise.all(names.map(([k, f]) => new Promise((ok, fail) => {
    const i = new Image();
    i.onload = () => { img[k] = i; onProgress?.(++done / names.length); ok(); };
    i.onerror = () => fail(new Error(`Không tải được ${f}.png`));
    i.src = `assets/${f}.png`;
  })));
}

const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

export class Scene {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.vis = { no: -1, land: 0, plant: 0, cut: 0, sprite: 1, method: {}, logLen: 0 };
    this.care = null;
    this.farmer = { x: 170, y: 120, tx: 170, ty: 120, dir: 0, wait: 0 };
    this.resize();
  }
  resize() {
    const r = this.cv.parentElement.getBoundingClientRect();
    const scale = r.width / W;
    this.viewH = Math.max(T * 8, Math.ceil(r.height / scale));
    // Vẽ ở bội số nguyên rồi để trình duyệt co lại, giữ pixel sắc.
    this.k = Math.max(1, Math.min(4, Math.ceil(scale * (window.devicePixelRatio || 1))));
    this.cv.width = W * this.k;
    this.cv.height = this.viewH * this.k;
    this.cv.style.aspectRatio = `${W} / ${this.viewH}`;
  }
  // Điểm chạm trên màn hình -> 'field' | 'house' | 'yard' | 'canal' | null
  hit(clientX, clientY) {
    const r = this.cv.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * W;
    const y = ((clientY - r.top) / r.height) * this.viewH + (H - this.viewH);
    if (y >= 6 * T) return 'field';
    if (y >= 5 * T) return 'canal';
    if (y < 4 * T) return x < 136 ? 'house' : 'yard';
    return null;
  }

  // Đưa phần nhìn thấy trên ruộng tiến dần tới trạng thái thật.
  track(g, dt, rate) {
    const s = g.state, c = s.crop, v = this.vis;
    if (c && c.no !== v.no) Object.assign(v, { no: c.no, land: 0, plant: 0, cut: 0, sprite: 1, method: {}, logLen: c.log.length, first: true });
    let land = v.land, plant = v.plant, cut = v.cut;
    if (c) {
      Object.assign(v.method, c.methods);
      land = c.phase === 'land' ? c.landDone / c.area : 1;
      plant = c.phase === 'growing' ? 1 : c.planted / c.area;
      cut = c.harvested / c.area;
      v.sprite = c.phase === 'growing' ? stageAt(growth(c, s.day)).sprite : 1;
      for (const e of c.log.slice(v.logLen)) if (['fertilize', 'weed', 'spray'].includes(e.task)) this.care = { task: e.task, left: 2.6 };
      v.logLen = c.log.length;
    } else if (s.seasons.length) {
      const last = s.seasons.at(-1);
      if (v.no === -1) { v.land = v.plant = v.cut = land = plant = cut = 1; v.no = last.no; }
      if (last.no === v.no) { cut = 1; if (last.harvestMethod) v.method.harvest = last.harvestMethod; }
    }
    if (v.first) { v.first = false; if (c.log.length) { v.land = land; v.plant = plant; v.cut = cut; } }
    const step = dt * 0.4 * Math.max(1, rate);
    const go = (a, b) => (a < b ? Math.min(b, a + step) : b);
    this.active = null;
    if (v.land < land) this.active = 'land';
    v.land = go(v.land, land);
    if (v.land >= land && v.plant < plant) { this.active = 'transplant'; v.plant = go(v.plant, plant); }
    if (v.plant >= plant && v.cut < cut) { this.active = 'harvest'; v.cut = go(v.cut, cut); }
    if (!this.active && c) {
      const o = s.orders.find((x) => x.method !== 'own' && x.method !== 'machine');
      if (o) { if (['land', 'transplant', 'harvest'].includes(o.task)) this.active = o.task; else this.care ??= { task: o.task, left: 0.5 }; }
    }
    if (this.care && (this.care.left -= dt) <= 0) this.care = null;
  }

  tile(name, i, cols, x, y) { this.ctx.drawImage(img[name], (i % cols) * T, Math.floor(i / cols) * T, T, T, x, y, T, T); }
  // Vẽ frame từ sheet theo hàng hướng; ax, ay là điểm neo.
  frame(name, w, h, col, row, x, y, ax, ay) { this.ctx.drawImage(img[name], col * w, row * h, w, h, Math.round(x - ax), Math.round(y - ay), w, h); }

  draw(g, t, dt, rate) {
    const s = g.state, c = s.crop, ctx = this.ctx, v = this.vis;
    this.track(g, dt, rate);
    ctx.setTransform(this.k, 0, 0, this.k, 0, -(H - this.viewH) * this.k);
    ctx.imageSmoothingEnabled = false;
    const f = (ms, n) => Math.floor((t * 1000) / ms) % n;

    // Nền
    for (let y = Math.floor((H - this.viewH) / T); y < 14; y++) for (let x = 0; x < 12; x++) this.tile('terrain', y === 4 ? 9 : 11, 4, x * T, y * T);
    for (let x = 0; x < 12; x++) {
      this.tile('canal', 10, 4, x * T, 5 * T);
      if (s.weather.canal) this.frame('water', 32, 32, f(160, 6), 2, x * T, 5 * T, 0, 0);
    }
    for (let y = 1; y < 4; y++) for (let x = 4; x < 8; x++) {
      if (s.assets.brick_yard) this.tile('brick', 0, 3, x * T, y * T); else this.tile('terrain', 0, 4, x * T, y * T);
    }
    const dryKg = s.drying.reduce((a, l) => a + l.kg, 0);
    if (dryKg) {
      const n = Math.max(1, Math.min(8, Math.ceil((dryKg / g.yardCapacity()) * 8)));
      for (let i = 0; i < n; i++) this.tile('paddy', 1, 3, (4 + (i % 4)) * T, (2 + Math.floor(i / 4)) * T);
    }
    this.drawField(g, t, f);

    // Vật thể, xếp theo chân để che nhau đúng
    const items = [];
    const put = (y, fn) => items.push([y, fn]);
    const pic = (name, sx, w, h, x, foot) => put(foot, () => ctx.drawImage(img[name], sx, 0, w, h, x, foot - h + 5, w, h));
    const day = dayOfYear(s.day);
    pic('house', day < 45 || day > 340 ? 0 : 128, 128, 128, 2, 123);
    pic('plants', 64, 64, 96, 108, 60);
    pic('plants', 0, 64, 96, 330, 88);
    if (s.assets.granary) pic('granary', s.stock.dry > 1 ? 96 : 0, 96, 96, 258, 92);
    else pic('straw', 0, 64, 96, 268, 92);
    if (s.assets.rice_mill) pic('mill', 128, 64, 64, 200, 84);
    if (s.assets.pump) pic('pump', 64, 64, 64, 246, 158);
    if (s.assets.tractor && !(this.active === 'land' && v.method.land === 'own')) pic('tractorIdle', 64, 64, 64, 322, 124);
    if (s.assets.transplanter && !(this.active === 'transplant' && v.method.transplant === 'own')) pic('transplanterIdle', 96, 96, 96, 178, 152);
    if (s.assets.combine && !(this.active === 'harvest' && v.method.harvest === 'own')) pic('combineIdle', 96, 96, 96, 84, 154);
    const bags = Math.min(5, Math.ceil(s.stock.dry / 150)) + Math.min(3, Math.ceil(s.stock.fresh / 400));
    for (let i = 0; i < bags; i++) put(125 + (i % 2) * 6, () => this.tile('sacks', 3, 3, 128 + i * 14, 98 + (i % 2) * 6));
    if (s.nursery) {
      const age = s.day - s.nursery.day;
      const i = age < 3 ? 1 : age < 8 ? 2 : age < 14 ? 3 : 4;
      put(127, () => { for (let k = 0; k < 4; k++) this.tile('bed', i, 3, (8 + k) * T, 3 * T); });
    }
    put(6 * T, () => ctx.drawImage(img.bridge, 2 * T, 4.5 * T));
    put(6 * T + 1, () => this.tile('gate', c && s.waterTarget !== null && s.waterTarget > 0 ? 11 : 10, 4, 7 * T, 5 * T));
    put(118, () => this.frame('hen', 32, 32, f(380, 2), 2, 200 + 20 * Math.sin(t / 9), 60, 16, 27));
    for (let i = 0; i < 3; i++) {
      const x = ((t * 7 + i * 26) % (W + 90)) - 30;
      put(5 * T + 20, () => this.frame('duck', 32, 32, f(160, 4), 2, x, 5 * T + 23, 16, 27));
    }
    if (!s.assets.tractor) put(4 * T + 24, () => this.frame('buffalo', 64, 64, f(700, 2), 1, 225, 4 * T + 26, 32, 59));
    if (s.buffalo && v.method.land !== 'buffalo') put(4 * T + 22, () => this.frame('buffalo', 64, 64, f(800, 2), 2, 296, 4 * T + 24, 32, 59));
    put(150, () => this.frame('props', 32, 64, 2, 0, 252, 152, 16, 59));
    if (s.fun?.bunhin) put((FY + 2.6) * T, () => this.frame('props', 32, 64, s.fun.bunhin === 'somi' ? 0 : 1, 0, 290, (FY + 2.6) * T, 16, 59));
    if (s.ducks?.in) for (let i = 0; i < 7; i++) {
      const a = t / 7 + i * 0.9, x = 190 + Math.sin(a + i) * 110, y = (FY + 3 + Math.sin(a * 0.7 + i * 2) * 1.8) * T;
      put(y, () => this.frame('duck', 32, 32, f(160, 4), Math.cos(a + i) < 0 ? 1 : 2, x, y, 16, 27));
    }
    if (c?.phase === 'growing' && c.water > 0 && v.sprite < 10) put(13.6 * T, () => this.frame('egret', 32, 48, f(900, 2), 2, 340, 13.7 * T, 16, 43));
    this.drawPeople(g, t, dt, f, put);
    items.sort((a, b) => a[0] - b[0]).forEach(([, fn]) => fn());
    this.drawWeather(s, f);
  }

  drawField(g, t, f) {
    const s = g.state, c = s.crop, v = this.vis, ctx = this.ctx;
    const growing = c?.phase === 'growing';
    for (let i = 0; i < CELLS; i++) {
      const row = Math.floor(i / FW);
      const col = row % 2 ? FW - 1 - (i % FW) : i % FW; // đi luống qua lại
      const x = (FX + col) * T, y = (FY + row) * T;
      const at = (i + 0.5) / CELLS;
      let g0 = 8; // gốc rạ, đất nghỉ
      let wet = false;
      if (v.no === -1) g0 = 8;
      else if (c && at < v.land) {
        g0 = 4;
        if (c.phase !== 'land') { g0 = 6; wet = true; }
        if (growing) { wet = c.water > 0.5; g0 = wet ? 6 : c.water > -2 ? 5 : c.water > -9 ? 7 : 1; }
      }
      this.tile('terrain', g0, 4, x, y);
      if (wet && hash(i) < 0.3) this.frame('water', 32, 32, (f(200, 6) + i) % 6, 0, x, y, 0, 0);
    }
    for (let y = 0; y < FH + 2; y++) for (let x = 0; x < FW + 2; x++) {
      const top = y === 0, bot = y === FH + 1, le = x === 0, ri = x === FW + 1;
      if (!(top || bot || le || ri)) continue;
      const n = (le || ri) && !top, so = (le || ri) && !bot, e = (top || bot) && !ri, w = (top || bot) && !le;
      this.tile('bund', (n ? 1 : 0) + (e ? 2 : 0) + (so ? 4 : 0) + (w ? 8 : 0), 4, x * T, (FY - 1 + y) * T);
    }
    if (v.no === -1) return;
    const sick = c && growing ? visiblePests(c) : [];
    const sev = Math.min(0.7, sick.reduce((a, p) => a + p.severity, 0));
    const old = v.sprite >= 5 ? 7 : 0;
    const sickIcon = old + (sick[0]?.id === 'dao_on' ? 3 : 2);
    const lodged = v.sprite >= 10 ? 14 : 12;
    for (let r = 0; r < FH * 2; r++) for (let q = 0; q < FW * 2; q++) {
      const row = r >> 1, col = q >> 1;
      const idx = row * FW + (row % 2 ? FW - 1 - col : col);
      const at = (idx + 0.5) / CELLS;
      if (at >= v.plant) continue;
      const x = FX * T + q * 16 - 8, y = FY * T + r * 16 - 13;
      if (at < v.cut) { if (!c || at >= v.land || c.harvested) this.tile('rice', 12, 4, x, y); continue; }
      if (!c) continue;
      const n = hash(r * 41 + q * 7 + c.no);
      const sway = Math.round(Math.sin(t * 2 + q * 0.5 + r * 0.3));
      if (c.lodging > 0.03 && n < c.lodging * 2) this.tile('stress', lodged, 7, x, y);
      else if (n < sev) this.tile('stress', sickIcon, 7, x, y);
      else if (growing && c.water < -6 && v.sprite < 10 && n > 0.5) this.tile('stress', old, 7, x, y);
      else {
        const i = v.sprite - 1;
        // Nghiêng phần ngọn 1 pixel theo gió, gốc đứng yên.
        ctx.drawImage(img.rice, (i % 4) * T, (i >> 2) * T, T, 16, x + sway, y, T, 16);
        ctx.drawImage(img.rice, (i % 4) * T, (i >> 2) * T + 16, T, 16, x, y + 16, T, 16);
      }
      if (growing && c.weed > 0.15 && hash(r * 13 + q * 29) < c.weed * 0.45) this.tile('weeds', c.weed > 0.5 ? 1 : 0, 4, x + 7, y + 4);
    }
  }

  drawPeople(g, t, dt, f, put) {
    const v = this.vis;
    const a = this.active;
    if (a) {
      const p = { land: v.land, transplant: v.plant, harvest: v.cut }[a] * CELLS;
      const row = Math.min(FH - 1, Math.floor(p / FW));
      const along = Math.min(1, (p - row * FW) / FW);
      const west = row % 2 === 1;
      const x = FX * T + (west ? 1 - along : along) * FW * T;
      const y = (FY + row) * T + 24;
      const m = v.method[a];
      const dir = west ? 1 : 2;
      if (m === 'buffalo') {
        put(y, () => this.frame('buffaloWalk', 64, 64, f(170, 4), dir, x, y, 32, 59));
        put(y + 1, () => this.frame('walk', 32, 48, f(170, 4), dir, x + (west ? 34 : -34), y, 16, 43));
      } else if (m === 'machine' || m === 'own') {
        if (a === 'land') {
          put(y, () => this.frame('tractor', 64, 64, f(90, 4), dir, x, y, 32, 59));
          const bx = x + (west ? 24 : -24);
          put(y + 1, () => this.frame('walk', 32, 48, f(140, 4), dir, bx, y, 16, 43));
        } else put(y, () => this.frame(a === 'harvest' ? 'combine' : 'transplanter', 96, 96, f(100, 4), dir, x, y, 48, 91));
      } else put(y, () => this.frame({ land: 'hoe', transplant: 'plant', harvest: 'cut' }[a], 64, 64, f(140, 6), dir, x, y, 32, 50));
      return;
    }
    if (this.care) {
      const x = FX * T + 40 + ((t * 30) % (FW * T - 80)), y = (FY + 2.5) * T;
      put(y, () => this.frame(this.care?.task === 'weed' ? 'weed' : 'fert', 64, 64, f(140, 5), 2, x, y, 32, 50));
      return;
    }
    if (g.state.drying.length) { put(96, () => this.frame('rake', 64, 64, f(140, 6), 0, 190, 94, 32, 50)); return; }
    // Đi lại quanh sân và đường
    const m = this.farmer;
    const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy);
    if (d > 1) {
      const k = Math.min(1, (26 * dt) / d);
      m.x += dx * k; m.y += dy * k;
      m.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : dy > 0 ? 0 : 3;
    } else if ((m.wait -= dt) <= 0) { m.wait = 2 + Math.random() * 5; m.tx = 150 + Math.random() * 90; m.ty = 112 + Math.random() * 38; }
    const moving = d > 1;
    put(m.y, () => this.frame(moving ? 'walk' : 'idle', 32, 48, f(moving ? 140 : 260, 4), m.dir, m.x, m.y, 16, 43));
  }

  drawWeather(s, f) {
    const ctx = this.ctx, r = s.weather.rainCm;
    const top = H - this.viewH;
    const cover = (name, n, ms) => { const k = f(ms, n); for (let y = Math.floor(top / 64) * 64; y < H; y += 64) for (let x = 0; x < W; x += 64) ctx.drawImage(img[name], k * 64, 0, 64, 64, x, y, 64, 64); };
    if (s.weather.storm || r > 2) { ctx.fillStyle = s.weather.storm ? 'rgba(20,28,44,.42)' : 'rgba(30,40,55,.22)'; ctx.fillRect(0, top, W, this.viewH); }
    if (r > 2) cover('heavy', 4, 60); else if (r > 0.5) cover('rain', 4, 80); else if (r > 0.02) cover('drizzle', 6, 120);
    const d = dayOfYear(s.day);
    if (r > 0.02 && d > 20 && d < 90) cover('fog', 6, 260);
  }
}
