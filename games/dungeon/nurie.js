// ぬりえ(あそび小屋): ドット絵を 線だけの絵にして、色を ぬる。ui.js(画面)と テスト(node)で使う
(function (root) {
'use strict';
const N = 16, SIZE = N * N, KEEP = 12, UNDO = 20, DARK = 48, TINY = 2; // 絵の よこたて / のこせる まい数 / もどせる回数 / これより暗い色は 線 / これ以下の ばしょは となりに まとめる
const BASE = ['mouse', 'cat', 'frog', 'mush', 'bee', 'owl']; // まだ 会っていなくても えらべる
const PAPER = '#f7f4ec', EDGE = '#b9b2a4';
// 色の番号 = ならびの番号 + 1。0 は ぬっていない(けしゴム)。保存に 番号を 使うので、ならびは かえない
const COLORS = [['あか', '#e8483f'], ['だいだい', '#ff9a2e'], ['きいろ', '#ffd93b'], ['きみどり', '#9ad04a'], ['みどり', '#2f9e56'], ['みずいろ', '#8fd4ff'], ['あお', '#3f7fd6'], ['むらさき', '#9a6bd8'], ['ピンク', '#ff8fb8'], ['はだいろ', '#ffd9b0'], ['ちゃいろ', '#9a5f38'], ['はいいろ', '#a9a9b2']].map(([n, c]) => ({ n, c }));
const EMPTY = '0'.repeat(SIZE);
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const lum = c => { const [r, g, b] = rgb(c); return .299 * r + .587 * g + .114 * b; };
const dist = (a, b) => { const x = rgb(a), y = rgb(b); return x.reduce((n, v, i) => n + (v - y[i]) ** 2, 0); };
const near = (i, diag) => { const x = i % N, y = i / N | 0, l = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && (diag || !dx || !dy) && x + dx >= 0 && x + dx < N && y + dy >= 0 && y + dy < N) l.push(i + dx + dy * N); return l; };
// 元の ドット絵から 線だけの絵を 作る。lab[i]: 0 = ぬらない(線・ぽつんと 1つの かざり)、1〜n = ぬる ばしょ。ink[i]: 0 の所の 色(それ以外は '')
function art(px, pal) {
  const col = [], line = [];
  for (let i = 0; i < SIZE; i++) { const ch = px[i / N | 0][i % N]; col[i] = ch === '.' ? '' : pal[ch]; line[i] = !!col[i] && lum(col[i]) < DARK; }
  const group = Array(SIZE).fill(-1), list = []; // まず 同じ色の つながりに 分ける
  for (let i = 0; i < SIZE; i++) {
    if (line[i] || group[i] >= 0) continue;
    const cells = [i]; group[i] = list.length;
    for (let k = 0; k < cells.length; k++) for (const j of near(cells[k])) if (group[j] < 0 && !line[j] && col[j] === col[i]) { group[j] = list.length; cells.push(j); }
    list.push({ c: col[i], cells });
  }
  // 小さすぎる ばしょは まとめる: となりの 近い色 → ななめの 同じ色。すきま(色なし)と 体は まぜない
  const join = (a, b) => { for (const i of a.cells) group[i] = list.indexOf(b); b.cells.push(...a.cells); a.cells = []; };
  for (const diag of [false, true]) for (const g of [...list].sort((a, b) => a.cells.length - b.cells.length)) {
    if (!g.cells.length || g.cells.length > TINY) continue;
    const to = [...new Set(g.cells.flatMap(i => near(i, diag)).map(j => group[j]).filter(k => k >= 0))].map(k => list[k])
      .filter(o => o !== g && !o.c === !g.c && (!diag || o.c === g.c));
    if (to.length) join(g, to.sort((a, b) => (g.c ? dist(g.c, a.c) - dist(g.c, b.c) : 0) || b.cells.length - a.cells.length)[0]);
  }
  const lab = Array(SIZE).fill(0), ink = Array(SIZE).fill(''); let n = 0;
  for (let i = 0; i < SIZE; i++) if (line[i]) ink[i] = col[i];
  for (const g of list.filter(g => g.cells.length).sort((a, b) => Math.min(...a.cells) - Math.min(...b.cells))) {
    if (g.cells.length === 1) { ink[g.cells[0]] = g.c || PAPER; continue; } // 線に かこまれた 1ドット(目の ひかり など)は そのまま
    n++; for (const i of g.cells) lab[i] = n;
  }
  return { lab, ink, n };
}
// 保存の 文字(256字)。こわれていたら null。線の所と 知らない色は 0 にする
const code = c => typeof c === 'string' && c.length === SIZE && /^[0-9a-c]+$/.test(c) ? c : null;
const fit = (a, c) => [...(code(c) || EMPTY)].map((v, i) => a.lab[i] ? v : '0').join('');
const painted = c => c !== EMPTY;
// i の所を color(0〜12)で ぬる。dot なら 1ドット、でなければ つながった ばしょ ぜんぶ
function paint(a, c, i, color, dot) {
  const l = a.lab[i]; if (!l) return c;
  const ch = color.toString(36);
  return [...c].map((v, j) => (dot ? j === i : a.lab[j] === l) ? ch : v).join('');
}
const done = (a, c) => new Set(a.lab.filter((l, i) => l && c[i] !== '0')).size;
// おした所(fx, fy は ドット単位の 小数)の ぬるドット。線の上や すぐ そばの 小さい ばしょは、近くを ひろう。なければ -1
function pick(a, fx, fy, dot) {
  if (!(fx >= 0 && fy >= 0 && fx <= N && fy <= N)) return -1;
  const at = Math.min(N - 1, fy | 0) * N + Math.min(N - 1, fx | 0);
  if (dot) return a.lab[at] ? at : -1;
  const size = []; for (const l of a.lab) size[l] = (size[l] || 0) + 1;
  const gap = i => Math.hypot(Math.max(0, i % N - fx, fx - i % N - 1), Math.max(0, (i / N | 0) - fy, fy - (i / N | 0) - 1)); // ドットの 四角までの きょり
  const best = (ok, far) => { let b = -1, d = far; for (let i = 0; i < SIZE; i++) if (a.lab[i] && ok(i) && gap(i) <= d) { d = gap(i); b = i; } return b; };
  if (!a.lab[at]) return best(() => true, 1);
  if (size[a.lab[at]] > 3) { const t = best(i => size[a.lab[i]] <= 3, .3); if (t >= 0) return t; }
  return at;
}
// ちがう ばしょの さかい目 [x, y, たて?]。両がわが 同じ色の時だけ 線を 引く(色が ちがえば 見分けられる)
function edges(a, c) {
  const out = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, cut = j => a.lab[i] && a.lab[j] && a.lab[i] !== a.lab[j] && c[i] === c[j];
    if (x < N - 1 && cut(i + 1)) out.push([x + 1, y, 1]);
    if (y < N - 1 && cut(i + N)) out.push([x, y + 1, 0]);
  }
  return out;
}
// canvas に 描く。u = 1ドットの 大きさ。o.grid = 1ドットずつの めもり、o.cursor = キーボードの 場所
function draw(g, a, c, u, o = {}) {
  const box = (x, y, w, h, s) => { g.fillStyle = s; g.fillRect(x, y, w, h); }, t = Math.max(1, Math.round(u / 10));
  box(0, 0, N * u, N * u, PAPER);
  for (let i = 0; i < SIZE; i++) { const s = a.lab[i] ? c[i] !== '0' && COLORS[parseInt(c[i], 36) - 1].c : a.ink[i]; if (s) box(i % N * u, (i / N | 0) * u, u, u, s); }
  if (o.grid) for (let i = 0; i < SIZE; i++) if (a.lab[i]) { box(i % N * u, (i / N | 0) * u, u, 1, '#d8d2c4'); box(i % N * u, (i / N | 0) * u, 1, u, '#d8d2c4'); }
  for (const [x, y, v] of edges(a, c)) box(x * u - (v ? t / 2 : 0), y * u - (v ? 0 : t / 2), v ? t : u, v ? u : t, EDGE);
  if (o.cursor >= 0) { const x = o.cursor % N * u, y = (o.cursor / N | 0) * u; for (const [w, s] of [[t * 3, '#1a1405'], [t, '#ffd23f']]) { box(x, y, u, w, s); box(x, y + u - w, u, w, s); box(x, y, w, u, s); box(x + u - w, y, w, u, s); } }
}
// えらべる敵: 最初の6ぴきと、会ったことのある敵(図鑑の順)
const pool = (met, MON) => Object.keys(MON).filter(k => BASE.includes(k) || Object.hasOwn(met || {}, k) && met[k]);
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
// 1人分の保存 { list: [{ u: 番号, i: 敵id, c: 色の文字 }], wip: { i, c, u? }, n?: けした絵の番号が いちばん大きい時の その番号 }
function clean(v, MON) {
  v = obj(v); const known = x => typeof x.i === 'string' && Object.hasOwn(MON, x.i) && code(x.c), list = [], used = new Set();
  for (const x of Array.isArray(v.list) ? v.list.map(obj) : []) if (list.length < KEEP && known(x) && Number.isSafeInteger(x.u) && x.u > 0 && !used.has(x.u)) { used.add(x.u); list.push({ u: x.u, i: x.i, c: x.c }); }
  const w = obj(v.wip), out = { list };
  if (Number.isSafeInteger(v.n) && v.n > list.reduce((m, x) => Math.max(m, x.u), 0)) out.n = v.n;
  if (known(w)) out.wip = { i: w.i, c: w.c, ...(used.has(w.u) ? { u: w.u } : {}) };
  return out;
}
// 作りかけを のこす。u があれば 上書き、なければ 足す。いっぱいなら null
function keep(book, MON) {
  const o = clean(book, MON), w = o.wip; if (!w) return null;
  const u = w.u || o.list.reduce((n, x) => Math.max(n, x.u), o.n || 0) + 1, item = { u, i: w.i, c: w.c };
  if (!w.u && o.list.length >= KEEP) return null;
  return { u, book: { list: w.u ? o.list.map(x => x.u === u ? item : x) : [...o.list, item], ...(w.u && o.n ? { n: o.n } : {}) } };
}
const api = { N, SIZE, KEEP, UNDO, DARK, BASE, PAPER, COLORS, EMPTY, lum, art, code, fit, painted, paint, done, pick, edges, draw, pool, clean, keep };
if (typeof module !== 'undefined') module.exports = api; else root.DungeonNurie = api;
})(this);
