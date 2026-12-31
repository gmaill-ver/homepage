// ミニ将棋(5×5の盤で指す「5五将棋」)のルールと思考。mini.html とテスト(node)で使う。Web Worker として動かすと、指し手を考えて返す
// 駒の番号・手の形は engine.js と同じ: 1歩 4銀 5金 6角 7飛 8玉(成ると+8、相手はマイナス) / 手 = 成り<<14 | 行き先<<7 | もとの場所(持ち駒は 81+駒)
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined', isWorker = !isNode && typeof window === 'undefined';
const N = 5, MAXN = 200; // 盤の大きさ / これより長い対局は引き分け
const START = [-7, -6, -4, -5, -8, 0, 0, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 8, 5, 4, 6, 7];
const GOLD = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [0, 1]], DIAG = [[-1, -1], [1, -1], [-1, 1], [1, 1]], LINE = [[0, -1], [-1, 0], [1, 0], [0, 1]];
const STEP = { 1: [[0, -1]], 4: [[-1, -1], [0, -1], [1, -1], [-1, 1], [1, 1]], 5: GOLD, 8: [...DIAG, ...LINE], 9: GOLD, 12: GOLD, 14: LINE, 15: DIAG }, SLIDE = { 6: DIAG, 7: LINE, 14: DIAG, 15: LINE };
const VAL = [0, 100, 0, 0, 480, 540, 620, 760, 0, 420, 0, 0, 540, 0, 1000, 1180], MATE = 100000;
// 強さ: d=読む深さ noise=わざとゆらす大きさ ms=考える時間の上限
const LEVELS = [{ n: 'はじめて', d: 1, noise: 420, ms: 400 }, { n: 'やさしい', d: 2, noise: 170, ms: 500 }, { n: 'ふつう', d: 3, noise: 50, ms: 700 }, { n: 'つよい', d: 5, noise: 0, ms: 900 }, { n: 'とてもつよい', d: 30, noise: 0, ms: 1500 }];
const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;

class Mini {
  constructor(moves = []) { this.board = Int8Array.from(START); this.hand = [new Int8Array(8), new Int8Array(8)]; this.side = 1; this.log = []; this.keys = [this.key()]; this.chk = [false]; for (const m of moves) this.play(m); }
  key() { return String.fromCharCode(...this.board.map(x => x + 16), ...[1, 4, 5, 6, 7].map(t => this.hand[0][t] + 40), this.side + 60); } // 相手の持ち駒は、盤と自分の持ち駒から決まる
  king(s) { return this.board.indexOf(8 * s); }
  hits(sq, s) { // s の駒が sq にきいているか
    const x = sq % N, y = sq / N | 0, b = this.board;
    for (const [dx, dy] of STEP[8]) {
      let a = x, c = y;
      for (let k = 1; ; k++) {
        a += dx; c += dy; if (!inside(a, c)) break; const p = b[c * N + a] * s; if (!p) continue;
        if (p > 0) { const back = d => d[0] === -dx && d[1] * s === -dy; if (k === 1 && STEP[p] && STEP[p].some(back)) return true; if (SLIDE[p] && SLIDE[p].some(back)) return true; }
        break;
      }
    }
    return false;
  }
  inCheck(s = this.side) { return this.hits(this.king(s), -s); }
  pseudo(caps = false) { // caps: 取る手と成る手だけ
    const out = [], s = this.side, b = this.board, last = s > 0 ? 0 : N - 1;
    for (let sq = 0; sq < 25; sq++) {
      const p = b[sq] * s; if (p <= 0) continue; const x = sq % N, y = sq / N | 0;
      const add = (a, c) => { const q = b[c * N + a] * s; if (q > 0) return false; const m = (c * N + a) << 7 | sq, up = (p === 1 || p === 4 || p === 6 || p === 7) && (c === last || y === last); if (!caps || q || up) { if (up) out.push(m | 1 << 14); if (!(p === 1 && c === last)) out.push(m); } return !q; };
      for (const [dx, dy] of STEP[p] || []) if (inside(x + dx, y + dy * s)) add(x + dx, y + dy * s);
      for (const [dx, dy] of SLIDE[p] || []) for (let a = x + dx, c = y + dy * s; inside(a, c) && add(a, c); a += dx, c += dy * s);
    }
    if (caps) return out;
    const h = this.hand[s > 0 ? 0 : 1];
    for (const t of [7, 6, 5, 4, 1]) if (h[t]) for (let sq = 0; sq < 25; sq++) {
      if (b[sq]) continue;
      if (t === 1) { if ((sq / N | 0) === last) continue; let two = false; for (let r = 0; r < N; r++) if (b[r * N + sq % N] === s) two = true; if (two) continue; }
      out.push(sq << 7 | 81 + t);
    }
    return out;
  }
  make(m) {
    const f = m & 127, t = m >> 7 & 127, s = this.side, h = this.hand[s > 0 ? 0 : 1], was = this.board[t];
    if (f > 80) { h[f - 81]--; this.board[t] = (f - 81) * s; } else { if (was) { const k = Math.abs(was); h[k > 8 ? k - 8 : k]++; } this.board[t] = this.board[f] + (m >> 14 ? 8 * s : 0); this.board[f] = 0; }
    this.side = -s; return was;
  }
  undo(m, was) {
    this.side = -this.side; const f = m & 127, t = m >> 7 & 127, s = this.side, h = this.hand[s > 0 ? 0 : 1];
    if (f > 80) { h[f - 81]++; this.board[t] = 0; } else { this.board[f] = this.board[t] - (m >> 14 ? 8 * s : 0); this.board[t] = was; if (was) { const k = Math.abs(was); h[k > 8 ? k - 8 : k]--; } }
  }
  safe(m) { const s = this.side, w = this.make(m), k = this.king(s), ok = k >= 0 && !this.hits(k, -s); this.undo(m, w); return ok; }
  ok(m) { // 反則でない手か
    if (!this.safe(m)) return false; if ((m & 127) !== 82) return true;
    const w = this.make(m), bad = this.inCheck() && !this.pseudo().some(x => this.safe(x)); this.undo(m, w); return !bad; // 歩を打って詰ますのは反則
  }
  legal() { return this.pseudo().filter(m => this.ok(m)); }
  play(m) { this.make(m); this.log.push(m); this.keys.push(this.key()); this.chk.push(this.inCheck()); }
  result() { // 終わっていれば { winner, reason }
    if (!this.legal().length) return { winner: -this.side, reason: this.inCheck() ? '詰み' : '動かせる手がない' };
    const k = this.keys[this.keys.length - 1], at = this.keys.map((x, i) => x === k ? i : -1).filter(i => i >= 0);
    if (at.length >= 4) { // 同じ局面が4回: 王手をかけ続けた側の負け。そうでなければ先手の負け
      const from = at[at.length - 4] + 1, all = s => { let n = 0; for (let i = from; i < this.keys.length; i++) if ((i % 2 ? 1 : -1) === s) { if (!this.chk[i]) return false; n++; } return n > 0; };
      const bad = all(1) ? 1 : all(-1) ? -1 : 0; return { winner: bad ? -bad : -1, reason: bad ? '王手をかけ続けた反則' : '同じ局面が4回' };
    }
    return this.log.length >= MAXN ? { winner: 0, reason: '手数が長いため' } : null;
  }
}

/* ---- 思考 ---- */
function value(g) { // 手番の側から見た点
  let v = 0; const b = g.board;
  for (let i = 0; i < 25; i++) { const p = b[i]; if (p) v += p > 0 ? VAL[p] : -VAL[-p]; }
  for (const t of [1, 4, 5, 6, 7]) v += (g.hand[0][t] - g.hand[1][t]) * VAL[t] * 1.08;
  for (const s of [1, -1]) { const k = b.indexOf(8 * s), x = k % N, y = k / N | 0; let n = 0; for (const [dx, dy] of STEP[8]) if (inside(x + dx, y + dy)) { const q = b[(y + dy) * N + x + dx] * s; if (g.hits((y + dy) * N + x + dx, -s)) n -= 28; else if (q > 0) n += 10; } v += n * s; }
  return v * g.side;
}
function think(g, level, rnd = Math.random) { // { move, score, depth }
  const L = LEVELS[level], end = Date.now() + L.ms, tt = new Map(), root = g.legal(), keys = g.keys.slice(), chks = g.chk.slice(), seen = new Set(keys); let nodes = 0, stop = false;
  if (!root.length) return { move: 0, score: -MATE, depth: 0 };
  const order = (l, best) => { const w = m => m === best ? 1e6 : (g.board[m >> 7 & 127] ? 1000 + VAL[Math.abs(g.board[m >> 7 & 127])] * 4 - ((m & 127) < 81 ? VAL[Math.abs(g.board[m & 127])] / 4 : 0) : 0) + (m >> 14 ? 700 : 0); return l.map(m => [w(m), m]).sort((a, b) => b[0] - a[0]).map(x => x[1]); };
  const quiet = (a, b, d) => { const v = value(g); if (v >= b || !d) return v; if (v > a) a = v; for (const m of order(g.pseudo(true), 0)) { if (!g.safe(m)) continue; const w = g.make(m), r = -quiet(-b, -a, d - 1); g.undo(m, w); if (r >= b) return r; if (r > a) a = r; } return a; };
  const search = (d, a, b, ply) => {
    if (stop || (++nodes & 255) === 0 && Date.now() > end) { stop = true; return 0; }
    const k = g.key(), chk = g.inCheck();
    if (seen.has(k)) { // 同じ局面: 王手をかけ続けた側、なければ先手が損。4回目なら本当に負け
      const n = keys.length, i = keys.lastIndexOf(k), all = s => { for (let j = n; j > i; j--) if (((n - j) % 2 ? g.side : -g.side) === s && !(j === n ? chk : chks[j])) return false; return true; };
      const lose = all(1) ? 1 : all(-1) ? -1 : 1, v = ply === 1 && g.keys.filter(x => x === k).length > 2 ? MATE - ply : 150; return g.side === lose ? -v : v;
    }
    if (chk && ply < 12) d++; if (d <= 0) return quiet(a, b, 5);
    const e = tt.get(k); if (e && e.d >= d && Math.abs(e.v) < MATE - 100 && (e.f === 0 || e.f > 0 && e.v >= b || e.f < 0 && e.v <= a)) return e.v;
    seen.add(k); keys.push(k); chks.push(chk); let best = -Infinity, bm = 0; const a0 = a;
    for (const m of order(g.pseudo(), e ? e.m : 0)) { if (!g.ok(m)) continue; const w = g.make(m), r = -search(d - 1, -b, -a, ply + 1); g.undo(m, w); if (stop) break; if (r > best) { best = r; bm = m; } if (r > a) a = r; if (a >= b) break; }
    seen.delete(k); keys.pop(); chks.pop(); if (stop) return 0; if (!bm) return -MATE + ply;
    if (tt.size < 300000) tt.set(k, { d, v: best, m: bm, f: best >= b ? 1 : best <= a0 ? -1 : 0 }); return best;
  };
  const jit = new Map(root.map(m => [m, (rnd() - .5) * 2 * L.noise])); let done = { move: root[0], score: 0, depth: 0 }, list = root;
  for (let d = 1; d <= L.d; d++) {
    let a = -Infinity, bm = 0, bs = 0;
    for (const m of order(list, done.depth ? done.move : 0)) {
      const w = g.make(m), r = -search(d - 1, -Infinity, L.noise ? Infinity : -a, 1); g.undo(m, w); if (stop) break;
      const v = r + (Math.abs(r) > MATE - 100 ? 0 : jit.get(m)); if (v > a) { a = v; bm = m; bs = r; }
    }
    if (stop) { if (bm) done = { move: bm, score: bs, depth: done.depth }; break; } // 途中まででも、前の一番の手から順に読んでいるので使える
    done = { move: bm, score: bs, depth: d }; if (Math.abs(bs) > MATE - 100) break;
  }
  return done;
}

/* ---- 手の名前・保存 ---- */
const FACE = ['', '歩', '', '', '銀', '金', '角', '飛', '玉', 'と', '', '', '成銀', '', '馬', '竜'];
const place = sq => '５４３２１'[sq % N] + '一二三四五'[sq / N | 0];
function name(g, m) { // 同じ所へ行ける同じ駒がある時は、もとの場所も書く
  const f = m & 127, t = m >> 7 & 127, k = f > 80 ? f - 81 : Math.abs(g.board[f]), l = g.legal(), same = l.filter(x => (x >> 7 & 127) === t && (x & 127) !== f && (x & 127) < 81 && Math.abs(g.board[x & 127]) === k);
  if (f > 80) return place(t) + FACE[k] + (same.length ? '打' : '');
  return place(t) + FACE[k] + (same.length ? `（${place(f)}から）` : '') + (m >> 14 ? '成' : l.includes(m | 1 << 14) ? '不成' : '');
}
function readMini(text) { // { cfg: { mode, level, me }, moves, rec: 強さごとの [勝ち, 負け, 引き分け] }
  let s = null; try { s = JSON.parse(text); } catch (e) {} s = s && typeof s === 'object' ? s : {};
  const c = s.cfg && typeof s.cfg === 'object' ? s.cfg : {}, g = new Mini(), num = x => Number.isInteger(x) && x > 0 ? x : 0;
  for (const m of Array.isArray(s.moves) ? s.moves.slice(0, MAXN) : []) { if (g.result() || !g.legal().includes(m)) break; g.play(m); }
  return { cfg: { mode: c.mode === '2' ? '2' : 'c', level: [0, 1, 2, 3, 4].includes(c.level) ? c.level : 0, me: c.me === -1 ? -1 : 1 }, moves: g.log, counted: s.counted === true && g.log.length === (Array.isArray(s.moves) ? s.moves.length : -1), rec: LEVELS.map((_, i) => [0, 1, 2].map(j => num(s.rec && s.rec[i] && s.rec[i][j]))) };
}
const api = { N, MAXN, START, LEVELS, FACE, Mini, think, value, name, place, readMini, MATE };
if (isNode) module.exports = api; else root.MiniShogi = api;
if (isWorker) root.onmessage = e => { const { id, moves, level } = e.data; root.postMessage({ id, ...think(new Mini(moves), level) }); };
})(typeof self !== 'undefined' ? self : this);
