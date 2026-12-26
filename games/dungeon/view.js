// 我が家ダンジョン: 画面を描く(ルールは engine.js、ここは見るだけで状態を変えない)
(function () {
'use strict';
const { MON, ITEM, TRAP } = window.DungeonData, { W, H, D } = window.Dungeon;
const MOVE = 90, SHOT = 130, BUMP = 130, NUM = 750, DIE = 320, FX = 480, BLAST = 420, SHAKE = 260;
const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
// 階の帯ごとの色: 床2色・通路・壁の上面・壁の前面・前面の目地・ふち
const THEME = [
  { floor: ['#6b5a45', '#66553f'], hall: '#55483a', cap: '#2e2a27', face: '#84694b', joint: '#6a5239', rim: '#a88a64', wood: 1 }, // 床下
  { floor: ['#566a70', '#50646a'], hall: '#445459', cap: '#1f2a2e', face: '#7d979c', joint: '#647c82', rim: '#a9c3c6' },          // 台所の裏
  { floor: ['#6a5560', '#645059'], hall: '#52434b', cap: '#2a2028', face: '#8d6470', joint: '#724f5a', rim: '#bd8f98', wood: 1 }, // 屋根裏
  { floor: ['#494a70', '#444568'], hall: '#383957', cap: '#181831', face: '#5f5aa0', joint: '#4a4683', rim: '#938dda' },          // うら
];
const DARK = '#0b0d10', FAKE = ['🌿', '📜', '🍙', '🪄', '🏹'];
const FEAT = { shop: '🐻', forge: '⚒️', spring: '⛲' };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const out = t => 1 - (1 - t) * (1 - t);
const noise = (x, y) => { const n = Math.imul(x * 73856093 ^ y * 19349663, 1540483477); return ((n ^ n >>> 15) >>> 0) / 4294967296; };

class View {
  constructor(canvas) {
    this.cv = canvas; this.c = canvas.getContext('2d');
    this.g = null; this.sp = new Map(); this.fx = []; this.cache = new Map();
    this.raf = 0; this.w = this.h = 0; this.ts = 32; this.camX = this.camY = 0; this.dots = new Map();
    this._avatar = '🧒'; this._map = false; this._aim = false;
    this.frame = this.frame.bind(this);
    this.resize();
    if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(canvas);
    else addEventListener('resize', () => this.resize());
  }
  get avatar() { return this._avatar; } set avatar(v) { this._avatar = v; this.refresh(); }
  get map() { return this._map; } set map(v) { this._map = !!v; this.refresh(); }
  get aim() { return this._aim; } set aim(v) { this._aim = !!v; this.refresh(); }
  get busy() {
    const t = performance.now();
    return this.fx.some(f => (f.k === 'shot' || f.k === 'bump') && t < f.t + f.d) || [...this.sp.values()].some(o => t < o.t + MOVE);
  }
  resize() {
    const r = this.cv.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    if (!r.width || !r.height) return;
    if (r.width === this.w && r.height === this.h && dpr === this.dpr) return;
    this.w = r.width; this.h = r.height; this.dpr = dpr;
    this.cv.width = Math.round(r.width * dpr); this.cv.height = Math.round(r.height * dpr);
    this.ts = Math.min(52, r.width / 11); this.cache.clear();
    if (this.g) this.draw(performance.now());
  }
  setGame(g) { this.g = g; this.snap(); this.refresh(); }
  snap() { // 動きなしで今の位置に合わせる
    this.sp.clear(); this.fx = [];
    if (this.g) { const s = this.g.s; this.floor = s.floor; this.camX = s.p.x; this.camY = s.p.y; this.sync(-1e9); }
  }
  refresh() { if (this.g && !this.raf) this.raf = requestAnimationFrame(this.frame); }
  tileAt(cx, cy) {
    if (!this.g) return null;
    const r = this.cv.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
    if (x < 0 || y < 0 || x >= r.width || y >= r.height) return null;
    const tx = Math.floor((x - this.w / 2) / this.ts + this.camX + .5), ty = Math.floor((y - this.h / 2) / this.ts + this.camY + .5);
    return tx >= 0 && ty >= 0 && tx < W && ty < H ? { x: tx, y: ty } : null;
  }
  push(list) {
    const now = performance.now(); let wait = 0; // 弾や体当たりの後に数字が出るよう、少しずつずらす
    const add = (k, d, o) => this.fx.push(Object.assign({}, o, { k, t: now + wait, d }));
    for (const e of list) {
      if (e.k === 'floor') { this.snap(); wait = 0; add('fade', 260); }
      else if (e.k === 'warp') { this.sp.delete(0); }
      else if (e.k === 'num') { const n = this.fx.filter(f => f.k === 'num' && f.x === e.x && f.y === e.y && f.t > now - 200).length; add('num', NUM, { ...e, up: n * .38 }); }
      else if (e.k === 'shot') { add('shot', SHOT, e); wait += SHOT; }
      else if (e.k === 'bump') { add('bump', BUMP, e); wait += 45; }
      else if (e.k === 'die') add('die', DIE, e);
      else if (e.k === 'fx') add('fx', FX, e);
      else if (e.k === 'blast') add('blast', BLAST, { l: e.l });
      else if (e.k === 'shake' && !(calm && calm.matches)) add('shake', SHAKE);
      wait = Math.min(wait, 500);
    }
    this.refresh();
  }
  sync(now) { // 目標の位置が変わったら、そこへ滑らせる
    const s = this.g.s, live = new Set();
    const go = (u, x, y) => {
      live.add(u); const o = this.sp.get(u);
      if (!o) { this.sp.set(u, { x0: x, y0: y, x, y, t: -1e9 }); return; }
      if (o.x === x && o.y === y) return;
      const p = this.pos(o, now), jump = Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) > 2.6;
      Object.assign(o, { x0: jump ? x : p.x, y0: jump ? y : p.y, x, y, t: jump ? -1e9 : now });
    };
    go(0, s.p.x, s.p.y); for (const m of s.mons) go(m.u, m.x, m.y);
    for (const u of this.sp.keys()) if (!live.has(u)) this.sp.delete(u);
  }
  pos(o, now) { const k = clamp((now - o.t) / MOVE, 0, 1); return { x: o.x0 + (o.x - o.x0) * k, y: o.y0 + (o.y - o.y0) * k }; }
  frame(raf) {
    this.raf = 0; if (!this.g) return;
    const now = performance.now();
    if (this.floor !== this.g.s.floor) this.snap();
    this.sync(now); this.fx = this.fx.filter(f => now < f.t + f.d);
    this.draw(now);
    if (!document.hidden && (this.fx.length || this.g.s.danger || [...this.sp.values()].some(o => now < o.t + MOVE))) this.raf = requestAnimationFrame(this.frame);
  }
  // ---- 部品 ----
  sprite(key, x, y, size, alpha) { // ドット絵。にじまないよう、1ドットを画面の整数画素にする
    let im = this.dots.get(key); if (!im) this.dots.set(key, im = DungeonSprites.canvasOf(key));
    const c = this.c, d = this.dpr, w = Math.max(1, Math.round(size * d / 16)) * 16 / d, snap = v => Math.round(v * d) / d;
    c.save(); c.imageSmoothingEnabled = false; if (alpha !== undefined) c.globalAlpha = alpha;
    c.drawImage(im, snap(x - w / 2), snap(y - w / 2), w, w); c.restore();
  }
  emoji(e, x, y, size, alpha) { // 中心(x,y)に描く。同じ絵は使い回す
    const dot = typeof DungeonSprites !== 'undefined' && DungeonSprites.BY_EMOJI[e]; if (dot) return this.sprite(dot, x, y, size, alpha);
    const px = Math.max(4, Math.round(size)), key = e + px; let im = this.cache.get(key);
    if (!im) {
      if (this.cache.size > 300) this.cache.clear();
      im = document.createElement('canvas'); im.width = im.height = Math.ceil(px * 1.5 * this.dpr);
      const q = im.getContext('2d'); q.scale(this.dpr, this.dpr); q.textAlign = 'center'; q.textBaseline = 'alphabetic'; q.fillStyle = '#fff';
      q.font = `${px}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      const m = q.measureText(e), a = m.actualBoundingBoxAscent, b = m.actualBoundingBoxDescent;
      q.fillText(e, px * .75, px * .75 + (a - b) / 2); this.cache.set(key, im);
    }
    const c = this.c, w = px * 1.5; if (alpha !== undefined) c.globalAlpha = alpha;
    c.drawImage(im, x - w / 2, y - w / 2, w, w); if (alpha !== undefined) c.globalAlpha = 1;
  }
  box(x, y, w, h, r) { const c = this.c; c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  disc(x, y, rx, ry, fill) { const c = this.c; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fillStyle = fill; c.fill(); }
  // ---- 全体 ----
  draw(now) {
    const c = this.c, g = this.g, s = g.s, T = this.ts, p = this.pos(this.sp.get(0) || { x0: s.p.x, y0: s.p.y, x: s.p.x, y: s.p.y, t: 0 }, now);
    this.camX = p.x; this.camY = p.y;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.fillStyle = DARK; c.fillRect(0, 0, this.w, this.h);
    let ox = this.w / 2 - (p.x + .5) * T, oy = this.h / 2 - (p.y + .5) * T;
    const sh = this.fx.find(f => f.k === 'shake' && now >= f.t);
    if (sh) { const k = 1 - (now - sh.t) / sh.d; ox += Math.sin(now / 13) * 5 * k; oy += Math.cos(now / 17) * 4 * k; }
    const snapPx = v => Math.round(v * this.dpr) / this.dpr, X = x => snapPx(ox + x * T), Y = y => snapPx(oy + y * T);
    const x0 = clamp(Math.floor(-ox / T), 0, W - 1), x1 = clamp(Math.ceil((this.w - ox) / T), 0, W - 1), y0 = clamp(Math.floor(-oy / T), 0, H - 1), y1 = clamp(Math.ceil((this.h - oy) / T), 0, H - 1);
    const th = THEME[clamp(Math.floor((s.floor - 1) / 5), 0, 3)], lit = s.lit === s.floor;
    const open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && s.map[y * W + x] > 0, seen = (x, y) => !!s.seen[y * W + x];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!seen(x, y)) continue;
      if (!open(x, y) && ![[0,1],[1,0],[0,-1],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]].some(([a, b]) => open(x + a, y + b))) continue; // 岩の奥は描かない
      this.tile(th, x, y, X(x), Y(y), X(x + 1) - X(x), Y(y + 1) - Y(y), open);
      if (!g.visible(x, y)) { c.fillStyle = 'rgba(8,10,16,.52)'; c.fillRect(X(x), Y(y), X(x + 1) - X(x), Y(y + 1) - Y(y)); }
    }
    if (s.danger) {
      const a = .3 + .2 * Math.sin(now / 130);
      for (const i of s.danger) { const x = i % W, y = Math.floor(i / W); c.fillStyle = `rgba(235,50,40,${a})`; c.fillRect(X(x) + 1, Y(y) + 1, T - 2, T - 2); }
    }
    const mid = (x, y) => [ox + (x + .5) * T, oy + (y + .5) * T], on = o => o.x >= x0 - 1 && o.x <= x1 + 1 && o.y >= y0 - 1 && o.y <= y1 + 1;
    const dim = (x, y) => g.visible(x, y) ? 1 : .5;
    for (const t of s.traps) if (t.seen && seen(t.x, t.y) && on(t)) {
      const [x, y] = mid(t.x, t.y), a = dim(t.x, t.y); c.globalAlpha = a; this.box(x - T * .36, y - T * .36, T * .72, T * .72, T * .14); c.fillStyle = 'rgba(20,14,20,.5)'; c.fill(); c.strokeStyle = 'rgba(255,150,120,.55)'; c.lineWidth = 1; c.stroke(); c.globalAlpha = 1;
      this.emoji(TRAP[t.k].e, x, y, T * .42, a * .9);
    }
    if (s.stairs && (seen(s.stairs.x, s.stairs.y)) && on(s.stairs)) this.stairs(X(s.stairs.x), Y(s.stairs.y), T, dim(s.stairs.x, s.stairs.y));
    for (const f of s.feats) if (seen(f.x, f.y) && on(f)) { const [x, y] = mid(f.x, f.y), a = dim(f.x, f.y) * (f.used ? .4 : 1); this.disc(x, y + T * .34, T * .34, T * .1, `rgba(0,0,0,${.3 * a})`); this.emoji(FEAT[f.k], x, y, T * .72, a); }
    for (const i of s.items) if ((seen(i.x, i.y) || lit) && on(i)) {
      const [x, y] = mid(i.x, i.y), a = dim(i.x, i.y); this.disc(x, y + T * .26, T * .22, T * .07, `rgba(0,0,0,${.28 * a})`);
      this.emoji(i.gold ? '🪙' : i.grave ? '🪦' : ITEM[i.id].e, x, y, T * (i.grave ? .66 : .52), a);
    }
    const list = s.mons.filter(m => g.visible(m.x, m.y) && on(m)).sort((a, b) => a.y - b.y || (MON[a.id].boss ? 1 : 0));
    let drawn = false;
    for (const m of list) { if (!drawn && m.y > s.p.y) { this.hero(now, mid, T); drawn = true; } this.mon(m, now, mid, T); }
    if (!drawn) this.hero(now, mid, T);
    if (this._aim) this.arrows(p, mid, T);
    this.effects(now, mid, T, X, Y);
    if (this._map) this.bigMap(); else if (s.floor % 5) this.miniMap(); // ボス階は一部屋だけなので小さい地図は出さない
    const f = this.fx.find(f => f.k === 'fade'); if (f) { c.fillStyle = `rgba(11,13,16,${1 - clamp((now - f.t) / f.d, 0, 1)})`; c.fillRect(0, 0, this.w, this.h); }
  }
  tile(th, x, y, px, py, w, h, open) {
    const c = this.c, n = noise(x, y);
    if (open(x, y)) {
      c.fillStyle = this.g.s.map[y * W + x] === 2 ? th.hall : th.floor[th.wood ? y & 1 : x + y & 1]; c.fillRect(px, py, w, h);
      c.fillStyle = 'rgba(0,0,0,.09)';
      if (th.wood) { c.fillRect(px, py + h - 1, w, 1); if (n < .3) c.fillRect(px + Math.floor(n * 3 * w), py, 1, h); } // 板の継ぎ目
      else { c.fillRect(px, py + h - 1, w, 1); c.fillRect(px + w - 1, py, 1, h); }
      if (!open(x, y - 1)) { const q = c.createLinearGradient(0, py, 0, py + h * .38); q.addColorStop(0, 'rgba(0,0,0,.38)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(px, py, w, h * .38); }
      if (!open(x - 1, y)) { c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(px, py, w * .1, h); }
      return;
    }
    c.fillStyle = th.cap; c.fillRect(px, py, w, h);
    if (open(x, y + 1)) { // 手前が床なら、壁の前面が見える
      const t = Math.round(h * .3), fh = h - t, m = py + t + Math.round(fh / 2);
      c.fillStyle = th.face; c.fillRect(px, py + t, w, fh);
      c.fillStyle = th.joint;
      if (th.wood) for (let i = 0; i < 3; i++) c.fillRect(px + Math.round(w * i / 3), py + t, 1, fh);
      else { c.fillRect(px, m, w, 1); c.fillRect(px + Math.round(w * .5), py + t, 1, m - py - t); c.fillRect(px + Math.round(w * (x & 1 ? .25 : .75)), m, 1, h - (m - py)); }
      c.fillStyle = th.rim; c.fillRect(px, py + t, w, Math.max(1.5, h * .05));
      const q = c.createLinearGradient(0, py + t, 0, py + h); q.addColorStop(.3, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.34)'); c.fillStyle = q; c.fillRect(px, py + t, w, fh);
    }
    c.fillStyle = th.rim; c.globalAlpha = .3; // 床に面したふちだけ細く光らせる
    if (open(x, y - 1)) c.fillRect(px, py, w, 1.5); if (open(x - 1, y)) c.fillRect(px, py, 1.5, h); if (open(x + 1, y)) c.fillRect(px + w - 1.5, py, 1.5, h);
    c.globalAlpha = 1;
  }
  stairs(x, y, T, a) { // 下り階段: 奥(下)ほど暗い段
    const c = this.c, m = T * .1, w = T - m * 2, n = 4; c.globalAlpha = a;
    this.box(x + m - 2, y + m - 2, w + 4, w + 4, 4); c.fillStyle = '#e8d6a4'; c.fill();
    for (let i = 0; i < n; i++) { const v = 200 - i * 48; c.fillStyle = `rgb(${v},${v - 14},${Math.max(0, v - 44)})`; c.fillRect(x + m, y + m + w * i / n, w, w / n + .5); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + m, y + m + w * (i + 1) / n - 1.5, w, 1.5); }
    c.globalAlpha = 1;
  }
  bumped(u, o, now) { // 体当たりで少し前に出る
    const f = this.fx.find(f => f.k === 'bump' && f.u === u && now >= f.t && now < f.t + f.d), p = this.pos(o, now);
    if (f) { const k = Math.sin(Math.PI * (now - f.t) / f.d) * .38; p.x += clamp(f.x - o.x, -1, 1) * k; p.y += clamp(f.y - o.y, -1, 1) * k; }
    return p;
  }
  marks(o, x, y, T) { const l = []; if (o.sleep > 0) l.push('💤'); if (o.conf > 0) l.push('💫'); if (o.stop > 0) l.push('⛓️'); l.forEach((e, i) => this.emoji(e, x + T * (.32 - i * .34), y - T * .36, T * .34)); }
  hero(now, mid, T) {
    const c = this.c, p = this.g.s.p, o = this.sp.get(0), b = this.bumped(0, o, now), [x, y] = mid(b.x, b.y);
    this.disc(x, y + T * .36, T * .34, T * .12, 'rgba(0,0,0,.34)');
    c.beginPath(); c.ellipse(x, y + T * .36, T * .38, T * .14, 0, 0, 7); c.strokeStyle = p.poison > 0 ? '#c58bff' : 'rgba(255,236,180,.85)'; c.lineWidth = 2; c.stroke();
    const [dx, dy] = D[p.face], q = Math.hypot(dx, dy), fx = x + dx / q * T * .56, fy = y + dy / q * T * .56, a = Math.atan2(dy, dx); // 向き
    c.save(); c.translate(fx, fy); c.rotate(a); c.beginPath(); c.moveTo(T * .09, 0); c.lineTo(-T * .05, -T * .09); c.lineTo(-T * .05, T * .09); c.closePath(); c.fillStyle = 'rgba(255,236,180,.8)'; c.fill(); c.restore();
    this.emoji(this._avatar, x, y - T * .04, T * .8); this.marks(p, x, y, T);
  }
  mon(m, now, mid, T) {
    const c = this.c, d = MON[m.id], b = this.bumped(m.u, this.sp.get(m.u) || { x0: m.x, y0: m.y, x: m.x, y: m.y, t: 0 }, now), [x, y] = mid(b.x, b.y);
    if (m.hide) { this.disc(x, y + T * .26, T * .22, T * .07, 'rgba(0,0,0,.28)'); this.emoji(FAKE[m.u % FAKE.length], x, y, T * .52); return; }
    const k = d.boss ? 1.55 : .76, up = d.boss ? T * .3 : T * .03;
    this.disc(x, y + T * .35, T * (d.boss ? .62 : .3), T * (d.boss ? .18 : .1), 'rgba(0,0,0,.34)');
    if (m.ally) { c.beginPath(); c.ellipse(x, y + T * .35, T * .38, T * .14, 0, 0, 7); c.strokeStyle = '#6fe08a'; c.lineWidth = 2.5; c.stroke(); }
    this.emoji(d.e, x, y - up, T * k, d.ab === 'wall' ? .8 : undefined);
    if (m.hp < m.mhp) {
      const w = T * (d.boss ? 1.4 : .7), hy = y - (d.boss ? T * 1.18 : T * .49), v = clamp(m.hp / m.mhp, 0, 1);
      c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(x - w / 2 - 1, hy - 1, w + 2, 6); c.fillStyle = m.ally ? '#6fe08a' : v > .5 ? '#f0c75a' : '#ef6a55'; c.fillRect(x - w / 2, hy, w * v, 4);
    }
    this.marks(m, x, y, T);
  }
  arrows(p, mid, T) {
    const c = this.c, g = this.g;
    D.forEach(([dx, dy], d) => {
      const ok = g.canStep(p.x, p.y, d) || !!g.mon(p.x + dx, p.y + dy); const [x, y] = mid(p.x + dx * 1.05, p.y + dy * 1.05);
      c.save(); c.translate(x, y); c.globalAlpha = ok ? 1 : .25; this.disc(0, 0, T * .3, T * .3, 'rgba(255,210,122,.3)'); c.rotate(Math.atan2(dy, dx));
      c.beginPath(); c.moveTo(T * .2, 0); c.lineTo(-T * .14, -T * .13); c.lineTo(-T * .06, 0); c.lineTo(-T * .14, T * .13); c.closePath(); c.fillStyle = '#ffd27a'; c.fill(); c.restore();
    });
  }
  effects(now, mid, T, X, Y) {
    const c = this.c;
    for (const f of this.fx) {
      const k = (now - f.t) / f.d;
      if (k < 0) { if (f.k === 'die') { const [x, y] = mid(f.x, f.y); this.emoji(f.e, x, y, T * .76); } continue; }
      if (k > 1) continue;
      if (f.k === 'shot') { const [x, y] = mid(f.x0 + (f.x1 - f.x0) * k, f.y0 + (f.y1 - f.y0) * k); this.emoji(f.e, x, y, T * .5); }
      else if (f.k === 'die') { const [x, y] = mid(f.x, f.y); this.emoji(f.e, x, y - T * .25 * k, T * (.76 + .2 * k), 1 - k); }
      else if (f.k === 'fx') { const [x, y] = mid(f.x, f.y); this.emoji(f.e, x, y - (f.big ? 0 : T * .3 * out(k)), Math.round(T * (f.big ? 1.2 + 1.1 * out(k) : .8) / 4) * 4, 1 - k * k); }
      else if (f.k === 'blast') { c.fillStyle = `rgba(255,${Math.round(210 - 130 * k)},110,${.75 * (1 - k)})`; for (const i of f.l) { const e = T * .5 * k * .4; c.fillRect(X(i % W) + e, Y(Math.floor(i / W)) + e, T - e * 2, T - e * 2); } }
      else if (f.k === 'num') {
        const [x, y] = mid(f.x, f.y), txt = String(f.v), z = Math.round(T * (txt.length > 4 ? .36 : .5)); c.globalAlpha = k > .65 ? (1 - k) / .35 : 1;
        c.font = `800 ${z}px "Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = z * .24; c.strokeStyle = 'rgba(0,0,0,.8)';
        const yy = y - T * (.3 + .5 * out(Math.min(1, k * 1.8)) + f.up); c.strokeText(txt, x, yy); c.fillStyle = f.c || '#fff'; c.fillText(txt, x, yy); c.globalAlpha = 1;
      }
    }
  }
  // ---- 地図 ----
  plot(x0, y0, k) {
    const c = this.c, g = this.g, s = g.s, lit = s.lit === s.floor, dot = (x, y, col, r) => { c.beginPath(); c.arc(x0 + (x + .5) * k, y0 + (y + .5) * k, r, 0, 7); c.fillStyle = col; c.fill(); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = s.map[y * W + x]; if (v && s.seen[y * W + x]) { c.fillStyle = v === 2 ? 'rgba(150,175,190,.6)' : 'rgba(186,208,220,.8)'; c.fillRect(x0 + x * k, y0 + y * k, k + .3, k + .3); } }
    const r = Math.max(1.5, k * .42);
    for (const i of s.items) if (s.seen[i.y * W + i.x] || lit) dot(i.x, i.y, '#ffd34d', r);
    for (const f of s.feats) if (s.seen[f.y * W + f.x] && !f.used) dot(f.x, f.y, '#c79bff', r);
    if (s.stairs && s.seen[s.stairs.y * W + s.stairs.x]) { c.fillStyle = '#1f7bff'; const z = r * 2.5; c.fillRect(x0 + (s.stairs.x + .5) * k - z / 2, y0 + (s.stairs.y + .5) * k - z / 2, z, z); }
    for (const m of s.mons) if (g.visible(m.x, m.y)) dot(m.x, m.y, m.hide ? '#ffd34d' : m.ally ? '#35c95c' : '#f0442f', r);
    dot(s.p.x, s.p.y, '#10151a', r * 1.7); dot(s.p.x, s.p.y, '#fff', r * 1.2);
  }
  miniMap() {
    const k = clamp(this.w * .25 / W, 2.2, 3.6), w = W * k, h = H * k, x = this.w - w - 8, y = 8, c = this.c;
    this.box(x - 3, y - 3, w + 6, h + 6, 7); c.fillStyle = 'rgba(8,11,15,.55)'; c.fill(); c.globalAlpha = .85; this.plot(x, y, k); c.globalAlpha = 1;
  }
  bigMap() {
    const k = Math.min((this.w - 32) / W, (this.h - 70) / H, 16), w = W * k, h = H * k, x = (this.w - w) / 2, y = (this.h - h) / 2 + 8, c = this.c;
    c.fillStyle = 'rgba(8,11,15,.86)'; c.fillRect(0, 0, this.w, this.h); this.plot(x, y, k);
    const l = [['#fff', 'じぶん'], ['#1f7bff', 'かいだん'], ['#ffd34d', '道具'], ['#f0442f', 'てき'], ['#c79bff', 'お店など']], sw = Math.min(76, (this.w - 16) / 5);
    c.font = '12px "Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
    l.forEach(([col, t], i) => { const lx = this.w / 2 + (i - 2.5) * sw + 6, ly = Math.max(14, y - 18); this.disc(lx, ly, 4, 4, col); c.fillStyle = '#eee8da'; c.fillText(t, lx + 8, ly + 1); });
  }
}
window.DungeonView = View;
})();
