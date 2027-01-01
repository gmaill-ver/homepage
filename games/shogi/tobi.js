// とび将棋(9×9)のルールと思考。tobi.html とテスト(node)で使う。Web Worker として動かすと、指し手を考えて返す
// 盤は 81 マス(1=先手の歩、-1=後手のと、0=なし)。手 = 行き先<<7 | もとの場所。駒は取らない
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined', isWorker = !isNode && typeof window === 'undefined';
const N = 9, MAXN = 200, ALL = 9; // 盤の大きさ / この手数で打ち切り / 駒の数
const START = Array.from({ length: 81 }, (_, i) => i < 9 ? -1 : i >= 72 ? 1 : 0);
// NEAR[マス] = 上・左・右・下の [となり, そのむこう]。盤の外は -1
const NEAR = START.map((_, sq) => [[0, -1], [-1, 0], [1, 0], [0, 1]].map(([dx, dy]) => [1, 2].map(k => { const x = sq % N + dx * k, y = (sq / N | 0) + dy * k; return x >= 0 && y >= 0 && x < N && y < N ? y * N + x : -1; })).filter(a => a[0] >= 0));
const inGoal = (sq, s) => s > 0 ? sq < 18 : sq >= 63; // 相手側の奥の2段

// from の駒が行けるマス。Map(行き先 → 1つ前にいたマス)。1マス動くか、となりの駒(どちらのでも)を飛びこえる。飛びこえは続けてよい
function reach(b, from) {
  const prev = new Map(), q = [from];
  for (let i = 0; i < q.length; i++) for (const [a, c] of NEAR[q[i]]) if (a !== from && b[a] && c >= 0 && c !== from && !b[c] && !prev.has(c)) { prev.set(c, q[i]); q.push(c); }
  for (const [a] of NEAR[from]) if (!b[a]) prev.set(a, from);
  return prev;
}
const near = (a, c) => NEAR[a].some(x => x[0] === c); // となりどうしか
function path(b, m) { const from = m & 127, prev = reach(b, from), out = [m >> 7]; while (out[0] !== from) out.unshift(prev.get(out[0])); return out; } // 通ったマス(もとの場所から行き先まで)
function moves(b, s) { const out = []; for (let sq = 0; sq < 81; sq++) if (b[sq] === s) for (const t of reach(b, sq).keys()) out.push(t << 7 | sq); return out; }
const count = (b, s) => { let n = 0; for (let i = s > 0 ? 0 : 63, e = i + 18; i < e; i++) if (b[i] === s) n++; return n; };

class Tobi {
  constructor(list = []) { this.board = Int8Array.from(START); this.side = 1; this.log = []; this.keys = [this.key()]; this.way = []; for (const m of list) this.play(m); } // way: 直前の手で通ったマス
  key() { return String.fromCharCode(...this.board.map(x => x + 49), this.side + 49); }
  got(s) { return count(this.board, s); } // s が奥に入れた枚数
  legal() { return moves(this.board, this.side); }
  play(m) { const b = this.board, f = m & 127; this.way = path(b, m); b[m >> 7] = b[f]; b[f] = 0; this.side = -this.side; this.log.push(m); this.keys.push(this.key()); }
  result() { // 終わっていれば { winner, reason }
    for (const s of [1, -1]) if (this.got(s) >= ALL) return { winner: s, reason: '9枚とも奥に入った' };
    if (!this.legal().length) return { winner: -this.side, reason: '動かせる手がない' };
    const k = this.keys[this.keys.length - 1];
    if (this.keys.filter(x => x === k).length >= 4) return { winner: 0, reason: '同じ局面が4回' };
    if (this.log.length < MAXN) return null;
    const d = this.got(1) - this.got(-1); return { winner: Math.sign(d), reason: d ? `${MAXN}手で打ち切り・奥の枚数が多い` : `${MAXN}手で打ち切り・奥の枚数が同じ` };
  }
}

/* ---- 思考 ---- */
const MATE = 100000, LONG = 80; // LONG: この手数からは、道をふさいだままのにらみ合いをやめて進む
// 強さ: d=読む深さ noise=わざとゆらす大きさ ms=考える時間の上限
const LEVELS = [{ n: 'はじめて', d: 1, noise: 420, ms: 300 }, { n: 'やさしい', d: 1, noise: 130, ms: 300 }, { n: 'ふつう', d: 2, noise: 40, ms: 500 }, { n: 'つよい', d: 3, noise: 0, ms: 700 }, { n: 'とてもつよい', d: 30, noise: 0, ms: 900 }];
// 同じ局面を見分ける番号(読みの中で使う)
let seed = 24680; const rand = () => (seed = seed * 48271 % 2147483647);
const Z1 = Array.from({ length: 81 }, () => [rand() % 1048576, rand() % 1048576]), Z2 = Array.from({ length: 81 }, () => [rand(), rand()]), ZS = [rand() % 1048576, rand()];
function hash(b, s) { let h = s > 0 ? 0 : ZS[0], l = s > 0 ? 0 : ZS[1]; for (let i = 0; i < 81; i++) if (b[i]) { const c = b[i] > 0 ? 0 : 1; h ^= Z1[i][c]; l ^= Z2[i][c]; } return h * 4294967296 + (l >>> 0); }

function far(b, s) { // s の駒が、奥までどれだけ残っているか(小さいほどよい)
  const g = s > 0 ? 0 : 72, h = s > 0 ? 9 : 63; let v = 0;
  for (let sq = 0; sq < 81; sq++) {
    if (b[sq] !== s) continue; const y = s > 0 ? sq / N | 0 : 8 - (sq / N | 0), x = sq % N;
    if (y < 2) { v += y * 12; continue; } // いちばん奥までつめると、あとの駒が入りやすい
    const d = y - 1; v += d * 100 + d * d * 6; // おくれた駒を残さない
    if (b[g + x] && b[h + x]) { let k = 1; while (k < N && !(x - k >= 0 && (!b[g + x - k] || !b[h + x - k])) && !(x + k < N && (!b[g + x + k] || !b[h + x + k]))) k++; v += k * 60; } // まっすぐ先がうまっている
  }
  return v;
}
// s の側から見た点。me が自分の側で、w を小さくすると、相手をじゃまするより自分が進むことを選ぶ
const value = (b, s, me = s, w = 1) => me === s ? far(b, -s) * w - far(b, s) : far(b, -s) - far(b, s) * w;
function think(g, level, rnd = Math.random, over) { // { move, score, depth }。over はテストで深さや時間を決めたい時だけ { d, ms }
  const L = { ...LEVELS[level], ...over }, end = Date.now() + L.ms, b = Int8Array.from(g.board), tt = new Map(), seen = new Set(), hist = new Int32Array(81 * 128);
  const w = g.log.length >= LONG ? .25 : 1; let nodes = 0, stop = false;
  const root = g.legal();
  if (!root.length) return { move: 0, score: -MATE, depth: 0 };
  { let s = 1; const q = new Tobi(); for (const m of g.log) { seen.add(hash(q.board, s)); q.play(m); s = -s; } }
  const make = (m, s) => { b[m & 127] = 0; b[m >> 7] = s; }, undo = (m, s) => { b[m >> 7] = 0; b[m & 127] = s; };
  const won = (m, s) => inGoal(m >> 7, s) && count(b, s) >= ALL;
  const ahead = (m, s) => ((m & 127) / N | 0) - ((m >> 7) / N | 0) > 0 === s > 0 ? Math.abs(((m & 127) / N | 0) - ((m >> 7) / N | 0)) : -Math.abs(((m & 127) / N | 0) - ((m >> 7) / N | 0));
  const order = (list, s, best) => list.map(m => [m === best ? 1e9 : ahead(m, s) * 1e5 + Math.min(hist[m], 99999), m]).sort((x, y) => y[0] - x[0]).map(x => x[1]);
  const search = (s, d, a, beta, ply) => {
    if (stop || (++nodes & 63) === 0 && Date.now() > end) { stop = true; return 0; }
    if (g.log.length + ply >= MAXN) return Math.sign(count(b, s) - count(b, -s)) * (MATE - ply);
    const k = hash(b, s); if (seen.has(k)) return s === g.side ? -20000 : 20000; // コンピュータからは、同じ局面をくり返さない
    if (d <= 0) return value(b, s, g.side, w);
    const e = tt.get(k); if (e && e.d >= d && Math.abs(e.v) < MATE - 1000 && (e.f === 0 || e.f > 0 && e.v >= beta || e.f < 0 && e.v <= a)) return e.v;
    seen.add(k); let best = -Infinity, bm = 0; const a0 = a;
    for (const m of order(moves(b, s), s, e ? e.m : 0)) {
      make(m, s); const r = won(m, s) ? MATE - ply : -search(-s, d - 1, -beta, -a, ply + 1); undo(m, s);
      if (stop) break; if (r > best) { best = r; bm = m; } if (r > a) a = r; if (a >= beta) { hist[m] += d * d; break; }
    }
    seen.delete(k); if (stop) return 0; if (!bm) return -MATE + ply;
    if (tt.size < 200000) tt.set(k, { d, v: best, m: bm, f: best >= beta ? 1 : best <= a0 ? -1 : 0 }); return best;
  };
  const s = g.side, jit = new Map(root.map(m => [m, (rnd() - .5) * 2 * L.noise]));
  const list = root.map(m => [rnd(), m]).sort((x, y) => x[0] - y[0]).map(x => x[1]); // 同じ点の手は、毎回ちがうものを選ぶ
  let done = { move: list[0], score: 0, depth: 0 };
  for (let d = 1; d <= L.d; d++) {
    let a = -Infinity, bm = 0, bs = 0;
    for (const m of order(list, s, done.depth ? done.move : 0)) {
      make(m, s); const r = won(m, s) ? MATE : -search(-s, d - 1, -Infinity, L.noise ? Infinity : -a, 1); undo(m, s);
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
const name = (g, m) => `${place(m & 127)}の${FACE(g.board[m & 127])}を${place(m >> 7)}へ`;
function readTobi(text) { // { cfg: { mode, level, me }, moves, counted, rec: 強さごとの [勝ち, 負け, 引き分け] }
  let s = null; try { s = JSON.parse(text); } catch (e) {} s = s && typeof s === 'object' ? s : {};
  const c = s.cfg && typeof s.cfg === 'object' ? s.cfg : {}, g = new Tobi(), num = x => Number.isInteger(x) && x > 0 ? x : 0;
  for (const m of Array.isArray(s.moves) ? s.moves.slice(0, MAXN) : []) { if (g.result() || !g.legal().includes(m)) break; g.play(m); }
  return { cfg: { mode: c.mode === '2' ? '2' : 'c', level: [0, 1, 2, 3, 4].includes(c.level) ? c.level : 0, me: c.me === -1 ? -1 : 1 }, moves: g.log, counted: s.counted === true && g.log.length === (Array.isArray(s.moves) ? s.moves.length : -1), rec: LEVELS.map((_, i) => [0, 1, 2].map(j => num(s.rec && s.rec[i] && s.rec[i][j]))) };
}
const api = { N, MAXN, ALL, START, LEVELS, FACE, Tobi, think, value, reach, path, near, inGoal, name, place, readTobi, MATE };
if (isNode) module.exports = api; else root.TobiShogi = api;
if (isWorker) root.onmessage = e => { const { id, moves: list, level } = e.data; root.postMessage({ id, ...think(new Tobi(list), level) }); };
})(typeof self !== 'undefined' ? self : this);
