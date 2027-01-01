// 安南将棋のルールと思考: すぐうしろに味方の駒がある駒は、その駒の動きになる。annan.html とテスト(node)で使う。Web Worker として動かすと、指し手を考えて返す
// 駒の番号・手の形は engine.js と同じ: 1歩 2香 3桂 4銀 5金 6角 7飛 8玉(成ると+8、相手はマイナス) / 手 = 成り<<14 | 行き先<<7 | もとの場所(持ち駒は 81+駒)
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined', isWorker = !isNode && typeof window === 'undefined';
const MAXN = 400, MATE = 100000; // これより長い対局は引き分け
// 向き(先手から見た [よこ, たて]。たて -1 が前)。後手はたてが反対
const F = [0, -1], B = [0, 1], L = [-1, 0], R = [1, 0], FL = [-1, -1], FR = [1, -1], BL = [-1, 1], BR = [1, 1];
const GOLD = [FL, F, FR, L, R, B], ORTH = [F, L, R, B], DIAG = [FL, FR, BL, BR];
const STEP = { 1: [F], 4: [FL, F, FR, BL, BR], 5: GOLD, 8: [...ORTH, ...DIAG], 9: GOLD, 10: GOLD, 11: GOLD, 12: GOLD, 14: ORTH, 15: DIAG }, SLIDE = { 2: [F], 6: DIAG, 7: ORTH, 14: DIAG, 15: ORTH };
const DIRS = [FL, F, FR, L, R, BL, B, BR]; // 7 - d が反対向き
const RAY = Array.from({ length: 81 }, (_, sq) => DIRS.map(([x, y]) => { const a = []; for (let c = sq % 9 + x, r = (sq / 9 | 0) + y; c >= 0 && c < 9 && r >= 0 && r < 9; c += x, r += y) a.push(r * 9 + c); return a; }));
const mask = (table, t, s) => (table[t] || []).reduce((m, [x, y]) => m | 1 << DIRS.findIndex(d => d[0] === x && d[1] === y * s), 0);
const STEPM = [1, -1].map(s => Array.from({ length: 16 }, (_, t) => mask(STEP, t, s))), SLIDEM = [1, -1].map(s => Array.from({ length: 16 }, (_, t) => mask(SLIDE, t, s)));

// はじめの並び: 平手から、2筋と8筋の歩を1つ前に出した形
function start() {
  const b = new Int8Array(81), back = [2, 3, 4, 5, 8, 5, 4, 3, 2];
  for (let c = 0; c < 9; c++) { const ahead = c === 1 || c === 7 ? 1 : 0; b[c] = -back[c]; b[72 + c] = back[c]; b[18 + 9 * ahead + c] = -1; b[54 - 9 * ahead + c] = 1; }
  b[10] = -7; b[16] = -6; b[64] = 6; b[70] = 7; return b;
}
let seed = 88675123;
const rand = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
const table = n => [Array.from({ length: n }, rand), Array.from({ length: n }, rand)];
const ZB = table(31 * 81), ZH = table(2 * 8 * 40), ZS = [rand(), rand()];

class Annan {
  constructor(moves = [], setup = null) { // setup: テストで局面を作る時だけ { board, hand, side }
    this.board = setup ? Int8Array.from(setup.board) : start();
    this.hand = [0, 1].map(i => Int8Array.from(setup && setup.hand ? setup.hand[i] : new Int8Array(8)));
    this.side = setup && setup.side || 1; this.king = [this.board.indexOf(8), this.board.indexOf(-8)];
    this.h1 = this.side > 0 ? 0 : ZS[0]; this.h2 = this.side > 0 ? 0 : ZS[1];
    for (let sq = 0; sq < 81; sq++) if (this.board[sq]) this.xorB(this.board[sq], sq);
    for (let s = 0; s < 2; s++) for (let t = 1; t < 8; t++) for (let n = 1; n <= this.hand[s][t]; n++) this.xorH(s, t, n);
    this.stack = []; this.log = []; this.keys = [this.key()]; this.chk = [this.inCheck()];
    for (const m of moves) this.play(m);
  }
  xorB(p, sq) { const i = (p + 15) * 81 + sq; this.h1 ^= ZB[0][i]; this.h2 ^= ZB[1][i]; }
  xorH(s, t, n) { const i = (s * 8 + t) * 40 + n; this.h1 ^= ZH[0][i]; this.h2 ^= ZH[1][i]; }
  key() { return (this.h1 >>> 0) * 2097152 + (this.h2 & 2097151); }
  // sq の駒の、いまの動き(駒の番号)。すぐうしろが味方なら、その駒。そのまた後ろは関係ない
  moveType(sq) { const p = this.board[sq], q = p > 0 ? this.board[sq + 9] : this.board[sq - 9]; return p && q * p > 0 ? Math.abs(q) : Math.abs(p); } // 盤の外は undefined なので、味方にならない
  attacked(sq, by) { // by の側の駒が sq にきいているか
    const s = by > 0 ? 0 : 1, b = this.board, ray = RAY[sq];
    for (let d = 0; d < 8; d++) {
      const line = ray[d];
      for (let i = 0; i < line.length; i++) {
        if (!b[line[i]]) continue;
        if (b[line[i]] * by > 0) { const t = this.moveType(line[i]); if (!i && STEPM[s][t] >> (7 - d) & 1 || SLIDEM[s][t] >> (7 - d) & 1) return true; }
        break;
      }
    }
    const r = (sq / 9 | 0) + 2 * by, c = sq % 9; // 桂の動き
    if (r >= 0 && r < 9) for (let x = c - 1; x <= c + 1; x += 2) if (x >= 0 && x < 9 && b[r * 9 + x] * by > 0 && this.moveType(r * 9 + x) === 3) return true;
    return false;
  }
  inCheck(side = this.side) { const k = this.king[side > 0 ? 0 : 1]; return k >= 0 && this.attacked(k, -side); }
  pseudo(caps = false) { // caps: 取る手だけ
    const out = [], b = this.board, side = this.side, s = side > 0 ? 0 : 1;
    const zone = sq => side > 0 ? sq < 27 : sq >= 54;
    for (let f = 0; f < 81; f++) {
      if (b[f] * side <= 0) continue;
      const real = b[f] * side, t = this.moveType(f), up = real <= 7 && real !== 5; // 動きは t、成れるかは本来の駒
      const add = to => { const q = b[to] * side; if (q > 0 || caps && !q) return; if (up && (zone(f) || zone(to))) out.push(f | to << 7 | 1 << 14); out.push(f | to << 7); };
      for (let d = 0; d < 8; d++) {
        const line = RAY[f][d];
        if (SLIDEM[s][t] >> d & 1) { for (let i = 0; i < line.length; i++) { add(line[i]); if (b[line[i]]) break; } }
        else if (STEPM[s][t] >> d & 1 && line.length) add(line[0]);
      }
      if (t === 3) { const r = (f / 9 | 0) - 2 * side, c = f % 9; if (r >= 0 && r < 9) for (let x = c - 1; x <= c + 1; x += 2) if (x >= 0 && x < 9) add(r * 9 + x); }
    }
    if (caps) return out;
    const h = this.hand[s];
    let files = 0;
    if (h[1]) for (let sq = 0; sq < 81; sq++) if (b[sq] === side) files |= 1 << sq % 9;
    for (let t = 1; t <= 7; t++) if (h[t]) for (let sq = 0; sq < 81; sq++) if (!b[sq] && !(t === 1 && files >> sq % 9 & 1)) out.push(81 + t | sq << 7);
    return out;
  }
  make(m) {
    const f = m & 127, t = m >> 7 & 127, b = this.board, side = this.side, s = side > 0 ? 0 : 1, cap = b[t];
    this.stack.push([m, cap, this.h1, this.h2]);
    if (f > 80) { this.xorH(s, f - 81, this.hand[s][f - 81]--); b[t] = (f - 81) * side; this.xorB(b[t], t); }
    else {
      const p = b[f]; this.xorB(p, f); b[f] = 0;
      if (cap) { this.xorB(cap, t); const k = Math.abs(cap), type = k > 8 ? k - 8 : k; if (type < 8) this.xorH(s, type, ++this.hand[s][type]); }
      b[t] = m >> 14 ? p + 8 * side : p; this.xorB(b[t], t);
      if (p * side === 8) this.king[s] = t;
    }
    this.side = -side; this.h1 ^= ZS[0]; this.h2 ^= ZS[1];
  }
  unmake() {
    const [m, cap, h1, h2] = this.stack.pop(), f = m & 127, t = m >> 7 & 127, b = this.board;
    this.side = -this.side; const side = this.side, s = side > 0 ? 0 : 1;
    if (f > 80) { this.hand[s][f - 81]++; b[t] = 0; }
    else {
      const p = m >> 14 ? b[t] - 8 * side : b[t]; b[f] = p; b[t] = cap;
      if (cap) { const k = Math.abs(cap), type = k > 8 ? k - 8 : k; if (type < 8) this.hand[s][type]--; }
      if (p * side === 8) this.king[s] = f;
    }
    this.h1 = h1; this.h2 = h2;
  }
  isLegal(m) { // pseudo の手が反則でないか: 自分の玉が取られない・打ち歩詰めでない
    const side = this.side; this.make(m);
    let ok = !this.inCheck(side);
    if (ok && (m & 127) === 82 && this.inCheck()) ok = this.hasLegal();
    this.unmake(); return ok;
  }
  legal() { return this.pseudo().filter(m => this.isLegal(m)); }
  hasLegal() { return this.pseudo().some(m => this.isLegal(m)); }
  play(m) { this.make(m); this.log.push(m); this.keys.push(this.key()); this.chk.push(this.inCheck()); }
  result() { // 終わっていれば { winner, reason }
    if (!this.hasLegal()) return { winner: -this.side, reason: this.inCheck() ? '詰み' : '指せる手がない' };
    const k = this.keys[this.keys.length - 1], at = []; this.keys.forEach((x, i) => { if (x === k) at.push(i); });
    if (at.length >= 4) { // 同じ局面が4回: その間ずっと王手をかけていた側の負け。そうでなければ引き分け
      const end = this.keys.length - 1;
      for (const back of [0, 1]) { // back 0: 最後に指した側
        let all = true; for (let i = end - back; i > at[0]; i -= 2) if (!this.chk[i]) all = false;
        if (all) return { winner: back ? -this.side : this.side, reason: '連続王手の千日手' };
      }
      return { winner: 0, reason: '千日手' };
    }
    return this.log.length >= MAXN ? { winner: 0, reason: '手数が長いため' } : null;
  }
}

/* ---- 思考 ---- */
// 強さ: d=読む深さ noise=わざとゆらす大きさ slip=でたらめに指す割合 ms=考える時間の上限
const LEVELS = [{ n: 'はじめて', d: 1, noise: 700, slip: .3, ms: 300 }, { n: 'ふつう', d: 2, noise: 120, slip: 0, ms: 900 }, { n: 'つよい', d: 30, noise: 0, slip: 0, ms: 2000 }];
const VAL = [0, 100, 300, 320, 500, 560, 820, 950, 0, 560, 540, 540, 540, 0, 1100, 1250];
function value(g) { // 手番の側から見た点: 駒の損得、いまの動きの強さ、玉のまわりの安全
  let v = 0; const b = g.board;
  for (let sq = 0; sq < 81; sq++) {
    const p = b[sq]; if (!p) continue; const t = p > 0 ? p : -p;
    if (t === 8) continue;
    const x = VAL[t] + (VAL[g.moveType(sq)] - VAL[t]) * .12 + (p > 0 ? 8 - (sq / 9 | 0) : sq / 9 | 0) * 4;
    v += p > 0 ? x : -x;
  }
  for (let t = 1; t < 8; t++) v += (g.hand[0][t] - g.hand[1][t]) * VAL[t] * 1.1;
  for (const s of [1, -1]) {
    const k = g.king[s > 0 ? 0 : 1]; if (k < 0) continue;
    let n = 0; for (let d = 0; d < 8; d++) { const a = RAY[k][d]; if (!a.length) continue; if (g.attacked(a[0], -s)) n -= 40; else if (b[a[0]] * s > 0) n += 12; }
    v += n * s;
  }
  return v * g.side;
}
function think(g, level, rnd = Math.random, over) { // { move, score, depth }。over はテストで深さや時間を決めたい時だけ { d, ms }
  const o = { ...LEVELS[level], ...over }, end = Date.now() + o.ms, root = g.legal();
  if (!root.length) return { move: 0, score: -MATE, depth: 0 };
  if (o.slip && rnd() < o.slip) return { move: root[rnd() * root.length | 0], score: 0, depth: 0 };
  const seen = new Set(g.keys), tt = new Map(), hist = new Int32Array(1 << 15);
  let nodes = 0, stop = false, limit = false;
  const late = () => { if ((++nodes & 255) === 0 && limit && Date.now() > end) stop = true; return stop; };
  const order = (list, first) => list.map(m => {
    const cap = Math.abs(g.board[m >> 7 & 127]), f = m & 127;
    return [m === first ? 1e9 : cap ? 1e6 + VAL[cap] * 10 - (f > 80 ? 0 : VAL[Math.abs(g.board[f])] / 10) : m >> 14 ? 5e5 : Math.min(hist[m & 32767], 4e5), m];
  }).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  // 1手指して fn を呼び、戻す。反則なら null
  function go(m, fn) {
    const side = g.side; g.make(m); let v = null;
    if (!g.inCheck(side)) { const c = g.inCheck(); if (!(c && (m & 127) === 82 && !g.hasLegal())) v = fn(c); }
    g.unmake(); return v;
  }
  function quiet(a, b, d) {
    if (late()) return 0;
    let best = value(g); if (best >= b || !d) return best; if (best > a) a = best;
    for (const m of order(g.pseudo(true), 0)) {
      const r = go(m, () => -quiet(-b, -a, d - 1)); if (stop) return 0;
      if (r === null) continue; if (r > best) best = r; if (r > a) a = r; if (a >= b) break;
    }
    return best;
  }
  function search(d, a, b, ply, check) {
    if (late()) return 0;
    const k = g.key();
    if (seen.has(k)) return check ? 300 : 0; // 同じ局面にもどる(王手をかけてもどる側は損)
    if (check && ply < 8) d++;
    if (d <= 0) { if (check && !g.hasLegal()) return -MATE + ply; return quiet(a, b, 4); }
    const e = tt.get(k), a0 = a;
    if (e && e.d >= d && Math.abs(e.v) < MATE - 1000 && (e.f === 0 || e.f > 0 && e.v >= b || e.f < 0 && e.v <= a)) return e.v;
    let best = -Infinity, bm = 0;
    for (const m of order(g.pseudo(), e ? e.m : 0)) {
      const calm = !g.board[m >> 7 & 127], r = go(m, c => -search(d - 1, -b, -a, ply + 1, c));
      if (stop) return 0; if (r === null) continue;
      if (r > best) { best = r; bm = m; } if (r > a) a = r;
      if (a >= b) { if (calm) hist[m & 32767] += d * d; break; }
    }
    if (!bm) return -MATE + ply;
    if (tt.size > 300000) tt.clear();
    tt.set(k, { d, v: best, m: bm, f: best >= b ? 1 : best <= a0 ? -1 : 0 }); return best;
  }
  const jit = new Map(root.map(m => [m, (rnd() - .5) * 2 * (o.noise || 12)])); // 同じくらいの手は、毎回ちがうものを選ぶ
  let done = { move: root[0], score: 0, depth: 0 };
  for (let d = 1; d <= o.d; d++) {
    let a = -Infinity, bm = 0, bs = 0;
    for (const m of order(root, done.move)) {
      const j = jit.get(m), r = go(m, c => -search(d - 1, -Infinity, a === -Infinity ? Infinity : j - a, 1, c)); // ゆれを足しても選ばれない手は、正確に読まない
      if (stop) break;
      const v = r + (Math.abs(r) > MATE - 1000 ? 0 : j); if (v > a) { a = v; bm = m; bs = r; }
    }
    if (stop) { if (bm && bs > 1000 - MATE) done = { move: bm, score: bs, depth: done.depth }; break; } // 前の一番の手から読むので、途中まででも使える
    done = { move: bm, score: bs, depth: d }; limit = true; // 1手読みは必ず終える
    if (Math.abs(bs) > MATE - 1000 || Date.now() > end) break;
  }
  return done;
}

/* ---- 保存 ---- */
function readAnnan(text) { // { cfg: { mode, level, me }, moves, counted, rec: 強さごとの [勝ち, 負け, 引き分け] }
  let s = null; try { s = JSON.parse(text); } catch (e) {} s = s && typeof s === 'object' ? s : {};
  const c = s.cfg && typeof s.cfg === 'object' ? s.cfg : {}, g = new Annan(), num = x => Number.isInteger(x) && x > 0 ? x : 0;
  for (const m of Array.isArray(s.moves) ? s.moves.slice(0, MAXN) : []) { if (g.result() || !g.legal().includes(m)) break; g.play(m); }
  return { cfg: { mode: c.mode === '2' ? '2' : 'c', level: [0, 1, 2].includes(c.level) ? c.level : 0, me: c.me === -1 ? -1 : 1 }, moves: g.log, counted: s.counted === true && g.log.length === (Array.isArray(s.moves) ? s.moves.length : -1), rec: LEVELS.map((_, i) => [0, 1, 2].map(j => num(s.rec && s.rec[i] && s.rec[i][j]))) };
}
const api = { MAXN, MATE, LEVELS, Annan, think, value, readAnnan };
if (isNode) module.exports = api; else root.AnnanShogi = api;
if (isWorker) root.onmessage = e => { const { id, moves, level } = e.data; root.postMessage({ id, ...think(new Annan(moves), level) }); };
})(typeof self !== 'undefined' ? self : this);
