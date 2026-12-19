// Vòng lặp, thanh trên, danh sách việc và lưu ván.
import { Game } from '../sim/game.js';
import { E, dayOfYear } from '../sim/core.js';
import { growth, stageAt } from '../sim/season.js';
import { advice, daysToNextSeason } from '../sim/advice.js';
import { Scene, loadAssets } from './scene.js';
import { SHEETS, TASK, meters } from './sheets.js';
import { LESSONS, lessonForDay, lessonForSheet } from './guide.js';
import { EVENTS, newTitles, pickEvent } from '../story/events.js';
import { SCENES, choicesOf, closeScene, openScene, pickScene, sceneForSheet, storyOf } from '../story/story.js';
import { afterSpray, look } from '../story/doctor.js';
import { bulletin } from '../story/loa.js';
import { GOALS, VOWS, goalsDone, tick, vowOf } from '../story/deeds.js';
import { PLAY, startPlay } from './play.js';
import { FACES, dateText, icon, num, seasonName, vnd } from './format.js';

const $ = (id) => document.getElementById(id);
const SECONDS_PER_DAY = 4;
const KEY = 'mot_sao_ruong_v1', DUEL_KEY = 'mot_sao_ruong_dau_v1', SEASON_KEY = 'mot_sao_ruong_vu_v1', GUIDE_KEY = 'mot_sao_ruong_bac_dien_v1';
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* không lưu được thì thôi */ } },
};

const ui = {
  game: null, form: {}, speed: 0, clock: 0, tips: false, sheet: null, seen: new Set(), skipped: new Set(), memSeason: null,
  guide: { on: true, heard: [] }, talk: null, playing: null,

  open(name, arg) { document.querySelector('#toasts .loa')?.remove(); this.sheet = { name, arg }; this.render(); $('sheetBody').scrollTop = 0; $('close').focus({ preventScroll: true }); const sc = sceneForSheet(name, this.game); if (sc) this.scene(sc); else this.teach(lessonForSheet(name, this.game)); },
  close() {
    this.sheet = null; this.form.sure = false; this.form.guess = null;
    if (this.game.state.duel && this.game.state.seasons.length) { this.endDuel(); return; }
    this.render(); if (this.game.state.over) this.open('over');
  },
  // ---------- Bác Điền nói chuyện. Đang nói thì thời gian đứng yên. ----------
  saveGuide() { store.set(GUIDE_KEY, JSON.stringify(this.guide)); },
  // talk: { title, lines: [[người, câu]], i, id?: bài của bác Điền, offer?, choices?, done? }
  chat(talk) { this.talk = { i: 0, ...talk }; this.render(); this.focusTalk(); },
  focusTalk() { ($('talkNext').hidden ? $('talkPick').querySelector('button') : $('talkNext'))?.focus({ preventScroll: true }); },
  say(id, offer = false, i = 0) { this.chat({ id, offer, i, title: LESSONS[id].title, lines: LESSONS[id].lines(this.game).map((x) => ['dien', x]) }); },
  // Tự nhắc: mỗi bài một lần, và chỉ khi người chơi muốn nghe.
  teach(id) { if (id && this.guide.on && !this.talk && !this.guide.heard.includes(id)) this.say(id); },
  turn(step) {
    const t = this.talk;
    if (t.offer && t.i === 0 && step > 0) { this.guide = { on: true, heard: [] }; this.saveGuide(); }
    t.i += step;
    if (t.i >= t.lines.length) this.hush(); else { this.render(); this.focusTalk(); }
  },
  // Bỏ qua: tình huống có lựa chọn thì nhảy tới chỗ chọn, không chọn hộ.
  skipTalk() { const t = this.talk; if (t.choices) { t.i = t.lines.length - 1; this.render(); this.focusTalk(); } else this.hush(); },
  event(id) {
    const e = EVENTS[id];
    this.chat({ title: e.title, lines: e.lines(this.game), choices: e.choices, done: e.done });
  },
  // Cảnh truyện. Đóng game giữa chừng thì lần sau mở lại đúng cảnh này.
  scene(id, chain = false) {
    const e = SCENES[id], g = this.game, chapter = openScene(g, id, chain);
    this.save();
    if (chapter) this.toast(chapter);
    const fin = (next = e.next) => { closeScene(g); this.save(); if (id === 've_lang') this.arrived(); else if (next) this.scene(next, true); else if (g.state.over) this.open('over'); else if (e.open) this.open(e.open); };
    this.chat({ title: e.title, lines: e.lines(g), choices: choicesOf(e, g), done: e.done, fin });
  },
  // Xong cảnh về làng: bật hay tắt phần bác Điền dặn.
  arrived() {
    this.guide = { on: Boolean(storyOf(this.game).flags.guide), heard: [] };
    this.saveGuide();
    if (this.guide.on) this.say('mo_dau', false, 1);
  },
  choose(i) {
    const { title, choices, fin } = this.talk, c = choices[i];
    const then = (x) => { const lines = c.act(this.game, x); this.form = {}; if (fin) closeScene(this.game); this.save(); return lines; };
    const end = fin && (() => fin(c.next));
    if (c.play) { this.talk = null; this.play(c.play, then, title, true, end); } else this.chat({ title, lines: then(), fin: end });
  },
  // Màn tự tay làm. after(điểm) trả về lời thoại nói sau đó; bỏ qua thì không nói gì.
  play(kind, after, title = PLAY[kind].title, always = false, fin = undefined) {
    $('play').hidden = false;
    $('toasts').replaceChildren();
    $('playTitle').textContent = PLAY[kind].title;
    $('playHint').textContent = PLAY[kind].hint;
    const end = (x) => { this.playing = null; $('play').hidden = true; this.chat({ title, lines: after(x), fin }); this.save(); };
    // Bỏ qua: cấy, gặt coi như làm thường; tình huống thì vẫn có kết quả, ở mức kém.
    const stop = startPlay(kind, $('playView'), end);
    this.playing = { skip: () => { stop(); if (always) end(kind === 'ga' ? 4 : 0); else { this.playing = null; $('play').hidden = true; this.render(); } } };
    this.render();
  },
  cheer() { const list = newTitles(this.game); for (const t of list) this.toast(`Danh hiệu mới: ${t}`); return list.length > 0; },
  hush() {
    const t = this.talk;
    this.talk = null;
    if (t.offer && t.i === 0) this.guide.on = false; // "Cháu biết làm rồi"
    if (t.id && !this.guide.heard.includes(t.id)) this.guide.heard.push(t.id);
    this.saveGuide();
    t.done?.(this.game);
    this.save();
    this.render();
    if (this.sheet) $('close').focus({ preventScroll: true });
    t.fin?.();
  },
  run() { if (!this.speed) this.setSpeed(1); },
  setSpeed(x) { this.speed = x; document.querySelectorAll('#speed button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === x))); },
  toast(text, kind = '') {
    const d = document.createElement('div');
    d.className = kind;
    d.textContent = text;
    $('toasts').replaceChildren(d); // mỗi lúc một thông báo, không che bảng
    setTimeout(() => d.remove(), kind ? 7000 : 3200);
  },
  save() { store.set(this.game.state.duel ? DUEL_KEY : KEY, this.game.save()); },
  // ---------- Thách đấu: ván riêng, không động vào ruộng nhà ----------
  startDuel({ seed, season, rival }) { if (!this.game.state.duel) this.save(); this.use(Game.duel(seed, season, rival)); this.toast('Ván thách đấu: một vụ, 5 sào'); },
  endDuel() {
    store.del(DUEL_KEY);
    const j = store.get(KEY);
    if (j) { this.use(Game.load(j)); this.toast('Đã về ruộng nhà'); } else this.newGame();
  },
  hasSeasonSave() { return Boolean(this.memSeason ?? store.get(SEASON_KEY)); },
  saveSeason() { this.memSeason = this.game.save(); store.set(SEASON_KEY, this.memSeason); },
  use(game) { this.game = game; this.form = {}; this.seen.clear(); this.skipped.clear(); this.clock = 0; this.setSpeed(0); if (scene) scene.vis.no = -1; this.save(); this.sheet = null; this.render(); },
  restartSeason() { const j = this.memSeason ?? store.get(SEASON_KEY); if (j) { this.use(Game.load(j)); this.toast('Đã quay về đầu vụ'); } },
  newGame() {
    this.memSeason = null; store.del(SEASON_KEY);
    this.use(new Game((Date.now() ^ (Math.random() * 2 ** 31)) | 0));
    // Bỏ qua mấy tuần nghỉ Tết dương, vào thẳng ngày mở vụ xuân.
    while (dayOfYear(this.game.state.day) < E.seasons.xuan.open) this.game.nextDay();
    this.saveSeason(); this.save(); this.scene('ve_lang');
  },

  nextDay() {
    const g = this.game, s = g.state;
    const nSeason = s.seasons.length, had = s.storm, cash = s.cash;
    g.nextDay();
    const d = dayOfYear(s.day);
    if (!s.duel && (d === E.seasons.xuan.open || d === E.seasons.mua.open)) this.saveSeason();
    look(g);
    if (s.day % 30 === 1) this.toast(`Tháng mới: ${s.cash >= cash ? '+' : '−'}${vnd(Math.abs(s.cash - cash))}`);
    if (had && !s.storm) this.toast('Bão vừa quét qua');
    if (s.day % 3 === 0) this.save();
    if (s.over) { this.setSpeed(0); this.save(); this.open('over'); return; }
    if (s.seasons.length > nSeason) { this.setSpeed(0); this.save(); this.open('report'); return; }
    // Có việc mới cần quyết định thì dừng lại.
    let stop = false;
    for (const a of advice(g)) if (a.level === 'now' && !this.seen.has(a.id)) { this.seen.add(a.id); if (!this.skipped.has(a.id)) stop = true; }
    const story = tick(g), vow = vowOf(g);
    if (vow && vow.by - s.day <= 3 && !this.seen.has(`vow${vow.by}`)) { this.seen.add(`vow${vow.by}`); stop = true; }
    if (stop) { this.setSpeed(0); navigator.vibrate?.(30); }
    this.render();
    const news = this.cheer() || story.done.length > 0, word = afterSpray(g);
    if (story.done.length) this.toast(`Xong việc: ${story.done.join(', ')}`);
    if (word || story.lines) { this.setSpeed(0); this.chat({ title: word ? 'Phun xong' : 'Lỡ hẹn', lines: [...(word ?? []), ...(story.lines ?? [])] }); return; }
    const sc = pickScene(g, stop);
    if (sc) { this.setSpeed(0); this.scene(sc); return; }
    this.teach(lessonForDay(g));
    if (!this.talk && !stop) { const e = pickEvent(g); if (e) this.event(e); }
    if (s.day % 7 === 0 && !news && !this.talk) this.toast(bulletin(g), 'loa');
  },

  render() {
    const g = this.game, s = g.state, c = s.crop;
    $('date').textContent = dateText(s.day);
    const st = c?.phase === 'growing' ? stageAt(growth(c, s.day)) : null;
    const left = st ? Math.ceil((1 - growth(c, s.day)) * E.seasons[c.season].duration) : 0;
    $('phase').textContent = !c ? 'Ruộng nghỉ' : st ? (left > 0 ? `${left} ngày nữa gặt` : 'Lúa đã chín') : `${seasonName(c.season)}: ${c.phase === 'land' ? 'làm đất' : 'chờ cấy'}`;
    $('grow').firstElementChild.style.width = `${st ? Math.min(100, growth(c, s.day) * 100) : 0}%`;
    $('cash').lastElementChild.textContent = vnd(s.cash);
    $('cash').classList.toggle('bad', s.cash < 2e6);
    $('labor').lastElementChild.textContent = num(s.laborLeft);

    const chips = [];
    const r = s.weather.rainCm;
    chips.push(s.weather.storm ? ['Bão', 1] : [r > 2 ? 'Mưa to' : r > 0.5 ? 'Mưa' : r > 0.02 ? 'Mưa phùn' : 'Tạnh ráo']);
    if (st) {
      const k = meters(c, s.day);
      chips.push([`Nước ${k.water[0]}`, k.water[2]], [`Cỏ ${k.weed[0]}`, k.weed[2]], [`Sâu bệnh ${k.pest[0]}`, k.pest[2]]);
    }
    if (s.duel) chips.unshift(['Thách đấu']);
    if (s.debt > 0) chips.push([`Nợ ${vnd(s.debt)}`]);
    if (s.arrears > 0) chips.push([`Thiếu ${vnd(s.arrears)}`, 1]);
    $('chips').innerHTML = chips.map(([t, w]) => `<span class="${w ? 'warn' : ''}">${t}</span>`).join('');

    const ic = { village: 'duck', land: 'plough', nursery: 'seed', start: 'seed', transplant: 'bundle', fertilize: 'urea', water: 'water', weed: 'weeder', spray: 'sprayer', harvest: 'sickle', stock: 'fresh' };
    const orders = s.orders.map((o) => {
      const p = Math.round((1 - o.left / c.area) * 100);
      const stuck = ['self', 'own', 'buffalo'].includes(o.method) && s.laborLeft < 0.01 ? 'Hết ngày công, chờ tháng sau' : `Xong ${p}%`;
      return `<div class="task">${icon(ic[o.task])}<div><b>${TASK[o.task]}</b><small>${stuck}</small><div class="bar"><i style="width:${p}%"></i></div></div><div class="acts"><button class="link" data-cancel="${o.task}">Dừng việc</button></div></div>`;
    });
    const todo = advice(g).filter((a) => !this.skipped.has(a.id)).sort((a, b) => (a.level === b.level ? 0 : a.level === 'now' ? -1 : 1));
    const cards = todo.map((a) => `<div class="task ${a.level}">${icon(ic[a.action])}<div><b>${a.title}</b><small>${a.why}</small></div><div class="acts"><button class="btn ${a.level === 'soon' ? 'alt' : ''}" data-open="${a.action}">${a.level === 'soon' ? 'Xem' : 'Làm'}</button>${a.level === 'now' && a.action !== 'start' ? `<button class="x" data-skip="${a.id}" aria-label="Bỏ qua">✕</button>` : ''}</div></div>`);
    const list = [...cards, ...orders];
    if (!s.duel) {
      const v = vowOf(g), st = storyOf(g), all = GOALS[st.ch], n = all.filter(([id]) => goalsDone(g).includes(id)).length;
      if (v) list.unshift(`<div class="task ${v.by - s.day <= 3 ? 'now' : 'soon'} vow">${icon('bowl')}<div><b>${VOWS[v.id].name}</b><small>${v.by > s.day ? `Đã hứa, còn ${v.by - s.day} ngày` : 'Đã hứa, hôm nay là hạn cuối'}</small></div><div class="acts"><button class="btn" data-sheet="story">Xem</button></div></div>`);
      list.push(`<button class="task soon" data-sheet="story">${icon('bag')}<div><b>Chuyện làng</b><small>Chương ${st.ch}: xong ${n}/${all.length} việc</small></div></button>`);
    }
    const quiet = s.duel && !c ? 'Chọn giống rồi bắt đầu vụ đấu.' : !c ? `${daysToNextSeason(s)} ngày nữa tới vụ sau. Bấm Nhanh để chờ.` : 'Không có việc gấp. Bấm Chạy để lúa lớn.';
    const html = (cards.length + orders.length ? '' : `<p class="quiet">${quiet}</p>`) + list.join('');
    if (html !== this.lastTasks) { $('tasks').innerHTML = html; this.lastTasks = html; }

    const t = this.talk;
    $('talk').hidden = !t;
    const busy = Boolean(t || this.playing);
    $('sheet').inert = busy;
    if (t) {
      const last = t.i === t.lines.length - 1, ask = t.offer && t.i === 0;
      const [who, text] = t.lines[t.i], [name, cell] = FACES[who], pick = last && t.choices;
      $('talkName').textContent = name;
      const face = $('talkFace');
      face.className = cell === undefined ? 'face' : 'face own';
      face.style.setProperty('--c', cell ?? 0);
      $('talkTitle').textContent = t.title;
      $('talkPick').innerHTML = pick ? t.choices.map((c, i) => `<button class="btn alt" data-pick="${i}">${c.label}${c.cost ? `<small>${typeof c.cost === 'function' ? c.cost(g) : c.cost}</small>` : ''}</button>`).join('') : '';
      $('talkNext').hidden = Boolean(pick);
      $('talkText').style.minHeight = pick ? '5em' : '';
      $('talkCount').textContent = `${t.i + 1}/${t.lines.length}`;
      $('talkText').innerHTML = text;
      $('talkNext').textContent = ask ? 'Bác chỉ cháu với' : last ? (t.id ? 'Cháu hiểu rồi' : 'Xong') : t.id ? 'Nói tiếp' : 'Tiếp';
      $('talkSkip').textContent = ask ? 'Cháu biết làm rồi' : 'Bỏ qua';
      $('talkSkip').style.visibility = last ? 'hidden' : '';
      $('talkBack').style.visibility = t.i ? '' : 'hidden';
    }
    const open = Boolean(this.sheet);
    $('sheet').hidden = $('shade').hidden = !open;
    $('app').inert = open || busy;
    if (open) {
      const v = SHEETS[this.sheet.name](this, this.sheet.arg);
      this.on = v.on;
      $('sheet').classList.toggle('tips', this.tips);
      $('tip').setAttribute('aria-pressed', String(this.tips));
      $('tip').style.visibility = v.html.includes('class="note"') ? '' : 'hidden';
      $('sheetTitle').textContent = v.title;
      $('sheetBody').innerHTML = v.html;
    }
  },
};

let scene = null;
document.querySelectorAll('[data-icon]').forEach((e) => { e.outerHTML = icon(e.dataset.icon); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || !ui.game) return;
  const d = b.dataset;
  if (b.id === 'talkNext') ui.turn(1);
  else if (b.id === 'talkBack') ui.turn(-1);
  else if (b.id === 'talkSkip') ui.skipTalk();
  else if (b.id === 'playSkip') ui.playing?.skip();
  else if (d.pick) ui.choose(Number(d.pick));
  else if (d.do && !b.disabled) {
    const before = ui.sheet;
    ui.on?.[d.do]?.(d.k);
    ui.save();
    if (ui.sheet === before) ui.render();
  } else if (d.sheet || d.open) ui.open(d.sheet ?? d.open);
  else if (d.speed) ui.setSpeed(Number(d.speed));
  else if (d.skip) { ui.skipped.add(d.skip); ui.render(); }
  else if (d.cancel) { ui.game.cancel(d.cancel); ui.render(); }
  else if (b.id === 'tip') { ui.tips = !ui.tips; ui.render(); } else if (b.id === 'close') ui.close();
});
$('shade').addEventListener('click', () => ui.close());
addEventListener('keydown', (e) => {
  if (ui.playing) { if (e.key === 'Escape') ui.playing.skip(); return; }
  if (e.key === 'Escape' && ui.talk) { ui.skipTalk(); return; }
  if (e.key === 'Escape' && ui.sheet) ui.close();
  if (e.key === ' ' && !ui.sheet && !ui.talk && e.target === document.body) { e.preventDefault(); ui.setSpeed(ui.speed ? 0 : 1); }
});
$('view').addEventListener('click', (e) => {
  const to = { field: 'field', canal: 'water', house: 'home', yard: 'stock' }[scene.hit(e.clientX, e.clientY)];
  if (to) ui.open(to);
});
addEventListener('visibilitychange', () => { if (document.hidden && ui.game) { ui.setSpeed(0); ui.save(); } });

loadAssets((p) => { $('bootText').textContent = `Đang tải hình ${Math.round(p * 100)}%`; }).then(() => {
  scene = new Scene($('view'));
  new ResizeObserver(() => scene.resize()).observe($('stage'));
  const saved = store.get(DUEL_KEY) ?? store.get(KEY);
  let g = null;
  try { if (saved) g = Game.load(saved); } catch { g = null; }
  const guide = store.get(GUIDE_KEY);
  try { if (guide) ui.guide = JSON.parse(guide); } catch { /* hỏng thì coi như chưa nghe gì */ }
  if (g) { ui.use(g); const open = g.state.story?.open; if (g.state.over) ui.open('over'); else if (SCENES[open]) ui.scene(open, true); else if (!guide) ui.say('mo_dau', true); } else ui.newGame();
  $('boot').remove();
  window.__gameReady = true;
  window.__ui = ui;

  let last = performance.now();
  (function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const rate = ui.sheet || ui.talk || ui.playing ? 0 : ui.speed;
    ui.clock += dt * rate;
    if (ui.clock >= SECONDS_PER_DAY) { ui.clock = 0; ui.nextDay(); }
    scene.draw(ui.game, now / 1000, dt, rate);
    requestAnimationFrame(loop);
  })(last);
}).catch((err) => { $('bootText').textContent = `${err.message}. Hãy tải lại trang.`; });
