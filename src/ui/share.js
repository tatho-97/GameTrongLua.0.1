// Ảnh khoe cuối vụ: vẽ ngay trên máy, không gửi đi đâu.
import { img } from './scene.js';
import { num, seasonName, vnd } from './format.js';

const W = 720, H = 960;
// x: { season, year, kgPerSao, profit, title, fun, code? } -> canvas
export async function drawCard(x) {
  try { await Promise.all([document.fonts.load('64px VT323', 'ữấ'), document.fonts.load('600 28px "Be Vietnam Pro"', 'ữấ')]); } catch { /* thiếu phông thì dùng phông máy */ }
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), Z = 3, T = 32;
  c.imageSmoothingEnabled = false;
  const put = (name, sx, sy, w, h, dx, dy, z = Z) => c.drawImage(img[name], sx, sy, w, h, Math.round(dx), Math.round(dy), w * z, h * z);
  c.fillStyle = '#8fb3a0'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 8; i += 1) { put('terrain', 3 * T, 2 * T, T, T, i * 96, 300); for (let j = 0; j < 2; j += 1) put('terrain', 3 * T, T, T, T, i * 96, 396 + j * 96); }
  put('house', 128, 0, 128, 128, -20, 12);
  put('plants', 0, 0, 64, 96, 540, 96);
  for (let r = 0; r < 4; r += 1) for (let i = 0; i < 16; i += 1) put('rice', 64, 64, T, T, i * 48 - 24 + (r % 2) * 20, 320 + r * 54);
  put('idle', 0, 0, 32, 48, 330, 356);
  c.fillStyle = '#4a2f1c'; c.fillRect(0, 588, W, H - 588);
  c.fillStyle = '#f4e8c8'; c.fillRect(24, 612, W - 48, H - 636);

  const line = (t, y, font, color) => { c.font = font; c.fillStyle = color; c.textAlign = 'center'; c.fillText(t, W / 2, y, W - 90); };
  const wrap = (t, y, font, color, lh) => {
    c.font = font;
    const rows = [''];
    for (const w of t.split(' ')) { const n = `${rows.at(-1)} ${w}`.trim(); if (c.measureText(n).width > W - 110) rows.push(w); else rows[rows.length - 1] = n; }
    rows.slice(0, 2).forEach((r, i) => line(r, y + i * lh, font, color));
  };
  const VT = 'VT323, monospace', BV = '"Be Vietnam Pro", system-ui, sans-serif';
  line(x.title, 664, `46px ${VT}`, '#6b4628');
  line(`${num(Math.round(x.kgPerSao))} kg/sào`, 752, `110px ${VT}`, '#2a2119');
  line(`${seasonName(x.season)} năm ${x.year + 1}, ${x.profit < 0 ? 'lỗ' : 'lãi'} ${vnd(Math.abs(x.profit))}`, 802, `600 30px ${BV}`, x.profit < 0 ? '#a83e26' : '#3f5f18');
  if (x.fun) wrap(`"${x.fun}"`, 852, `28px ${BV}`, '#2a2119', 36);
  line(x.code ? `Mã thách đấu: ${x.code}` : 'Một sào ruộng', 926, `600 22px ${BV}`, '#6a5541');
  return cv;
}
export async function shareCard(cv) {
  const blob = await new Promise((ok) => { cv.toBlob(ok, 'image/png'); });
  const file = new File([blob], 'mot_sao_ruong.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return true; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return false;
}
