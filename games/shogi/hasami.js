// はさみ将棋(9×9)のルールと思考。hasami.html とテスト(node)で使う。Web Worker として動かすと、指し手を考えて返す
// 盤は 81 マス(1=先手の歩、-1=後手のと、0=なし)。手 = 行き先<<7 | もとの場所
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined', isWorker = !isNode && typeof window === 'undefined';
const N = 9, MAXN = 200, GOAL = 5; // 盤の大きさ / これより長い対局は引き分け / この枚数を先に取った方が勝ち
const START = Array.from({ length: 81 }, (_, i) => i < 9 ? -1 : i >= 72 ? 1 : 0);
// RAY[マス] = 上・左・右・下の順に、はしまでのマス
const RAY = START.map((_, sq) => [[0, -1], [-1, 0], [1, 0], [0, 1]].map(([dx, dy]) => { const a = []; for (let x = sq % N + dx, y = (sq / N | 0) + dy; x >= 0 && y >= 0 && x < N && y < N; x += dx, y += dy) a.push(y * N + x); return a; }));
const CORNERS = [[0, 1, 9], [8, 7, 17], [72, 63, 73], [80, 71, 79]]; // [すみ, 隣, 隣]

// s の駒が to へ動いた(盤には、もう置いてある)時に取れる相手の駒
function taken(b, to, s) {
  const out = [];
  for (const r of RAY[to]) { let k = 0; while (k < r.length && b[r[k]] === -s) k++; if (k && k < r.length && b[r[k]] === s) for (let i = 0; i < k; i++) out.push(r[i]); }
  for (const [c, a, d] of CORNERS) if ((to === a || to === d) && b[c] === -s && b[a] === s && b[d] === s && !out.includes(c)) out.push(c);
  return out;
}
function moves(b, s) {
  const out = [];
  for (let sq = 0; sq < 81; sq++) if (b[sq] === s) for (const r of RAY[sq]) for (let i = 0; i < r.length && !b[r[i]]; i++) out.push(r[i] << 7 | sq);
  return out;
}

class Hasami {
  constructor(list = []) { this.board = Int8Array.from(START); this.side = 1; this.log = []; this.keys = [this.key()]; this.gone = []; for (const m of list) this.play(m); } // gone: 直前の手で取られたマス
  key() { return String.fromCharCode(...this.board.map(x => x + 49), this.side + 49); }
  left(s) { let n = 0; for (const x of this.board) if (x === s) n++; return n; }
  got(s) { return 9 - this.left(-s); } // s が取った枚数
  legal() { return moves(this.board, this.side); }
  play(m) {
    const f = m & 127, t = m >> 7 & 127, s = this.side, b = this.board;
    b[t] = b[f]; b[f] = 0; this.gone = taken(b, t, s); for (const q of this.gone) b[q] = 0;
    this.side = -s; this.log.push(m); this.keys.push(this.key());
  }
  result() { // 終わっていれば { winner, reason }
    for (const s of [1, -1]) if (this.got(s) >= GOAL) return { winner: s, reason: `${GOAL}枚取った` };
    if (!this.legal().length) return { winner: -this.side, reason: '動かせる手がない' };
    const k = this.keys[this.keys.length - 1];
    if (this.keys.filter(x => x === k).length >= 4) return { winner: 0, reason: '同じ局面が4回' };
    return this.log.length >= MAXN ? { winner: 0, reason: '手数が長いため' } : null;
  }
}

/* ---- 思考 ---- */
const MATE = 100000;
// 強さ: d=読む深さ q=その先の取り合いを読む深さ noise=わざとゆらす大きさ ms=考える時間の上限
const LEVELS = [{ n: 'はじめて', d: 1, q: 0, noise: 2500, ms: 300 }, { n: 'やさしい', d: 1, q: 0, noise: 350, ms: 300 }, { n: 'ふつう', d: 2, q: 1, noise: 60, ms: 500 }, { n: 'つよい', d: 3, q: 3, noise: 0, ms: 700 }, { n: 'とてもつよい', d: 30, q: 4, noise: 0, ms: 900 }];
// 同じ局面を見分ける番号(読みの中で使う)
let seed = 12345; const rand = () => (seed = seed * 48271 % 2147483647);
const Z1 = Array.from({ length: 81 }, () => [rand() % 1048576, rand() % 1048576]), Z2 = Array.from({ length: 81 }, () => [rand(), rand()]), ZS = [rand() % 1048576, rand()];
function hash(b, s) { let h = s > 0 ? 0 : ZS[0], l = s > 0 ? 0 : ZS[1]; for (let i = 0; i < 81; i++) if (b[i]) { const c = b[i] > 0 ? 0 : 1; h ^= Z1[i][c]; l ^= Z2[i][c]; } return h * 4294967296 + (l >>> 0); }

// s の駒が、空いている sq へ次の手で来られるか(skip のマスにある駒は数えない)
function reach(b, sq, s, skip) { for (const r of RAY[sq]) for (let i = 0; i < r.length; i++) { const p = b[r[i]]; if (!p) continue; if (p === s && r[i] !== skip) return true; break; } return false; }
function value(b, s) { // s の側から見た点
  let v = 0;
  for (let sq = 0; sq < 81; sq++) {
    const p = b[sq]; if (!p) continue; const x = sq % N, y = sq / N | 0;
    let w = 1000 + Math.min(p > 0 ? 8 - y : y, 4) * 4; // 前へ出るほど少し加点(にらみ合いで終わらないように)
    // はさまれかけ: 片側が相手で、反対側が空いていて、相手がそこへ来られる
    const half = (a, c) => { if (b[a] === -p && !b[c] && reach(b, c, -p, a)) w -= 130; };
    if (x > 0 && x < 8) { half(sq - 1, sq + 1); half(sq + 1, sq - 1); }
    if (y > 0 && y < 8) { half(sq - 9, sq + 9); half(sq + 9, sq - 9); }
    if ((x === 0 || x === 8) && (y === 0 || y === 8)) { const a = x ? sq - 1 : sq + 1, c = y ? sq - 9 : sq + 9; half(a, c); half(c, a); }
    // ななめにつながった味方は、はさまれにくい形
    if (y < 8) { if (x > 0 && b[sq + 8] === p) w += 12; if (x < 8 && b[sq + 10] === p) w += 12; }
    v += p * w;
  }
  return v * s;
}
function think(g, level, rnd = Math.random, over) { // { move, score, depth }。over はテストで深さや時間を決めたい時だけ { d, ms }
  const L = { ...LEVELS[level], ...over }, end = Date.now() + L.ms, b = Int8Array.from(g.board), tt = new Map(), seen = new Set(), hist = new Int32Array(81 * 128);
  let nodes = 0, stop = false;
  const root = g.legal();
  if (!root.length) return { move: 0, score: -MATE, depth: 0 };
  { let s = 1; const q = new Hasami(); for (const m of g.log) { seen.add(hash(q.board, s)); q.play(m); s = -s; } }
  const make = (m, s) => { const f = m & 127, t = m >> 7 & 127; b[f] = 0; b[t] = s; const c = taken(b, t, s); for (const q of c) b[q] = 0; return c; };
  const undo = (m, s, c) => { for (const q of c) b[q] = -s; b[m >> 7 & 127] = 0; b[m & 127] = s; };
  const count = (m, s) => { const f = m & 127, t = m >> 7 & 127; b[f] = 0; b[t] = s; const n = taken(b, t, s).length; b[f] = s; b[t] = 0; return n; };
  const order = (list, s, best) => list.map(m => [m === best ? 1e9 : count(m, s) * 1e7 + hist[m], m]).sort((x, y) => y[0] - x[0]).map(x => x[1]);
  // own: s の残り枚数、opp: 相手の残り枚数
  const quiet = (s, a, beta, d, own, opp, ply) => {
    const v = value(b, s); if (v >= beta || !d) return v; if (v > a) a = v;
    for (const m of moves(b, s)) {
      if (!count(m, s)) continue; const c = make(m, s), r = opp - c.length <= 9 - GOAL ? MATE - ply : -quiet(-s, -beta, -a, d - 1, opp - c.length, own, ply + 1); undo(m, s, c);
      if (r >= beta) return r; if (r > a) a = r;
    }
    return a;
  };
  const search = (s, d, a, beta, own, opp, ply) => {
    if (stop || (++nodes & 127) === 0 && Date.now() > end) { stop = true; return 0; }
    const k = hash(b, s);
    if (seen.has(k) || g.log.length + ply >= MAXN) return 0;
    if (d <= 0) return quiet(s, a, beta, L.q, own, opp, ply);
    const e = tt.get(k); if (e && e.d >= d && Math.abs(e.v) < MATE - 1000 && (e.f === 0 || e.f > 0 && e.v >= beta || e.f < 0 && e.v <= a)) return e.v;
    seen.add(k); let best = -Infinity, bm = 0; const a0 = a;
    for (const m of order(moves(b, s), s, e ? e.m : 0)) {
      const c = make(m, s), r = opp - c.length <= 9 - GOAL ? MATE - ply : -search(-s, d - 1, -beta, -a, opp - c.length, own, ply + 1); undo(m, s, c);
      if (stop) break; if (r > best) { best = r; bm = m; } if (r > a) a = r; if (a >= beta) { hist[m] += d * d; break; }
    }
    seen.delete(k); if (stop) return 0; if (!bm) return -MATE + ply;
    if (tt.size < 200000) tt.set(k, { d, v: best, m: bm, f: best >= beta ? 1 : best <= a0 ? -1 : 0 }); return best;
  };
  const s = g.side, own = g.left(s), opp = g.left(-s), jit = new Map(root.map(m => [m, (rnd() - .5) * 2 * L.noise]));
  const list = root.map(m => [rnd(), m]).sort((x, y) => x[0] - y[0]).map(x => x[1]); // 同じ点の手は、毎回ちがうものを選ぶ
  let done = { move: list[0], score: 0, depth: 0 };
  for (let d = 1; d <= L.d; d++) {
    let a = -Infinity, bm = 0, bs = 0;
    for (const m of order(list, s, done.depth ? done.move : 0)) {
      const c = make(m, s), r = opp - c.length <= 9 - GOAL ? MATE : -search(-s, d - 1, -Infinity, L.noise ? Infinity : -a, opp - c.length, own, 1); undo(m, s, c);
      if (stop) break; const v = r + (Math.abs(r) > MATE - 1000 ? 0 : jit.get(m)); if (v > a) { a = v; bm = m; bs = r; }
    }
    if (stop) { if (bm) done = { move: bm, score: bs, depth: done.depth }; break; } // 途中まででも、前の一番の手から順に読んでいるので使える
    done = { move: bm, score: bs, depth: d }; if (Math.abs(bs) > MATE - 1000) break;
  }
  return done;
}

/* ---- マスと手の名前・保存 ---- */
const place = sq => '９８７６５４３２１'[sq % N] + '一二三四五六七八九'[sq / N | 0];
const FACE = s => s > 0 ? '歩' : 'と';
const name = (g, m) => `${place(m & 127)}の${FACE(g.board[m & 127])}を${place(m >> 7 & 127)}へ`;
function readHasami(text) { // { cfg: { mode, level, me }, moves, counted, rec: 強さごとの [勝ち, 負け, 引き分け] }
  let s = null; try { s = JSON.parse(text); } catch (e) {} s = s && typeof s === 'object' ? s : {};
  const c = s.cfg && typeof s.cfg === 'object' ? s.cfg : {}, g = new Hasami(), num = x => Number.isInteger(x) && x > 0 ? x : 0;
  for (const m of Array.isArray(s.moves) ? s.moves.slice(0, MAXN) : []) { if (g.result() || !g.legal().includes(m)) break; g.play(m); }
  return { cfg: { mode: c.mode === '2' ? '2' : 'c', level: [0, 1, 2, 3, 4].includes(c.level) ? c.level : 0, me: c.me === -1 ? -1 : 1 }, moves: g.log, counted: s.counted === true && g.log.length === (Array.isArray(s.moves) ? s.moves.length : -1), rec: LEVELS.map((_, i) => [0, 1, 2].map(j => num(s.rec && s.rec[i] && s.rec[i][j]))) };
}
const api = { N, MAXN, GOAL, START, LEVELS, FACE, Hasami, think, value, taken, name, place, readHasami, MATE };
if (isNode) module.exports = api; else root.HasamiShogi = api;
if (isWorker) root.onmessage = e => { const { id, moves: list, level } = e.data; root.postMessage({ id, ...think(new Hasami(list), level) }); };
})(typeof self !== 'undefined' ? self : this);
