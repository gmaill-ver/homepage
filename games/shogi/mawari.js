// まわり将棋のルールとコンピュータ。mawari.html とテスト(node)で使う。
// 盤の外まわり32マス(0=右下のすみ、反時計回り)。0・8・16・24 がすみ。
// 1局は「人数と相手(seats)・乱数の種(seed)・操作の列(log)」で決まる。f=金をふる s=その数で進む r=1回だけふり直して進む
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const N = 32, MAXLOG = 4000;
const RANKS = ['歩', '香', '桂', '銀', '角', '飛', '玉'], KING = RANKS.length - 1;
const REROLL = 3, NIL = 8; // ふり直しは1局にこの回数 / 4枚とも裏の時に進む数
const STARTS = { 2: [0, 16], 3: [0, 8, 16], 4: [0, 8, 16, 24] };
// 金1枚の出方 [数, 百分率, 呼び方]
const FACES = [[1, 47, '表'], [0, 47, '裏'], [5, 5, '横'], [10, 1, '立']];
const KINDS = ['人', 'コンピュータ（弱い）', 'コンピュータ（ふつう）'];

const total = faces => faces.reduce((a, b) => a + b, 0) || NIL;
const faceName = v => FACES.find(f => f[0] === v)[2];
// 種から決まる乱数(mulberry32)。[0以上1未満の数, 次の状態]
function random(state) {
  const s = state + 0x6D2B79F5 >>> 0;
  let t = Math.imul(s ^ s >>> 15, s | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61);
  return [((t ^ t >>> 14) >>> 0) / 4294967296, s];
}
function face(x) { let k = x * 100; for (const [v, p] of FACES) { if (k < p) return v; k -= p; } return 0; }
// 数ごとの確率(百分率の表から計算)
const ODDS = (() => {
  let m = new Map([[0, 1]]);
  for (let i = 0; i < 4; i++) { const n = new Map(); for (const [s, p] of m) for (const [v, q] of FACES) n.set(s + v, (n.get(s + v) || 0) + p * q / 100); m = n; }
  m.set(NIL, (m.get(NIL) || 0) + m.get(0)); m.delete(0);
  return [...m].sort((a, b) => a[0] - b[0]);
})();

class Mawari {
  constructor(seats = [0, 2], seed = 1, log = '') {
    this.seats = seats.slice(); this.n = seats.length; this.seed = seed >>> 0; this.state = this.seed;
    this.start = STARTS[this.n]; this.pos = this.start.slice(); this.rank = this.seats.map(() => 0); this.left = this.seats.map(() => REROLL);
    this.turn = 0; this.turns = 0; this.faces = null; this.rolled = false; this.winner = null; this.last = null; this.log = '';
    for (const a of log) if (!this.act(a)) break;
  }
  dist(p, at = this.pos[p]) { return (at - this.start[p] + N) % N; } // 自分のスタートから何マス先か
  progress(p) { return this.rank[p] * N + this.dist(p); }
  throwGold() { const out = []; for (let i = 0; i < 4; i++) { const [x, s] = random(this.state); this.state = s; out.push(face(x)); } return out; }
  act(a) {
    if (this.winner !== null || this.log.length >= MAXLOG) return false;
    if (a === 'f' && !this.rolled) { this.faces = this.throwGold(); this.rolled = true; } // last(直前の出来事)は、次の駒が動くまで残す
    else if (a === 's' && this.rolled) this.move(false);
    else if (a === 'r' && this.rolled && this.left[this.turn] > 0) { this.left[this.turn]--; this.faces = this.throwGold(); this.move(true); }
    else return false;
    this.log += a; return true;
  }
  // p が n 進むとどうなるか(盤は変えない): { to, rank, win, lap(1周した回数), bonus(すみにぴったり), knocked: もどされる相手 }
  plan(p, n) {
    const d = this.dist(p) + n, to = (this.pos[p] + n) % N;
    let rank = this.rank[p], win = false, lap = 0, bonus = false;
    for (let k = Math.floor(d / N); k > 0 && !win; k--) { lap++; if (rank === KING) win = true; else rank++; }
    if (!win && to % 8 === 0 && to !== this.start[p] && rank < KING) { rank++; bonus = true; }
    const knocked = !win && to % 8 ? this.pos.map((x, q) => q !== p && x === to ? q : -1).filter(q => q >= 0) : [];
    return { to, rank, win, lap, bonus, knocked };
  }
  move(again) {
    const p = this.turn, n = total(this.faces), from = this.pos[p], was = this.rank[p], r = this.plan(p, n);
    const knocked = r.knocked.map(q => { const at = this.pos[q]; this.pos[q] = at - at % 8; return { p: q, from: at, to: this.pos[q] }; });
    this.pos[p] = r.win ? this.start[p] : r.to; this.rank[p] = r.rank; this.rolled = false; this.turns++;
    this.last = { p, n, from, was, again, faces: this.faces, ...r, knocked };
    if (r.win) this.winner = p; else this.turn = (p + 1) % this.n;
  }
  // 順位の順の番号。勝った人が1位、あとは出世と進みぐあい
  ranking() {
    const score = p => p === this.winner ? 1e9 : this.progress(p), list = this.seats.map((_, p) => p).sort((a, b) => score(b) - score(a));
    return list.map(p => ({ p, place: 1 + list.filter(q => score(q) > score(p)).length }));
  }
}

/* ---- コンピュータ ---- */
// その数で進む良さ(マス数で数える)。出世1つは、1周ぶん(32マス)
function value(g, p, n, level) {
  const r = g.plan(p, n); if (r.win) return 1000;
  let v = n + (r.bonus ? N : 0);
  if (level < 2) return v;
  for (const q of r.knocked) v += g.pos[q] % 8; // 相手をもどすぶん
  if (r.to % 8) { // 次に相手がぴったり来ると、すみまでもどされる
    let safe = 1;
    g.pos.forEach((x, q) => { if (q !== p && !r.knocked.includes(q)) { const gap = (r.to - x + N) % N, hit = ODDS.find(o => o[0] === gap); if (hit) safe *= 1 - hit[1]; } });
    v -= (1 - safe) * (r.to % 8);
  }
  return v;
}
const MARGIN = [0, 0, 4]; // ふり直した方がこれより多く良さそうな時に、ふり直す
const expected = (g, p, level) => ODDS.reduce((a, [n, pr]) => a + pr * value(g, p, n, level), 0);
function decide(g, level = g.seats[g.turn]) { // ふった後に 's' か 'r'
  const p = g.turn; if (!g.left[p]) return 's';
  return expected(g, p, level) - value(g, p, total(g.faces), level) > MARGIN[level] ? 'r' : 's';
}

/* ---- 保存 ---- */
// { seats, seed(0=まだ種がない), log, counted(成績に数えた局の種), told(バッジに知らせた局の種), rec: コンピュータの強さ(弱い・ふつう)ごとの [勝ち, 負け] }
function readMawari(text) {
  let s = null; try { s = JSON.parse(text); } catch (e) {} s = s && typeof s === 'object' ? s : {};
  const ok = Array.isArray(s.seats) && STARTS[s.seats.length] && s.seats.every(x => [0, 1, 2].includes(x));
  const seats = ok ? s.seats.slice() : [0, 2], seed = ok && Number.isInteger(s.seed) && s.seed > 0 && s.seed <= 0xffffffff ? s.seed : 0;
  const num = x => Number.isInteger(x) && x > 0 ? x : 0;
  return { seats, seed, log: seed && typeof s.log === 'string' ? new Mawari(seats, seed, s.log.slice(0, MAXLOG)).log : '', counted: num(s.counted), told: num(s.told), rec: [0, 1].map(i => [0, 1].map(j => num(s.rec && s.rec[i] && s.rec[i][j]))) };
}
const api = { N, RANKS, KING, REROLL, NIL, STARTS, FACES, KINDS, ODDS, MARGIN, total, faceName, face, random, Mawari, value, expected, decide, readMawari };
if (isNode) module.exports = api; else root.MawariShogi = api;
})(this);
