// なかまナンプレ(あそび小屋): 4×4・6×6・9×9の 数独。問題を作る・答えが1つかを しらべる。ui.js(画面)と テスト(node)で使う
(function (root) {
'use strict';
const SIZES = [
  { size: 4, bw: 2, bh: 2, clues: 7, n: '4×4', d: 'はじめての人に' },
  { size: 6, bw: 3, bh: 2, clues: 18, n: '6×6', d: 'なれてきたら' },
  { size: 9, bw: 3, bh: 3, clues: 36, n: '9×9', d: 'じっくり' }
];
// 絵にする なかま(番号の順)。4×4と6×6は はじめの6ぴきまで。あとの3つも 会う前から 遊びに 出ている子
const WHO = ['mouse', 'cat', 'frog', 'mush', 'bee', 'owl', 'dog', 'bat', 'chick'];
const BUDGET = 5000; // こわれた保存で 考えこまないための 上限(ふつうの問題は 100もかからない)
const level = size => SIZES.find(L => L.size === size) || null;
const GEO = new Map(SIZES.map(({ size, bw, bh }) => {
  const box = i => Math.floor(i / size / bh) * (size / bw) + Math.floor(i % size / bw);
  const peers = [...Array(size * size).keys()].map(i => [...Array(size * size).keys()].filter(j => j !== i && (j % size === i % size || Math.floor(j / size) === Math.floor(i / size) || box(j) === box(i))));
  return [size, { box, peers }];
}));
const peers = (size, i) => GEO.get(size).peers[i];
// 答えを limit こまで さがす(いちばん 候補の少ない マスから)。rnd があれば 順番を まぜる
function search(size, cells, limit, rnd, budget = BUDGET) {
  const p = GEO.get(size).peers, v = [...cells], found = []; let nodes = 0;
  if (v.some((d, i) => d && p[i].some(j => v[j] === d))) return { n: 0, found };
  const go = () => {
    if (++nodes > budget) return true;
    let at = -1, list = null;
    for (let i = 0; i < v.length; i++) {
      if (v[i]) continue;
      let used = 0; for (const j of p[i]) used |= 1 << v[j];
      const l = []; for (let d = 1; d <= size; d++) if (!(used >> d & 1)) l.push(d);
      if (!list || l.length < list.length) { at = i; list = l; if (l.length < 2) break; }
    }
    if (at < 0) { found.push(v.join('')); return found.length >= limit; }
    while (list.length) { v[at] = list.splice(rnd ? rnd() * list.length | 0 : 0, 1)[0]; if (go()) return true; }
    v[at] = 0; return false;
  };
  go();
  return { n: nodes > budget ? limit : found.length, found };
}
const digits = s => [...s].map(Number);
const count = (size, q) => search(size, digits(q), 2).n;
const solve = (size, q) => search(size, digits(q), 1).found[0] || null;
// 全部うめた盤から、答えが 1つの ままの 間だけ 数字を ぬく
function make(size, rnd = Math.random) {
  const L = level(size), full = search(size, Array(size * size).fill(0), 1, rnd, Infinity).found[0], v = digits(full);
  const order = [...v.keys()].map(i => [rnd(), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  let left = v.length;
  for (const i of order) {
    if (left <= L.clues) break;
    const d = v[i]; v[i] = 0;
    if (search(size, v, 2).n === 1) left--; else v[i] = d;
  }
  return v.join('');
}
// とちゅうの形 { q: 問題, v: いまの盤, m: メモ(ビット), t: かかった ミリ秒, h: ヒントの回数 }
const fresh = q => ({ q, v: q, m: Array(q.length).fill(0), t: 0, h: 0 });
const whole = (n, max) => Number.isInteger(n) && n >= 0 && n <= max ? n : 0;
function clean(g, size) {
  if (!g || typeof g !== 'object' || !level(size)) return null;
  const len = size * size, ok = s => typeof s === 'string' && s.length === len && [...s].every(c => c >= '0' && c <= String(size));
  if (!ok(g.q) || !ok(g.v) || [...g.q].some((c, i) => c !== '0' && g.v[i] !== c) || count(size, g.q) !== 1 || g.v === solve(size, g.q)) return null;
  const m = Array.from({ length: len }, (_, i) => g.v[i] === '0' && Array.isArray(g.m) ? whole(g.m[i], (2 << size) - 1) & ~1 : 0);
  return { q: g.q, v: g.v, m, t: whole(g.t, 1e10), h: whole(g.h, 1e6) };
}
const put9 = (s, i, d) => s.slice(0, i) + d + s.slice(i + 1);
// i に d を 入れる(0 は けす)。入れたら、そのマスと、同じ れつ・わくの メモから d を けす
function put(size, g, i, d) {
  if (g.q[i] !== '0') return g;
  const m = [...g.m]; m[i] = 0;
  if (d) for (const j of peers(size, i)) m[j] &= ~(1 << d);
  return { ...g, v: put9(g.v, i, d), m };
}
function memo(g, i, d) {
  if (g.v[i] !== '0' || !d) return g;
  const m = [...g.m]; m[i] ^= 1 << d; return { ...g, m };
}
const wrong = (g, answer) => [...g.v].flatMap((c, i) => c !== '0' && c !== answer[i] ? [i] : []);
// ヒントで 教える マス: えらんだ所(空き・まちがい)→ まちがい → 候補が 1つの空き → 空き
function hint(size, g, answer, at) {
  const open = i => i >= 0 && g.v[i] !== answer[i];
  const only = i => g.v[i] === '0' && new Set(peers(size, i).map(j => g.v[j]).filter(c => c !== '0')).size === size - 1;
  const all = [...Array(size * size).keys()], i = open(at) ? at : [wrong(g, answer)[0], all.find(only), all.find(open)].find(x => x !== undefined);
  return i === undefined ? null : { i, d: Number(answer[i]) };
}
const api = { SIZES, WHO, level, peers, count, solve, make, fresh, clean, put, memo, wrong, hint };
if (typeof module !== 'undefined') module.exports = api; else root.DungeonNanpure = api;
})(this);
