// 三回王手のルールと思考: ふつうの将棋で、先に王手を3回かけたら勝ち。oute.html とテスト(node)で使う。Web Worker として動かすと、指し手を考えて返す
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined', isWorker = !isNode && typeof window === 'undefined';
if (isWorker) importScripts('engine.js');
const { Game, evaluate, danger } = isNode ? require('./engine.js') : root.Shogi;
const GOAL = 3, MAXN = 300, MATE = 100000; // 王手をこの回数かけたら勝ち / これより長い対局は引き分け
const at = side => side > 0 ? 0 : 1;

// ふつうの将棋(Game)に、かけた王手の数 got[先手, 後手] と指し手 log を足したもの
class Oute extends Game {
  constructor(list = []) { super(); this.got = [0, 0]; this.log = []; for (const m of list) this.play(m); }
  play(m) { const s = at(this.side); super.play(m); if (this.inCheck()) this.got[s]++; this.log.push(m); }
  result() { // 終わっていれば { winner, reason }
    const r = super.result(); if (r && r.reason === '詰み') return r;
    for (const s of [1, -1]) if (this.got[at(s)] >= GOAL) return { winner: s, reason: `王手${GOAL}回` };
    return r || (this.log.length >= MAXN ? { winner: 0, reason: '手数が長いため' } : null);
  }
}

/* ---- 思考 ---- */
// 強さ: d=読む深さ noise=わざとゆらす大きさ slip=でたらめに指す割合 ms=考える時間の上限
const LEVELS = [{ n: 'はじめて', d: 1, noise: 4000, slip: .35, ms: 300 }, { n: 'やさしい', d: 1, noise: 1500, slip: .08, ms: 300 }, { n: 'ふつう', d: 2, noise: 400, slip: 0, ms: 700 }, { n: 'つよい', d: 3, noise: 0, slip: 0, ms: 1200 }, { n: 'とてもつよい', d: 30, noise: 0, slip: 0, ms: 1800 }];
// 局面のよさの重み。自己対局 約1300局・2万局面の勝ち負けから求めた(歩1枚=100点。王手1回は、駒を大きく損してもかける値打ちがある)
const WORTH = [0, 4500, 5500], CHANCE = [570, 1000, 700]; // かけた王手の数 / 今すぐかけられる王手1つ分(かけた数ごと。4つまで)
function side(g, got) { // g.side の側の、王手のかけやすさ
  const s = at(g.side), h = g.hand[s]; let n = 0; for (let t = 2; t < 8; t++) n += h[t];
  return WORTH[got[s]] + CHANCE[got[s]] * Math.min(4, g.checkMoves().length) + (450 + 560 * got[s]) * Math.min(6, n);
}
const VAL = [0, 1, 3, 4, 5, 6, 8, 10, 0, 6, 6, 6, 6, 0, 11, 13];
// 打ち歩詰めをのぞいた、王手になる手
const checks = g => g.checkMoves().filter(m => (m & 127) !== 82 || g.isLegal(m));
function think(g, level, rnd = Math.random, over) { // { move, score, depth }。over はテストで深さや時間を決めたい時だけ { d, ms }
  const L = { ...LEVELS[level], ...over }, end = Date.now() + L.ms, tt = new Map(), hist = new Int32Array(1 << 15), got = [...g.got];
  const root = g.legal(); if (!root.length) return { move: 0, score: -MATE, depth: 0 };
  if (L.slip && rnd() < L.slip) return { move: root[rnd() * root.length | 0], score: 0, depth: 0 };
  const seen = new Set(), spot = () => g.key() + '|' + got; // 前に出た局面。同じ盤でも、王手の数がちがえば別の局面
  { const q = new Oute(); for (const m of g.log) { seen.add(q.key() + '|' + q.got); q.play(m); } }
  let nodes = 0, stop = false, limit = false;
  const late = () => { if ((++nodes & 255) === 0 && limit && Date.now() > end) stop = true; return stop; };
  const value = () => { const v = evaluate(g) + side(g, got) + 7 * danger(g); g.side = -g.side; const w = side(g, got); g.side = -g.side; return v - w; };
  const key = () => (g.h1 >>> 0) * 2097152 + ((g.h2 ^ (got[0] * 3 + got[1]) * 174763) & 2097151); // 王手の数がちがえば、別の局面
  const order = (list, first) => list.map(m => {
    const f = m & 127, cap = Math.abs(g.board[m >> 7 & 127]);
    return [m === first ? 1e9 : cap ? 1e6 + VAL[cap] * 100 - (f > 80 ? 0 : VAL[Math.abs(g.board[f])]) : m >> 14 ? 5e5 : Math.min(hist[m & 32767], 4e5), m];
  }).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  // 1手指して fn を呼び、戻す。自分の玉が取られる手なら null。王手なら数を足す(3回目になったら勝ち)
  function go(m, ply, fn) {
    const s = at(g.side), side = g.side; g.make(m); let v = null;
    if (!g.inCheck(side)) {
      const c = g.inCheck();
      if (c && (m & 127) === 82 && !g.hasLegal()) v = null; // 打ち歩詰め
      else if (c && got[s] + 1 >= GOAL) v = MATE - ply;
      else { if (c) got[s]++; v = fn(c); if (c) got[s]--; }
    }
    g.unmake(); return v;
  }
  const last = () => got[at(g.side)] === GOAL - 1 && checks(g).length > 0; // 次の王手で勝てる
  function quiet(a, b, ply, d) {
    if (late()) return 0;
    if (last()) return MATE - ply;
    let best = value(); if (best >= b || !d) return best; if (best > a) a = best;
    for (const m of order(g.pseudo(true), 0)) {
      const r = go(m, ply, () => -quiet(-b, -a, ply + 1, d - 1)); if (stop) return 0;
      if (r === null) continue; if (r > best) best = r; if (r > a) a = r; if (a >= b) break;
    }
    return best;
  }
  function search(d, a, b, ply, check) {
    if (late()) return 0;
    if (ply > 1 && seen.has(spot())) return 0;
    if (check && ply < 14) d++;
    if (d <= 0) return quiet(a, b, ply, 5);
    if (last()) return MATE - ply;
    const k = key(), e = tt.get(k), a0 = a;
    if (e && e.d >= d && Math.abs(e.v) < MATE - 1000 && (e.f === 0 || e.f > 0 && e.v >= b || e.f < 0 && e.v <= a)) return e.v;
    let best = -Infinity, bm = 0, n = 0;
    for (const m of order(check ? g.evasions() : g.pseudo(), e ? e.m : 0)) {
      const calm = !g.board[m >> 7 & 127] && !(m >> 14);
      const r = go(m, ply, c => {
        const red = d >= 3 && n > 8 && calm && !c && !check ? 1 : 0;
        if (!n) return -search(d - 1, -b, -a, ply + 1, c);
        const x = -search(d - 1 - red, -a - 1, -a, ply + 1, c);
        return x > a && (red || x < b) ? -search(d - 1, -b, -a, ply + 1, c) : x;
      });
      if (stop) return 0; if (r === null) continue; n++;
      if (r > best) { best = r; bm = m; } if (r > a) a = r;
      if (a >= b) { if (calm) hist[m & 32767] += d * d; break; }
    }
    if (!n) return -MATE + ply;
    if (tt.size > 300000) tt.clear();
    tt.set(k, { d, v: best, m: bm, f: best >= b ? 1 : best <= a0 ? -1 : 0 }); return best;
  }
  const jit = new Map(root.map(m => [m, (rnd() - .5) * 2 * (L.noise || 40)])), list = root.map(m => [rnd(), m]).sort((x, y) => x[0] - y[0]).map(x => x[1]); // 同じくらいの手は、毎回ちがうものを選ぶ
  let done = { move: list[0], score: 0, depth: 0 }, before = list; // before: 前の深さで良かった順
  for (let d = 1; d <= L.d; d++) {
    let a = -Infinity, bm = 0, bs = 0; const lost = new Set(), rank = [];
    for (const m of order(list, done.depth ? done.move : 0)) {
      const j = jit.get(m), r = go(m, 0, c => seen.has(spot()) ? 0 : -search(d - 1, -Infinity, a > MATE - 1000 ? -a : j - a, 1, c)); // ゆれを足しても選ばれない手は、正確に読まない。勝ちを見つけた後は、ゆれを足さない(勝てない手に入れかわらないように)
      if (stop) break; if (r === null) continue;
      if (r < 1000 - MATE) lost.add(m);
      const v = r + (Math.abs(r) > MATE - 1000 ? 0 : j); rank.push([v, m]); if (v > a) { a = v; bm = m; bs = r; }
    }
    if (stop) { // 途中まででも、前の一番の手から順に読んでいるので使える。負けと分かった手しか読めていなければ、まだ読んでいない手のうち、前の深さで良かったものにする
      const other = bm && bs < 1000 - MATE ? before.find(x => !lost.has(x)) : 0;
      if (bm) done = { move: other || bm, score: bs, depth: done.depth }; break;
    }
    before = rank.sort((x, y) => y[0] - x[0]).map(x => x[1]);
    done = { move: bm, score: bs, depth: d }; limit = true; // 1手読みは必ず終える
    if (Math.abs(bs) > MATE - 1000 || Date.now() > end) break;
  }
  return done;
}

/* ---- 保存 ---- */
function readOute(text) { // { cfg: { mode, level, me }, moves, counted, rec: 強さごとの [勝ち, 負け, 引き分け] }
  let s = null; try { s = JSON.parse(text); } catch (e) {} s = s && typeof s === 'object' ? s : {};
  const c = s.cfg && typeof s.cfg === 'object' ? s.cfg : {}, g = new Oute(), num = x => Number.isInteger(x) && x > 0 ? x : 0;
  for (const m of Array.isArray(s.moves) ? s.moves.slice(0, MAXN) : []) { if (g.result() || !g.legal().includes(m)) break; g.play(m); }
  return { cfg: { mode: c.mode === '2' ? '2' : 'c', level: [0, 1, 2, 3, 4].includes(c.level) ? c.level : 0, me: c.me === -1 ? -1 : 1 }, moves: g.log, counted: s.counted === true && g.log.length === (Array.isArray(s.moves) ? s.moves.length : -1), rec: LEVELS.map((_, i) => [0, 1, 2].map(j => num(s.rec && s.rec[i] && s.rec[i][j]))) };
}
const api = { GOAL, MAXN, MATE, LEVELS, Oute, think, checks, readOute };
if (isNode) module.exports = api; else root.OuteShogi = api;
if (isWorker) root.onmessage = e => { const { id, moves: list, level } = e.data; root.postMessage({ id, ...think(new Oute(list), level) }); };
})(typeof self !== 'undefined' ? self : this);
