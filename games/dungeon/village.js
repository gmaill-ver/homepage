// 我が家ダンジョン: 冒険の村(歩いてまわれる準備の場所)
(function (root) {
'use strict';
const T = 16, W = 12, H = 18;
// #木 .草 ,花 =道 ~池 a我が家 bメダルの小屋 c図書館 i宿屋 rなかま牧場 k掲示板 s鍛冶屋 u占いの館 gあそび小屋 h畑 o いずみ p ゆうびんポスト (大文字は入口)
const MAP = [
  '############',
  '#..,aaaa..,#',
  '#iiiaaaarrr#',
  '#iIiaaAarRr#',
  '#....p=....#',
  '#bbb..=.ccc#',
  '#bBb..=.cCc#',
  '#.========.#',
  '#,...o=...,#',
  '#.k..,=.~~~#',
  '#.====..~~~#',
  '#sss.uuu.~~#',
  '#sSs.uUu...#',
  '#,=======.,#',
  '#.ggg.=hHhh#',
  '#.gGg.=hhhh#',
  '#,====.,...#',
  '############'];
const SPOT = [[10, 4], [3, 8], [7, 10], [9, 12], [10, 13], [9, 8]], PLACE = { a: 'home', b: 'medal', c: 'book', k: 'board', o: 'spring', i: 'inn', r: 'ranch', s: 'smith', u: 'luck', '~': 'pond', g: 'toy', h: 'farm', p: 'post' };
const at = (x, y) => (MAP[y] || '')[x] || '#', open = (x, y) => '.,='.includes(at(x, y));
const D = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
class Village {
  // on.place(名前) / on.talk(人) を呼び出す
  constructor(cv, on) { this.cv = cv; this.on = on; this.x = 6; this.y = 4; this.people = []; this.path = []; this.timer = 0; this.beat = 0; this.run = false; cv.width = W * T; cv.height = H * T; }
  crops(list) { this.plots = list; this.bg = null; } // 畑の3つの うね: 0=からっぽ 1=芽 2=育ち中 3=みのった [育ち, 絵の名前]
  mail(on) { if (this.letter !== on) { this.letter = on; this.bg = null; } } // 旗が 上がっているのは、お返事を出せる手紙が あるしるし
  start(av, people, lv, season) { // season=季節の名前。かざりが変わる
    if (this.season !== season) { this.season = season; this.bg = null; }
    // lv=家族みんなの目標をいくつ達成したか
    if (this.lv !== lv) { this.lv = lv; this.bg = null; }
    this.av = av; this.path = []; this.run = true; this.meet(people); this.pulse();
  }
  meet(people) {
    const fix = people.filter(p => p.x), rest = people.filter(p => !p.x); // x,y が決まっている人と、あいている場所に立つ人
    this.people = rest.slice(0, SPOT.length).map((p, i) => Object.assign({ x: SPOT[i][0], y: SPOT[i][1] }, p)).concat(fix);
    if (this.who(this.x, this.y)) { this.x = 6; this.y = 4; this.path = []; }
    this.draw();
  }
  stop() { this.run = false; this.path = []; clearTimeout(this.timer); clearInterval(this.pulseId); }
  pulse() { clearInterval(this.pulseId); if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; this.pulseId = setInterval(() => { if (!document.hidden) { this.beat ^= 1; this.draw(); } }, 420); }
  who(x, y) { return this.people.find(p => p.x === x && p.y === y); }
  free(x, y) { return open(x, y) && !this.who(x, y); }
  bump(x, y) { this.path = []; const p = this.who(x, y); if (p) this.on.talk(p); else if (PLACE[at(x, y).toLowerCase()]) this.on.place(PLACE[at(x, y).toLowerCase()]); }
  move(k) { const [a, b] = D[k]; this.path = []; clearTimeout(this.timer); this.step(this.x + a, this.y + b); }
  step(x, y) { if (this.free(x, y)) { this.x = x; this.y = y; this.beat ^= 1; this.draw(); return true; } this.bump(x, y); return false; }
  go(tx, ty) { // タップした場所まで歩く。建物や人なら、となりまで行って話しかける
    clearTimeout(this.timer); if (tx === this.x && ty === this.y) return;
    const c = at(tx, ty), isPlace = !!PLACE[c.toLowerCase()], goal = c === '~' ? [8, 9] : isPlace && !'kop'.includes(c) ? [...Array(W * H).keys()].map(i => [i % W, Math.floor(i / W)]).find(([x, y]) => at(x, y) === c.toUpperCase()) : [tx, ty];
    const [gx, gy] = goal, hit = !this.free(gx, gy); if (hit && !isPlace && !this.who(gx, gy)) return;
    const from = new Map([[this.x + ',' + this.y, null]]), q = [[this.x, this.y]]; let end = null;
    while (q.length && !end) { const [x, y] = q.shift(); if (hit ? Math.abs(x - gx) + Math.abs(y - gy) === 1 : x === gx && y === gy) { end = [x, y]; break; } for (const [a, b] of Object.values(D)) { const n = [x + a, y + b], k = n.join(); if (this.free(...n) && !from.has(k)) { from.set(k, [x, y]); q.push(n); } } }
    if (!end) return; const p = hit ? [[gx, gy]] : []; for (let c = end; from.get(c.join()); c = from.get(c.join())) p.unshift(c);
    this.path = p; const next = () => { const n = this.path.shift(); if (!n || !this.run) return; if (this.step(...n)) this.timer = setTimeout(next, 110); }; next();
  }
  tap(cx, cy) { const r = this.cv.getBoundingClientRect(); this.go(Math.floor((cx - r.left) / r.width * W), Math.floor((cy - r.top) / r.height * H)); }
  // ---- 絵 ---- 変わらない背景は1回だけ描く
  back() {
    const c = document.createElement('canvas'); c.width = W * T; c.height = H * T; const g = c.getContext('2d'), R = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = at(x, y), X = x * T, Y = y * T, n = (x * 7 + y * 13) % 5;
      R(X, Y, T, T, '#58a84a'); R(X + n * 3, Y + 4 + n, 2, 1, '#77c25f'); R(X + 11 - n, Y + 12, 2, 1, '#468f3d');
      if (k === '=') { R(X, Y, T, T, '#dcbd84'); R(X + 3 + n, Y + 4, 2, 1, '#c5a269'); R(X + 10 - n, Y + 11, 2, 1, '#c5a269'); }
      if (k === ',') for (const [a, b, f] of [[4, 5, '#ff8fa8'], [10, 10, '#fff3b0']]) { R(X + a, Y + b, 3, 1, f); R(X + a + 1, Y + b - 1, 1, 3, f); R(X + a + 1, Y + b, 1, 1, '#e2a11e'); }
      if (k === '~') { R(X, Y, T, T, '#3f8fd6'); R(X + 2 + n, Y + 5, 5, 1, '#8ecbf5'); R(X + 6 - n, Y + 11, 5, 1, '#8ecbf5'); if (at(x, y - 1) !== '~') R(X, Y, T, 2, '#dcbd84'); if (at(x - 1, y) !== '~') R(X, Y, 2, T, '#dcbd84'); }
      if (k === '#') { R(X + 6, Y + 11, 4, 5, '#6f4826'); R(X + 2, Y + 3, 12, 9, '#1f4d2b'); R(X + 4, Y + 1, 8, 12, '#1f4d2b'); R(X + 3, Y + 4, 10, 7, '#2f7a3d'); R(X + 5, Y + 2, 6, 9, '#2f7a3d'); R(X + 5, Y + 3, 3, 2, '#5cab55'); R(X + 4, Y + 6, 2, 1, '#5cab55'); }
    }
    const house = (x, y, w, h, roof, dark, door, sign) => { const X = x * T, Y = y * T, w2 = w * T, h2 = h * T, rh = Math.floor(h2 * .5);
      R(X + 1, Y + rh - 2, w2 - 2, h2 - rh + 2, '#2b1d22'); R(X + 2, Y + rh, w2 - 4, h2 - rh - 1, '#f3e2b9'); R(X + 2, Y + h2 - 5, w2 - 4, 4, '#c9a873');
      for (let i = 0; i < rh; i++) { const inset = Math.max(0, Math.floor((rh - i) / 2) - 1); R(X + inset, Y + i, w2 - inset * 2, 1, i % 4 === 3 ? dark : roof); R(X + inset, Y + i, 1, 1, '#2b1d22'); R(X + w2 - inset - 1, Y + i, 1, 1, '#2b1d22'); }
      R(X + Math.floor(rh / 2) - 1, Y, w2 - rh + 2, 1, '#2b1d22'); R(X, Y + rh, w2, 1, '#2b1d22');
      const dx = door * T; R(dx + 3, Y + h2 - 13, 10, 13, '#2b1d22'); R(dx + 4, Y + h2 - 12, 8, 12, '#8a5530'); R(dx + 10, Y + h2 - 6, 1, 1, '#ffd23f');
      for (let i = 0; i < w; i++) if (x + i !== door) { R(X + i * T + 4, Y + rh + 3, 8, 7, '#2b1d22'); R(X + i * T + 5, Y + rh + 4, 6, 5, '#ffe9a0'); R(X + i * T + 7, Y + rh + 4, 1, 5, '#2b1d22'); }
      if (sign) { const s = root.DungeonSprites.canvasOf(sign); g.drawImage(s, dx + 2, Y + 3, 12, 12); } };
    house(4, 1, 4, 3, '#d5573f', '#a83c2c', 6); R(7 * T + 2, T - 4, 6, 9, '#8d8f9c'); R(7 * T + 2, T - 4, 6, 1, '#2b1d22');
    house(1, 5, 3, 2, '#d9a02c', '#ab7a18', 2, 'i_medal'); house(8, 5, 3, 2, '#4a7fd6', '#345ea8', 9, 'i_scroll'); house(2, 14, 3, 2, '#7cc4c0', '#5a9c9a', 3, 'balloon');
    { const X = 7 * T, Y = 14 * T; R(X, Y, 4 * T, 2 * T, '#b98a5a'); R(X, Y, 4 * T, 1, '#e0b87c'); R(X, Y + 2 * T - 1, 4 * T, 1, '#8a6238'); // 畑
      [0, 1, 2].forEach(i => { const x = X + 2 + i * 21, p = (this.plots || [])[i] || [0]; R(x, Y + 5, 18, 24, '#a07446'); for (let j = 0; j < 4; j++) R(x + 1, Y + 9 + j * 5, 16, 1, '#c79a68');
        for (const [a, b] of p[0] ? [[2, 13], [10, 13], [2, 24], [10, 24]] : []) { R(x + a + 2, Y + b - 3, 1, 4, '#7cbf62'); R(x + a, Y + b - 4, 2, 2, '#a5da80'); R(x + a + 3, Y + b - 4, 2, 2, '#a5da80'); if (p[0] > 1) R(x + a + 1, Y + b - 6, 3, 3, '#8fd07c'); }
        if (p[0] > 2 && p[1]) g.drawImage(root.DungeonSprites.canvasOf(p[1]), x + 1, Y + 9); }); }
    house(1, 2, 3, 2, '#e58a9a', '#c0687a', 2, 'i_bento'); house(8, 2, 3, 2, '#7dbb6c', '#5c9a4e', 9, 'dog');
    house(1, 11, 3, 2, '#8d97ab', '#6b758c', 2, 'forge'); R(1 * T + 4, 11 * T - 3, 5, 6, '#a5604a'); house(5, 11, 3, 2, '#a58fd6', '#8570b8', 6, 'v_card');
    // みんなで目標を達成するたびに、村がにぎやかになる
    const lv = this.lv || 0, flower = (x, y, f) => { R(x, y, 3, 1, f); R(x + 1, y - 1, 1, 3, f); R(x + 1, y, 1, 1, '#fff7bd'); };
    if (lv >= 1) for (const [x, y] of [[1, 9], [1, 10], [6, 9], [4, 9]]) if (at(x, y) !== '=') for (const [a, b, f] of [[2, 4, '#ff9fb8'], [8, 3, '#ffd77a'], [5, 9, '#c9a5f0'], [11, 11, '#ff9fb8']]) flower(x * T + a, y * T + b, f); // 花だん
    if (lv >= 4) for (let i = 0; i < 12; i++) { const X = 16 + i * 13; R(X, 4 * T + 1, 13, 1, '#a4622f'); R(X + 3, 4 * T + 2, 6, 3, ['#ff9f8a', '#ffd77a', '#8fd0a0', '#9cc4f0'][i % 4]); R(X + 5, 4 * T + 5, 2, 2, ['#ff9f8a', '#ffd77a', '#8fd0a0', '#9cc4f0'][i % 4]); } // 旗かざり
    if (lv >= 8) for (const [x, y] of [[4, 7], [8, 7], [4, 10], [6, 10]]) { const X = x * T, Y = y * T; R(X + 1, Y + 2, 1, 12, '#8a5530'); R(X, Y + 2, 6, 1, '#8a5530'); R(X + 3, Y + 3, 5, 6, '#ffb27a'); R(X + 4, Y + 4, 3, 4, '#fff0b8'); } // ちょうちん
    if (lv >= 12) for (let i = 0; i < 6; i++) R(8 * T + 4 + i, 9 * T + 4 + Math.abs(i - 3), 1, 6, ['#ff9f8a', '#ffd77a', '#fff3b0', '#a5da80', '#9cc4f0', '#c9a5f0'][i]); // 池のにじ
    this.deco(R, flower);
    const bx = 2 * T, by = 9 * T; R(bx + 3, by + 8, 2, 8, '#6f4826'); R(bx + 11, by + 8, 2, 8, '#6f4826'); R(bx, by + 1, 16, 10, '#2b1d22'); R(bx + 1, by + 2, 14, 8, '#b98350'); R(bx + 3, by + 3, 4, 5, '#fff'); R(bx + 9, by + 4, 4, 5, '#ffe9a0');
    g.drawImage(root.DungeonSprites.canvasOf('spring'), 5 * T, 8 * T);
    { const X = 5 * T, Y = 4 * T; R(X + 6, Y + 10, 3, 6, '#a4774a'); R(X + 1, Y + 2, 12, 9, '#2b1d22'); R(X + 2, Y + 3, 10, 7, '#ff9f8a'); R(X + 2, Y + 3, 10, 2, '#ffc4b4'); R(X + 4, Y + 6, 6, 1, '#7a3a34'); if (this.letter) { R(X + 5, Y + 4, 6, 4, '#fffaf0'); R(X + 7, Y + 5, 2, 1, '#ff9fb4'); R(X + 12, Y - 2, 1, 7, '#2b1d22'); R(X + 13, Y - 2, 3, 3, '#ffe27a'); } else R(X + 12, Y + 6, 3, 1, '#2b1d22'); }
    return c;
  }
  deco(R, flower) { // 季節のかざり。歩く道の上には 背の高い物を置かない
    const s = this.season, dots = (list, n, skip) => { for (let i = 0; i < n; i++) { const x = (i * 47 + 9) % (W * T - 6), y = (i * 83 + 21) % (H * T - 6); if (!skip || !skip(Math.floor(x / T), Math.floor(y / T))) R(x, y, i % 3 ? 2 : 1, 1, list[i % list.length]); } };
    const tops = (a, b) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(x, y) === '#') { R(x * T + 5, y * T + 2, 6, 2, a); R(x * T + 3, y * T + 5, 4, 1, b); R(x * T + 9, y * T + 7, 3, 1, b); } }; // まわりの木
    const roofs = f => { for (const [x, y, w] of [[4, 1, 4], [1, 5, 3], [8, 5, 3], [1, 2, 3], [8, 2, 3], [1, 11, 3], [5, 11, 3], [2, 14, 3]]) { const h = w === 4 ? 12 : 8; R(x * T + h - 1, y * T, w * T - h * 2 + 2, 2, f); R(x * T + h - 3, y * T + 2, 5, 1, f); R(x * T + w * T - h - 2, y * T + 2, 5, 1, f); } };
    const spot = [[4 * T, 4 * T], [8 * T, 4 * T]]; // 我が家の両わき(入口の前はあける)
    if (s === 'newyear' || s === 'yearend') { roofs('#ffffff'); for (const [X, Y] of spot) { R(X + 5, Y - 2, 2, 9, '#7dbb6c'); R(X + 8, Y - 5, 2, 12, '#8fd07c'); R(X + 11, Y, 2, 7, '#7dbb6c'); R(X + 4, Y + 7, 10, 5, '#e0b87c'); R(X + 4, Y + 9, 10, 1, '#ff9f8a'); } R(6 * T + 1, 2 * T + 4, 14, 1, '#f0d3a0'); for (const i of [3, 7, 11]) R(6 * T + i, 2 * T + 5, 2, 3, '#ffffff'); }
    if (s === 'snow' || s === 'xmas') { roofs('#ffffff'); tops('#ffffff', '#eef6ff'); dots(['#ffffff', '#eef6ff'], 70); }
    if (s === 'snow') { const X = 4 * T, Y = 10 * T + 14; R(X + 3, Y + 6, 10, 8, '#ffffff'); R(X + 5, Y, 6, 6, '#ffffff'); R(X + 6, Y + 2, 1, 1, '#2b1d22'); R(X + 9, Y + 2, 1, 1, '#2b1d22'); R(X + 5, Y + 6, 6, 1, '#ff9f8a'); }
    if (s === 'xmas') for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(x, y) === '#') { const c = ['#ffd77a', '#ff9f8a', '#9cc4f0', '#ffb3d0']; R(x * T + 4 + (x + y) % 3, y * T + 6, 2, 2, c[(x + y) % 4]); R(x * T + 9, y * T + 9 - x % 3, 2, 2, c[(x * 3 + y) % 4]); if (!y) R(x * T + 7, 0, 2, 2, '#fff3b0'); }
    if (s === 'setsubun') { dots(['#f0cf92', '#fff3d6'], 46); }
    if (s === 'hina') { tops('#ffd0de', '#ffb3c9'); for (const [X, Y] of spot) { R(X + 2, Y + 2, 6, 7, '#ffb3c9'); R(X + 3, Y, 4, 3, '#ffe9cf'); R(X + 9, Y + 2, 6, 7, '#9cc4f0'); R(X + 10, Y, 4, 3, '#ffe9cf'); R(X + 1, Y + 9, 15, 2, '#ff9f8a'); } }
    if (s === 'sakura') { tops('#ffd3e2', '#ffb8d0'); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(x, y) === '#') { R(x * T + 3, y * T + 3, 10, 6, '#ffc6da'); R(x * T + 5, y * T + 2, 5, 3, '#ffe3ec'); } dots(['#ffc6da', '#ffe3ec'], 60); }
    if (s === 'koi') { const X = 3 * T + 13; R(X, 3, 1, 4 * T, '#c9a873'); [['#8f8fb0', 6], ['#ff9f8a', 16], ['#9cc4f0', 26]].forEach(([c, y]) => { R(X - 15, y, 14, 6, c); R(X - 17, y, 3, 2, c); R(X - 17, y + 4, 3, 2, c); R(X - 4, y + 1, 2, 2, '#ffffff'); R(X - 10, y + 2, 3, 1, '#ffffff'); }); }
    if (s === 'rain') { for (const [x, y] of [[1, 8], [10, 8], [1, 13], [10, 13]]) for (const [a, b, c] of [[1, 9, '#a9b8f5'], [7, 7, '#cdb6f5'], [11, 11, '#ffc2e0']]) { R(x * T + a, y * T + b, 4, 3, c); R(x * T + a + 1, y * T + b + 1, 1, 1, '#ffffff'); } for (let i = 0; i < 46; i++) R((i * 41 + 5) % (W * T), (i * 67 + 13) % (H * T), 1, 4, 'rgba(190,220,250,.7)'); }
    if (s === 'tanabata') for (const [X, Y] of spot) { R(X + 8, Y - 14, 1, 26, '#7dbb6c'); for (const [a, b, c] of [[4, -11, '#ffb3c9'], [10, -8, '#fff0a8'], [3, -4, '#9cc4f0'], [11, 0, '#cdb6f5']]) { R(X + a, Y + b, 2, 5, c); R(X + a - 1, Y + b - 2, 5, 1, '#a5da80'); } }
    if (s === 'summer') for (const [x, y, c] of [[24, 10, '#ffb27a'], [150, 12, '#9cc4f0'], [60, 6, '#ffe27a']]) for (let i = 0; i < 8; i++) for (const r of [3, 6]) R(Math.round(x + Math.cos(i * .785) * r), Math.round(y + Math.sin(i * .785) * r), 1, 1, r === 3 ? '#ffffff' : c);
    if (s === 'moon') { R(150, 3, 10, 14, '#fff0a8'); R(148, 5, 14, 10, '#fff0a8'); const [X, Y] = spot[0]; R(X + 3, Y + 9, 11, 2, '#c9a873'); for (const [a, b] of [[4, 6], [7, 6], [10, 6], [6, 3], [9, 3]]) R(X + a, Y + b, 3, 3, '#ffffff'); R(X + 1, Y, 1, 11, '#e6d3a5'); R(X, Y - 2, 3, 3, '#f3e2b4'); }
    if (s === 'hallow') for (const [X, Y] of [...spot, [T, 13 * T], [9 * T, 13 * T]]) { R(X + 3, Y + 5, 10, 7, '#ffb27a'); R(X + 7, Y + 3, 2, 2, '#7dbb6c'); R(X + 5, Y + 7, 2, 2, '#7a4a2a'); R(X + 9, Y + 7, 2, 2, '#7a4a2a'); R(X + 6, Y + 10, 4, 1, '#7a4a2a'); }
    if (s === 'leaves') { tops('#ffc07a', '#f5a06a'); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(x, y) === '#') { R(x * T + 3, y * T + 3, 10, 6, (x + y) % 2 ? '#f0a868' : '#f5c870'); R(x * T + 5, y * T + 2, 5, 3, '#ffdf9a'); } dots(['#f0a868', '#f5c870', '#e88f6a'], 60); }
  }
  draw() {
    if (!this.run) return; const g = this.cv.getContext('2d'), S = root.DungeonSprites; if (!this.bg) this.bg = this.back(); g.drawImage(this.bg, 0, 0);
    const all = this.people.concat({ x: this.x, y: this.y, e: this.av, me: 1 }).sort((a, b) => a.y - b.y);
    all.forEach((p, i) => { const X = p.x * T, Y = p.y * T; g.fillStyle = 'rgba(20,50,20,.45)'; g.fillRect(X + 3, Y + 14, 10, 2); const k = Object.hasOwn(S.BY_EMOJI, p.e) ? S.BY_EMOJI[p.e] : 'adult'; if (k) g.drawImage(S.canvasOf(k), X, Y - 2 - ((this.beat + (p.me ? 0 : i)) % 2)); });
  }
}
root.DungeonVillage = Village;
})(window);
