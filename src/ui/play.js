// Màn tự tay làm: cấy, gặt, đuổi gà. Mỗi màn dưới 20 giây, lúc nào cũng bỏ qua được.
// startPlay(kind, canvas, onEnd) -> hàm dừng. onEnd nhận 0..1 (cấy, gặt) hoặc số kg gà ăn.
import { img } from './scene.js';

const W = 256, H = 384, T = 32;
export const PLAY = {
  cay: { title: 'Cấy lúa', hint: 'Chạm đúng lúc bàn tay tới vòng sáng' },
  gat: { title: 'Gặt lúa', hint: 'Vuốt qua lúa để cắt, càng sạch càng tốt' },
  ga: { title: 'Đuổi gà', hint: 'Chạm vào gà trước khi nó tới đống thóc' },
  co: { title: 'Cỏ hay lúa?', hint: 'Chạm nhổ cỏ lồng vực: hạt nâu đỏ, gốc tím. Đừng chạm lúa' },
  mua: { title: 'Chạy mưa', hint: 'Vuốt thóc dồn vào tấm bạt ở giữa' },
  chuot: { title: 'Bắt chuột', hint: 'Chạm vào chuột trước khi nó chui sang hang khác' },
  day: { title: 'Ghép dây', hint: 'Chạm đầu dây bên trái, rồi chạm đầu cùng màu bên phải' },
};

const tile = (c, name, i, cols, x, y) => c.drawImage(img[name], (i % cols) * T, Math.floor(i / cols) * T, T, T, Math.round(x), Math.round(y), T, T);
const frame = (c, name, w, h, col, row, x, y) => c.drawImage(img[name], col * w, row * h, w, h, Math.round(x), Math.round(y), w, h);
const bar = (c, k) => { c.fillStyle = '#33200f'; c.fillRect(0, 0, W, 6); c.fillStyle = '#e0b548'; c.fillRect(0, 0, W * Math.max(0, Math.min(1, k)), 6); };
const mud = (c) => { for (let y = 0; y < H / T; y++) for (let x = 0; x < 8; x++) tile(c, 'terrain', 6, 4, x * T, y * T); };

// Mỗi màn: step(dt) trả về true khi hết, draw(ctx, t), tap/move, score().
const GAMES = {
  cay() {
    const ROWS = 3, N = 6, gap = 36, x0 = 38, beat = 0.62;
    const plants = []; // {row, x, err}
    let row = 0, pos = -0.9, hand = 0; // pos tính theo số khóm, luống đi luống về
    const px = (r, p) => (r % 2 ? x0 + (N - 1 - p) * gap : x0 + p * gap);
    const ry = (r) => 100 + r * 108;
    return {
      step(dt) { pos += dt / beat; hand -= dt; if (pos > N - 0.4) { row += 1; pos = -0.9; } return row >= ROWS; },
      tap() {
        if (row >= ROWS) return;
        const i = Math.round(pos);
        if (i < 0 || i >= N || plants.some((p) => p.row === row && p.i === i)) return;
        const err = Math.abs(pos - i);
        plants.push({ row, i, x: px(row, pos), dy: (pos - i) * 16, err }); hand = 0.18;
      },
      draw(c, t) {
        mud(c);
        for (let r = 0; r < ROWS; r++) for (let i = 0; i < N; i++) {
          if (plants.some((p) => p.row === r && p.i === i)) continue;
          const past = r < row || (r === row && i < pos - 0.5);
          c.strokeStyle = past ? 'rgba(168,62,38,.8)' : r === row ? '#e0b548' : 'rgba(244,232,200,.35)';
          c.lineWidth = 2;
          const s = r === row && i === Math.round(pos) ? 9 : 7;
          c.strokeRect(px(r, i) - s, ry(r) - s * 0.6, s * 2, s * 1.2);
        }
        for (const p of plants) tile(c, 'rice', 0, 4, p.x - 16, ry(p.row) - 27 + p.dy);
        if (row < ROWS) {
          const x = px(row, pos), y = ry(row), d = row % 2 ? 1 : 2;
          frame(c, 'plant', 64, 64, hand > 0 ? 3 : 1, d, x - 32 - (d === 2 ? 14 : -14), y - 52);
          c.fillStyle = '#e0b548'; c.fillRect(Math.round(x) - 1, y + 12, 3, 8);
        }
        bar(c, 1 - (row * N + Math.max(0, pos)) / (ROWS * N));
      },
      score: () => plants.reduce((a, p) => a + Math.max(0, 1 - Math.max(0, p.err - 0.14) / 0.36), 0) / (ROWS * N),
    };
  },
  gat() {
    const rice = [];
    for (let y = 0; y < 11; y++) for (let x = 0; x < 14; x++) rice.push({ x: 24 + x * 16, y: 60 + y * 27, cut: 0 });
    const TIME = 11;
    let left = TIME, last = null, at = { x: 24, y: 70, d: 2 };
    const cut = (x, y) => {
      for (const r of rice) if (!r.cut && Math.abs(r.x - x) < 13 && Math.abs(r.y - 6 - y) < 17) r.cut = 0.25;
    };
    return {
      step(dt) { left -= dt; for (const r of rice) if (r.cut > 0.01) r.cut = Math.max(0.01, r.cut - dt); return left <= 0 || rice.every((r) => r.cut); },
      tap(x, y) { last = { x, y }; cut(x, y); Object.assign(at, { x, y }); },
      move(x, y) {
        if (!last) last = { x, y };
        const n = Math.ceil(Math.hypot(x - last.x, y - last.y) / 8);
        for (let i = 1; i <= n; i++) cut(last.x + ((x - last.x) * i) / n, last.y + ((y - last.y) * i) / n);
        if (Math.abs(x - last.x) > 2) at.d = x < last.x ? 1 : 2;
        Object.assign(at, { x, y }); last = { x, y };
      },
      up() { last = null; },
      draw(c, t) {
        for (let y = 0; y < H / T; y++) for (let x = 0; x < 8; x++) tile(c, 'terrain', 7, 4, x * T, y * T);
        for (const r of rice) {
          const sway = Math.round(Math.sin(t * 2 + r.x * 0.05));
          if (r.cut) { tile(c, 'rice', 12, 4, r.x - 16, r.y - 27); if (r.cut > 0.02) tile(c, 'rice', 10, 4, r.x - 16 + (0.25 - r.cut) * 60, r.y - 27 - (0.25 - r.cut) * 40); }
          else { c.drawImage(img.rice, 64, 64, T, 16, r.x - 16 + sway, r.y - 27, T, 16); c.drawImage(img.rice, 64, 80, T, 16, r.x - 16, r.y - 11, T, 16); }
        }
        frame(c, 'cut', 64, 64, Math.floor(t * 9) % 6, at.d, at.x - 32 - (at.d === 2 ? 12 : -12), at.y - 40);
        bar(c, left / TIME);
      },
      score: () => rice.filter((r) => r.cut).length / rice.length,
    };
  },
  ga() {
    const hens = [], cx = W / 2, cy = 205;
    let left = 11, next = 0.2, eaten = 0, born = 0;
    return {
      step(dt) {
        left -= dt; next -= dt;
        if (next <= 0 && left > 2) {
          const a = Math.random() * Math.PI * 2;
          hens.push({ x: cx + Math.cos(a) * 170, y: cy + Math.sin(a) * 215, v: 34 + born * 2.5, flee: 0 });
          born += 1; next = Math.max(0.45, 1.05 - born * 0.04);
        }
        for (const h of hens) {
          const dx = cx - h.x, dy = cy - h.y, d = Math.hypot(dx, dy);
          if (h.flee) { h.flee += dt; h.x -= (dx / (d || 1)) * 190 * dt; h.y -= (dy / (d || 1)) * 190 * dt; } else if (d > 34) { h.x += (dx / d) * h.v * dt; h.y += (dy / d) * h.v * dt; } else { h.eat = true; eaten += 0.55 * dt; }
        }
        return left <= 0;
      },
      tap(x, y) {
        let best = null, bd = 26;
        for (const h of hens) { const d = Math.hypot(h.x - x, h.y - 6 - y); if (!h.flee && d < bd) { best = h; bd = d; } }
        if (best) { best.flee = 0.01; best.eat = false; }
      },
      draw(c, t) {
        for (let y = 0; y < H / T; y++) for (let x = 0; x < 8; x++) tile(c, 'terrain', 0, 4, x * T, y * T);
        for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) tile(c, 'paddy', 1, 3, cx - 16 + x * 26, cy - 16 + y * 22);
        for (const h of [...hens].sort((a, b) => a.y - b.y)) {
          const west = (h.x > cx) !== Boolean(h.flee);
          const bob = h.eat ? Math.round(Math.abs(Math.sin(t * 9)) * 3) : 0;
          frame(c, 'henWalk', 32, 32, Math.floor(t * (h.flee ? 16 : 8)) % 4, west ? 1 : 2, h.x - 16, h.y - 22 + bob);
        }
        bar(c, left / 11);
      },
      score: () => Math.min(8, eaten),
    };
  },
};

const DARK = 'rgba(16,22,40,.5)';
const ring = (c, x, y, color) => { c.strokeStyle = color; c.lineWidth = 2; c.strokeRect(Math.round(x) - 14, Math.round(y) - 16, 28, 28); };
Object.assign(GAMES, {
  co() {
    const TIME = 14, cells = [], N = 7;
    for (let y = 0; y < 6; y++) for (let x = 0; x < 5; x++) cells.push({ x: 36 + x * 46, y: 70 + y * 54, weed: false, gone: 0 });
    for (const i of cells.map((_, k) => k).sort(() => Math.random() - 0.5).slice(0, N)) cells[i].weed = true;
    let left = TIME, good = 0, bad = 0;
    return {
      step(dt) { left -= dt; for (const p of cells) if (p.gone) p.gone += dt; return left <= 0 || good === N; },
      tap(x, y) {
        const p = cells.find((q) => !q.gone && Math.abs(q.x - x) < 22 && Math.abs(q.y - 4 - y) < 25);
        if (!p) return;
        p.gone = 0.01; if (p.weed) good += 1; else bad += 1;
      },
      draw(c) {
        mud(c);
        for (const p of cells) {
          if (p.gone > 0.45) continue;
          const up = p.gone * 60;
          tile(c, p.weed ? 'weeds' : 'rice', p.weed ? 1 : 3, 4, p.x - 16, p.y - 24 - up);
          if (p.gone) ring(c, p.x, p.y - 6 - up, p.weed ? '#b6d06a' : '#d2502f');
        }
        bar(c, left / TIME);
      },
      score: () => Math.max(0, (good - bad) / N),
    };
  },
  mua() {
    const TIME = 13, cx = W / 2, cy = 200, bags = [];
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; bags.push({ x: cx + Math.cos(a) * 98, y: cy + Math.sin(a) * 145, in: false }); }
    let left = TIME, at = null;
    return {
      step(dt) { left -= dt; return left <= 0 || bags.every((b) => b.in); },
      tap(x, y) { at = { x, y }; },
      move(x, y) {
        if (!at) { at = { x, y }; return; }
        const dx = x - at.x, dy = y - at.y;
        for (const b of bags) {
          if (b.in || Math.hypot(b.x - x, b.y - y) > 34) continue;
          b.x = Math.max(14, Math.min(W - 14, b.x + dx)); b.y = Math.max(24, Math.min(H - 14, b.y + dy));
          if (Math.abs(b.x - cx) < 48 && Math.abs(b.y - cy) < 40) b.in = true;
        }
        at = { x, y };
      },
      up() { at = null; },
      draw(c, t) {
        for (let y = 0; y < H / T; y++) for (let x = 0; x < 8; x++) tile(c, 'terrain', 0, 4, x * T, y * T);
        c.fillStyle = '#33524f'; c.fillRect(cx - 58, cy - 48, 116, 96);
        c.fillStyle = '#4d7a78'; c.fillRect(cx - 55, cy - 45, 110, 90);
        bags.forEach((b, i) => { const x = b.in ? cx - 36 + (i % 4) * 24 : b.x, y = b.in ? cy - 24 + Math.floor(i / 4) * 24 : b.y; tile(c, 'paddy', 1, 3, x - 16, y - 16); });
        c.fillStyle = 'rgba(30,40,55,.25)'; c.fillRect(0, 0, W, H);
        for (let y = 0; y < H; y += 64) for (let x = 0; x < W; x += 64) frame(c, 'heavy', 64, 64, Math.floor(t * 16) % 4, 0, x, y);
        bar(c, left / TIME);
      },
      score: () => bags.filter((b) => b.in).length / bags.length,
    };
  },
  chuot() {
    const TIME = 18, TOTAL = 15, holes = [[28, 70], [228, 70], [28, 178], [228, 178], [28, 286], [228, 286], [128, 350]], rats = [];
    let left = TIME, next = 0.3, born = 0, got = 0;
    return {
      step(dt) {
        left -= dt; next -= dt;
        if (next <= 0 && born < TOTAL) {
          const a = Math.floor(Math.random() * holes.length), b = (a + 1 + Math.floor(Math.random() * (holes.length - 1))) % holes.length;
          rats.push({ x: holes[a][0], y: holes[a][1], to: holes[b], v: 62 + born * 4, hit: 0, away: false });
          born += 1; next = Math.max(0.6, 1.15 - born * 0.03);
        }
        for (const r of rats) {
          if (r.hit) { r.hit += dt; continue; }
          const dx = r.to[0] - r.x, dy = r.to[1] - r.y, d = Math.hypot(dx, dy);
          if (d < 4) r.away = true; else { r.x += (dx / d) * r.v * dt; r.y += (dy / d) * r.v * dt; r.west = dx < 0; }
        }
        return left <= 0 || (born === TOTAL && rats.every((r) => r.away || r.hit));
      },
      tap(x, y) {
        let best = null, bd = 30;
        for (const r of rats) { const d = Math.hypot(r.x - x, r.y - 6 - y); if (!r.hit && !r.away && d < bd) { best = r; bd = d; } }
        if (best) { best.hit = 0.01; got += 1; }
      },
      draw(c, t) {
        mud(c);
        for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) tile(c, 'rice', 2, 4, 40 + x * 30, 84 + y * 62);
        c.fillStyle = DARK; c.fillRect(0, 0, W, H);
        for (const [x, y] of holes) { c.fillStyle = '#6b4628'; c.fillRect(x - 15, y - 9, 30, 18); c.fillStyle = '#1b120b'; c.fillRect(x - 11, y - 6, 22, 12); }
        for (const r of rats) {
          if (r.away || r.hit > 0.4) continue;
          const hop = Math.round(Math.abs(Math.sin(t * 14)) * 2) + (r.hit ? r.hit * 40 : 0);
          c.fillStyle = 'rgba(240,220,150,.22)'; c.fillRect(Math.round(r.x) - 20, Math.round(r.y) - 22, 40, 32);
          c.save(); c.translate(Math.round(r.x), Math.round(r.y - hop)); if (!r.west) c.scale(-1, 1);
          tile(c, 'weeds', 2, 4, -16, -24); c.restore();
          if (r.hit) ring(c, r.x, r.y - hop - 6, '#e0b548');
        }
        bar(c, left / TIME);
      },
      score: () => Math.min(1, got / (TOTAL * 0.8)),
    };
  },
  day() {
    const TIME = 15, COL = ['#c9503a', '#e0b548', '#6f9fb0', '#84a848'], right = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    if (right.every((v, i) => v === i)) right.reverse();
    const y = (i) => 92 + i * 72, done = [false, false, false, false];
    let left = TIME, sel = null, at = null, spark = 0;
    const pick = (px, py) => { const i = Math.round((py - 92) / 72); return i < 0 || i > 3 || Math.abs(py - y(i)) > 34 ? null : px < 100 ? ['l', i] : px > 156 ? ['r', i] : null; };
    const join = (i) => { if (sel === null) return; if (right[i] === sel) done[sel] = true; else { left -= 3; spark = 0.35; } sel = null; };
    const mark = (c, k, x, cy) => { c.fillStyle = '#2a2119'; if (k === 0) c.fillRect(x - 4, cy - 4, 8, 8); if (k === 1) c.fillRect(x - 7, cy - 2, 14, 4); if (k === 2) { c.fillRect(x - 7, cy - 2, 4, 4); c.fillRect(x + 3, cy - 2, 4, 4); } if (k === 3) { c.fillRect(x - 2, cy - 7, 4, 14); c.fillRect(x - 7, cy - 2, 14, 4); } };
    return {
      step(dt) { left -= dt; spark = Math.max(0, spark - dt); return left <= 0 || done.every(Boolean); },
      tap(x, py) { at = { x, y: py }; const p = pick(x, py); if (p?.[0] === 'l' && !done[p[1]]) sel = p[1]; else if (p?.[0] === 'r') join(p[1]); },
      move(x, py) { at = { x, y: py }; },
      up() { const p = at && pick(at.x, at.y); if (p?.[0] === 'r') join(p[1]); at = null; },
      draw(c) {
        c.fillStyle = '#4a2f1c'; c.fillRect(0, 0, W, H);
        c.fillStyle = spark ? '#8a6a2a' : '#5f6a66'; c.fillRect(14, 40, W - 28, 320);
        c.fillStyle = '#47514e'; c.fillRect(22, 48, W - 44, 304);
        const wire = (x0, y0, x1, y1, color) => { for (const [w, s] of [[12, '#2a2119'], [8, color]]) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); } };
        for (let i = 0; i < 4; i++) {
          const k = right[i];
          if (done[k]) wire(40, y(k), W - 40, y(i), COL[k]);
          else wire(W - 22, y(i), W - 70, y(i), COL[k]);
          if (!done[i]) wire(22, y(i), 70, y(i), COL[i]);
        }
        if (sel !== null && at) wire(70, y(sel), at.x, at.y, COL[sel]);
        for (let i = 0; i < 4; i++) for (const [x, k, on] of [[46, i, sel === i], [W - 46, right[i], false]]) {
          c.fillStyle = on ? '#fffaf0' : '#2a2119'; c.fillRect(x - 16, y(i) - 16, 32, 32);
          c.fillStyle = COL[k]; c.fillRect(x - 13, y(i) - 13, 26, 26); mark(c, k, x, y(i));
        }
        bar(c, left / TIME);
      },
      score: () => (done.every(Boolean) ? 1 : 0),
    };
  },
});

export function startPlay(kind, cv, onEnd) {
  const k = Math.max(1, Math.min(4, Math.ceil((cv.clientWidth / W) * (window.devicePixelRatio || 1))));
  cv.width = W * k; cv.height = H * k;
  const c = cv.getContext('2d'), game = GAMES[kind]();
  const at = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  let down = false, live = true, last = performance.now(), wait = 0.8; // nghỉ một nhịp để đọc hướng dẫn
  const ctl = new AbortController(), on = (el, ev, fn) => el.addEventListener(ev, fn, { signal: ctl.signal });
  on(cv, 'pointerdown', (e) => { e.preventDefault(); down = true; cv.setPointerCapture?.(e.pointerId); game.tap(...at(e)); });
  on(cv, 'pointermove', (e) => { if (down) game.move?.(...at(e)); });
  for (const ev of ['pointerup', 'pointercancel']) on(cv, ev, () => { down = false; game.up?.(); });
  on(window, 'keydown', (e) => { if (e.key === ' ' && kind === 'cay') { e.preventDefault(); if (!e.repeat) game.tap(0, 0); } });
  const stop = () => { live = false; ctl.abort(); };
  (function loop(now) {
    if (!live) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const over = (wait -= dt) > 0 ? false : game.step(dt);
    c.setTransform(k, 0, 0, k, 0, 0);
    c.imageSmoothingEnabled = false;
    game.draw(c, now / 1000);
    if (over) { stop(); onEnd(game.score()); } else requestAnimationFrame(loop);
  })(last);
  return stop;
}
